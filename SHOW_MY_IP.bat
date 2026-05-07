@echo off
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;%PATH%"
color 0A
echo =======================================================
echo                 YOUR COMPUTER'S IP ADDRESS
echo =======================================================
echo.
ipconfig | findstr "IPv4"
echo.
echo =======================================================
echo IMPORTANT: Put the IPv4 Address shown above into
echo the "Server Address" menu on your Biometric Device!
echo =======================================================
pause
