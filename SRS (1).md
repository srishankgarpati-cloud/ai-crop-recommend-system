# Software Requirements Specification (SRS)

## AI Crop Recommendation System

**Version:** 1.0
**Prepared for:** 5th-Semester PBL (AI/ML) Project
**Document Type:** Software Requirements Specification (based on IEEE 830 structure)

---

## 1. Introduction

### 1.1 Purpose
This document specifies the software requirements for the **AI Crop Recommendation System**, a web-based application that uses a Machine Learning classification model to recommend the most suitable crop for a farmer based on soil nutrient levels and environmental conditions. It is intended to guide the design, development, testing, and evaluation of the system, and to serve as a reference during the project viva/demonstration.

### 1.2 Scope
The system allows a user (farmer, student, or evaluator) to input soil and climate parameters — Nitrogen (N), Phosphorus (P), Potassium (K), Temperature, Humidity, Soil pH, and Rainfall — either manually or (in a future phase) via connected sensors. The system processes these inputs through a trained ML classification model and returns:

- The recommended crop
- The prediction confidence/probability
- Basic information about the recommended crop

The system consists of:
- A **dataset preparation and ML training pipeline** (Python)
- A **backend REST API** (Flask/FastAPI) that serves predictions
- A **frontend web interface** (HTML/CSS/JS) for user interaction
- A **SQLite database** for storing prediction history
- An **extensible architecture** for future IoT sensor integration (ESP32/Arduino)

Out of scope for the initial version: real-time sensor hardware integration, cloud deployment, multi-user authentication, and mobile native apps.

### 1.3 Intended Audience
- Project developer(s) / students
- Project guide / evaluator
- Future contributors extending the system (e.g., adding sensor support)

### 1.4 Definitions, Acronyms, and Abbreviations

| Term | Description |
|------|--------------|
| ML | Machine Learning |
| N, P, K | Nitrogen, Phosphorus, Potassium (soil nutrients) |
| pH | Measure of soil acidity/alkalinity |
| API | Application Programming Interface |
| SRS | Software Requirements Specification |
| PBL | Project-Based Learning |
| DHT Sensor | Digital Humidity and Temperature sensor |
| NPK Sensor | Sensor measuring Nitrogen, Phosphorus, Potassium levels |
| ESP32/Arduino | Microcontroller boards used for IoT sensor integration |
| .pkl | Serialized (pickled) trained ML model file |

### 1.5 References
- Crop Recommendation Dataset (Kaggle-style N-P-K/climate dataset)
- scikit-learn / XGBoost documentation
- Flask / FastAPI documentation
- IEEE 830 SRS standard (structural reference)

### 1.6 Overview
Section 2 describes the overall product context, user classes, and constraints. Section 3 lists detailed functional and non-functional requirements. Section 4 covers external interface requirements. Section 5 describes the system architecture and data flow. Section 6 lists future enhancements.

---

## 2. Overall Description

### 2.1 Product Perspective
The AI Crop Recommendation System is a standalone, self-contained web application built for academic demonstration. It is not part of a larger existing system but is designed with modular components (dataset → model → API → UI → database) so that it can later be extended with real sensor hardware and a different database backend (Firebase/MongoDB) without major redesign.

### 2.2 Product Functions
At a high level, the system performs the following functions:

1. Accepts 7 numeric input parameters (N, P, K, Temperature, Humidity, pH, Rainfall) via a web form.
2. Validates inputs for type, range, and completeness.
3. Sends validated inputs to the backend `/predict` API.
4. Loads a pre-trained ML classification model and predicts the most suitable crop.
5. Returns the predicted crop along with a confidence/probability score.
6. Displays the result with a description of the crop and the reasoning behind the recommendation.
7. Stores each prediction request (inputs, result, confidence, timestamp) in a SQLite database.
8. Displays prediction history and basic model accuracy/dashboard statistics.
9. Provides an architecture that can later accept live data from soil/climate sensors instead of manual input.

