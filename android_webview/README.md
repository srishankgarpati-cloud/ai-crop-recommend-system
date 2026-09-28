# 🌱 CropAI — Android APK (WebView Edition)

This Android project wraps the CropAI web frontend (HTML/CSS/JS) inside a native Android WebView, producing a fully functional APK that preserves your existing beautiful UI.

## 📋 Prerequisites

You need **ONE** of these options to build the APK:

### Option A: Android Studio (Recommended — Easiest)
1. Download & install [Android Studio](https://developer.android.com/studio)
2. It comes with Java, Gradle, and Android SDK — everything bundled

### Option B: Command Line
1. **Java JDK 17+** — [Download from Adoptium](https://adoptium.net/)
2. **Android SDK** — Install via [sdkmanager](https://developer.android.com/studio/command-line/sdkmanager) or Android Studio
3. Set `ANDROID_HOME` environment variable to your SDK path

---

## 🚀 Building the APK

### Using Android Studio (Recommended)
1. Open Android Studio
2. Select **File → Open** and navigate to `android_webview/` folder
3. Wait for Gradle sync to complete (may take a few minutes first time)
4. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**
5. APK will be at: `app/build/outputs/apk/debug/app-debug.apk`

### Using Command Line (Windows)
```batch
cd android_webview
build_apk.bat
```

### Using Command Line (Manual)
```bash
cd android_webview
gradlew.bat assembleDebug
```

The APK will be generated at:
```
app/build/outputs/apk/debug/app-debug.apk
```

---

## 📱 Installing the APK

### On an Emulator
```bash
adb install app/build/outputs/apk/debug/app-debug.apk
```

### On a Physical Device
1. Enable **Developer Options** on your phone (tap Build Number 7 times in Settings → About Phone)
2. Enable **USB Debugging** in Developer Options
3. Connect via USB and run: `adb install app/build/outputs/apk/debug/app-debug.apk`

### Direct Transfer
1. Copy the `.apk` file to your phone
2. Open it from a file manager
3. Allow "Install from unknown sources" when prompted

---

## ⚙️ Configuration

### Backend URL
The app connects to your FastAPI backend for predictions. By default, it's set to `http://10.0.2.2:8000` (which maps to `localhost` on the Android emulator).

**To change the backend URL:**
Edit `AndroidManifest.xml` and update the `<meta-data>` tag:
```xml
<meta-data
    android:name="com.cropai.BACKEND_URL"
    android:value="https://your-server.com" />
```

### For Real Devices
If testing on a real device on the same WiFi network, use your computer's local IP:
```xml
<meta-data
    android:name="com.cropai.BACKEND_URL"
    android:value="http://192.168.1.XXX:8000" />
```

---

## 🏗️ Project Structure

```
android_webview/
├── app/
│   ├── src/main/
│   │   ├── AndroidManifest.xml        # App config & permissions
│   │   ├── java/com/cropai/app/
│   │   │   └── MainActivity.java      # WebView host activity
│   │   ├── res/
│   │   │   ├── layout/activity_main.xml
│   │   │   ├── values/ (strings, colors, themes)
│   │   │   ├── xml/network_security_config.xml
│   │   │   ├── drawable/ (icon foreground)
│   │   │   └── mipmap-anydpi-v26/ (adaptive icons)
│   │   └── assets/www/                # Bundled frontend
│   │       ├── index.html
│   │       ├── styles.css
│   │       └── app.js
│   └── build.gradle.kts
├── build.gradle.kts                    # Root build config
├── settings.gradle.kts
├── gradle.properties
├── gradle/wrapper/
│   └── gradle-wrapper.properties
├── gradlew.bat                         # Gradle wrapper (Windows)
├── build_apk.bat                       # One-click build script
└── README.md
```

## 📝 Features

- **Full Web UI** — Your complete CropAI frontend rendered perfectly in-app
- **Pull to Refresh** — Swipe down to reload the page
- **Back Navigation** — Android back button works with page history
- **Location Support** — GPS-based weather detection works natively
- **Splash Screen** — Native Android splash screen on startup
- **Offline Error Handling** — Friendly error screen with retry button
- **Dark Theme** — Matches the web frontend's dark green aesthetic
- **Adaptive Icons** — Modern Android launcher icon

## 🔄 Updating the Frontend

When you update your web frontend, re-copy the files:
```batch
copy /Y ..\frontend\index.html app\src\main\assets\www\
copy /Y ..\frontend\styles.css app\src\main\assets\www\
copy /Y ..\frontend\app.js app\src\main\assets\www\
```
Then rebuild the APK.
