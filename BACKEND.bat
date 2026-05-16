@echo off
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
echo Starting Lasak Backend...
node scripts/adms-server/server.js
pause
