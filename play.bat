@echo off
chcp 65001 >nul
cd /d "%~dp0"
if exist "%~dp0runtime\node.exe" set "PATH=%~dp0runtime;%PATH%"
rem One block: cmd reads it whole, so an update may replace this file safely
where node >nul 2>nul || (echo Node.js: https://nodejs.org & pause & exit /b 1)
(
  if not exist node_modules node tools\update.mjs
  if not exist node_modules\electron\path.txt node tools\play.mjs --get
  rem No console: the game starts in the background, output goes to game.log. SHUTAN_CONSOLE=1 keeps this window
  if not defined SHUTAN_CONSOLE if exist node_modules\electron\path.txt (
    start "" node_modules\electron\dist\electron.exe tools\app\splash.mjs
    exit /b
  )
  node tools\update.mjs
  call npm run play || pause
  exit /b
)
