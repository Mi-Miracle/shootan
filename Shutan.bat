@echo off
chcp 65001 >nul
title Шутан
setlocal
rem Один файл для друзів: ставить гру в теку користувача, прав адміністратора не просить. Наступні запуски просто відкривають гру.
set "DIR=%LOCALAPPDATA%\Programs\Shutan"
if defined SHUTAN_DIR set "DIR=%SHUTAN_DIR%"
set "RAW=https://raw.githubusercontent.com/Mi-Miracle/shootan/master"
if defined SHUTAN_FROM set "RAW=%SHUTAN_FROM%/raw"
set "NODE=v24.24.0"
set "SUM=97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
set "SYS=%SystemRoot%\System32"
if not exist "%DIR%" mkdir "%DIR%"
cd /d "%DIR%" || (echo Не вдалося створити теку гри. & pause & exit /b 1)
if not exist "%SYS%\curl.exe" (echo Потрібна Windows 10 або новіша. & pause & exit /b 1)
if not exist .version echo Встановлюю гру. Це один раз, кілька хвилин. Не закривай це вікно.

if not exist runtime\node.exe (
  echo Завантажую Node.js, близько 35 МБ...
  "%SYS%\curl.exe" -fL --retry 3 -# -o node.zip "https://nodejs.org/dist/%NODE%/node-%NODE%-win-x64.zip" || (echo Не вдалося завантажити. Перевір інтернет і запусти ще раз. & pause & exit /b 1)
  "%SYS%\certutil.exe" -hashfile node.zip SHA256 | "%SYS%\findstr.exe" /i "%SUM%" >nul || (del node.zip & echo Файл пошкоджено дорогою. Запусти ще раз. & pause & exit /b 1)
  if exist runtime rmdir /s /q runtime
  if exist runtime.new rmdir /s /q runtime.new
  mkdir runtime.new
  "%SYS%\tar.exe" -xf node.zip -C runtime.new --strip-components=1 || (echo Не вдалося розпакувати. Перевір, чи є вільне місце на диску. & pause & exit /b 1)
  move runtime.new runtime >nul || (echo Не вдалося розпакувати. Запусти ще раз. & pause & exit /b 1)
  del node.zip
)
set "PATH=%DIR%\runtime;%PATH%"
if not exist .version (
  set "SHUTAN_INSTALL=1"
  if not exist tools mkdir tools
  "%SYS%\curl.exe" -fsSL --retry 3 -o tools\update.mjs "%RAW%/tools/update.mjs" || (echo Не вдалося завантажити гру. Перевір інтернет і запусти ще раз. & pause & exit /b 1)
  runtime\node.exe tools\update.mjs || (echo Встановлення не завершено. Запусти ще раз, воно продовжиться. & pause & exit /b 1)
)
call play.bat
