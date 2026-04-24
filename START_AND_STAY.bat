@echo off
set "PATH=C:\Program Files\nodejs;%PATH%"
echo Starting Backend...
start /B node scripts/adms-server/server.js > backend_output.log 2>&1
echo Starting Frontend...
npm run dev
pause
