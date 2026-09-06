"""
Preprocessing utilities for crop recommendation dataset.
"""

import pandas as pd
from sklearn.preprocessing import LabelEncoder


def load_and_clean(csv_path: str) -> pd.DataFrame:
    """Load CSV, drop duplicates, handle missing values."""
    df = pd.read_csv(csv_path)

    # Drop exact duplicates
    df.drop_duplicates(inplace=True)

    # Fill numeric missing values with column median
    numeric_cols = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
    for col in numeric_cols:
        if df[col].isnull().any():
            df[col].fillna(df[col].median(), inplace=True)

    # Drop rows where label is missing
    df.dropna(subset=["label"], inplace=True)

    return df


def encode_labels(df: pd.DataFrame):
    """Encode the 'label' column and return (X, y, label_encoder)."""
    le = LabelEncoder()
    df["label_encoded"] = le.fit_transform(df["label"])

    feature_cols = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
    X = df[feature_cols].values
    y = df["label_encoded"].values

    return X, y, le
