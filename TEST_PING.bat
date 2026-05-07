@echo off
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;%PATH%"
echo Pinging the Biometric Device...
ping 192.168.29.121 > ping_result.txt
