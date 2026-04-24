@echo off
echo ==========================================
echo    LASAK ATTENDANCE - EMERGENCY START
echo ==========================================
echo.

:: Try to find node
set "NODE_EXE=C:\Program Files\nodejs\node.exe"
if exist "%NODE_EXE%" (
    echo [OK] Found Node at %NODE_EXE%
) else (
    echo [ERROR] Node.js not found at C:\Program Files\nodejs\node.exe
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b
)

:: Set Path
set "PATH=C:\Program Files\nodejs;%PATH%"

echo [1/2] Starting Backend...
start "Lasak Backend" cmd /k "cd /d %~dp0 && node scripts/adms-server/server.js"

echo [2/2] Starting Frontend...
echo If this window closes, check for errors above.
npm run dev

pause
