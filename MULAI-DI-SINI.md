# ainemo Studio 1.1.0 — mulai di sini

Pabrik video edukasi vertikal (9:16) bergaya **3D sinematik**. Kamu cukup menulis judul. Claude meriset dan menulis
naskah; kamu merekam suaranya; lalu adegan 3D realistis, musik, efek suara, subtitle per kata, dan MP4 dibuat
otomatis. Semua dikerjakan di komputermu sendiri lewat studio di browser.

## Yang kamu butuhkan
- **Windows 10/11** 64-bit, RAM ≥ 16 GB (disarankan 32 GB), ruang disk kosong ≥ 15 GB.
- **GPU NVIDIA** (disarankan; tanpa GPU render tetap jalan tetapi jauh lebih lambat).
- **Akun Claude milikmu sendiri** dengan akses Claude Code (paket Pro, Max, atau lebih tinggi), atau API key Anthropic
  milikmu. Pemakaian Claude dihitung dari akunmu sendiri; satu video penuh bisa memakan 20–60 menit kerja Claude.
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

## Pengaturan awal (di studio)
1. **Lisensi**: tempel kunci lisensi → *Aktifkan*.
2. **Cek sistem & akun Claude**: pastikan semua bertanda ✔, lalu tekan *Buka jendela login Claude* dan login dengan
   akun Claude-mu (sekali saja; tutup jendelanya setelah berhasil).
3. **Brand**: isi nama channel dan unggah logo PNG (tampil di pojok kanan atas setiap video).
4. **Opsional**: isi token Sketchfab. Tekan *Selesai*.

## Tiga studio
Aplikasi ini punya tiga studio gaya animasi. Semuanya memakai gaya sinematik modern yang sama (latar gelap, bokeh,
kamera bergerak, depth of field, bingkai HUD tipis); yang berbeda warna, elemen latar, kategori, dan templatnya.

| Studio | Untuk video tentang | Kategori |
|---|---|---|
| 🎬 **Sinematik** | cerita dengan tokoh utama 3D: survival, tubuh, mitos, sains, sejarah, psikologi, makanan, uang | How to & Survival · Simulasi "What If" · Tubuh & Medis (X-Ray) · Mitos vs Fakta · Sains & Alam · Sejarah & Rekonstruksi · Psikologi & Kebiasaan · Makanan & Gizi · Uang & Ekonomi |
| ⚙️ **Bedah Mekanisme** | membongkar mesin & teknologi (tanpa tokoh): cutaway, exploded view, aliran di dalam komponen | Cara Kerja & Mekanisme · Teknologi & Inovasi |
| 🌍 **Geografi 3D Maps** | globe, peta berelief asli, rute, peta data, perbandingan skala negara | Geografi & Fakta Dunia |

Pilih studio di beranda (bagian **Pilih studio**) sebelum membuat proyek. Studio yang tidak termasuk lisensimu tampil
terkunci (🔒); untuk menambahnya, beli studio itu lalu tempel kunci baru di **Pengaturan awal → Lisensi**. Bila judulmu
lebih cocok untuk studio lain, studio memberi tahu dan menawarkan tombol pindah studio.

## Membuat video
Di beranda studio pilih studio, tekan **＋ Buat proyek baru**, lalu pilih salah satu:

**A. Belum punya naskah & suara** — isi formulir (format lengkap di `FORMAT-PERINTAH.md`):

```
Judul       : Membedah Cara Kerja AC
Durasi      : 60 / 80 / 100 / 120 detik   (kosong = 80)
Kategori    : otomatis                    (AI memilih dari kategori milik studio yang aktif)
Gaya bahasa : formal / lo-gue / lo-gue + kata kasar
Alur cerita : cerita beneran / cerita absurd
Catatan     : (opsional; di alur absurd dipakai sebagai kerangka cerita yang dikunci)
```

1. **Naskah**: AI riset & menulis naskah (naskah otomatis diperiksa: gaya bahasa, ritme kalimat, siap TTS).
2. **Suara**: salin narasi ke ElevenLabs, rekam, unggah MP3-nya di Langkah 2.
3. **Animasi & render**: AI membangun adegan 3D, memeriksa setiap adegan, lalu merender MP4.
4. **Tinjau & revisi**: tonton; tulis revisi di kotak pesan bila perlu. Tekan **Sudah final** bila sudah pas.
5. **Final**: paket unggah dibuat, folder kerja dibersihkan.

**B. Sudah punya MP3 suara** — unggah file suaramu. Studio mentranskripsi suara, AI memberi judul & kategori dari isinya,
nama folder proyek dibuat otomatis, lalu langsung lanjut ke animasi & render. Kata di rekamanmu tidak diubah.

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
| "Claude Code tidak ditemukan" | Tutup studio, jalankan Install.cmd lagi, buka studio. |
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
