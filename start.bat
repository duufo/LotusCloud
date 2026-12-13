@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
echo ============================================
echo   LotusCloud 2.0.0 - dev mode
echo ============================================
call npm.cmd run dev
pause
