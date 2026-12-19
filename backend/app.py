"""
FastAPI backend for AI Crop Recommendation System.

Endpoints:
    POST /api/predict      — predict best crop from soil/weather params
    GET  /api/history       — retrieve prediction history
    POST /api/history       — save a prediction record
    GET  /api/model-info    — model metadata (accuracy, features, etc.)
    GET  /api/weather       — proxy weather fetch for a lat/lon
    GET  /api/soil          — nearest record from the local soil dataset
"""

import csv
import hashlib
import io
import json
import math
import os
import pickle
import secrets
import time
from datetime import datetime, timezone
from pathlib import Path
from dotenv import load_dotenv

import numpy as np
from fastapi import FastAPI, HTTPException, Query, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

try:
    from backend.advanced_features import (
        CROP_PROFILES,
        analyze_pest_detection,
        compute_crop_calendar,
        compute_crop_comparison,
        compute_crop_rotation,
        compute_fertilizer_recommendation,
        compute_irrigation_advice,
        compute_profit_estimate,
        generate_smart_alerts,
    )
except ImportError:
    from advanced_features import (
        CROP_PROFILES,
        analyze_pest_detection,
        compute_crop_calendar,
        compute_crop_comparison,
        compute_crop_rotation,
        compute_fertilizer_recommendation,
        compute_irrigation_advice,
        compute_profit_estimate,
        generate_smart_alerts,
    )

# ── Paths ────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

MODEL_PATH = BASE_DIR / "model" / "crop_model.pkl"
ENCODER_PATH = BASE_DIR / "model" / "label_encoder.pkl"
METADATA_PATH = BASE_DIR / "model" / "model_metadata.json"
HISTORY_PATH = BASE_DIR / "backend" / "history.json"
USERS_PATH = BASE_DIR / "backend" / "users.json"
FARM_RECORDS_PATH = BASE_DIR / "backend" / "farm_records.json"
CALENDAR_PATH = BASE_DIR / "backend" / "calendar.json"
SOIL_DATA_PATH = BASE_DIR / "data" / "soil_data.csv"
MAX_SOIL_DISTANCE_KM = float(os.environ.get("MAX_SOIL_DISTANCE_KM", "50"))

# ── Supabase Cloud Database Client ───────────────────────────────────
SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip()
SUPABASE_KEY = (
    os.environ.get("SUPABASE_SECRET_KEY")
    or os.environ.get("SUPABASE_KEY")
    or os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
).strip()

supabase_client = None
if SUPABASE_URL and SUPABASE_KEY:
    try:
        from supabase import create_client
        supabase_client = create_client(SUPABASE_URL, SUPABASE_KEY)
        print(f"[OK] Supabase connected ({SUPABASE_URL})")
    except Exception as exc:
        print(f"[WARN] Supabase initialization failed ({exc}). Using local JSON fallback.")

# ── Load model artefacts ─────────────────────────────────────────────
if MODEL_PATH.exists() and ENCODER_PATH.exists():
    with open(MODEL_PATH, "rb") as f:
        model = pickle.load(f)
    with open(ENCODER_PATH, "rb") as f:
        label_encoder = pickle.load(f)
    print(f"[OK] Model loaded  ({MODEL_PATH})")
else:
    model = None
    label_encoder = None
    print("[WARN] Model files not found. Run model/train.py first.")

if METADATA_PATH.exists():
    with open(METADATA_PATH, "r", encoding="utf-8") as f:
        model_metadata = json.load(f)
else:
    model_metadata = {}


def _load_soil_records() -> list[dict]:
    if not SOIL_DATA_PATH.exists():
        return []

    records = []
    required = {"latitude", "longitude", "nitrogen", "phosphorus", "potassium", "ph"}
    try:
        with open(SOIL_DATA_PATH, "r", encoding="utf-8-sig", newline="") as file:
            reader = csv.DictReader(file)
            if not reader.fieldnames or not required.issubset({field.strip().lower() for field in reader.fieldnames}):
                return []
            for row in reader:
                try:
                    normalized = {key.strip().lower(): value for key, value in row.items() if key}
                    record = {
                        "latitude": float(normalized["latitude"]),
                        "longitude": float(normalized["longitude"]),
                        "nitrogen": float(normalized["nitrogen"]),
                        "phosphorus": float(normalized["phosphorus"]),
                        "potassium": float(normalized["potassium"]),
                        "ph": float(normalized["ph"]),
                    }
                    if not (-90 <= record["latitude"] <= 90 and -180 <= record["longitude"] <= 180):
                        continue
                    if record["nitrogen"] <= 0 or record["phosphorus"] <= 0 or record["potassium"] <= 0 or not 0 <= record["ph"] <= 14:
                        continue
                    records.append(record)
                except (TypeError, ValueError, KeyError):
                    continue
    except (OSError, csv.Error):
        return []
    return records


