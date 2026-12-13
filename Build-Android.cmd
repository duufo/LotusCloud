@echo off
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
 echo Please install Node.js 24 LTS from https://nodejs.org/
 pause
 exit /b 1
)
node mobile\bootstrap.mjs
if errorlevel 1 (
 echo APK could not be built. See the first error above.
 pause
 exit /b 1
)
echo Created release\LotusCloud.apk
pause
