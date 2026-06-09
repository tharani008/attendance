@echo off
cd /d "%~dp0"
echo ===================================================
echo Syncing all updates to GitHub (Bypassing System Path)...
echo ===================================================

SET GIT_BIN="C:\Program Files\Git\cmd\git.exe"

IF NOT EXIST %GIT_BIN% (
    SET GIT_BIN="C:\Program Files\Git\bin\git.exe"
)

IF NOT EXIST %GIT_BIN% (
    echo [ERROR] Git was not found in the standard Windows installation folders.
    echo Please ensure Git is installed.
    pause
    exit /b
)

%GIT_BIN% add .
%GIT_BIN% commit -m "feat: updated daily rate salary calculations and fixed production HTTPS fetch issues"
%GIT_BIN% push origin main

echo ===================================================
echo Done! Please check for any errors above.
echo ===================================================
pause
