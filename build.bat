@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
echo ============================================
echo   LotusCloud 2.0.0 - build Windows exe
echo ============================================
call npm.cmd run build
if errorlevel 1 exit /b 1
echo.
echo Done. Look into the "release-final" folder.
pause
