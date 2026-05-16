@echo off
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;%PATH%"

color 0B
echo =======================================================
echo    ULTIMATE NETWORK FIX (AI ASSISTANT AUTO-SOLVER)
echo =======================================================
echo.

:: Check for Administrator privileges
net session >nul 2>&1
if %errorLevel% neq 0 (
    color 0C
    echo ERROR: I need Administrator rights to fix the network!
    echo Please right-click ULTIMATE_NETWORK_FIX.bat and select "Run as administrator".
    pause
    exit /b
)

echo [1/3] Forcing your Wi-Fi Network to "Private" Mode...
powershell -Command "Get-NetConnectionProfile | Set-NetConnectionProfile -NetworkCategory Private"
echo Wi-Fi is now Private!
echo.

echo [2/3] Blowing a hole in the Firewall for Port 8081...
netsh advfirewall firewall delete rule name="Lasak ADMS 8081 TCP" >nul 2>&1
netsh advfirewall firewall add rule name="Lasak ADMS 8081 TCP" dir=in action=allow protocol=TCP localport=8081 >nul
netsh advfirewall firewall add rule name="Lasak ADMS 8081 UDP" dir=in action=allow protocol=UDP localport=8081 >nul
echo Firewall rules aggressively applied!
echo.

echo [3/3] Checking if the Biometric Machine is reachable...
echo Pinging 192.168.29.215 (This may take 5 seconds)
ping -n 4 192.168.29.215
echo.

echo =======================================================
echo DONE! 
echo.
echo IMPORTANT: Look at the Ping results above!
echo - If you see "Reply from 192.168.29.121...", the connection is FIXED! Restart your machine and punch!
echo - If you see "Request timed out", your Wi-Fi Router or a 3rd-Party Antivirus (like McAfee/Norton) is blocking it.
echo =======================================================
pause
