@echo off
setlocal
set TOOL_ROOT=%~dp0
netstat -ano | findstr /R /C:":41775 .*LISTENING" >nul
if %ERRORLEVEL%==0 (
  echo Kick75 app is already running at http://127.0.0.1:41775
  exit /b 0
)
where node >nul 2>nul
if %ERRORLEVEL%==0 (
  node "%TOOL_ROOT%server.js"
  exit /b %ERRORLEVEL%
)
if exist "C:\Program Files\nodejs\node.exe" (
  "C:\Program Files\nodejs\node.exe" "%TOOL_ROOT%server.js"
  exit /b %ERRORLEVEL%
)
echo Node.js was not found in PATH or at C:\Program Files\nodejs\node.exe
exit /b 1
