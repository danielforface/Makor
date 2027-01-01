@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "NODE_OPTIONS="
if not defined MAKOR_DATA set "MAKOR_DATA=%LOCALAPPDATA%\MakorDesk\data"
if exist "%~dp0runtime\node.exe" (
  "%~dp0runtime\node.exe" "%~dp0server.mjs" --open
) else (
  where node.exe >nul 2>&1
  if errorlevel 1 (
    echo Node.js 24 is required. Use the Windows x64 bundle or install Node.js 24.
    pause
    exit /b 1
  )
  node.exe "%~dp0server.mjs" --open
)
if errorlevel 1 pause
endlocal
