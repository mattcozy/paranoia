@echo off
title Paranoia - keep this window open
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   You need Node.js first. It is free.
  echo   Get the LTS version from https://nodejs.org, install it, then open this file again.
  echo.
  pause
  exit /b
)
node host.js
pause
