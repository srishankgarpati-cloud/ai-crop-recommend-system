@echo off
REM ═══════════════════════════════════════════════════════════════
REM  CropAI APK Build Script
REM  This script builds a debug APK from the android_webview project.
REM ═══════════════════════════════════════════════════════════════
echo.
echo  🌱 CropAI APK Builder
echo  ═══════════════════════════════════
echo.

REM Check Java and auto-detect Android Studio JBR if needed
if not defined JAVA_HOME (
    if exist "C:\Program Files\Android\Android Studio\jbr" (
        set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
        set "PATH=C:\Program Files\Android\Android Studio\jbr\bin;%PATH%"
        echo  ✅ JAVA_HOME auto-set to Android Studio JBR
    )
)

java -version >nul 2>&1
if errorlevel 1 (
    echo  ❌ Java is NOT installed or not in PATH.
    echo  Please install Java JDK 17+ from:
    echo    https://adoptium.net/
    echo  Or install Android Studio.
    echo.
    pause
    exit /b 1
)

echo  ✅ Java found
echo.

REM Set ANDROID_HOME if not already set
if not defined ANDROID_HOME (
    if exist "%LOCALAPPDATA%\Android\Sdk" (
        set ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
        echo  ✅ ANDROID_HOME set to %LOCALAPPDATA%\Android\Sdk
    ) else (
        echo  ⚠️ ANDROID_HOME not set. Android SDK may not be found.
        echo  Install Android Studio or set ANDROID_HOME manually.
    )
) else (
    echo  ✅ ANDROID_HOME = %ANDROID_HOME%
)

echo.
echo  📦 Building debug APK...
echo.

REM Use Gradle wrapper if available, otherwise try global gradle
if exist "gradlew.bat" (
    call gradlew.bat assembleDebug
) else (
    gradle assembleDebug
)

if errorlevel 1 (
    echo.
    echo  ❌ Build FAILED. Check the errors above.
    echo.
    pause
    exit /b 1
)

echo.
echo  ══════════════════════════════════════════════════
echo  ✅ BUILD SUCCESSFUL!
echo.
echo  📱 APK location:
echo     app\build\outputs\apk\debug\app-debug.apk
echo.
echo  To install on a connected device/emulator:
echo     adb install app\build\outputs\apk\debug\app-debug.apk
echo  ══════════════════════════════════════════════════
echo.
pause
