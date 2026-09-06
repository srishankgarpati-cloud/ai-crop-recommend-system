# Smart Farming Android App

Native Kotlin and Jetpack Compose client for the existing Smart Farming FastAPI backend.

## Open in Android Studio

1. Open the `android` folder in Android Studio.
2. Allow Gradle to sync and install the Android SDK if prompted.
3. Start the backend from the project root:

```powershell
python -m uvicorn backend.app:app --host 0.0.0.0 --port 8000 --reload
```

4. Run the app on an Android emulator. The app uses `10.0.2.2:8000` to reach the host machine.

For a physical phone, replace `API_BASE` in `app/src/main/java/com/smartfarming/app/MainActivity.kt` with the computer's local network IP address, and run the backend with `--host 0.0.0.0`.