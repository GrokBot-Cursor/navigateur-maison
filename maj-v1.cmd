@echo off
chcp 65001 >nul
title Navigateur maison - Mise a jour V1
cd /d "%~dp0"
echo Mise a jour / verification complete de Navigateur maison V1. Ne ferme pas cette fenetre.
echo.
if not exist "%~dp0bin\chrome.exe" (
  echo Navigateur maison n est pas encore installe dans ce dossier : lance d abord installer.cmd.
  pause >nul
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install.ps1" -Mode MajV1 -SansPause
set CODE=%ERRORLEVEL%
echo.
if "%CODE%"=="0" (echo Navigateur maison V1 a jour et verifie.) else (echo Il reste au moins un point a faire. Consulte le dernier fichier logs\maj-v1-*.log.)
echo Appuie sur une touche pour fermer cette fenetre.
pause >nul
exit /b %CODE%
