@echo off
echo ===================================================
echo Syncing all updates to GitHub...
echo ===================================================

git add .
git commit -m "feat: updated sales target rollover logic and productivity dashboard"
git push origin main

echo ===================================================
echo Done! Please check for any errors above.
echo ===================================================
pause
