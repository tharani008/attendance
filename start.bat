@echo off
cd /d "%~dp0"
set "NODE_PATH=C:\Program Files\nodejs"
set "PATH=%NODE_PATH%;%PATH%"

echo ==================================================
echo    LASAK ATTENDANCE - RECOVERY MODE
echo ==================================================

echo [1/3] Checking Node.js...
node -v
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found in %NODE_PATH%
    pause
    exit /b
)

echo [2/3] Starting Backend Server (Fixing Nithish)...
start "Lasak Backend" cmd /k "cd /d "%~dp0" && set PATH=%NODE_PATH%;%PATH% && npm start"

echo [3/3] Starting Frontend Dev Server...
start "Lasak Frontend" cmd /k "cd /d "%~dp0" && set PATH=%NODE_PATH%;%PATH% && npm run dev"

echo.
echo ==================================================
echo    STEP 2: RUN THE FIX
echo ==================================================
echo.
echo  Once the "Lasak Backend" window says "Server running",
echo  please visit this URL in your browser:
echo.
echo  http://localhost:8081/api/fix-nithish
echo.
echo ==================================================
echo    STEP 4: MANUAL FIX (IF STEP 2 FAILS)
echo ==================================================
echo.
echo  If the browser link didn't work, press ANY KEY 
echo  to run the direct fix script now...
echo.
pause
echo Running Direct Fix...
node FIX_NITHISH.js
echo.
echo Fix attempted. You can now try logging in at http://localhost:5173/login
echo.
pause
