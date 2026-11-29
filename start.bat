@echo off
cd /d "%~dp0"
set PORT=4173
set URL=http://localhost:%PORT%

echo Starting Orbit PWA on %URL% ...
start "" "%URL%"

where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server %PORT% --bind 0.0.0.0
  exit /b
)

where py >nul 2>nul
if %errorlevel%==0 (
  py -3 -m http.server %PORT% --bind 0.0.0.0
  exit /b
)

where npx >nul 2>nul
if %errorlevel%==0 (
  npx --yes serve -l %PORT% .
  exit /b
)

echo Python or Node.js not found. Opening index.html directly...
start "" index.html