### 2.3 User Classes and Characteristics

| User Class | Description | Technical Expertise |
|------------|--------------|----------------------|
| Farmer / End User | Enters soil and climate values to get a crop recommendation | Low — needs a simple, guided UI |
| Evaluator / Guide | Reviews the system during viva, checks accuracy and design | Moderate to High |
| Developer / Student | Maintains, trains, and extends the model and codebase | High |

### 2.4 Operating Environment
- **Backend:** Python 3.x, Flask or FastAPI, running on any OS (Windows/Linux/macOS)
- **Frontend:** Any modern web browser (Chrome, Firefox, Edge) — desktop and mobile
- **Database:** SQLite (file-based, no separate server required)
- **ML Libraries:** scikit-learn, pandas, numpy, joblib/pickle (optionally XGBoost)
- **Future Hardware (optional):** ESP32/Arduino boards with NPK, DHT, pH, soil moisture, and rain sensors

### 2.5 Design and Implementation Constraints
- Must use a supervised classification algorithm (Random Forest, Decision Tree, or XGBoost).
- Predictions must always originate from the trained model — no hard-coded crop outputs.
- Code must be simple, well-commented, and beginner-friendly, suitable for a 5th-semester PBL viva.
- Database schema must remain simple enough to be migrated later to Firebase/MongoDB.
- The frontend must be responsive across desktop and mobile screen sizes.

### 2.6 Assumptions and Dependencies
- A labeled crop recommendation dataset (with N, P, K, temperature, humidity, pH, rainfall, and crop label columns) is available for training.
- The system initially relies on manual data entry; sensor hardware is not required for the core deliverable.
- Users have basic knowledge of their soil/environmental readings when entering data manually.
- Internet access is not required for local operation (model runs locally).

---

## 3. System Requirements

### 3.1 Functional Requirements

**FR-1: Data Input**
- FR-1.1: The system shall allow users to manually enter values for Nitrogen, Phosphorus, Potassium, Temperature, Humidity, pH, and Rainfall.
- FR-1.2: The system shall validate that all fields are numeric and non-empty before submission.
- FR-1.3: The system shall enforce realistic min/max ranges for each parameter (e.g., pH between 0–14) and reject out-of-range values with a clear error message.
- FR-1.4: The system architecture shall support future replacement of manual input with automated sensor input (ESP32/Arduino) without changing the prediction logic.

**FR-2: Model Training**
- FR-2.1: The system shall load and clean the crop recommendation dataset (handle missing values, remove duplicates/inconsistent rows).
- FR-2.2: The system shall split the dataset into training and testing sets (e.g., 80/20).
- FR-2.3: The system shall train a classification model (Random Forest, Decision Tree, or XGBoost) on the training set.
- FR-2.4: The system shall evaluate and record the model's accuracy on the test set.
- FR-2.5: The system shall save the trained model as a serialized file (`crop_model.pkl`) for reuse without retraining.

**FR-3: Prediction**
- FR-3.1: The system shall expose a `POST /predict` API endpoint accepting the 7 input parameters as JSON.
- FR-3.2: The system shall load the trained model and return the predicted crop and confidence percentage as JSON.
- FR-3.3: The system shall reject and return an error response for malformed, missing, or invalid input data.
- FR-3.4: The system shall provide a short textual explanation/basic information describing why the predicted crop suits the given conditions.

**FR-4: Result Display**
- FR-4.1: The system shall display the recommended crop with an icon/label (e.g., "Recommended Crop: Rice 🌾").
- FR-4.2: The system shall display the prediction confidence as a percentage.
- FR-4.3: The system shall display the original input values alongside the result for reference.
- FR-4.4: The system shall display basic information about the recommended crop (e.g., growing conditions, uses).

**FR-5: History and Storage**
- FR-5.1: The system shall store each prediction (inputs, predicted crop, confidence, timestamp) in a SQLite database.
- FR-5.2: The system shall provide a way to view past prediction history (e.g., a history/dashboard page or endpoint).

