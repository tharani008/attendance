@echo off
cd /d "%~dp0"
echo ===================================================
echo Syncing Staff Documents & E-Sign Feature to GitHub...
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
%GIT_BIN% commit -m "feat: add staff documents portal with categories and e-sign signature pad"
%GIT_BIN% push origin main

echo ===================================================
echo Sync Completed successfully!
echo ===================================================
pause
