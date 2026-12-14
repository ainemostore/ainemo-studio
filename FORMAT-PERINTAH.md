# Format perintah video channel ini

Di studio: tekan **＋ Buat proyek baru**, lalu pilih:
- **Belum punya naskah & suara** → isi Judul, Durasi, Kategori, Gaya bahasa, Alur cerita, Catatan.
- **Sudah punya MP3 suara** → unggah file suara; judul, kategori, dan nama folder dibuat otomatis dari isi suara.

Format yang sama bila dikirim lewat chat:

```
Judul    : 
Durasi   : 60 / 80 / 100 / 120 detik   (kosong = 80)
Kategori : otomatis                    (atau salah satu dari 12 kategori di bawah)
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

## 12 Kategori
1. Cara Kerja & Mekanisme · 2. How to & Survival · 3. Simulasi "What If" · 4. Tubuh & Medis (X-Ray) ·
5. Mitos vs Fakta · 6. Sains & Alam · 7. Teknologi & Inovasi · 8. Sejarah & Rekonstruksi ·
9. Geografi & Fakta Dunia · 10. Psikologi & Kebiasaan · 11. Makanan & Gizi · 12. Uang & Ekonomi

Pilih "otomatis" dan Claude yang menentukan kategorinya dari judul. Kalau kamu memilih sendiri, Claude tetap
mengecek kecocokannya; kalau tidak cocok, Claude memakai kategori yang benar dan menjelaskan alasannya.
Pedoman lengkapnya ada di CLAUDE.md, bagian "Kategori WAJIB cocok dengan judul".
Kategori tidak mengubah gaya animasi: semua video tetap bergaya sinematik.

## Alur
1. Kirim format di atas → Claude riset dan menulis naskah.
2. Kamu rekam narasi di ElevenLabs → unggah `voice.mp3` (studio: Langkah 2).
3. Claude membuat animasi, still, dan render MP4.
4. Kamu tonton dan beri revisi kalau ada.
5. Setiap video selesai, Claude **wajib bertanya**:
   - "Video sudah final? Proyek boleh dibersihkan?" (yang disimpan: folder `output\<tanggal>\<judul>\` berisi MP4, SRT, sampul, dan teks unggah)
   - "Topik berikutnya apa?"
