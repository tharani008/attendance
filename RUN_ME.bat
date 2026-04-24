@echo off
color 0A
echo ==================================================
echo   LASAK ATTENDANCE - ALL-IN-ONE STARTUP
echo ==================================================
echo.

echo [1/2] Fixing Node.js Path...
set "PATH=C:\Program Files\nodejs;%PATH%"

echo [2/2] Starting Backend and Frontend Servers...
echo.
echo Please leave this window open while using the website!
echo The website will be available at http://localhost:5173
echo.

npm run dev

pause
