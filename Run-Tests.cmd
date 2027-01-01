@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
chcp 65001 >nul
set "NODE_OPTIONS="
set "RUNTIME=node.exe"
if exist "%~dp0runtime\node.exe" set "RUNTIME=%~dp0runtime\node.exe"
"%RUNTIME%" --test
if errorlevel 1 goto failed
"%RUNTIME%" evaluation.mjs --strict
if errorlevel 1 goto failed
"%RUNTIME%" holdout.mjs --strict
if errorlevel 1 goto failed
echo Finished.
pause
exit /b 0
:failed
echo Tests did not complete.
pause
exit /b 1
