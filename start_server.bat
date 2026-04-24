@echo off
cd /d "%~dp0"
echo Starting Attendance Server...
echo Keep this window open for the device to connect.
node scripts/adms-server/server.js
pause
