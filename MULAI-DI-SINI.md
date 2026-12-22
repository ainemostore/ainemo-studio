# ainemo Studio 1.2.10 — mulai di sini

Pabrik video edukasi vertikal (9:16) bergaya **3D sinematik**. Kamu cukup menulis judul. Claude meriset dan menulis
naskah; kamu merekam suaranya; lalu adegan 3D realistis, musik, efek suara, subtitle per kata, dan MP4 dibuat
otomatis. Semua dikerjakan di komputermu sendiri lewat studio di browser.

## Yang kamu butuhkan
- **Windows 10/11** 64-bit, RAM ≥ 16 GB (disarankan 32 GB), ruang disk kosong ≥ 15 GB.
- **GPU NVIDIA** (disarankan; tanpa GPU render tetap jalan tetapi jauh lebih lambat).
- **Satu mesin AI milikmu sendiri** (cukup salah satu, dipilih di Pengaturan awal):

  | Pilihan | Yang dibutuhkan | Biaya |
  |---|---|---|
  | **Akun Claude** | Langganan Claude Pro, Max, atau lebih tinggi | Termasuk langganan bulananmu (ada batas pemakaian per 5 jam & mingguan) |
  | **API KEY pribadi** | API KEY dari **ainemo.store** (99 model: Claude, GPT, Gemini, DeepSeek, Qwen, …) atau API key Anthropic resmi | Ditagih per pemakaian (kredit); pilih model sendiri |
  | **Antigravity** | Akun Google + Antigravity CLI (dipasang dari Pengaturan awal) | Sesuai paket akun Google/Antigravity-mu |

  Satu video penuh bisa memakan 20–60 menit kerja AI. Semua pemakaian dihitung dari akunmu sendiri, bukan dari penjual.
- **Akun ElevenLabs** (atau perekam suara lain) untuk narasi.
- Opsional: akun **Sketchfab** (token API) agar Claude bisa memakai model 3D berlisensi CC0 / CC BY.
- **Kunci lisensi** dari email pembelianmu.

## Instalasi (sekali saja)
1. Ekstrak ZIP ke folder dengan nama sederhana, mis. `D:\ainemo Studio` (hindari folder OneDrive yang tersinkron).
2. Klik dua kali **Install.cmd**. Installer memasang Node.js, FFmpeg, Git for Windows, Claude Code, dan komponen
   engine, lalu **mengecek komputermu**: memilih mode GPU yang jalan, merender uji 3 detik untuk memperkirakan lama
   render, dan mengunduh model transkripsi suara (±1–2 GB). Bila Windows bertanya izin, pilih **Ya**. Pertama kali
   bisa 20–50 menit, tergantung internet.
3. Setelah selesai, studio terbuka otomatis di browser (`http://127.0.0.1:4800`). Ke depannya, buka lewat pintasan
   **ainemo Studio** di Desktop atau **Buka Studio.cmd**.
4. Installer mencoba ulang sendiri bila ada langkah yang gagal (memperbarui Node.js lama, mengulang unduhan yang
   terputus, memasang Claude Code lewat 3 cara). Semua yang terjadi dicatat di **install-log.txt** di folder aplikasi.

## Masalah saat instalasi
| Gejala | Solusi |
|---|---|
| Muncul layar biru "Windows protected your PC" saat membuka Install.cmd | Klik **More info** (Info selengkapnya) → **Run anyway** (Tetap jalankan). Ini muncul karena file berasal dari internet. |
| Microsoft Store terbuka sendiri, installer berhenti ("winget belum ada") | Di halaman **App Installer** tekan **Dapatkan** / **Perbarui**, tunggu selesai, lalu klik dua kali Install.cmd lagi. |
| "Ruang kosong … hanya … GB" | Kosongkan disk sampai minimal 15 GB (hapus file besar / pindahkan ke drive lain), lalu jalankan Install.cmd lagi. |
| Antivirus memblokir atau menghapus file | Tambahkan folder aplikasi (mis. `D:\ainemo Studio`) ke daftar pengecualian antivirus, lalu jalankan Install.cmd lagi. |
| "npm ci gagal 3 kali" | Periksa internet, matikan VPN sementara, lalu jalankan Install.cmd lagi (yang sudah terunduh tidak diunduh ulang). |
| Claude Code tetap belum terbaca | Jalankan Install.cmd sekali lagi. Bila tetap gagal, kirim **install-log.txt** ke penjual. |
| Tanda [!] kuning lain | Biasanya tidak menghentikan instalasi. Jalankan Install.cmd sekali lagi setelah selesai; semua yang sudah terpasang dilewati. |

