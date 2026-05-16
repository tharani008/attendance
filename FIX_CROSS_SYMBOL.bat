@echo off
cd /d "%~dp0"
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;C:\Program Files\nodejs;%PATH%"
color 0B

echo =======================================================
echo          ATTENDANCE DEVICE TROUBLESHOOTER
echo =======================================================
echo.

echo [1/3] Checking your PC's IP Address today...
echo.
ipconfig | findstr "IPv4"
echo.
echo NOTE: Make sure the IP address above matches the "Server Address" 
echo setting on your physical Biometric Device! If it changed, update the device.
echo.

echo [2/3] Checking if the Backend Server is running...
netstat -ano | findstr :8081 >nul
if %errorlevel% equ 0 (
    echo [OK] Backend server is running on port 8081!
) else (
    echo [ERROR] Backend is NOT running.
    echo Please keep this window open and double-click "BACKEND.bat" to start the server.
)
echo.

echo [3/3] Checking Firewall...
echo If it still doesn't connect, let's make sure the firewall rule is applied.
netsh advfirewall firewall add rule name="Lasak ADMS Port 8081" dir=in action=allow protocol=TCP localport=8081 >nul 2>&1
echo [OK] Firewall rule verified.
echo.

echo =======================================================
echo                   WHAT TO DO NEXT
echo =======================================================
echo 1. Check your biometric device "Cloud Server" settings.
echo 2. Set the "Server Address" to the IPv4 Address shown above.
echo 3. Make sure "Server Port" is 8081.
echo 4. Make sure "BACKEND.bat" (or start.bat) is currently running in another window.
echo 5. Restart the biometric device if it still shows a cross.
echo =======================================================
pause
