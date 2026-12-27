@echo off
chcp 65001 >nul
cd /d "%~dp0"
if exist "%~dp0runtime\node.exe" set "PATH=%~dp0runtime;%PATH%"
rem One block: cmd reads it whole, so an update may replace this file safely
(
  node tools\update.mjs
  call npm run play || pause
  exit /b
)