**FR-6: Dashboard**
- FR-6.1: The system shall display the trained model's overall accuracy.
- FR-6.2: The system shall present basic statistics/charts (e.g., most recommended crops, prediction trends) using a charting library.

**FR-7: Error Handling**
- FR-7.1: The system shall display clear, user-friendly error messages for invalid inputs, server errors, or failed predictions.
- FR-7.2: The backend shall return appropriate HTTP status codes (e.g., 400 for bad input, 500 for server errors).

### 3.2 Non-Functional Requirements

**NFR-1: Usability**
- The interface shall be simple, intuitive, and require no technical training to use.
- Input forms shall include labels, units, and placeholder/example values.

**NFR-2: Performance**
- A prediction request shall return a result within 2 seconds under normal local operation.

**NFR-3: Reliability**
- The system shall handle invalid or missing input gracefully without crashing.
- The trained model file shall load once at server startup to avoid repeated load overhead.

**NFR-4: Portability**
- The system shall run on Windows, macOS, and Linux with only Python and listed dependencies installed.

**NFR-5: Maintainability**
- Code shall be modular (separate files for training, API, database, and UI) and commented for clarity.

**NFR-6: Scalability/Extensibility**
- The architecture shall allow the SQLite database to be swapped for Firebase/MongoDB with minimal changes.
- The architecture shall allow manual input to be replaced by live sensor data streams.

**NFR-7: Responsiveness (UI)**
- The web interface shall render correctly and remain usable on both desktop and mobile screen sizes.

**NFR-8: Security (Basic)**
- All inputs shall be validated/sanitized on both frontend and backend to prevent invalid data from reaching the model or database.

---

## 4. External Interface Requirements

### 4.1 User Interfaces
- **Home Page:** Project title, short description, "Get Crop Recommendation" button.
- **Prediction Page:** Input form for the 7 parameters, "Predict Crop" button, result card showing crop, confidence, input summary, and explanation.
- **Dashboard/History Page:** Model accuracy, charts, and list of past predictions.

### 4.2 Hardware Interfaces (Future Phase)
- Optional ESP32/Arduino microcontroller connected via Wi-Fi/serial, sending sensor readings (soil moisture, soil temperature, pH, NPK, DHT humidity/temperature, rain) to the backend API in place of manual form input.

### 4.3 Software Interfaces
- **Backend Framework:** Flask or FastAPI (Python)
- **ML Libraries:** scikit-learn / XGBoost, pandas, numpy, joblib
- **Database:** SQLite via Python's `sqlite3` module
- **Frontend:** HTML5, CSS3, JavaScript (optionally a charting library such as Chart.js)

### 4.4 Communication Interfaces
- REST API over HTTP, using JSON as the data exchange format between frontend and backend.

**Example Request (`POST /predict`):**
```json
{
  "nitrogen": 90,
  "phosphorus": 42,
  "potassium": 43,
  "temperature": 25,
  "humidity": 80,
  "ph": 6.5,
  "rainfall": 200
}
```

**Example Response:**
```json
{
  "crop": "rice",
  "confidence": 94.5
}
```

---

## 5. System Architecture (Overview)

```
User (Browser)
      │
      ▼
Frontend (HTML/CSS/JS)
      │  JSON over HTTP
      ▼
Backend API (Flask/FastAPI)
      │
      ├──► Input Validation
      ├──► Trained ML Model (crop_model.pkl) ──► Prediction + Confidence
      └──► SQLite Database ──► Store input, result, timestamp
      │
      ▼
Response (crop, confidence, explanation) → Frontend → Result Card
```

**Project Structure:**
```text
AI-Crop-Recommendation/
│
├── dataset/
│   └── crop_recommendation.csv
├── model/
│   └── crop_model.pkl
├── backend/
│   ├── app.py
│   ├── train_model.py
│   └── database.py
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
├── requirements.txt
└── README.md
```

