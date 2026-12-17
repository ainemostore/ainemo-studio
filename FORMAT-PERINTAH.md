# Format perintah video channel ini

Di studio: pilih studio di beranda (🎬 Sinematik · ⚙️ Bedah Mekanisme · 🌍 Geografi 3D Maps), tekan **＋ Buat proyek baru**, lalu pilih:
- **Belum punya naskah & suara** → isi Judul, Durasi, Kategori, Gaya bahasa, Alur cerita, Catatan.
- **Sudah punya MP3 suara** → unggah file suara; judul, kategori, dan nama folder dibuat otomatis dari isi suara.

Format yang sama bila dikirim lewat chat:

```
Judul    : 
Durasi   : 60 / 80 / 100 / 120 detik   (kosong = 80)
Studio   : sinematik / bedah-mekanisme / geografi-3d   (kosong = sinematik)
Kategori : otomatis                    (atau salah satu kategori milik studio itu)
Bahasa   : formal / informal (lo-gue) / kasar (lo-gue + kata kasar)   (kosong = formal)
Alur     : beneran / absurd            (kosong = beneran)
Catatan  :                             (opsional; di alur absurd = kerangka cerita yang dikunci)
```

Hanya **Judul** yang wajib. Contoh:

```
Judul    : Membedah Cara Kerja AC
Durasi   : 80
Kategori : otomatis
Catatan  : seri Membedah, sebutkan kenapa AC meneteskan air
```

## 12 Kategori dibagi ke tiga studio
- 🎬 **Sinematik**: How to & Survival · Simulasi "What If" · Tubuh & Medis (X-Ray) · Mitos vs Fakta · Sains & Alam ·
  Sejarah & Rekonstruksi · Psikologi & Kebiasaan · Makanan & Gizi · Uang & Ekonomi
- ⚙️ **Bedah Mekanisme**: Cara Kerja & Mekanisme · Teknologi & Inovasi
- 🌍 **Geografi 3D Maps**: Negara & Perbatasan Unik, Perbandingan Ukuran & Skala, Rute & Jalur Dunia, Peta Data & Statistik, Tempat Ekstrem & Flyover, Sejarah di Peta

Pilih "otomatis" dan Claude yang menentukan kategorinya dari judul (hanya dari kategori studio itu). Bila judul jelas
milik studio lain, proyek tidak dibuat dan studio menawarkan pindah studio. Kalau kamu memilih sendiri, Claude tetap
mengecek kecocokannya; kalau tidak cocok, Claude memakai kategori yang benar dan menjelaskan alasannya.
Pedoman lengkapnya ada di CLAUDE.md, bagian "Kategori WAJIB cocok dengan judul".
Ketiga studio memakai gaya sinematik modern yang sama; yang berbeda warna, latar, kategori, dan templatnya.

## Alur
1. Kirim format di atas → Claude riset dan menulis naskah.
2. Kamu rekam narasi di ElevenLabs → unggah `voice.mp3` (studio: Langkah 2).
3. Claude membuat animasi, still, dan render MP4.
4. Kamu tonton dan beri revisi kalau ada.
5. Setiap video selesai, Claude **wajib bertanya**:
   - "Video sudah final? Proyek boleh dibersihkan?" (yang disimpan: folder `output\<tanggal>\<judul>\` berisi MP4, SRT, sampul, dan teks unggah)
   - "Topik berikutnya apa?"
