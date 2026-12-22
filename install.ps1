# ainemo Studio 1.2.10 - installer Windows 10/11 (dijalankan oleh Install.cmd)
# Memasang: Node.js LTS, FFmpeg, Git for Windows, Claude Code, dependensi engine (npm ci),
# lalu cek komputer (mode GPU, render uji 3 detik, unduh model Whisper) -> engine\.mesin.json.
# Aman diulang: yang sudah terpasang dilewati.
# Sejak 1.1.1: mencoba ulang sendiri (PATH dimuat ulang, npm ci diulang, Claude Code 3 cara), upgrade Node.js lama
# otomatis, cek ruang disk, membuka Microsoft Store bila winget belum ada, dan mencatat semuanya ke install-log.txt.
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root
$Log = Join-Path $Root 'install-log.txt'
try { Start-Transcript -Path $Log -Append -Force | Out-Null } catch { }

function Info($m) { Write-Host "  $m" }
function Ok($m) { Write-Host "  [OK] $m" -ForegroundColor Green }
function Warn($m) { Write-Host "  [!]  $m" -ForegroundColor Yellow }
function Fail($m) {
  Write-Host "  [X]  $m" -ForegroundColor Red
  Write-Host ""
  Write-Host "  Catatan instalasi tersimpan di: $Log" -ForegroundColor Yellow
  Write-Host "  Bila perlu bantuan penjual, kirim file itu bersama pesanmu." -ForegroundColor Yellow
  try { Stop-Transcript | Out-Null } catch { }
  exit 1
}
function Have($c) { return [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function Refresh-Path {
  $m = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $u = [Environment]::GetEnvironmentVariable('Path', 'User')
  $extra = @("$env:USERPROFILE\.local\bin", "$env:ProgramFiles\nodejs", "$env:ProgramFiles\Git\cmd", "$env:APPDATA\npm")
  $env:Path = (@($m, $u) + $extra) -join ';'
}
function Winget-Install($id, $label, $verb = 'install') {
  Info "Memasang $label (winget $verb $id) ..."
  & winget $verb -e --id $id --accept-package-agreements --accept-source-agreements --silent
  # -1978335189 = sudah terpasang / tidak ada pembaruan
  if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne -1978335189) { Warn "winget selesai dengan kode $LASTEXITCODE untuk $label" }
  Refresh-Path
}
# pasang lalu periksa; bila belum terbaca, muat ulang PATH dan coba sekali lagi (tanpa perlu menjalankan Install.cmd ulang)
function Ensure($check, $id, $label) {
  for ($i = 1; $i -le 2; $i++) {
    if (& $check) { return $true }
    Winget-Install $id $label
    Start-Sleep -Seconds 3
    Refresh-Path
  }
  return [bool](& $check)
}
function Node-Ok {
  if (-not (Have node)) { return $false }
  $v = (& node -v).Trim().TrimStart('v').Split('.')
  return ([int]$v[0] -gt 22) -or ([int]$v[0] -eq 22 -and [int]$v[1] -ge 18)
}

Write-Host ""
Info "Catatan instalasi: $Log"

# ---------------------------------------------------------------- pemeriksaan awal
if ($Root -match '[^\x20-\x7E]') { Warn "Folder instalasi berisi karakter khusus: $Root. Bila ada error, pindahkan ke mis. D:\ainemo Studio" }
if ($Root -match 'OneDrive') { Warn "Folder ada di dalam OneDrive. Sinkronisasi OneDrive bisa mengunci file saat render; sebaiknya pindahkan ke mis. D:\ainemo Studio" }
try {
  $drive = (Get-Item $Root).PSDrive
  $freeGB = [math]::Round($drive.Free / 1GB, 1)
  if ($freeGB -lt 8) { Fail "Ruang kosong di drive $($drive.Name): hanya $freeGB GB. Butuh minimal 15 GB. Kosongkan ruang dulu, lalu jalankan Install.cmd lagi." }
  elseif ($freeGB -lt 15) { Warn "Ruang kosong di drive $($drive.Name): $freeGB GB (disarankan minimal 15 GB). Instalasi dilanjutkan, tetapi render bisa gagal bila disk penuh." }
  else { Ok "Ruang kosong drive $($drive.Name): $freeGB GB" }
} catch { Warn "Ruang disk tidak bisa diperiksa; pastikan ada minimal 15 GB kosong." }
# file dari ZIP unduhan diberi tanda "berasal dari internet"; buka blokirnya agar skrip & alat tidak ditolak Windows
try { Get-ChildItem -Path $Root -Recurse -File -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue; Ok "Blokir file unduhan dibuka" } catch { }

Info "1/7 Memeriksa winget ..."
if (-not (Have winget)) {
  Warn "winget (App Installer) belum ada di Windows ini. Halaman Microsoft Store dibuka sekarang."
  try { Start-Process 'ms-windows-store://pdp/?ProductId=9NBLGGH4NNS1' } catch { Start-Process 'https://apps.microsoft.com/detail/9NBLGGH4NNS1' }
  Fail "Di Microsoft Store tekan 'Dapatkan' / 'Perbarui' pada App Installer, tunggu selesai, lalu jalankan Install.cmd lagi."
}
Ok "winget tersedia"

Info "2/7 Node.js ..."
if (-not (Node-Ok)) {
  if (Have node) {
    Info "Node.js $(& node -v) terlalu lama (butuh 22.18+); memperbarui otomatis ..."
    Winget-Install 'OpenJS.NodeJS.LTS' 'Node.js LTS' 'upgrade'
    if (-not (Node-Ok)) { Winget-Install 'OpenJS.NodeJS.LTS' 'Node.js LTS' }
  }
  [void](Ensure { Node-Ok } 'OpenJS.NodeJS.LTS' 'Node.js LTS')
}
if (-not (Node-Ok)) {
  if (Have node) { Fail "Node.js $(& node -v) masih terlalu lama setelah diperbarui. Uninstall Node.js lama dari Settings > Apps, lalu jalankan Install.cmd lagi." }
  Fail "Node.js belum terbaca. Tutup jendela ini lalu jalankan Install.cmd sekali lagi."
}
Ok "Node.js $(& node -v)"

Info "3/7 FFmpeg ..."
if (Ensure { (Have ffmpeg) -and (Have ffprobe) } 'Gyan.FFmpeg' 'FFmpeg') { Ok "FFmpeg terpasang" }
else { Fail "FFmpeg belum terbaca. Tutup jendela ini lalu jalankan Install.cmd sekali lagi." }

Info "4/7 Git for Windows (dipakai Claude Code untuk menjalankan perintah) ..."
if (Ensure { Have git } 'Git.Git' 'Git for Windows') { Ok "Git terpasang" }
else { Warn "Git belum terbaca; jalankan Install.cmd sekali lagi setelah ini selesai." }

Info "5/7 Claude Code ..."
if (-not (Have claude)) {
  # cara 1: installer resmi
  try { Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression } catch { Warn "Installer resmi gagal ($($_.Exception.Message))" }
  Refresh-Path
  # cara 2: winget
  if (-not (Have claude)) { Winget-Install 'Anthropic.ClaudeCode' 'Claude Code' }
  # cara 3: npm (Node.js sudah terpasang di langkah 2)
  if (-not (Have claude)) {
    Info "Mencoba lewat npm ..."
    & npm.cmd install -g @anthropic-ai/claude-code --no-audit --no-fund
    Refresh-Path
  }
}
if (Have claude) { Ok "Claude Code terpasang. Mesin AI (akun Claude, API KEY pribadi, atau Antigravity) dipilih di studio (Pengaturan awal)." }
else { Warn "Claude Code belum terbaca setelah 3 cara. Instalasi dilanjutkan. Kamu tetap bisa memakai Antigravity (akun Google) dari Pengaturan awal, atau jalankan Install.cmd sekali lagi. Bila tetap gagal, kirim install-log.txt ke penjual." }

$gpu = $null
if (Have nvidia-smi) { try { $gpu = (& nvidia-smi --query-gpu=name --format=csv,noheader | Select-Object -First 1) } catch { $gpu = $null } }
if ($gpu) { Ok "GPU: $gpu" } else { Warn "GPU NVIDIA tidak terdeteksi. Video tetap bisa dirender, tetapi jauh lebih lambat." }

Info "6/7 Dependensi engine (npm ci) - pertama kali bisa 10-30 menit, tergantung internet ..."
Push-Location (Join-Path $Root 'engine')
$code = 1
for ($i = 1; $i -le 3; $i++) {
  & npm.cmd ci --no-audit --no-fund
  $code = $LASTEXITCODE
  if ($code -eq 0) { break }
  if ($i -lt 3) {
    Warn "npm ci gagal (kode $code), percobaan $i dari 3. Mencoba lagi dalam 15 detik (file yang sudah terunduh dipakai ulang) ..."
    Start-Sleep -Seconds 15
  }
}
Pop-Location
if ($code -ne 0) { Fail "npm ci gagal 3 kali (kode $code). Periksa koneksi internet, matikan sementara VPN/antivirus yang memblokir, lalu jalankan Install.cmd lagi." }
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
Ok "Instalasi selesai. Studio dibuka di browser: ikuti 'Pengaturan awal' (lisensi, pilih mesin AI, brand)."
Info "Mesin AI cukup salah satu: akun Claude, API key Anthropic, atau Antigravity (akun Google) - semuanya dipilih di Pengaturan awal."
try { Stop-Transcript | Out-Null } catch { }
Start-Process -FilePath (Join-Path $Root 'Buka Studio.cmd') -WorkingDirectory $Root
