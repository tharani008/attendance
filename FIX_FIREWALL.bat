@echo off
echo ==================================================
echo    LASAK ATTENDANCE - FIX FIREWALL FOR BIOMETRIC
echo ==================================================
echo.
echo Requesting Administrator privileges to open Port 8081...
net session >nul 2>&1
if %errorLevel% == 0 (
    echo Administrator privileges confirmed.
) else (
    echo ERROR: You must run this script as Administrator.
    echo Please right-click FIX_FIREWALL.bat and select "Run as administrator".
    pause
    exit /b
)

echo.
echo Opening TCP Port 8081...
netsh advfirewall firewall add rule name="Lasak ADMS Port 8081 TCP" dir=in action=allow protocol=TCP localport=8081
echo Opening UDP Port 8081...
netsh advfirewall firewall add rule name="Lasak ADMS Port 8081 UDP" dir=in action=allow protocol=UDP localport=8081

echo.
echo ==================================================
echo SUCCESS! Your Windows Firewall is now allowing the 
echo biometric fingerprint device to send data to your PC.
echo.
echo Next Steps:
echo 1. Make sure your fingerprint device's "Cloud Server IP" 
echo    is set to this computer's IPv4 address.
echo 2. Try punching your fingerprint on the device again.
echo ==================================================
pause
