"""
Train a Random Forest classifier on the crop recommendation dataset.

Usage:
    python model/train.py

Outputs:
    model/crop_model.pkl          — trained RandomForestClassifier
    model/label_encoder.pkl       — fitted LabelEncoder
    model/model_metadata.json     — accuracy, class report, feature importance
"""

import json
import os
import pickle
import sys

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split

# Allow imports from project root
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from model.preprocess import encode_labels, load_and_clean

# ── Paths ────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(__file__)
DATASET_PATH = os.path.join(BASE_DIR, "..", "dataset", "crops_dataset.csv")
MODEL_PATH = os.path.join(BASE_DIR, "crop_model.pkl")
ENCODER_PATH = os.path.join(BASE_DIR, "label_encoder.pkl")
METADATA_PATH = os.path.join(BASE_DIR, "model_metadata.json")

# ── Hyper-parameters ────────────────────────────────────────────────
RANDOM_STATE = 42
TEST_SIZE = 0.2
N_ESTIMATORS = 150
MAX_DEPTH = None  # let the trees grow fully


def train():
    """Full training pipeline."""
    print("[1/4] Loading dataset ...")
    df = load_and_clean(DATASET_PATH)
    print(f"   Rows: {len(df)}  |  Crops: {df['label'].nunique()}")

    X, y, le = encode_labels(df)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=TEST_SIZE, random_state=RANDOM_STATE, stratify=y
    )
    print(f"   Train: {len(X_train)}  |  Test: {len(X_test)}")

    print("[2/4] Training Random Forest ...")
    clf = RandomForestClassifier(
        n_estimators=N_ESTIMATORS,
        max_depth=MAX_DEPTH,
        random_state=RANDOM_STATE,
        n_jobs=-1,
    )
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    print(f"[3/4] Test Accuracy: {accuracy * 100:.2f}%")

    report = classification_report(y_test, y_pred, target_names=le.classes_, output_dict=True)

    # Feature importance
    feature_names = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
    importances = dict(zip(feature_names, [round(float(v), 4) for v in clf.feature_importances_]))

    # ── Save artefacts ──────────────────────────────────────────────
    with open(MODEL_PATH, "wb") as f:
        pickle.dump(clf, f)
    print(f"  -> Model saved: {MODEL_PATH}")

    with open(ENCODER_PATH, "wb") as f:
        pickle.dump(le, f)
    print(f"  -> Encoder saved: {ENCODER_PATH}")

    metadata = {
        "accuracy": round(accuracy, 4),
        "n_estimators": N_ESTIMATORS,
        "max_depth": MAX_DEPTH,
        "test_size": TEST_SIZE,
        "n_classes": len(le.classes_),
        "classes": list(le.classes_),
        "feature_importances": importances,
        "classification_report": {
            k: v for k, v in report.items() if k not in ("accuracy",)
        },
    }
    with open(METADATA_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    print(f"  -> Metadata saved: {METADATA_PATH}")

    print("\n[4/4] Training complete!")


if __name__ == "__main__":
    train()
