@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
if exist "%SCRIPT_DIR%Parchment.exe" (
  start "" "%SCRIPT_DIR%Parchment.exe" --install
) else if exist "%LOCALAPPDATA%\Programs\Parchment\Parchment.exe" (
  start "" "%LOCALAPPDATA%\Programs\Parchment\Parchment.exe" --install
) else (
  echo Parchment.exe not found next to this installer.
  pause
)
