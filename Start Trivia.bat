@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js from nodejs.org first, then double-click this file again.
  pause
  exit /b
)
if not exist node_modules call npm install
if exist .env goto run
set /p PW=Choose an admin password, no spaces, then press Enter: 
> .env echo ADMIN_PASSWORD=%PW%
>> .env echo PORT=3001
>> .env echo CALL_IN_NUMBER=
:run
echo.
echo Keep this window open while you play.
echo Admin: localhost:5173/admin
echo Players and projector: use the Network address below, then /join or /screen
echo.
call npm run dev
pause
