
@echo off
color 0A
echo ==================================================
echo   LASAK ATTENDANCE - GRANT SUPERADMIN PERMISSION
echo ==================================================
echo.
echo [1/2] Fixing Paths...
set "PATH=C:\Program Files\nodejs;%PATH%"

echo [2/2] Running Permission Script...
echo.

node fix_md_permission.js

echo.
echo ==================================================
echo   DONE! PLEASE RESTART YOUR APP AND LOG IN AGAIN
echo ==================================================
pause
