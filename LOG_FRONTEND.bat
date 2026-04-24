@echo off
set "PATH=C:\Program Files\nodejs;%PATH%"
echo Starting Lasak Frontend and logging to frontend_log.txt...
npm run dev > frontend_log.txt 2>&1
pause
