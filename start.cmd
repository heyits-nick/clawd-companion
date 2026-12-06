@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
if not exist helper\winwatch.exe "%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /out:helper\winwatch.exe /r:System.Windows.Forms.dll helper\winwatch.cs
start "" /min cmd /c "npx electron ."
