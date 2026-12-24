@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || goto failed
set /p VERSION=<.node-version
set "ARCH=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "ARCH=%PROCESSOR_ARCHITEW6432%"
if /i "%ARCH%"=="AMD64" set "ARCH=x64"
if /i "%ARCH%"=="ARM64" set "ARCH=arm64"
set "NAME=node-%VERSION%-win-%ARCH%"
set "RUNTIME=.compound\%NAME%"
if exist "%RUNTIME%\node.exe" goto launch

echo Welcome to Compound. Installing Node.js %VERSION% in this folder...
set "EXPECTED="
for /f "tokens=1,2" %%A in (scripts\node-checksums.txt) do if "%%B"=="%NAME%.zip" set "EXPECTED=%%A"
if not defined EXPECTED goto failed
set "STAGE=.compound\install-%RANDOM%-%RANDOM%"
mkdir "%STAGE%" || goto failed
set "ARCHIVE=%STAGE%\node.zip"
curl.exe -fSL --proto "=https" --proto-redir "=https" --retry 2 "https://nodejs.org/dist/%VERSION%/%NAME%.zip" -o "%ARCHIVE%" || goto failed
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -LiteralPath $env:ARCHIVE -Algorithm SHA256).Hash -ne $env:EXPECTED) {throw 'Node.js checksum mismatch'}" || goto failed
tar.exe -xf "%ARCHIVE%" -C "%STAGE%" || goto failed
move "%STAGE%\%NAME%" "%RUNTIME%" >nul || goto failed
del "%ARCHIVE%"
rmdir "%STAGE%"

:launch
"%RUNTIME%\node.exe" scripts\start.mjs
if errorlevel 1 goto failed
exit /b 0

:failed
echo Compound could not start. Check your network and extract the ZIP to a writable folder.
if not defined CI pause
exit /b 1