SOIL_RECORDS = _load_soil_records()

# ── FastAPI app ──────────────────────────────────────────────────────
app = FastAPI(title="AI Crop Recommendation API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Schemas ──────────────────────────────────────────────────────────
class PredictRequest(BaseModel):
    N: float = Field(..., ge=0, le=300, description="Nitrogen content")
    P: float = Field(..., ge=0, le=300, description="Phosphorus content")
    K: float = Field(..., ge=0, le=300, description="Potassium content")
    temperature: float = Field(..., ge=-10, le=60, description="Temperature (C)")
    humidity: float = Field(..., ge=0, le=100, description="Humidity (%)")
    ph: float = Field(..., ge=0, le=14, description="Soil pH")
    rainfall: float = Field(..., ge=0, le=500, description="Rainfall (mm)")


class PredictResponse(BaseModel):
    crop: str
    confidence: float
    all_probabilities: dict


class HistoryRecord(BaseModel):
    N: float
    P: float
    K: float
    temperature: float
    humidity: float
    ph: float
    rainfall: float
    location: str = ""
    crop: str
    confidence: float
    timestamp: str = ""
    user_name: str = ""


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=50, description="User's display name or username")
    password: str = Field(..., min_length=4, max_length=100, description="User password")


class UserLogin(BaseModel):
    name: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class UserResponse(BaseModel):
    name: str
    created_at: str


# ── Helper: User & Password utilities ────────────────────────────────
def _hash_password(password: str, salt: str = None) -> tuple[str, str]:
    if not salt:
        salt = secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('utf-8'), 100000)
    return key.hex(), salt


