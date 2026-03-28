@echo off
setlocal
powershell.exe -ExecutionPolicy Bypass -File "%~dp0scripts\build-firmware.ps1" %*
