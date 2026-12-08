@echo off
chcp 65001 >nul
title Navigateur maison - Installation V1
cd /d "%~dp0"
echo Installation complete de Navigateur maison V1 (tous les modules inclus). Ne ferme pas cette fenetre.
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install.ps1" -Mode Install -SansPause
set CODE=%ERRORLEVEL%
echo.
if "%CODE%"=="0" (echo Navigateur maison V1 installe avec succes.) else (echo Il reste au moins un point a faire. Code : %CODE%)
echo Appuie sur une touche pour fermer cette fenetre.
pause >nul
exit /b %CODE%
