@echo off
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;C:\Program Files\nodejs;%PATH%"
color 0B

echo =======================================================
echo          LASAK ATTENDANCE - FULL DIAGNOSTIC
echo =======================================================
echo.

echo [1/4] Checking PC IP Address...
ipconfig | findstr "IPv4"
echo.

echo [2/4] Checking Firewall Status for Port 8081...
netsh advfirewall firewall show rule name="Lasak ADMS 8081 TCP" >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Firewall rule for Port 8081 exists.
) else (
    echo [MISSING] Firewall rule for Port 8081 is missing!
)
echo.

echo [3/4] Checking if Port 8081 is in use...
netstat -ano | findstr :8081
if %errorlevel% equ 0 (
    echo [OK] Port 8081 is ACTIVE and LISTENING.
) else (
    echo [ERROR] Port 8081 is NOT LISTENING. 
    echo This means the BACKEND server is NOT running.
)
echo.

echo [4/4] Checking Node.js Processes...
tasklist | findstr node
echo.

echo =======================================================
echo                   WHAT TO DO NEXT
echo =======================================================
echo 1. If Port 8081 is NOT LISTENING: 
echo    Run "BACKEND.bat" and KEEP IT OPEN.
echo.
echo 2. If Port 8081 IS LISTENING but Device shows Cross:
echo    Update the "Server Address" on the device to your IP 
echo    (shown in step 1 above).
echo.
echo 3. Check your Antivirus/Firewall:
echo    If you have McAfee, Norton, or QuickHeal, you MUST 
echo    manually allow Port 8081.
echo =======================================================
pause
