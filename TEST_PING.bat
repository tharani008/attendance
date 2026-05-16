@echo off
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;%PATH%"
echo Pinging the Biometric Device (.215)...
ping 192.168.29.215 > ping_result.txt
echo. >> ping_result.txt
echo --- IP Configuration --- >> ping_result.txt
ipconfig >> ping_result.txt
echo. >> ping_result.txt
echo --- Listening Ports (8081) --- >> ping_result.txt
netstat -ano | findstr 8081 >> ping_result.txt
echo Diagnostics complete. Check ping_result.txt
