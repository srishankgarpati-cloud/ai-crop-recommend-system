"""
Netlify Serverless Function — AI Crop Recommendation API
Wraps the FastAPI backend using Mangum (ASGI adapter for AWS Lambda / Netlify).
"""

import sys
import os

# ── Path bootstrap ────────────────────────────────────────────────────
# Make sure the project root is on sys.path so we can import backend logic
FUNC_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(FUNC_DIR, "..", ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

# Load .env from project root (Netlify env vars take precedence automatically)
from dotenv import load_dotenv
load_dotenv(os.path.join(ROOT_DIR, ".env"))

# ── Import the FastAPI app ────────────────────────────────────────────
from backend.app import app  # noqa: E402  (must come after path setup)

# ── Mangum adapter (ASGI → Lambda/Netlify) ───────────────────────────
from mangum import Mangum

handler = Mangum(app, lifespan="off")
