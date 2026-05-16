@echo off
cd /d "%~dp0"
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;C:\Program Files\nodejs;%PATH%"
color 0E

echo =======================================================
echo          FORCING BACKEND TO START (DEBUG MODE)
echo =======================================================
echo.
echo 1. Checking Node.js installation...
node -v
if %errorlevel% neq 0 (
    echo [FATAL ERROR] Node.js is not recognized! The backend cannot run.
    pause
    exit /b
)

echo.
echo 2. Fixing Firewall to allow ALL connections to Port 8081...
netsh advfirewall firewall add rule name="Lasak ADMS Port 8081" dir=in action=allow protocol=TCP localport=8081 >nul 2>&1
netsh advfirewall firewall set rule name="Lasak ADMS Port 8081" new profile=any >nul 2>&1

echo.
echo 3. Starting the Backend Server directly...
echo Watch closely for any red text or error messages below!
echo -------------------------------------------------------
node scripts/adms-server/server.js
echo -------------------------------------------------------
echo.
echo [ERROR] The server stopped unexpectedly! 
echo Please take a photo of this screen or copy the text and send it to the AI.
pause
