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

import numpy as np
from fastapi import FastAPI, HTTPException, Query, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

# ── Paths ────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "model" / "crop_model.pkl"
ENCODER_PATH = BASE_DIR / "model" / "label_encoder.pkl"
METADATA_PATH = BASE_DIR / "model" / "model_metadata.json"
HISTORY_PATH = BASE_DIR / "backend" / "history.json"
USERS_PATH = BASE_DIR / "backend" / "users.json"
SOIL_DATA_PATH = BASE_DIR / "data" / "soil_data.csv"
MAX_SOIL_DISTANCE_KM = float(os.environ.get("MAX_SOIL_DISTANCE_KM", "50"))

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
        with open(USERS_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    return []


def _save_users(users: list):
    with open(USERS_PATH, "w", encoding="utf-8") as f:
        json.dump(users, f, indent=2, ensure_ascii=False)


# ── Helper: history persistence (JSON file) ─────────────────────────
def _load_history() -> list:
    if HISTORY_PATH.exists():
        with open(HISTORY_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    return []


def _save_history(records: list):
    with open(HISTORY_PATH, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2, ensure_ascii=False)


# ── User Auth Routes ─────────────────────────────────────────────────
@app.post("/api/register", response_model=UserResponse)
async def register(user: UserRegister):
    users = _load_users()
    name_clean = user.name.strip()
    
    # Check duplicate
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
    users.append(new_user)
    _save_users(users)
    return UserResponse(name=name_clean, created_at=created_at)


@app.post("/api/login", response_model=UserResponse)
async def login(credentials: UserLogin):
    users = _load_users()
    name_clean = credentials.name.strip()
    
    matched_user = None
    for u in users:
        if u["name"].lower() == name_clean.lower():
            matched_user = u
            break
            
    if not matched_user:
        raise HTTPException(status_code=401, detail="User not found. Please register first.")
        
    calc_hash, _ = _hash_password(credentials.password, matched_user["salt"])
    if secrets.compare_digest(calc_hash, matched_user["password_hash"]):
        return UserResponse(name=matched_user["name"], created_at=matched_user["created_at"])
    else:
        raise HTTPException(status_code=401, detail="Invalid name or password.")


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
    history = _load_history()
    if user_name:
        history = [r for r in history if r.get("user_name", "").lower() == user_name.strip().lower()]
    return history


@app.post("/api/history")
async def save_history(record: HistoryRecord):
    records = _load_history()
    data = record.dict()
    if not data.get("timestamp"):
        data["timestamp"] = datetime.now(timezone.utc).isoformat()
    records.insert(0, data)  # newest first
    # Keep last 100 records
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

    if not SOIL_RECORDS:
        return {
            "found": False,
            "distanceKm": None,
            "message": "Real soil records must be added to data/soil_data.csv. Please enter soil values manually.",
        }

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
        data = {
            "found": False,
            "distanceKm": round(distance_km, 2),
            "latitude": nearest["latitude"],
            "longitude": nearest["longitude"],
            "message": "No soil-data record found within 50 km of your location.",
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


# ── Serve frontend (production) ─────────────────────────────────────
FRONTEND_DIR = BASE_DIR / "frontend"
if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