Butuh bantuan? Kirim file **install-log.txt** (di folder aplikasi) ke penjual bersama pesanmu.

## Pengaturan awal (di studio)
1. **Lisensi**: tempel kunci lisensi → *Aktifkan*.
2. **Cek sistem & mesin AI**: pastikan alat wajib bertanda ✔, lalu pilih **satu** mesin AI:
   - **Akun Claude** → *Buka jendela login Claude* → login → tutup jendelanya → *Cek ulang*.
   - **API KEY pribadi** → pilih penyedia (ainemo.store atau Anthropic) → tempel key → *Simpan & cek key*. Untuk
     ainemo.store pilih **Model animasi & render** dan **Model naskah** (tanda ✔ = lolos uji studio; model lain tekan
     *Uji model* dulu). Saat aktif, seluruh proses video memakai key & model itu. Key disimpan hanya di komputermu.
   - **Antigravity** → *Pasang Antigravity* (bila belum ada) → *Cek ulang* → *Login Antigravity* → pilih
     "Continue with Google" di browser → *Cek ulang*.
   Langkah ini selesai bila muncul **✔ Mesin AI siap dipakai**. Mesin bisa diganti kapan saja di ⚙ Pengaturan.
3. **Brand**: ketik nama channel (tersimpan otomatis) dan unggah logo PNG (tampil di pojok kanan atas setiap video).
4. **Opsional**: isi token Sketchfab.
5. Lihat daftar periksa di bawah: bila Lisensi, Mesin AI, Nama channel, dan Logo sudah ✔, tekan **Selesai, mulai buat
   video**. Studio membuka beranda dan langsung menawarkan **Buat proyek baru**.

## Studio gaya
Aplikasi ini punya beberapa studio gaya animasi. Semuanya memakai gaya sinematik modern yang sama (latar gelap bersih,
kamera bergerak, depth of field, bingkai HUD tipis); yang berbeda warna, elemen latar, kategori, dan templatnya.

| Studio | Untuk video tentang | Kategori |
|---|---|---|
| 🎬 **Sinematik** | cerita dengan tokoh utama 3D: survival, sains, sejarah, psikologi, makanan, uang | How to & Survival · Sains & Alam · Sejarah & Rekonstruksi · Psikologi & Kebiasaan · Makanan & Gizi · Uang & Ekonomi |
| ⚙️ **Bedah Mekanisme** | membongkar mesin & teknologi (tanpa tokoh): cutaway, exploded view, aliran di dalam komponen | Cara Kerja & Mekanisme · Teknologi & Inovasi |
| 🌍 **Geografi 3D Maps** | globe, peta berelief asli, rute, peta data, perbandingan skala negara | Negara & Perbatasan Unik, Perbandingan Ukuran & Skala, Rute & Jalur Dunia, Peta Data & Statistik, Tempat Ekstrem & Flyover, Sejarah di Peta |
| 🫀 **Anatomi 3D** (segera hadir) | tubuh manusia gaya X-ray hologram: organ, penyakit, efek kebiasaan, batas ekstrem tubuh | Organ & Cara Kerja Tubuh · Penyakit & Pertahanan Tubuh · Kebiasaan & Efek ke Tubuh · Tubuh di Batas Ekstrem |

Selain kategori (topik), setiap video punya **🧩 Format** cerita yang bisa dipakai di studio mana pun: Penjelasan,
Mitos vs Fakta, Simulasi "What If", How to, atau Kisah. Biarkan "Otomatis" agar Claude memilih dari judul.

