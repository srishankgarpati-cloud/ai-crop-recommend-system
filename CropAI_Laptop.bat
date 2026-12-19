@echo off
title CropAI - Laptop Edition
cd /d "%~dp0"
echo ============================================
echo   Starting CropAI Smart Farming Suite...
echo   Opening http://127.0.0.1:8000 in browser
echo ============================================
start "" http://127.0.0.1:8000
python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
pause
