@echo off
set GIT_BIN="C:\Program Files\Git\cmd\git.exe"
%GIT_BIN% add .
%GIT_BIN% commit -m "fix: trim employee emails on save and finalize payroll calculation logic"
%GIT_BIN% push origin main
echo Done.
pause
