@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
set NET=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319
rem build the window watcher when it is missing or older than its source (after a git pull)
powershell -NoProfile -Command "exit [int]((-not (Test-Path helper\winwatch.exe)) -or ((Get-Item helper\winwatch.cs).LastWriteTime -gt (Get-Item helper\winwatch.exe).LastWriteTime))"
if errorlevel 1 "%NET%\csc.exe" /nologo /target:winexe /out:helper\winwatch.exe /r:System.Windows.Forms.dll "/r:%NET%\WPF\UIAutomationClient.dll" "/r:%NET%\WPF\UIAutomationTypes.dll" helper\winwatch.cs
start "" /min cmd /c "npx electron ."
