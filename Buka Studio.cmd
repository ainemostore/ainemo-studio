@echo off
title ainemo Studio
cd /d "%~dp0engine"
if not exist "node_modules\remotion" (
  echo  Komponen belum terpasang. Jalankan Install.cmd terlebih dahulu.
  pause
  exit /b 1
)
echo  ainemo Studio berjalan di http://127.0.0.1:4800  ^(tutup jendela ini untuk berhenti^)
npm run ui -- --open
