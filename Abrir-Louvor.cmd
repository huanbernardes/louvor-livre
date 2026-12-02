@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  start "" "%~dp0Louvor.html"
  exit /b 0
)
node build.js
if errorlevel 1 (
  pause
  exit /b 1
)
node local.js --open
if errorlevel 1 pause
