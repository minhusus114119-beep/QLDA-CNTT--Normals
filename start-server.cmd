@echo off
cd /d "%~dp0"
echo Dang khoi dong May Travel Server tai http://localhost:3000 ...
if exist "%~dp0.tools\node\node.exe" (
  "%~dp0.tools\node\node.exe" "%~dp0src\server.js"
) else (
  node "%~dp0src\server.js"
)
pause
