# ainemo Studio 1.0.0 - installer Windows 10/11 (dijalankan oleh Install.cmd)
# Memasang: Node.js LTS, FFmpeg, Git for Windows, Claude Code, dependensi engine (npm ci),
# lalu cek komputer (mode GPU, render uji 3 detik, unduh model Whisper) -> engine\.mesin.json.
# Aman diulang: yang sudah terpasang dilewati.
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

function Info($m) { Write-Host "  $m" }
function Ok($m) { Write-Host "  [OK] $m" -ForegroundColor Green }
function Warn($m) { Write-Host "  [!]  $m" -ForegroundColor Yellow }
function Fail($m) { Write-Host "  [X]  $m" -ForegroundColor Red; exit 1 }
function Have($c) { return [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function Refresh-Path {
  $m = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $u = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$m;$u;$env:USERPROFILE\.local\bin"
}
function Winget-Install($id, $label) {
  Info "Memasang $label (winget: $id) ..."
  & winget install -e --id $id --accept-package-agreements --accept-source-agreements --silent
  # -1978335189 = sudah terpasang / tidak ada pembaruan
  if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne -1978335189) { Warn "winget selesai dengan kode $LASTEXITCODE untuk $label" }
  Refresh-Path
}
function Node-Ok {
  if (-not (Have node)) { return $false }
  $v = (& node -v).Trim().TrimStart('v').Split('.')
  return ([int]$v[0] -gt 22) -or ([int]$v[0] -eq 22 -and [int]$v[1] -ge 18)
}

if ($Root -match '[^\x20-\x7E]') { Warn "Folder instalasi berisi karakter khusus: $Root. Bila ada error, pindahkan ke mis. D:\ainemo Studio" }

Write-Host ""
Info "1/7 Memeriksa winget ..."
if (-not (Have winget)) { Fail "winget tidak ditemukan. Pasang 'App Installer' dari Microsoft Store, lalu jalankan Install.cmd lagi." }
Ok "winget tersedia"

Info "2/7 Node.js ..."
if (-not (Node-Ok)) { Winget-Install 'OpenJS.NodeJS.LTS' 'Node.js LTS' }
if (-not (Node-Ok)) {
  if (Have node) { Fail "Node.js $(& node -v) terlalu lama (butuh 22.18+). Uninstall Node.js lama dari Settings > Apps, lalu jalankan Install.cmd lagi." }
  Fail "Node.js belum terbaca. Tutup jendela ini lalu jalankan Install.cmd sekali lagi."
}
Ok "Node.js $(& node -v)"

Info "3/7 FFmpeg ..."
if (-not (Have ffmpeg)) { Winget-Install 'Gyan.FFmpeg' 'FFmpeg' }
if (Have ffmpeg) { Ok "FFmpeg terpasang" } else { Fail "FFmpeg belum terbaca. Tutup jendela ini lalu jalankan Install.cmd sekali lagi." }

Info "4/7 Git for Windows (dipakai Claude Code untuk menjalankan perintah) ..."
if (-not (Have git)) { Winget-Install 'Git.Git' 'Git for Windows' }
if (Have git) { Ok "Git terpasang" } else { Warn "Git belum terbaca; jalankan Install.cmd sekali lagi setelah ini selesai." }

Info "5/7 Claude Code ..."
if (-not (Have claude)) {
  try {
    Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression
  } catch {
    Warn "Installer resmi gagal ($($_.Exception.Message)); mencoba lewat winget ..."
    Winget-Install 'Anthropic.ClaudeCode' 'Claude Code'
  }
  Refresh-Path
}
if (Have claude) { Ok "Claude Code terpasang. Login dengan akun Claude MILIKMU dilakukan di studio (Pengaturan awal)." }
else { Warn "Claude Code belum terbaca. Setelah instalasi selesai, buka PowerShell baru dan jalankan: irm https://claude.ai/install.ps1 | iex" }

$gpu = $null
if (Have nvidia-smi) { try { $gpu = (& nvidia-smi --query-gpu=name --format=csv,noheader | Select-Object -First 1) } catch { $gpu = $null } }
if ($gpu) { Ok "GPU: $gpu" } else { Warn "GPU NVIDIA tidak terdeteksi. Video tetap bisa dirender, tetapi jauh lebih lambat." }

Info "6/7 Dependensi engine (npm ci) - pertama kali bisa 10-30 menit, tergantung internet ..."
Push-Location (Join-Path $Root 'engine')
& npm.cmd ci --no-audit --no-fund
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { Fail "npm ci gagal (kode $code). Periksa koneksi internet lalu jalankan Install.cmd lagi." }
Ok "Dependensi engine terpasang"

Info "7/7 Cek komputer: mode GPU, render uji 3 detik, unduh model transkripsi suara (Whisper, +-1-2 GB) ..."
Info "     Bisa 5-20 menit. Jangan tutup jendela ini."
Push-Location (Join-Path $Root 'engine')
& npm.cmd run ainemo -- cek-mesin
$cek = $LASTEXITCODE
Pop-Location
if ($cek -eq 0) { Ok "Komputer siap. Hasil cek bisa dilihat lagi di studio: Pengaturan > Komputer ini." }
else { Warn "Cek komputer menemukan masalah (lihat pesan di atas). Studio tetap dibuka; ulangi lewat Pengaturan > Komputer ini > Cek ulang setelah masalahnya diperbaiki (mis. perbarui driver kartu grafis)." }

try {
  $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'ainemo Studio.lnk'
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
  $s.TargetPath = Join-Path $Root 'Buka Studio.cmd'
  $s.WorkingDirectory = $Root
  $s.Save()
  Ok "Pintasan dibuat di Desktop: ainemo Studio"
} catch { Warn "Pintasan Desktop tidak bisa dibuat; buka studio lewat 'Buka Studio.cmd'." }

Write-Host ""
Ok "Instalasi selesai. Studio dibuka di browser: ikuti 'Pengaturan awal' (lisensi, login Claude, brand)."
Start-Process -FilePath (Join-Path $Root 'Buka Studio.cmd') -WorkingDirectory $Root
