@echo off
cd /d "%~dp0"
echo Dang khoi dong May Travel Server tai http://localhost:3000 ...
"%~dp0.tools\node\node.exe" "%~dp0src\server.js"
pause
