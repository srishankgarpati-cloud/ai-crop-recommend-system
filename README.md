# AI Crop Recommendation System

An AI-powered web application that recommends the best crop to grow based on soil nutrients and weather conditions. Built with a **Random Forest** classifier and **FastAPI** backend.

![Python](https://img.shields.io/badge/Python-3.11+-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-green)
![ML](https://img.shields.io/badge/ML-Random%20Forest-orange)
![Status](https://img.shields.io/badge/Status-Complete-brightgreen)

---

## Features

- **AI-Powered Predictions** — Trained Random Forest model with ~90% accuracy across 22 crop types
- **7 Input Parameters** — Nitrogen, Phosphorus, Potassium, pH, Temperature, Humidity, Rainfall
- **Beautiful Dashboard** — Dark agriculture-themed UI with glassmorphism design
- **Crop Information** — Detailed growing requirements for all 22 supported crops
- **Prediction History** — All predictions saved and viewable in a table
- **Model Transparency** — View model accuracy, feature importance, and supported crops
- **Location Weather** — (Optional) Auto-fill weather from your GPS location via OpenWeatherMap
- **Automatic Soil Lookup** — Coordinate-based modeled nitrogen and pH from ISRIC SoilGrids; unavailable phosphorus and potassium remain manual
- **Responsive Design** — Works on desktop and mobile

---

## Project Structure

```
AI CROPS RECOMMEND SYSTEM/
|-- backend/
|   |-- app.py                 # FastAPI server with all endpoints
|-- frontend/
|   |-- index.html             # Single-page application
|   |-- styles.css             # Agriculture-themed dark UI
|   |-- app.js                 # Client-side logic
|-- model/
|   |-- train.py               # ML training pipeline
|   |-- preprocess.py          # Data cleaning utilities
|   |-- crop_model.pkl         # Trained model (generated)
|   |-- label_encoder.pkl      # Label encoder (generated)
|   |-- model_metadata.json    # Accuracy & feature importance (generated)
|-- dataset/
|   |-- generate_dataset.py    # Synthetic dataset generator
|   |-- crops_dataset.csv      # Training data (generated)
|-- requirements.txt           # Python dependencies
|-- .env.example               # Environment variable template
|-- .gitignore
|-- README.md
```

---

## Quick Start

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

### 2. Generate Dataset & Train Model

```bash
python dataset/generate_dataset.py
python model/train.py
```

You should see output like:
```
[1/4] Loading dataset ...
   Rows: 2200  |  Crops: 22
   Train: 1760  |  Test: 440
[2/4] Training Random Forest ...
[3/4] Test Accuracy: 89.77%
  -> Model saved
  -> Encoder saved
  -> Metadata saved
[4/4] Training complete!
```

### 3. Start the Server

```bash
uvicorn backend.app:app --reload --port 8000
```

### 4. Open the App

Open your browser and go to: **http://127.0.0.1:8000**

---

## API Endpoints

| Method | Endpoint          | Description                          |
|--------|-------------------|--------------------------------------|
| POST   | `/api/predict`    | Predict best crop from parameters    |
| GET    | `/api/history`    | Get all prediction history           |
| POST   | `/api/history`    | Save a prediction record             |
| GET    | `/api/model-info` | Get model metadata & accuracy        |
| GET    | `/api/weather`    | Proxy weather data (requires API key)|
| GET    | `/api/soil`       | Modeled soil data for latitude/longitude |
| GET    | `/api/weather/city` | Find weather from a city name |

### Example Prediction Request

```bash
curl -X POST http://127.0.0.1:8000/api/predict \
  -H "Content-Type: application/json" \
  -d '{"N": 90, "P": 42, "K": 43, "temperature": 25, "humidity": 80, "ph": 6.5, "rainfall": 200}'
```

### Example Response

```json
{
  "crop": "rice",
  "confidence": 0.94,
  "all_probabilities": {
    "rice": 0.94,
    "jute": 0.03,
    "coconut": 0.02,
    "banana": 0.01,
    "sugarcane": 0.0
  }
}
```

---

## Automatic Location Data

The recommendation form can request browser GPS permission. It uses the coordinates to retrieve current weather from Open-Meteo and modeled topsoil values from [ISRIC SoilGrids](https://www.isric.org/explore/soilgrids). SoilGrids does not provide the required phosphorus and potassium fields in this integration, so those fields remain editable and must be supplied manually, by CSV, or by a soil test. Modeled nitrogen and pH are labeled as estimated and are not laboratory measurements.

The app also accepts a city name and geocodes it before fetching weather. Precise coordinates are kept in memory for the active page and are not persisted.

## Optional: Weather Auto-Fill

To enable location-based weather auto-fill:

1. Get a free API key from [OpenWeatherMap](https://openweathermap.org/api)
2. Copy `.env.example` to `.env`
3. Set your API key:
   ```
   OPENWEATHER_API_KEY=your_actual_key_here
   ```
4. Restart the server

---

## Supported Crops (22)

Rice, Wheat, Maize, Cotton, Sugarcane, Groundnut, Potato, Tomato, Banana, Mango, Coffee, Coconut, Jute, Lentil, Chickpea, Papaya, Orange, Apple, Grapes, Watermelon, Muskmelon, Kidney Beans

---

## Tech Stack

| Component   | Technology         |
|-------------|-------------------|
| Frontend    | HTML, CSS, JavaScript |
| Backend     | Python, FastAPI    |
| ML Model    | Scikit-learn (Random Forest) |
| Data        | Pandas, NumPy      |
| Storage     | JSON file (local)  |
| Weather API | OpenWeatherMap     |

---

## Demo Flow

1. Open the website
2. Click **"Start Recommendation"**
3. Enter soil & weather values (or use location auto-fill)
4. Click **"Recommend Crop"**
5. View the AI recommendation with confidence score
6. Browse **Crop Information** for all 22 crops
7. Check **History** for past predictions
8. View **Model Info** for accuracy & feature importance

---

## License

This project is created for educational purposes (5th Semester AI/ML PBL).
