@echo off
:: Fix PATH locally for this script
set "PATH=C:\Windows\System32;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0;%PATH%"

:: Ask for Administrator privileges
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Set UAC = CreateObject^("Shell.Application"^) > "%temp%\getadmin.vbs"
    echo UAC.ShellExecute "%~s0", "", "", "runas", 1 >> "%temp%\getadmin.vbs"
    cscript //nologo "%temp%\getadmin.vbs"
    del "%temp%\getadmin.vbs"
    exit /B
)

color 0E
echo =======================================================
echo          APPLYING GUARANTEED FIREWALL FIX
echo =======================================================
echo.
C:\Windows\System32\netsh.exe advfirewall firewall delete rule name="Lasak ADMS 8081 TCP" >nul 2>&1
C:\Windows\System32\netsh.exe advfirewall firewall add rule name="Lasak ADMS 8081 TCP" dir=in action=allow protocol=TCP localport=8081
C:\Windows\System32\netsh.exe advfirewall firewall delete rule name="Lasak ADMS 8081 UDP" >nul 2>&1
C:\Windows\System32\netsh.exe advfirewall firewall add rule name="Lasak ADMS 8081 UDP" dir=in action=allow protocol=UDP localport=8081
echo.
echo =======================================================
echo DONE! FIREWALL IS NOW WIDE OPEN FOR PORT 8081!
echo.
echo Now, restart your Biometric Device.
echo =======================================================
pause
