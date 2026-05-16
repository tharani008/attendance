@echo off
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;%PATH%"
color 0E

echo =======================================================
echo          DEVICE CONNECTIVITY TEST
echo =======================================================
echo.

echo [1/2] Pinging Device at 192.168.29.215 (Static)...
ping -n 4 192.168.29.215
echo.

echo [2/2] Pinging Device at 192.168.29.121 (DHCP)...
ping -n 4 192.168.29.121
echo.

echo =======================================================
echo ANALYSIS:
echo - If BOTH say "Request timed out", your router is blocking 
echo   internal traffic (AP Isolation) OR the device is offline.
echo.
echo - If one of them works, that is the IP your device is using!
echo =======================================================
pause
