@echo off
title ainemo Studio - instalasi
cd /d "%~dp0"
echo.
echo  ==== ainemo Studio 1.2.10 : instalasi ====
echo  Jendela ini akan memasang semua yang dibutuhkan. Jangan ditutup sampai selesai.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1"
echo.
pause
