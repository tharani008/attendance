@echo off
set "PATH=C:\Program Files\nodejs;%PATH%"
echo Starting minimal test server...
node test_server.js
echo.
echo If you see this, the test server exited!
pause
