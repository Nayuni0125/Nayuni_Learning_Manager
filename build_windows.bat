@echo off
setlocal
cd /d "%~dp0"
echo [1/3] Installing required packages...
call npm install --no-audit --no-fund
if errorlevel 1 goto failed
echo [2/2] Running tests and building Windows installer...
call npm run dist:win
if errorlevel 1 goto failed
echo.
echo BUILD COMPLETE. Installer should be in the dist folder.
pause
exit /b 0
:failed
echo.
echo BUILD FAILED. Please keep this folder and the existing user data unchanged.
pause
exit /b 1
