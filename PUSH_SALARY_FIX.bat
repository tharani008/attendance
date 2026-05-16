@echo off
set GIT_BIN="C:\Program Files\Git\cmd\git.exe"
%GIT_BIN% add .
%GIT_BIN% commit -m "fix: set salary to 0 for employees with no attendance and fix NaN in UI"
%GIT_BIN% push origin main
echo Done.
pause
