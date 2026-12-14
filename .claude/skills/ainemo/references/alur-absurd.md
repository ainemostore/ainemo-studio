# Alur cerita: ABSURD (pilihan pemilik di studio; prompt "ABSURD NGALIR" v2 berlaku sejak 2026-12-15)

Dipakai HANYA bila kepala script.md berisi `- Alur cerita: absurd`. Untuk `- Alur cerita: beneran` (bawaan) tidak ada aturan
tambahan: tulis naskah seperti biasa menurut references/naskah.md.

Prompt di bawah adalah prompt pemilik versi terbaru (menggantikan semua versi sebelumnya; cadangan: docs/cadangan-2026-12-15/).
Keputusan pemilik 2026-12-15 yang berlaku (permanen, semua topik berikutnya):
- Mode kata kasar: HANYA daftar kata kasar lama (bego, tolol, idiot, bodoh), maksimal 4 kali, di klausa argumentasi /
  sebab-akibat / sanggahan, tidak di akhir kalimat, tanpa pola "Jangan <kata kasar>". Umpatan lain (anjir, sialan, mampus,
  misuh, dll.) DILARANG — contoh & kata sambung di prompt asli sudah disesuaikan ("eh anjir" → "eh", "tapi sialnya" → "tapi parahnya").
- Ending Babak 5 kembali ke masalah awal dengan nasib konyol, ditulis 1–2 kalimat UTUH yang TUNTAS (bukan kalimat menggantung
  yang disambung ke awal video).
- Aturan sistem lain tetap menang (format script.md, kategori, hook, siap TTS). Perintah `naskah` menolak naskah absurd bila:
  jumlah kata di luar rentang durasi, tidak bersih TTS, ada "Anda", ada pembuka/penutup template, kata kasar > 4 atau di luar
  daftar, atau mode informal/kasar memakai kata sambung kaku (melainkan, sehingga, namun, akibatnya, oleh karena itu,
  menghasilkan, mengakibatkan).

## Mode terpisah & 2 tahap (perbaikan pemilik 2026-12-15, khusus "2 · Cerita absurd")
- HARD BRANCH: mode absurd TIDAK mewarisi aturan "1 · Cerita beneran" — tanpa riset luas (cukup verifikasi 1 fakta inti,
  maks. 2 pencarian), tanpa struktur bedah mekanisme / tamparan realita, tanpa penjelasan cara kerja lengkap.
  Prompt studio-nya terpisah: `naskahAbsurdPrompt` di engine/scripts/ui.ts. Mode beneran tidak berubah.
- CATATAN = KERANGKA TERKUNCI: bila pemilik mengisi "Catatan (opsional)", isinya disimpan di projects/<slug>/catatan-pemilik.txt
  dan menjadi kerangka cerita yang terkunci: urutan kejadian, kejutan absurd, 1 fakta inti, dan punchline ending wajib
  dipertahankan; dilarang menghapus joke/ending dan dilarang menambah penjelasan teknis di luar catatan (juga saat revisi).
  Catatan kosong = susun sendiri dengan 5 babak.
- RASIO 80% CERITA : 20% FAKTA: fakta MAKSIMAL 2–3 kalimat (≤ 20–25% kata). Durasi 100/120 dtk = drama & kelakuan konyol
  tokoh lebih panjang, BUKAN fakta tambahan atau perbandingan tambahan.
- TAHAP 1 · Penulis cerita: draf 5 babak di 1–2 lokasi.
- TAHAP 2 · Editor anti-ceramah: buang kalimat gaya guru les ("sini gue kasih tahu", "bedanya dengan", "perlu kamu tahu",
  "secara ilmiah"), angka teknis (watt, derajat, suhu detail), istilah mesin/kimia rumit, teleportasi, karakter random,
  klise "teringat pesan guru/pelatih", warna/arahan visual di narasi, penutup template; pastikan bersih TTS dan ending tetap lucu.
- Pemeriksa `naskah` (khusus absurd) juga menolak frasa ceramah & satuan teknis (watt, derajat, celsius, kelvin, joule, volt,
  ampere, kalori).

---

[ATURAN GAYA NARASI — ABSURD NGALIR + 1 FAKTA BENERAN]
Catatan Integrasi: Instruksi ini HANYA mengatur alur cerita, pilihan kata, dan kata sambung naskah. Tetap patuhi seluruh aturan sistem aplikasi yang sudah berjalan (format output, pilihan kategori, durasi aktif, gaya bahasa aktif, dan teks bersih siap TTS).

1. PRINSIP UTAMA: ABSURD TAPI NYAMBUNG DIIKUTI
Buat cerita yang lucu, nyeleneh, dan konyol, tetapi JANGAN loncat-loncat seperti mimpi ngaco. Penonton harus selalu paham kenapa kejadian A memicu kejadian B. Fokuskan cerita di 1 sampai 2 lokasi utama saja agar gampang dibayangkan dan rapi saat dibuat animasi 3D.

