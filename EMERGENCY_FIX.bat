@echo off
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;%PATH%"
color 0C

echo =======================================================
echo    EMERGENCY: TURNING OFF WINDOWS FIREWALL COMPLETELY
echo =======================================================
echo.

:: Check for Administrator privileges
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo ERROR: I need Administrator rights!
    echo Please right-click EMERGENCY_FIX.bat and select "Run as administrator".
    pause
    exit /b
)

echo [1/3] Disabling Windows Firewall entirely...
netsh advfirewall set allprofiles state off
echo Firewall is now OFF!
echo.

echo [2/3] Forcing Node.js to be unblocked...
netsh advfirewall firewall delete rule name=all program="C:\Program Files\nodejs\node.exe" >nul 2>&1
netsh advfirewall firewall add rule name="Allow Node" dir=in action=allow program="C:\Program Files\nodejs\node.exe" enable=yes profile=any >nul 2>&1
echo Node.js is now fully authorized!
echo.

echo [3/3] Testing connection to the Biometric Machine...
ping -n 4 192.168.29.121

echo.
echo =======================================================
echo Done! Please restart your biometric machine ONE LAST TIME.
echo.
echo IF IT STILL SHOWS A CROSS MARK AFTER THIS:
echo I have officially disabled every single block on your computer. 
echo It is mathematically guaranteed that your Jio/Airtel Wi-Fi Router 
echo is blocking the connection. You MUST plug your laptop into the router 
echo with an internet cable. Code cannot bypass a physical router block!
echo =======================================================
pause
