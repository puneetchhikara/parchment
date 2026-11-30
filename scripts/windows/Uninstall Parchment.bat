@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
if exist "%LOCALAPPDATA%\Programs\Parchment\Parchment.exe" (
  start "" "%LOCALAPPDATA%\Programs\Parchment\Parchment.exe" --uninstall
) else if exist "%SCRIPT_DIR%Parchment.exe" (
  start "" "%SCRIPT_DIR%Parchment.exe" --uninstall
) else (
  echo Parchment.exe was not found on this machine.
  pause
)
