@echo off
call "%ANDROID_HOME%\cmdline-tools\latest\bin\sdkmanager.bat" "--sdk_root=%ANDROID_HOME%" "platform-tools" "platforms;android-35" "build-tools;35.0.0"
exit /b %errorlevel%
