@echo off
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;%PATH%"
echo --- FIREWALL AUDIT --- > firewall_audit.txt
netsh advfirewall firewall show rule name=all | findstr "8081" >> firewall_audit.txt
echo. >> firewall_audit.txt
echo --- NETWORK PROFILE --- >> firewall_audit.txt
powershell -Command "Get-NetConnectionProfile" >> firewall_audit.txt
