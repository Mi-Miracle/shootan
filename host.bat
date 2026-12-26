@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem One block: cmd reads it whole, so an update may replace this file safely
(
  node tools\update.mjs
  call npm run build --silent || (pause & exit /b 1)
  node tools\host.mjs --open
  pause
  exit /b
)