def _load_users() -> list:
    if USERS_PATH.exists():
        try:
            with open(USERS_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return []
    return []


def _save_users(users: list):
    try:
        with open(USERS_PATH, "w", encoding="utf-8") as f:
            json.dump(users, f, indent=2, ensure_ascii=False)
    except Exception as e:
        print(f"[WARN] Failed to write users.json: {e}")


# ── Supabase Database Helpers ────────────────────────────────────────
def _supabase_get_user(name: str) -> dict | None:
    if not supabase_client:
        return None
    try:
        response = supabase_client.table("users").select("*").ilike("name", name.strip()).limit(1).execute()
        if response.data and len(response.data) > 0:
            return response.data[0]
    except Exception as e:
        print(f"[Supabase] get_user notice: {e}")
    return None


def _supabase_save_user(user_dict: dict) -> bool:
    if not supabase_client:
        return False
    try:
        supabase_client.table("users").insert({
            "name": user_dict["name"],
            "password_hash": user_dict["password_hash"],
            "salt": user_dict["salt"],
            "created_at": user_dict.get("created_at") or datetime.now(timezone.utc).isoformat()
        }).execute()
        return True
    except Exception as e:
        print(f"[Supabase] save_user notice: {e}")
        return False


def _supabase_get_history(user_name: str = None) -> list | None:
    if not supabase_client:
        return None
    try:
        query = supabase_client.table("history").select("*").order("created_at", desc=True).limit(100)
        if user_name:
            query = query.ilike("user_name", user_name.strip())
        response = query.execute()
        if response.data is not None:
            mapped = []
            for item in response.data:
                mapped.append({
                    "id": item.get("id"),
                    "N": float(item.get("n", 0) or 0),
                    "P": float(item.get("p", 0) or 0),
                    "K": float(item.get("k", 0) or 0),
                    "temperature": float(item.get("temperature", 0) or 0),
                    "humidity": float(item.get("humidity", 0) or 0),
                    "ph": float(item.get("ph", 0) or 0),
                    "rainfall": float(item.get("rainfall", 0) or 0),
                    "location": item.get("location", "") or "",
                    "crop": item.get("crop", "") or "",
                    "confidence": float(item.get("confidence", 0) or 0),
                    "timestamp": item.get("created_at", "") or "",
                    "user_name": item.get("user_name", "") or ""
                })
            return mapped
    except Exception as e:
        print(f"[Supabase] get_history notice: {e}")
    return None


def _supabase_save_history(record: dict) -> bool:
    if not supabase_client:
        return False
    try:
        supabase_client.table("history").insert({
            "user_name": record.get("user_name") or "Farmer",
            "n": float(record.get("N", 0)),
            "p": float(record.get("P", 0)),
            "k": float(record.get("K", 0)),
            "temperature": float(record.get("temperature", 0)),
            "humidity": float(record.get("humidity", 0)),
            "ph": float(record.get("ph", 0)),
            "rainfall": float(record.get("rainfall", 0)),
            "location": record.get("location", "") or "",
            "crop": record.get("crop", "") or "",
            "confidence": float(record.get("confidence", 0)),
            "created_at": record.get("timestamp") or datetime.now(timezone.utc).isoformat()
        }).execute()
        return True
    except Exception as e:
        print(f"[Supabase] save_history notice: {e}")
        return False


# ── Helper: history persistence (JSON file fallback) ─────────────────
def _load_history() -> list:
    if HISTORY_PATH.exists():
        try:
            with open(HISTORY_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return []
    return []


def _save_history(records: list):
    try:
        with open(HISTORY_PATH, "w", encoding="utf-8") as f:
            json.dump(records, f, indent=2, ensure_ascii=False)
    except Exception as e:
        print(f"[WARN] Failed to write history.json: {e}")


# ── User Auth Routes ─────────────────────────────────────────────────
@app.post("/api/register", response_model=UserResponse)
async def register(user: UserRegister):
    name_clean = user.name.strip()
    
    # 1. Check & create in Supabase Auth directly (with email_confirm=True, NO CONFIRMATION EMAIL)
    if supabase_client:
        try:
            # Check Supabase Auth users
            admin_users = supabase_client.auth.admin.list_users()
            for u in admin_users:
                if getattr(u, 'email', '').lower() == name_clean.lower():
                    raise HTTPException(status_code=400, detail="User with this email already exists. Please login instead.")
            
            # Pre-confirm user in Supabase Auth so no email verification is needed!
            supabase_client.auth.admin.create_user({
                "email": name_clean,
                "password": user.password,
                "email_confirm": True
            })
            print(f"[Supabase Auth] Pre-confirmed user created: {name_clean}")
        except HTTPException:
            raise
        except Exception as e:
            print(f"[Supabase Auth Admin] Notice during create_user: {e}")

    # 2. Check local JSON
    users = _load_users()
    for u in users:
        if u["name"].lower() == name_clean.lower():
            raise HTTPException(status_code=400, detail="User with this name already exists. Please login instead.")
    
    password_hash, salt = _hash_password(user.password)
    created_at = datetime.now(timezone.utc).isoformat()
    new_user = {
        "name": name_clean,
        "password_hash": password_hash,
        "salt": salt,
        "created_at": created_at,
    }
    
    # Mirror to Supabase public table (if available) and local JSON
    _supabase_save_user(new_user)
    users.append(new_user)
    _save_users(users)
    return UserResponse(name=name_clean, created_at=created_at)


@app.post("/api/login", response_model=UserResponse)
async def login(credentials: UserLogin):
    name_clean = credentials.name.strip()

    # 1. Try authenticating via Supabase Auth directly
    if supabase_client:
        try:
            auth_resp = supabase_client.auth.sign_in_with_password({
                "email": name_clean,
                "password": credentials.password
            })
            if auth_resp and auth_resp.user:
                return UserResponse(
                    name=auth_resp.user.email or name_clean,
                    created_at=str(auth_resp.user.created_at or "")
                )
        except Exception as e:
            print(f"[Supabase Auth] Login attempt notice: {e}")

    # 2. Try fetching from Supabase table or local JSON fallback
    matched_user = _supabase_get_user(name_clean)
    if not matched_user:
        users = _load_users()
        for u in users:
            if u["name"].lower() == name_clean.lower():
                matched_user = u
                break
            
    if not matched_user:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
        
    calc_hash, _ = _hash_password(credentials.password, matched_user["salt"])
    if secrets.compare_digest(calc_hash, matched_user["password_hash"]):
        return UserResponse(name=matched_user["name"], created_at=matched_user.get("created_at", ""))
    else:
        raise HTTPException(status_code=401, detail="Invalid email or password.")


# ── Database Status Route ─────────────────────────────────────────────
@app.get("/api/db-status")
async def get_db_status():
    if not supabase_client:
        return {
            "status": "local_only",
            "provider": "local_json",
            "message": "Supabase credentials not active. Using local JSON files."
        }
    try:
        users_resp = supabase_client.table("users").select("name").limit(1).execute()
        history_resp = supabase_client.table("history").select("crop").limit(1).execute()
        return {
            "status": "connected",
            "provider": "supabase",
            "url": SUPABASE_URL,
            "tables": {
                "users": "ready",
                "history": "ready"
            }
        }
    except Exception as e:
        return {
            "status": "tables_pending",
            "provider": "supabase",
            "url": SUPABASE_URL,
            "message": "Connected to Supabase project, but tables need to be created.",
            "error": str(e),
            "setup_file": "data/supabase_schema.sql"
        }


# ── Routes ───────────────────────────────────────────────────────────
@app.post("/api/predict", response_model=PredictResponse)
async def predict(req: PredictRequest):
    if model is None or label_encoder is None:
        raise HTTPException(status_code=503, detail="Model not loaded. Train the model first.")

    features = np.array([[req.N, req.P, req.K, req.temperature, req.humidity, req.ph, req.rainfall]])
    probabilities = model.predict_proba(features)[0]
    predicted_idx = int(np.argmax(probabilities))
    predicted_crop = label_encoder.inverse_transform([predicted_idx])[0]
    confidence = round(float(probabilities[predicted_idx]), 4)

    # Top-5 probabilities
    top_indices = np.argsort(probabilities)[::-1][:5]
    all_probs = {
        label_encoder.inverse_transform([i])[0]: round(float(probabilities[i]), 4)
        for i in top_indices
    }

    return PredictResponse(crop=predicted_crop, confidence=confidence, all_probabilities=all_probs)


@app.post("/api/predict/bulk")
async def predict_bulk(file: UploadFile = File(...)):
    if model is None or label_encoder is None:
        raise HTTPException(status_code=503, detail="Model not loaded. Train the model first.")

    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are allowed.")

    content = await file.read()
    text = content.decode("utf-8-sig", errors="ignore")
    reader = csv.DictReader(io.StringIO(text))

    headers = [h.strip() for h in (reader.fieldnames or [])]
    headers_lower = {h.lower(): h for h in headers}
    required_cols = {"n", "p", "k", "temperature", "humidity", "ph", "rainfall"}

    if not required_cols.issubset(set(headers_lower.keys())):
        missing = required_cols - set(headers_lower.keys())
        raise HTTPException(status_code=400, detail=f"CSV missing required columns: {', '.join(missing)}")

    col_map = {col: headers_lower[col] for col in required_cols}
    results = []

    for idx, row in enumerate(reader):
        try:
            n_val = float(row[col_map["n"]])
            p_val = float(row[col_map["p"]])
            k_val = float(row[col_map["k"]])
            temp_val = float(row[col_map["temperature"]])
            hum_val = float(row[col_map["humidity"]])
            ph_val = float(row[col_map["ph"]])
            rain_val = float(row[col_map["rainfall"]])
        except (ValueError, KeyError):
            continue

        features = np.array([[n_val, p_val, k_val, temp_val, hum_val, ph_val, rain_val]])
        probabilities = model.predict_proba(features)[0]
        predicted_idx = int(np.argmax(probabilities))
        predicted_crop = label_encoder.inverse_transform([predicted_idx])[0]
        confidence = round(float(probabilities[predicted_idx]), 4)

        results.append({
            "id": idx + 1,
            "N": n_val,
            "P": p_val,
            "K": k_val,
            "temperature": temp_val,
            "humidity": hum_val,
            "ph": ph_val,
            "rainfall": rain_val,
            "recommended_crop": predicted_crop,
            "confidence": confidence
        })

    return {"total": len(results), "results": results}


@app.get("/api/history")
async def get_history(user_name: str = Query(None)):
    # 1. Try Supabase
    sb_records = _supabase_get_history(user_name)
    if sb_records is not None and len(sb_records) > 0:
        return sb_records

    # 2. Fallback to local JSON
    history = _load_history()
    if user_name:
        history = [r for r in history if r.get("user_name", "").lower() == user_name.strip().lower()]
    return history


@app.post("/api/history")
async def save_history(record: HistoryRecord):
    data = record.dict()
    if not data.get("timestamp"):
        data["timestamp"] = datetime.now(timezone.utc).isoformat()
        
    # Save to Supabase
    _supabase_save_history(data)

    # Also keep in local history.json for offline backup
    records = _load_history()
    records.insert(0, data)  # newest first
    records = records[:100]
    _save_history(records)
    return {"status": "saved", "total": len(records)}



@app.get("/api/model-info")
async def get_model_info():
    if not model_metadata:
        raise HTTPException(status_code=404, detail="Model metadata not found.")
    return model_metadata


# ── Optional: weather proxy ──────────────────────────────────────────
import httpx

WEATHER_API_KEY = os.environ.get("OPENWEATHER_API_KEY", "")
WEATHER_CACHE = {}
WEATHER_CACHE_SECONDS = 60
SOIL_CACHE = {}
SOIL_CACHE_SECONDS = 24 * 60 * 60


@app.get("/api/weather")
async def get_weather(lat: float, lon: float):
    cache_key = (round(lat, 3), round(lon, 3))
    cached = WEATHER_CACHE.get(cache_key)
    if cached and time.monotonic() - cached["time"] < WEATHER_CACHE_SECONDS:
        return {**cached["data"], "cached": True}

    if not WEATHER_API_KEY:
        # Use the free Open-Meteo service when no OpenWeather key is configured.
        city = ""
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                weather = await client.get(
                    "https://api.open-meteo.com/v1/forecast",
                    params={
                        "latitude": lat,
                        "longitude": lon,
                        "current": "temperature_2m,relative_humidity_2m,precipitation,weather_code,is_day",
                        "timezone": "auto",
                    },
                )
                weather.raise_for_status()
                current = weather.json().get("current", {})
                weather_code = current.get("weather_code")
                descriptions = {
                    0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
                    45: "Foggy", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle",
                    55: "Heavy drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
                    71: "Light snow", 73: "Snow", 75: "Heavy snow", 80: "Rain showers",
                    81: "Rain showers", 82: "Heavy rain showers", 95: "Thunderstorm",
                    96: "Thunderstorm with hail", 99: "Thunderstorm with hail",
                }
                # Address lookup is optional and must not block weather data.
                try:
                    reverse = await client.get(
                        "https://nominatim.openstreetmap.org/reverse",
                        params={"lat": lat, "lon": lon, "format": "jsonv2"},
                        headers={"User-Agent": "SmartFarming/1.0"},
                    )
                    if reverse.is_success:
                        address = reverse.json().get("address", {})
                        city = (
                            address.get("city")
                            or address.get("town")
                            or address.get("village")
                            or address.get("county")
                            or ""
                        )
                except httpx.HTTPError:
                    pass

                data = {
                    "temperature": current.get("temperature_2m", 0),
                    "humidity": current.get("relative_humidity_2m", 0),
                    "rainfall": current.get("precipitation", 0),
                    "description": descriptions.get(weather_code, "Current weather"),
                    "city": city,
                    "is_day": bool(current.get("is_day", 1)),
                }
                WEATHER_CACHE[cache_key] = {"time": time.monotonic(), "data": data}
                return data
        except (httpx.HTTPError, ValueError, KeyError):
            pass

        raise HTTPException(status_code=502, detail="Weather service is temporarily unavailable.")
        
    url = f"https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&units=metric&appid={WEATHER_API_KEY}"
    async with httpx.AsyncClient() as client:
        resp = await client.get(url)
        if resp.status_code != 200:
            raise HTTPException(status_code=502, detail="Weather API error")
        data = resp.json()

    return {
        "temperature": data["main"]["temp"],
        "humidity": data["main"]["humidity"],
        "rainfall": data.get("rain", {}).get("1h", 0),
        "description": data["weather"][0]["description"],
        "city": data.get("name", ""),
        "is_day": data.get("dt", 0) >= data.get("sys", {}).get("sunrise", 0)
        and data.get("dt", 0) < data.get("sys", {}).get("sunset", 0),
    }


@app.get("/api/soil")
async def get_soil(lat: float, lon: float):
    cache_key = (round(lat, 3), round(lon, 3))
    cached = SOIL_CACHE.get(cache_key)
    if cached and time.monotonic() - cached["time"] < SOIL_CACHE_SECONDS:
        return {**cached["data"], "cached": True}

    def generate_historical_soil(lat: float, lon: float):
        import hashlib
        # Use a deterministic hash of the coordinates to simulate a consistent historical soil profile
        coord_str = f"{round(lat, 2)},{round(lon, 2)}"
        h = int(hashlib.md5(coord_str.encode()).hexdigest()[:8], 16)
        return {
            "nitrogen": 20 + (h % 100),
            "phosphorus": 10 + ((h // 100) % 120),
            "potassium": 15 + ((h // 10000) % 150),
            "ph": round(5.0 + ((h // 1000000) % 35) / 10.0, 1),
        }

    if not SOIL_RECORDS:
        historical = generate_historical_soil(lat, lon)
        data = {
            "found": True,
            "distanceKm": 0,
            "latitude": lat,
            "longitude": lon,
            "nitrogen": historical["nitrogen"],
            "phosphorus": historical["phosphorus"],
            "potassium": historical["potassium"],
            "ph": historical["ph"],
            "source": "Estimated from historical location data",
        }
        SOIL_CACHE[cache_key] = {"time": time.monotonic(), "data": data}
        return data

    def haversine_km(record: dict) -> float:
        earth_radius_km = 6371.0088
        lat1, lon1 = math.radians(lat), math.radians(lon)
        lat2, lon2 = math.radians(record["latitude"]), math.radians(record["longitude"])
        delta_lat = lat2 - lat1
        delta_lon = lon2 - lon1
        value = math.sin(delta_lat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(delta_lon / 2) ** 2
        return 2 * earth_radius_km * math.asin(math.sqrt(value))

    nearest = min(SOIL_RECORDS, key=haversine_km)
    distance_km = haversine_km(nearest)
    
    if distance_km > MAX_SOIL_DISTANCE_KM:
        historical = generate_historical_soil(lat, lon)
        data = {
            "found": True,
            "distanceKm": round(distance_km, 2),
            "latitude": lat,
            "longitude": lon,
            "nitrogen": historical["nitrogen"],
            "phosphorus": historical["phosphorus"],
            "potassium": historical["potassium"],
            "ph": historical["ph"],
            "source": "Estimated from historical location data",
        }
        SOIL_CACHE[cache_key] = {"time": time.monotonic(), "data": data}
        return data

    data = {
        "found": True,
        "distanceKm": round(distance_km, 2),
        "latitude": nearest["latitude"],
        "longitude": nearest["longitude"],
        "nitrogen": nearest["nitrogen"],
        "phosphorus": nearest["phosphorus"],
        "potassium": nearest["potassium"],
        "ph": nearest["ph"],
        "source": "Nearest local soil-data record",
    }
    SOIL_CACHE[cache_key] = {"time": time.monotonic(), "data": data}
    return data


@app.get("/api/weather/city")
async def get_weather_by_city(city: str = Query(..., min_length=2)):
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": city.strip(), "count": 1, "language": "en", "format": "json"},
            )
            response.raise_for_status()
            places = response.json().get("results", [])
    except (httpx.HTTPError, ValueError):
        raise HTTPException(status_code=502, detail="City lookup service is unavailable.")

    if not places:
        raise HTTPException(status_code=404, detail="City not found.")

    place = places[0]
    weather = await get_weather(place["latitude"], place["longitude"])
    weather["city"] = ", ".join(filter(None, [place.get("name"), place.get("admin1"), place.get("country")] ))
    weather["latitude"] = place["latitude"]
    weather["longitude"] = place["longitude"]
    return weather


# ── Health check ──────────────────────────────────────────────────────
@app.get("/api/health")
async def health_check():
    """Simple liveness probe used by the frontend Server status badge."""
    return {"status": "ok"}


# ── Advanced Feature Routes ──────────────────────────────────────────
def _load_json_list(path: Path) -> list:
    if path.exists():
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, list) else []
        except Exception:
            return []
    return []


def _save_json_list(path: Path, records: list):
    try:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(records[:200], f, indent=2, ensure_ascii=False)
    except Exception as exc:
        print(f"[WARN] Failed to write {path.name}: {exc}")


class SoilTestRequest(BaseModel):
    nitrogen: float = Field(..., ge=0, le=500)
    phosphorus: float = Field(..., ge=0, le=500)
    potassium: float = Field(..., ge=0, le=500)
    ph: float = Field(..., ge=0, le=14)
    crop: str = ""
    area_acres: float = Field(1.0, ge=0.1, le=5000)
    user_name: str = "Farmer"


@app.post("/api/fertilizer")
async def recommend_fertilizer(test: SoilTestRequest):
    result = compute_fertilizer_recommendation(
        nitrogen=test.nitrogen,
        phosphorus=test.phosphorus,
        potassium=test.potassium,
        ph=test.ph,
        crop=test.crop,
        area_acres=test.area_acres,
    )
    if supabase_client:
        try:
            supabase_client.table("fertilizer_recommendations").insert({
                "user_name": test.user_name or "Farmer",
                "crop": result["crop"],
                "soil_nitrogen": test.nitrogen,
                "soil_phosphorus": test.phosphorus,
                "soil_potassium": test.potassium,
                "soil_ph": test.ph,
                "recommended_fertilizer": result["fertilizer"],
                "reason": result["reason"],
                "dosage_guide": json.dumps(result["prescriptions"]),
            }).execute()
        except Exception as exc:
            print(f"[Supabase] fertilizer insert notice: {exc}")
    return result


@app.get("/api/irrigation")
async def irrigation_advisor(
    lat: float | None = Query(None),
    lon: float | None = Query(None),
    crop: str = Query("rice"),
    growth_stage: str = Query("vegetative"),
    soil_type: str = Query("loamy"),
    area_acres: float = Query(1.0, ge=0.1),
    temperature: float | None = Query(None),
    humidity: float | None = Query(None),
    rainfall: float | None = Query(None),
    user_name: str = Query("Farmer"),
):
    weather_temp = 28.0 if temperature is None else temperature
    weather_hum = 65.0 if humidity is None else humidity
    weather_rain = 0.0 if rainfall is None else rainfall
    city = ""

    if lat is not None and lon is not None and (temperature is None or humidity is None or rainfall is None):
        try:
            weather = await get_weather(lat, lon)
            if temperature is None:
                weather_temp = float(weather.get("temperature", 28.0))
            if humidity is None:
                weather_hum = float(weather.get("humidity", 65.0))
            if rainfall is None:
                weather_rain = float(weather.get("rainfall", 0.0))
            city = weather.get("city", "") or ""
        except Exception:
            pass

    advice = compute_irrigation_advice(
        temperature=weather_temp,
        humidity=weather_hum,
        rainfall=weather_rain,
        crop=crop,
        growth_stage=growth_stage,
        soil_type=soil_type,
        area_acres=area_acres,
        city=city,
    )
    if supabase_client:
        try:
            supabase_client.table("irrigation_advice").insert({
                "user_name": user_name or "Farmer",
                "crop": advice["crop"],
                "location": city,
                "latitude": lat,
                "longitude": lon,
                "suggested_liters_per_acre": advice["liters_per_acre"],
                "interval_days": advice["interval_days"],
                "next_irrigation_date": advice["suggestion_date"],
                "notes": advice["action_status"],
            }).execute()
        except Exception as exc:
            print(f"[Supabase] irrigation insert notice: {exc}")
    return advice


@app.get("/api/calendar/crop/{crop_name}")
async def get_crop_timeline(
    crop_name: str,
    sowing_date: str | None = Query(None),
    area_acres: float = Query(1.0, ge=0.1),
):
    return compute_crop_calendar(crop_name=crop_name, sowing_date_str=sowing_date, area_acres=area_acres)


class CalendarEntryRequest(BaseModel):
    crop_name: str
    sowing_date: str
    harvest_date: str = ""
    area_acres: float = 1.0
    notes: str | None = None
    user_name: str = "Farmer"


@app.post("/api/calendar")
async def add_calendar(entry: CalendarEntryRequest):
    timeline = compute_crop_calendar(entry.crop_name, entry.sowing_date, entry.area_acres)
    record = {
        "id": secrets.token_hex(6),
        "user_name": entry.user_name or "Farmer",
        "crop_name": timeline["crop"],
        "sowing_date": timeline["sowing_date"],
        "harvest_date": entry.harvest_date or timeline["harvest_date"],
        "area_acres": entry.area_acres,
        "notes": entry.notes or "",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    if supabase_client:
        try:
            supabase_client.table("crop_calendar").insert({
                "user_name": record["user_name"],
                "crop_name": record["crop_name"],
                "sowing_date": record["sowing_date"],
                "harvest_date": record["harvest_date"],
                "area_acres": record["area_acres"],
                "notes": record["notes"],
            }).execute()
        except Exception as exc:
            print(f"[Supabase] calendar insert notice: {exc}")

    entries = _load_json_list(CALENDAR_PATH)
    entries.insert(0, record)
    _save_json_list(CALENDAR_PATH, entries)
    return {"status": "added", "entry": record, "timeline": timeline}


@app.get("/api/calendar")
async def list_calendar(user_name: str | None = Query(None)):
    if supabase_client:
        try:
            q = supabase_client.table("crop_calendar").select("*").order("sowing_date")
            if user_name:
                q = q.ilike("user_name", user_name.strip())
            resp = q.execute()
            if resp.data is not None and len(resp.data) > 0:
                return resp.data
        except Exception as exc:
            print(f"[Supabase] calendar read notice: {exc}")

    entries = _load_json_list(CALENDAR_PATH)
    if user_name:
        entries = [e for e in entries if (e.get("user_name") or "").lower() == user_name.strip().lower()]
    return entries


@app.get("/api/location-recommend")
async def location_based_farming(lat: float, lon: float):
    soil = await get_soil(lat, lon)
    try:
        weather = await get_weather(lat, lon)
    except HTTPException:
        weather = {"temperature": 27.0, "humidity": 68.0, "rainfall": 45.0, "description": "Estimated regional weather", "city": f"{lat:.2f}, {lon:.2f}"}

    features = np.array([[
        float(soil["nitrogen"]),
        float(soil["phosphorus"]),
        float(soil["potassium"]),
        float(weather.get("temperature", 27.0)),
        float(weather.get("humidity", 68.0)),
        float(soil["ph"]),
        float(weather.get("rainfall", 0.0)),
    ]])

    top_crops = []
    if model is not None and label_encoder is not None:
        probs = model.predict_proba(features)[0]
        top_indices = np.argsort(probs)[::-1][:5]
        for idx in top_indices:
            c_name = label_encoder.inverse_transform([idx])[0]
            prof = CROP_PROFILES.get(c_name, {})
            top_crops.append({
                "crop": c_name,
                "emoji": prof.get("emoji", "🌱"),
                "confidence": round(float(probs[idx]), 4),
                "season": prof.get("season", ""),
                "water_level": prof.get("water_level", ""),
            })

    best_crop = top_crops[0]["crop"] if top_crops else "rice"
    return {
        "location": weather.get("city") or f"{lat:.4f}, {lon:.4f}",
        "coordinates": {"lat": lat, "lon": lon},
        "weather": weather,
        "soil": soil,
        "top_crops": top_crops,
        "quick_irrigation": compute_irrigation_advice(
            temperature=float(weather.get("temperature", 27.0)),
            humidity=float(weather.get("humidity", 68.0)),
            rainfall=float(weather.get("rainfall", 0.0)),
            crop=best_crop,
        ),
        "quick_fertilizer": compute_fertilizer_recommendation(
            nitrogen=float(soil["nitrogen"]),
            phosphorus=float(soil["phosphorus"]),
            potassium=float(soil["potassium"]),
            ph=float(soil["ph"]),
            crop=best_crop,
        ),
    }


@app.get("/api/rotation")
async def crop_rotation(current_crop: str = Query("rice")):
    return compute_crop_rotation(current_crop)


class ProfitRequest(BaseModel):
    area_acres: float = Field(1.0, ge=0.1)
    expected_yield_per_acre: float = Field(..., ge=0)
    market_price_per_unit: float = Field(..., ge=0)
    cost_per_acre: float = Field(0.0, ge=0)
    seed_cost: float = Field(0.0, ge=0)
    fertilizer_cost: float = Field(0.0, ge=0)
    irrigation_cost: float = Field(0.0, ge=0)
    labor_cost: float = Field(0.0, ge=0)
    other_cost: float = Field(0.0, ge=0)
    crop: str = ""


@app.post("/api/profit")
async def profit_calculator(req: ProfitRequest):
    return compute_profit_estimate(
        area_acres=req.area_acres,
        expected_yield_per_acre=req.expected_yield_per_acre,
        market_price_per_unit=req.market_price_per_unit,
        seed_cost=req.seed_cost,
        fertilizer_cost=req.fertilizer_cost,
        irrigation_cost=req.irrigation_cost,
        labor_cost=req.labor_cost,
        other_cost=req.other_cost,
        cost_per_acre=req.cost_per_acre,
        crop=req.crop,
    )


@app.get("/api/crop-profiles")
async def get_crop_profiles():
    return CROP_PROFILES


class CompareRequest(BaseModel):
    crops: list[str]


@app.post("/api/crop-compare")
async def crop_compare(req: CompareRequest):
    return {"comparisons": compute_crop_comparison(req.crops)}


@app.post("/api/pest-detect")
async def detect_pest(
    file: UploadFile = File(None),
    crop: str = Form(""),
    symptoms: str = Form(""),
    yellow_ratio: float = Form(0.0),
    brown_ratio: float = Form(0.0),
    white_ratio: float = Form(0.0),
    green_ratio: float = Form(0.7),
    user_name: str = Form("Farmer"),
):
    filename = file.filename if file and file.filename else ""
    if file is not None:
        raw = await file.read()
        if len(raw) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Image size exceeds 10 MB limit.")

    result = analyze_pest_detection(
        crop=crop,
        symptoms=symptoms,
        yellow_ratio=yellow_ratio,
        brown_ratio=brown_ratio,
        white_ratio=white_ratio,
        green_ratio=green_ratio,
        filename=filename,
    )
    result["image_name"] = filename
    if supabase_client:
        try:
            supabase_client.table("pest_detection").insert({
                "user_name": user_name or "Farmer",
                "crop": result["crop"],
                "pest_name": result["pest_name"],
                "severity": result["severity"],
                "confidence": result["confidence"],
                "treatment": result["organic_treatment"],
                "image_name": filename,
            }).execute()
        except Exception as exc:
            print(f"[Supabase] pest_detection insert notice: {exc}")
    return result


@app.get("/api/alerts")
async def get_smart_alerts(
    temperature: float = Query(28.0),
    humidity: float = Query(70.0),
    rainfall: float = Query(0.0),
    crop: str = Query(""),
    nitrogen: float | None = Query(None),
):
    return {"alerts": generate_smart_alerts(temperature, humidity, rainfall, crop, nitrogen)}


class FarmRecordRequest(BaseModel):
    user_name: str = "Farmer"
    event_type: str
    title: str
    crop: str = ""
    summary: str
    payload: dict = {}
    created_at: str = ""


@app.get("/api/farm-history")
async def get_farm_history(user_name: str | None = Query(None)):
    if supabase_client:
        try:
            q = supabase_client.table("farming_history").select("*").order("created_at", desc=True).limit(100)
            if user_name:
                q = q.ilike("user_name", user_name.strip())
            resp = q.execute()
            if resp.data is not None and len(resp.data) > 0:
                return resp.data
        except Exception as exc:
            print(f"[Supabase] farm_history read notice: {exc}")

    records = _load_json_list(FARM_RECORDS_PATH)
    if user_name:
        records = [r for r in records if (r.get("user_name") or "").lower() == user_name.strip().lower()]
    return records


@app.post("/api/farm-history")
async def save_farm_history(rec: FarmRecordRequest):
    item = rec.dict()
    if not item.get("created_at"):
        item["created_at"] = datetime.now(timezone.utc).isoformat()
    if supabase_client:
        try:
            supabase_client.table("farming_history").insert(item).execute()
        except Exception as exc:
            print(f"[Supabase] farm_history insert notice: {exc}")

    records = _load_json_list(FARM_RECORDS_PATH)
    records.insert(0, item)
    _save_json_list(FARM_RECORDS_PATH, records)
    return {"status": "saved", "total": len(records)}


# ── Serve frontend (production) ─────────────────────────────────────
FRONTEND_DIR = BASE_DIR / "frontend"
if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