---

## 6. Future Enhancements
- Integration of live sensor data (ESP32/Arduino) replacing manual entry.
- Migration from SQLite to Firebase/MongoDB for multi-device/cloud storage.
- User authentication for personalized history.
- Multi-language support for regional farmers.
- Weather API integration for real-time climate data instead of manual rainfall/temperature entry.

---

## 7. Appendix

### 7.1 PBL Feature Checklist
| # | Feature | Status Target |
|---|---------|----------------|
| 1 | Crop recommendation | Core |
| 2 | Prediction confidence | Core |
| 3 | Prediction history | Core |
| 4 | Soil/environment input analysis | Core |
| 5 | Recommended crop information | Core |
| 6 | Simple dashboard | Core |
| 7 | ML model accuracy display | Core |
| 8 | Sensor integration-ready architecture | Design-only (future) |
| 9 | Database storage | Core |
| 10 | Responsive web design | Core |

### 7.2 Acceptance Criteria (Summary)
- The trained model achieves and displays a measurable accuracy score on the test set.
- Given valid inputs, the system returns a crop recommendation with a confidence percentage within 2 seconds.
- Invalid inputs are rejected with a clear, specific error message.
- All predictions are persisted and retrievable from the SQLite database.
- The web UI renders correctly on both a desktop browser and a mobile-width viewport.

### 7.3 Reference Weather Data — Davangere, Karnataka

This reference climate data (long-term monthly averages, based on 1991–2021 records) is provided to help set realistic input ranges, validation bounds, and default/placeholder values for the Temperature, Humidity, and Rainfall fields, and to sanity-check predictions against the actual local growing season.

**Annual Summary**
- Average yearly temperature: **25.1°C**
- Average annual rainfall: **~816 mm**
- Climate type: Tropical (Köppen: **Aw**) — dry winters, wet monsoon summers
- Driest month: January (2 mm) · Wettest month: July (164 mm)
- Hottest month: April (29.0°C avg) · Coolest month: August (23.3°C avg)
- Most humid: August (~83%) · Least humid: February (~38%)
- Monsoon/growing season: June–October

**Monthly Climate Averages**

| Month | Avg Temp (°C) | Min/Max Temp (°C) | Rainfall (mm) | Humidity (%) | Rainy Days |
|---|---|---|---|---|---|
| January | 24.0 | 17.6 / 30.5 | 2 | 43 | 1 |
| February | 26.0 | 19.1 / 32.8 | 2 | 38 | 0 |
| March | 28.2 | 21.2 / 35.2 | 8 | 38 | 1 |
| April | 29.0 | 23.0 / 35.8 | 26 | 51 | 4 |
| May | 27.8 | 23.2 / 34.2 | 63 | 62 | 8 |
| June | 24.6 | 22.2 / 28.6 | 139 | 79 | 16 |
| July | 23.5 | 21.6 / 26.7 | 164 | 83 | 20 |
| August | 23.3 | 21.3 / 26.7 | 137 | 83 | 18 |
| September | 23.8 | 21.0 / 27.8 | 112 | 80 | 14 |
| October | 24.1 | 20.4 / 28.6 | 120 | 75 | 11 |
| November | 23.9 | 19.0 / 29.0 | 37 | 61 | 4 |
| December | 23.4 | 17.7 / 29.5 | 6 | 50 | 2 |

**Suggested Input Validation Ranges (derived from this data, with margin)**
- Temperature: 15°C – 38°C
- Humidity: 30% – 90%
- Rainfall (monthly): 0 mm – 200 mm

*Source: Long-term climate normals (1991–2021) aggregated from public climate data providers. Precise year-by-year (2021–2025) official district rainfall figures are maintained by IMD/Indiastat under subscription access and are not reproduced here; the monthly normals above are the recommended basis for setting realistic input bounds in this project.*
