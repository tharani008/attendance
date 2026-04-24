@echo off
color 0B
echo ==================================================
echo   LASAK ATTENDANCE - GITHUB PUSH
echo ==================================================
echo.

echo [1/2] Fixing Paths for Node.js and Git...
set "PATH=C:\Program Files\nodejs;C:\Program Files\Git\bin;C:\Program Files\Git\cmd;%PATH%"

echo [2/2] Pushing to GitHub...
echo.

node push_to_github.js

echo.
echo Done! 
pause
