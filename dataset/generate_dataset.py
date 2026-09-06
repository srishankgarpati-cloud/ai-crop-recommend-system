"""
Generate a realistic synthetic crop recommendation dataset.

Each crop has agronomically accurate ranges for:
  N, P, K, temperature, humidity, pH, rainfall.

Output: dataset/crops_dataset.csv  (≈2200 rows, 22 crops × 100 samples each)
"""

import csv
import os
import random

# Crop parameter ranges: (min, max) for each feature
# Source: approximate agronomic references
CROPS = {
    "rice":       {"N": (60, 120), "P": (35, 60),  "K": (35, 55),  "temperature": (20, 35), "humidity": (75, 95), "ph": (5.5, 7.0), "rainfall": (150, 300)},
    "wheat":      {"N": (60, 120), "P": (25, 55),  "K": (15, 35),  "temperature": (10, 25), "humidity": (50, 75), "ph": (5.5, 7.5), "rainfall": (50, 120)},
    "maize":      {"N": (60, 120), "P": (35, 60),  "K": (20, 45),  "temperature": (18, 32), "humidity": (55, 80), "ph": (5.5, 7.5), "rainfall": (60, 150)},
    "cotton":     {"N": (80, 140), "P": (40, 65),  "K": (15, 35),  "temperature": (22, 38), "humidity": (40, 70), "ph": (6.0, 8.0), "rainfall": (50, 110)},
    "sugarcane":  {"N": (80, 150), "P": (20, 50),  "K": (25, 55),  "temperature": (20, 35), "humidity": (70, 92), "ph": (5.0, 8.0), "rainfall": (100, 250)},
    "groundnut":  {"N": (10, 40),  "P": (35, 65),  "K": (15, 35),  "temperature": (22, 33), "humidity": (55, 80), "ph": (5.5, 7.5), "rainfall": (40, 100)},
    "potato":     {"N": (60, 130), "P": (50, 80),  "K": (40, 70),  "temperature": (12, 22), "humidity": (70, 90), "ph": (4.5, 6.5), "rainfall": (40, 120)},
    "tomato":     {"N": (70, 130), "P": (55, 85),  "K": (50, 75),  "temperature": (18, 30), "humidity": (60, 85), "ph": (6.0, 7.5), "rainfall": (40, 100)},
    "banana":     {"N": (80, 140), "P": (60, 90),  "K": (40, 70),  "temperature": (25, 35), "humidity": (75, 95), "ph": (5.5, 7.0), "rainfall": (100, 250)},
    "mango":      {"N": (10, 40),  "P": (15, 45),  "K": (25, 55),  "temperature": (24, 38), "humidity": (45, 75), "ph": (5.5, 7.5), "rainfall": (40, 120)},
    "coffee":     {"N": (80, 140), "P": (15, 40),  "K": (20, 45),  "temperature": (15, 28), "humidity": (55, 85), "ph": (5.0, 6.5), "rainfall": (120, 250)},
    "coconut":    {"N": (10, 40),  "P": (5, 25),   "K": (25, 55),  "temperature": (25, 35), "humidity": (80, 98), "ph": (5.0, 7.0), "rainfall": (150, 300)},
    "jute":       {"N": (50, 100), "P": (35, 60),  "K": (30, 55),  "temperature": (24, 36), "humidity": (75, 95), "ph": (6.0, 7.5), "rainfall": (150, 280)},
    "lentil":     {"N": (10, 30),  "P": (30, 60),  "K": (10, 30),  "temperature": (12, 25), "humidity": (30, 60), "ph": (6.0, 8.0), "rainfall": (30, 80)},
    "chickpea":   {"N": (15, 40),  "P": (50, 80),  "K": (15, 35),  "temperature": (15, 28), "humidity": (30, 55), "ph": (6.0, 8.0), "rainfall": (30, 80)},
    "papaya":     {"N": (40, 80),  "P": (50, 80),  "K": (40, 65),  "temperature": (22, 35), "humidity": (60, 85), "ph": (6.0, 7.5), "rainfall": (80, 180)},
    "orange":     {"N": (10, 35),  "P": (10, 35),  "K": (10, 35),  "temperature": (15, 30), "humidity": (75, 95), "ph": (5.5, 7.5), "rainfall": (80, 160)},
    "apple":      {"N": (10, 40),  "P": (80, 130), "K": (180, 220),"temperature": (8, 22),  "humidity": (80, 95), "ph": (5.5, 6.5), "rainfall": (100, 180)},
    "grapes":     {"N": (15, 40),  "P": (60, 100), "K": (150, 200),"temperature": (15, 35), "humidity": (75, 90), "ph": (5.5, 7.0), "rainfall": (50, 100)},
    "watermelon": {"N": (60, 110), "P": (10, 30),  "K": (40, 65),  "temperature": (24, 35), "humidity": (75, 95), "ph": (6.0, 7.5), "rainfall": (30, 60)},
    "muskmelon":  {"N": (80, 130), "P": (10, 25),  "K": (40, 60),  "temperature": (26, 36), "humidity": (80, 95), "ph": (6.0, 7.5), "rainfall": (20, 50)},
    "kidneybeans":{"N": (10, 30),  "P": (50, 80),  "K": (15, 30),  "temperature": (12, 22), "humidity": (15, 40), "ph": (5.5, 7.0), "rainfall": (50, 120)},
}

SAMPLES_PER_CROP = 100


def rand_uniform(low, high):
    """Return a random float rounded to 2 decimal places."""
    return round(random.uniform(low, high), 2)


def generate():
    """Generate the dataset CSV."""
    rows = []
    for crop_name, params in CROPS.items():
        for _ in range(SAMPLES_PER_CROP):
            row = {
                "N":           rand_uniform(*params["N"]),
                "P":           rand_uniform(*params["P"]),
                "K":           rand_uniform(*params["K"]),
                "temperature": rand_uniform(*params["temperature"]),
                "humidity":    rand_uniform(*params["humidity"]),
                "ph":          rand_uniform(*params["ph"]),
                "rainfall":    rand_uniform(*params["rainfall"]),
                "label":       crop_name,
            }
            rows.append(row)

    random.shuffle(rows)

    out_path = os.path.join(os.path.dirname(__file__), "crops_dataset.csv")
    with open(out_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["N", "P", "K", "temperature", "humidity", "ph", "rainfall", "label"])
        writer.writeheader()
        writer.writerows(rows)

    print(f"[OK] Dataset generated: {out_path}  ({len(rows)} rows, {len(CROPS)} crops)")


if __name__ == "__main__":
    generate()