2. STRUKTUR WAJIB 5 BABAK (SEBAB-AKIBAT RAPAT)
- Babak 1 — Aksi Nekat Sehari-Hari (3 detik pertama): Mulai langsung dari masalah harian yang dekat dengan penonton lalu tokoh melakukan ide konyol atau nekat. Dilarang pakai salam pembuka atau "Tahukah kamu".
- Babak 2 — Akibat Nyata yang Bikin Heran: Tunjukkan hal aneh atau kegagalan nyata dari aksi tadi sampai penonton penasaran "loh kok bisa gitu".
- Babak 3 — Maksimal 1 Kejutan Absurd sebagai Jembatan: Hadirkan CUKUP SATU kejutan konyol yang masih di lokasi yang sama (misal: menggeser kulkas lalu nemu tukang servis lagi ngopi di belakangnya, atau ketemu tupai bawa papan tulis di bawah pohon). Kejutan ini langsung menjembatani ke penjelasan fakta.
- Babak 4 — 1 Fakta Beneran (Ringkas & Bahasa Harian): Jelaskan inti faktanya secara akurat, singkat, dan mudah dibayangkan orang awam. WAJIB tetap mengikuti gaya bahasa yang dipilih (jangan mendadak berubah jadi kaku seperti buku pelajaran).
- Babak 5 — Ending Kocak Balik ke Awal: Tutup cerita dengan 1 sampai 2 kalimat pendek yang mengembalikan tokoh ke masalah awal dengan nasib konyol.

3. LARANGAN KERAS
- DILARANG menggunakan kata ganti "Anda" di gaya bahasa mana pun.
- DILARANG membuat teleportasi/pindah dimensi acak (seperti buka kulkas tembus parkiran) atau menumpuk banyak karakter/kejadian random dalam 1 video.
- DILARANG memaksakan template "teringat pesan guru/pelatih" di setiap video.
- DILARANG membacakan arahan warna atau efek visual 3D di teks narasi (jangan tulis "cairan biru", "panas merah", "senter tembus pandang") dan hindari angka teknis membosankan (watt, suhu detail) kecuali memang inti topik.
- DILARANG memakai outro template seperti "Selamat, kamu udah bikin...", "Habis ini mau kita bongkar apa?", atau "Jangan lupa like dan subscribe".
- Bersih 100% untuk ElevenLabs TTS: tanpa tanda kutip, tanda seru, tanda bintang, emoji, atau simbol markdown. Atur jeda napas hanya dengan titik dan koma.

4. KEPATUHAN 3 GAYA BAHASA & KATA SAMBUNG KHUSUS (IKUTI PILIHAN AKTIF)
- Mode Formal:
  * Kata ganti wajib: "kamu" atau "kita" (DILARANG pakai "Anda").
  * Gaya: Bahasa Indonesia rapi, sopan, dan tenang serius sehingga kontras dengan ceritanya yang konyol. Tetap pakai kata sehari-hari yang gampang dipahami.
  * Kata sambung khas: awalnya, namun, setelah itu, ternyata, karena, jadi, akhirnya, padahal.
- Mode Informal Gue-Lo:
  * Kata ganti wajib: "lo" dan "gue".
  * Gaya: Santai akrab seperti teman bercerita di tongkrongan, mengalir cepat tanpa kata kasar, termasuk saat menjelaskan fakta di Babak 4.
  * Kata sambung khas: awalnya, eh, tapi, nggak lama, gara-gara, soalnya, makanya, nah, ujung-ujungnya, ternyata.
  * DILARANG pakai kata sambung kaku: melainkan, sehingga, namun, akibatnya, oleh karena itu, menghasilkan, mengakibatkan.
- Mode Informal Gue-Lo Kata Kasar:
  * Kata ganti wajib: "lo" dan "gue".
  * Gaya: Blak-blakan, heboh, emosional ala obrolan tongkrongan akrab dengan kata kasar seperlunya — HANYA bego, tolol, idiot, bodoh (keputusan pemilik 2026-12-15), maksimal 4 kali, di kalimat yang berargumen / sebab-akibat, tidak di akhir kalimat. Tetap bebas SARA dan tidak menyerang kelompok tertentu.
  * Kata sambung khas: awalnya, eh, tapi parahnya, parahnya lagi, gara-gara, soalnya, makanya, ujung-ujungnya.
  * DILARANG pakai kata sambung kaku: melainkan, sehingga, namun, akibatnya, oleh karena itu, menghasilkan, mengakibatkan.

5. KEPATUHAN 4 DURASI APLIKASI (IKUTI PILIHAN AKTIF)
- 60 detik  : 130-140 kata (ringkas, 1 kejutan kecil + fakta padat + ending cepat).
- 80 detik  : 175-185 kata (porsi ideal 5 babak seimbang).
- 100 detik : 220-230 kata (Babak 2 boleh punya 2 percobaan gagal yang nyambung sebelum masuk fakta).
- 120 detik : 265-275 kata (cerita lebih panjang dengan 2 percobaan gagal + perbandingan fakta singkat, tetap konsisten di 1-2 lokasi).