### Memasang paket gaya
Setiap studio adalah **paket gaya** terpisah (`ainemo-gaya-<nama>-<versi>.zip`) yang kamu terima bersama aplikasinya,
kecuali kamu membeli edisi lengkap (semua paket sudah terpasang). Cara memasang, setelah lisensi aktif:
**⚙ Pengaturan → Paket gaya → Pasang paket (ZIP)** → pilih ZIP paketnya. Jangan mengekstrak ZIP paket secara manual.
Studio yang paketnya belum dipasang tampil "📦 Paket belum dipasang". Paket yang sudah terpasang ikut diperbarui saat
kamu menekan **Perbarui aplikasi**.

Pilih studio di beranda (bagian **Pilih studio**) sebelum membuat proyek. Studio yang tidak termasuk lisensimu tampil
terkunci (🔒); untuk menambahnya, beli studio itu, tempel kunci baru di **Pengaturan awal → Lisensi**, lalu pasang ZIP
paket gayanya. Bila judulmu
lebih cocok untuk studio lain, studio memberi tahu dan menawarkan tombol pindah studio.

## Membuat video
Di beranda studio pilih studio, tekan **＋ Buat proyek baru**, lalu pilih salah satu:

**A. Belum punya naskah & suara** — isi formulir (format lengkap di `FORMAT-PERINTAH.md`):

```
Judul       : Membedah Cara Kerja AC
Durasi      : 60 / 80 / 100 / 120 detik   (kosong = 80)
Kategori    : otomatis                    (AI memilih dari kategori milik studio yang aktif)
Format      : otomatis                    (penjelasan / mitos vs fakta / what if / how to / kisah)
Gaya bahasa : formal / lo-gue / lo-gue + kata kasar
Alur cerita : cerita beneran / cerita absurd
Catatan     : (opsional; di alur absurd dipakai sebagai kerangka cerita yang dikunci)
```

1. **Naskah**: AI riset & menulis naskah (naskah otomatis diperiksa: gaya bahasa, ritme kalimat, siap TTS).
2. **Suara**: salin narasi ke ElevenLabs, rekam, unggah MP3-nya di Langkah 2.
3. **Animasi & render**: AI membangun adegan 3D, memeriksa setiap adegan, lalu menyusun **Storyboard (3 gambar per adegan: awal · tengah · akhir)** untuk kamu tinjau di kartu Storyboard. Bila sudah cocok, tekan **✅ Setujui storyboard & render** agar mesin merender MP4 otomatis lewat QA staging (alur seragam di semua studio).
4. **Tinjau & revisi**: tonton; tulis revisi di kotak pesan bila perlu. Tekan **Sudah final** bila sudah pas.
5. **Final**: paket unggah dibuat, folder kerja dibersihkan.

**B. Sudah punya MP3 suara** — unggah file suaramu, lalu tunggu; tidak perlu menekan apa pun lagi. Langkahnya:
1 Suara → 2 Transkripsi (otomatis, tanpa AI) → 3 Animasi & render (mulai sendiri: AI memberi judul & kategori dari isi
suaramu, nama folder proyek dibuat otomatis) → 4 Tinjau & revisi → 5 Final. Tidak ada naskah baru; kata di rekamanmu tidak diubah.

