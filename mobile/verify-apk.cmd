@echo off
call "%ANDROID_HOME%\build-tools\35.0.0\apksigner.bat" verify --verbose "android\app\build\outputs\apk\debug\app-debug.apk"
exit /b %errorlevel%
