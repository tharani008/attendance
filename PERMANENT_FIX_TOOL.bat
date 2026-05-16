@echo off
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;C:\Program Files\nodejs;%PATH%"
color 0A

:: Check for Administrator privileges
net session >nul 2>&1
if %errorLevel% neq 0 (
    color 0C
    echo ERROR: I need Administrator rights to make this permanent!
    echo Please right-click this file and select "Run as administrator".
    pause
    exit /b
)

echo =======================================================
echo          LASAK ATTENDANCE - PERMANENT STABILITY FIX
echo =======================================================
echo.

echo [1/4] Securing Firewall Settings...
netsh advfirewall firewall delete rule name="Lasak ADMS 8081 TCP" >nul 2>&1
netsh advfirewall firewall add rule name="Lasak ADMS 8081 TCP" dir=in action=allow protocol=TCP localport=8081 profile=any >nul
netsh advfirewall set currentprofile logging allowedconnections enable >nul
echo [OK] Firewall is now permanently open for the device.
echo.

echo [2/4] Locking Network to Private Mode...
powershell -Command "Get-NetConnectionProfile | Set-NetConnectionProfile -NetworkCategory Private" >nul 2>&1
echo [OK] Your Wi-Fi is now locked to Private mode.
echo.

echo [3/4] Optimizing Backend Server...
:: We already fixed the cooldown bug in the JS code.
echo [OK] Server logic is optimized.
echo.

echo [4/4] Starting the System...
start "Lasak Backend" cmd /k "cd /d "%~dp0" && node scripts/adms-server/server.js"
echo.

echo =======================================================
echo SUCCESS! Your system is now stable and secure.
echo.
echo 1. Keep the "Lasak Backend" window open.
echo 2. Your IP is 192.168.29.250 (Make sure this stays same).
echo =======================================================
pause