Hasil akhir tersimpan rapi per video di `output\<tanggal>\<judul-video>\` (MP4, SRT, cover.jpg, dan teks siap salin
untuk YouTube Shorts, TikTok, Reels Instagram & Facebook).

Mesin AI (Claude atau Antigravity) dipilih di **⚙ Pengaturan**. Selama AI bekerja, biarkan prosesnya sampai selesai
(jangan tekan Hentikan).

## Menambah model 3D sendiri

Tokoh utama (studio Sinematik) selalu karakter kartun 3D kapsul. Untuk benda (mesin, kendaraan, gedung, alat), Claude bisa mencari model berlisensi bebas
secara otomatis, atau kamu bisa memasang file model milikmu sendiri. Panduan lengkap: **MENAMBAH-ASET-3D.md**.

## Pembaruan & mengembangkan sendiri
Aplikasi ini milikmu: kamu bebas mengubah skill, aturan, templat, engine, atau menambah alat sendiri.
- **Pembaruan dari penjual tidak pernah dipasang otomatis.** Studio memberi tahu bila ada versi baru (tombol
  **⬆ Versi baru**); kamu yang memutuskan lewat ⚙ Pengaturan → **Pembaruan aplikasi** → *Pasang*. Bila ingin bebas
  bereksperimen tanpa tawaran, centang *Jangan tawari pembaruan*.
- **File yang sudah kamu ubah tidak akan disentuh pembaruan.** Versi baru dari penjual untuk file itu ditaruh di folder
  `pembaruan-tertunda\<versi>\` supaya bisa kamu bandingkan dan ambil bagian yang kamu mau. File yang tidak kamu ubah
  diperbarui seperti biasa.
- **Tidak pernah disentuh pembaruan:** `projects\`, `output\`, `brand\`, adegan buatanmu di
  `engine\src\cinematic\pribadi\`, pengaturan, lisensi, dan token. Tempat terbaik untuk pengembanganmu: adegan di
  `pribadi\`, style baru di `styles\<nama-sendiri>\`, model 3D di `engine\public\assets\models\`.
- **Rusak setelah bereksperimen?** ⚙ Pengaturan → Pembaruan aplikasi → *File aplikasi yang kamu ubah* →
  **Kembalikan ke asli** (satu file atau semua). Salinan versimu disimpan dulu di `cadangan-pembaruan\`.
- **Penting:** kerusakan, error, atau masalah pembaruan akibat perubahan yang kamu buat sendiri di luar tanggung jawab
  penjual. Bila ragu, kembalikan file ke versi asli dulu sebelum meminta bantuan.

## Masalah umum
| Gejala | Solusi |
|---|---|
| Studio tidak terbuka / "Jalankan Install.cmd" | Jalankan **Install.cmd** lagi sampai semua [OK]. |
| "Claude Code tidak ditemukan" | Tutup studio, jalankan Install.cmd lagi, buka studio. Atau pakai mesin Antigravity / API key di Pengaturan awal. |
| API KEY ditolak | Salin ulang utuh dari Dasbor ainemo.store (diawali `sk-`) atau console.anthropic.com (`sk-ant-`); pastikan saldo & masa aktif key masih berlaku. |
| Uji model gagal | Model itu tidak cocok untuk membuat animasi (tidak bisa menjalankan alat). Pilih model bertanda ✔. |
| "Kredit API KEY pribadi habis" / "masa aktif habis" | Isi ulang atau perpanjang di Dasbor ainemo.store, lalu tekan tombolnya lagi. Sisa kredit terlihat di ⚙ Pengaturan → Mesin AI. |
| Antigravity: tombol Login abu-abu | Tekan *Pasang Antigravity*, tunggu jendela installer selesai, lalu *Cek ulang*. |
| Claude diam / gagal login | Pengaturan awal → *Buka jendela login Claude*. Pastikan paketmu mencakup Claude Code. |
| "lisensi belum aktif" | Pengaturan awal → tempel ulang kunci lisensi (salin seluruhnya, termasuk awalan AINEMO-). |
| Render sangat lambat / gagal di GPU | Perbarui driver kartu grafis, lalu ⚙ Pengaturan → **Komputer ini** → *Cek ulang komputer* (mode GPU dipilih ulang otomatis). Tanpa GPU, render tetap jalan tetapi jauh lebih lambat. |
| Perlu bantuan penjual | ⚙ Pengaturan → **Komputer ini** → *Salin laporan*, lalu tempel di pesanmu. |

## Ketentuan lisensi (ringkas)
- Satu lisensi untuk satu pembeli. Paket **kreator**: dipakai untuk channel milikmu sendiri. Paket **agensi**: boleh
  membuat video untuk klien.
- Video yang kamu buat sepenuhnya milikmu dan boleh dimonetisasi.
- Dilarang membagikan, menjual ulang, atau mengunggah ulang paket / kunci lisensi ini.
- **Remotion** (mesin render) gratis untuk individu dan tim hingga 3 orang. Bila kamu organisasi dengan 4 orang atau
  lebih, kamu wajib membeli lisensi Remotion sendiri. Rincian di `LISENSI-PIHAK-KETIGA.md`.

Bantuan: Hubungi penjual lewat kontak di halaman pembelian (ainemo.store).
