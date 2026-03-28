@echo off
setlocal
powershell.exe -ExecutionPolicy Bypass -File "%~dp0scripts\sync-to-qmk-root.ps1" %*
