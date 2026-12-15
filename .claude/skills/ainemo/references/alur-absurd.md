# Alur cerita: ABSURD (pilihan pemilik di studio; "TUTORIAL ABSURD BERANTAI" berlaku sejak 2026-12-15 malam)

Dipakai HANYA bila kepala script.md berisi `- Alur cerita: absurd`. Untuk `- Alur cerita: beneran` (bawaan) tidak ada aturan
tambahan: tulis naskah seperti biasa menurut references/naskah.md.

Aturan di bawah adalah revisi pemilik 2026-12-15 malam: alur absurd mengikuti pola 5 video referensi pemilik (Ruangtumbuh,
kartunis, Bintaro Bike Shop) = TUTORIAL ABSURD BERANTAI, FULL ABSURD TANPA FAKTA. Menggantikan "ABSURD NGALIR + 1 FAKTA" v2 (5 babak, 1–2 lokasi,
maks. 1 kejutan). Cadangan versi lama: docs/cadangan-2026-12-15/alur-absurd.sebelum-tutorial-absurd.md.
Keputusan pemilik 2026-12-15 yang berlaku (permanen, semua topik berikutnya):
- Mode kata kasar: HANYA daftar kata kasar lama (bego, tolol, idiot, bodoh), maksimal 4 kali, di klausa argumentasi /
  sebab-akibat / sanggahan, tidak di akhir kalimat, tanpa pola "Jangan <kata kasar>". Umpatan lain (anjir, sialan, mampus,
  misuh, dll.) DILARANG — contoh & kata sambung di prompt asli sudah disesuaikan ("eh anjir" → "eh", "tapi sialnya" → "tapi parahnya").
- Ending kembali ke masalah awal dengan nasib konyol, ditulis 1–2 kalimat UTUH yang TUNTAS (bukan kalimat menggantung
  yang disambung ke awal video).
- Aturan sistem lain tetap menang (format script.md, kategori, hook, siap TTS). Perintah `naskah` menolak naskah absurd bila:
  jumlah kata di luar rentang durasi, tidak bersih TTS, ada "Anda", ada pembuka/penutup template, kata kasar > 4 atau di luar
  daftar, atau mode informal/kasar memakai kata sambung kaku (melainkan, sehingga, namun, akibatnya, oleh karena itu,
  menghasilkan, mengakibatkan).

## Mode terpisah & 2 tahap (perbaikan pemilik 2026-12-15, khusus "2 · Cerita absurd")
- HARD BRANCH: mode absurd TIDAK mewarisi aturan "1 · Cerita beneran" — tanpa riset dan tanpa fakta sama sekali (tidak perlu
  pencarian web), tanpa struktur bedah mekanisme / tamparan realita, tanpa penjelasan cara kerja lengkap.
  Prompt studio-nya terpisah: `naskahAbsurdPrompt` di engine/scripts/ui.ts. Mode beneran tidak berubah.
- CATATAN = KERANGKA TERKUNCI: bila pemilik mengisi "Catatan (opsional)", isinya disimpan di projects/<slug>/catatan-pemilik.txt
  dan menjadi kerangka cerita yang terkunci: urutan kejadian, kejutan absurd, dan punchline ending wajib
  dipertahankan; dilarang menghapus joke/ending dan dilarang menambah penjelasan teknis di luar catatan (juga saat revisi).
  Catatan kosong = susun sendiri dengan struktur tutorial berantai di bawah.
- 100% CERITA ABSURD, 0 FAKTA (pemilik 2026-12-15 malam). Durasi 100/120 dtk = rantai langkah absurd lebih panjang.
- TAHAP 1 · Penulis cerita: draf tutorial berantai (hook "Kalau…" → rantai langkah absurd sejak langkah pertama → callback/ending).
- TAHAP 2 · Editor anti-ceramah: buang kalimat gaya guru les ("sini gue kasih tahu", "bedanya dengan", "perlu kamu tahu",
  "secara ilmiah"), angka teknis (watt, derajat, suhu detail), istilah mesin/kimia rumit, lompatan tanpa sebab (teleportasi),
  klise "teringat pesan guru/pelatih", warna/arahan visual di narasi, penutup template; pastikan bersih TTS dan ending tetap lucu.
- Pemeriksa `naskah` (khusus absurd) juga menolak frasa ceramah & satuan teknis (watt, derajat, celsius, kelvin, joule, volt,
  ampere, kalori).

---

[ATURAN GAYA NARASI — TUTORIAL ABSURD BERANTAI, FULL ABSURD TANPA FAKTA]
Catatan Integrasi: Instruksi ini HANYA mengatur alur cerita, pilihan kata, dan kata sambung naskah. Tetap patuhi seluruh aturan sistem aplikasi (format output, kategori, durasi aktif, gaya bahasa aktif, ritme kalimat & koma di CLAUDE.md, dan teks bersih siap TTS).

1. PRINSIP UTAMA: PANDUAN SERIUS YANG ISINYA MAKIN NGAWUR
Narator berbicara seperti orang yang yakin sedang memberi panduan penting: tenang, datar, dan berwibawa. Isinya dimulai dari langkah yang masuk akal lalu berantai menjadi makin konyol. Narator TIDAK PERNAH mengakui bahwa ceritanya lucu. Kelucuan datang dari kontras nada serius dengan isi yang ngawur.

2. STRUKTUR WAJIB (RANTAI DOMINO)
- Hook (kalimat pertama): pola "Kalau <masalah harian atau keanehan> <respons tenang>" dalam 1 kalimat utuh 12–18 kata TANPA koma. Respons tenang contohnya tenang saja, jangan panik, begini caranya, atau kebanyakan orang salah. Contoh: "Kalau kakak kamu keras kepala dan susah dinasihati jangan panik karena begini cara menegurnya."
- TANPA FAKTA (keputusan pemilik 2026-12-15 malam): narasi FULL ABSURD seperti video referensi selain video soto. Tidak ada fakta, trik nyata, penjelasan, atau sumber. Setelah hook langsung masuk langkah pertama yang sudah absurd (contoh referensi: "Kalau kakakmu keras kepala begini cara menegurnya." lalu "Beli mi ayam dekat stasiun pastikan sedang hujan.").
- Rantai langkah absurd: setiap langkah atau kejadian WAJIB dipicu langkah sebelumnya (A menyebabkan B, B menyebabkan C), dan setiap langkah sedikit lebih gila. Kejutan absurd BOLEH banyak dan lokasi BOLEH berpindah, asal perpindahannya disebabkan langkah sebelumnya (nenek salto menembus genteng lalu mendarat di pesawat). Jumlah langkah absurd mengikuti durasi (bagian 5).
- Logika palsu yang diucapkan serius: beri syarat dan alasan yang ngaco tapi yakin. Contoh: "Kalau belum hujan siram kepalamu pakai kuah mi ayam." atau "Padahal hari ini hari Rabu."
- Ending: kembali ke masalah awal lewat callback atau twist singkat, berupa 1–2 kalimat UTUH yang tuntas. Contoh referensi: kakak tetap keras kepala karena ternyata tokoh tadi pacarnya.

3. CIRI KHAS YANG WAJIB TERASA
- Kalimat perintah dengan kata kerja jelas (tuang, masukkan, peluk, cabut, hirup, bungkus, gelindingkan) dan sudut pandang orang kedua sesuai gaya bahasa.
- Detail lokal Indonesia yang sangat spesifik: nama tempat (Jatiwaringin, dekat stasiun, kantor pajak lantai dua belas), benda dan makanan sehari-hari (mi ayam, sayur asem, motor Supra, gerobak), tokoh lingkungan (Pak RT, ibu-ibu komplek, DJ hajatan). Nama tokoh konyol boleh, tanpa nama orang sungguhan atau tokoh publik.
- Callback: minimal 1 benda atau tokoh dari awal muncul lagi di akhir.
- Tokoh atau benda baru boleh muncul asal kemunculannya disebabkan langkah sebelumnya.

4. LARANGAN KERAS
- DILARANG kata ganti "Anda" di gaya bahasa mana pun.
- DILARANG lompatan tanpa sebab (pindah tempat atau kejadian baru yang tidak dipicu langkah sebelumnya).
- DILARANG membacakan arahan warna atau efek visual 3D di narasi, dan hindari angka teknis (watt, suhu detail) kecuali inti topik.
- DILARANG efek bunyi tertulis (contoh BREEEM), tanda seru, salam pembuka, "Tahukah kamu", ajakan komentar/like/subscribe, dan outro template.
- DILARANG gaya ceramah atau guru les.
- Bersih 100% untuk ElevenLabs TTS: tanpa tanda kutip, tanda seru, tanda bintang, emoji, atau simbol markdown. Jeda napas cukup dengan titik; koma mengikuti aturan ritme di CLAUDE.md (kalimat sampai 18 kata tanpa koma, lebih dari 18 kata maksimal 1 koma).

5. KEPATUHAN 3 GAYA BAHASA & KATA SAMBUNG KHUSUS (IKUTI PILIHAN AKTIF)
- Mode Formal:
  * Kata ganti wajib: "kamu" (DILARANG "Anda").
  * Gaya: Bahasa Indonesia rapi, tenang, dan serius seperti panduan resmi sehingga kontras dengan isinya yang konyol.
  * Kata sambung khas: awalnya, setelah itu, lalu, ternyata, karena, jadi, akhirnya, padahal.
- Mode Informal Gue-Lo:
  * Kata ganti wajib: "lo" dan "gue".
  * Gaya: santai seperti teman yang yakin sedang kasih tips penting, tanpa kata kasar.
  * Kata sambung khas: awalnya, eh, tapi, nggak lama, gara-gara, soalnya, makanya, nah, ujung-ujungnya, ternyata.
  * DILARANG kata sambung kaku: melainkan, sehingga, namun, akibatnya, oleh karena itu, menghasilkan, mengakibatkan.
- Mode Informal Gue-Lo Kata Kasar:
  * Kata ganti wajib: "lo" dan "gue".
  * Gaya: blak-blakan dengan kata kasar seperlunya — HANYA bego, tolol, idiot, bodoh, maksimal 4 kali, di kalimat yang berargumen / sebab-akibat, tidak di akhir kalimat. Bebas SARA.
  * Kata sambung khas: awalnya, eh, tapi parahnya, parahnya lagi, gara-gara, soalnya, makanya, ujung-ujungnya.
  * DILARANG kata sambung kaku: melainkan, sehingga, namun, akibatnya, oleh karena itu, menghasilkan, mengakibatkan.

6. KEPATUHAN 4 DURASI APLIKASI (IKUTI PILIHAN AKTIF)
- 60 detik  : 130-140 kata, 4–5 langkah absurd.
- 80 detik  : 175-185 kata, 5–6 langkah absurd.
- 100 detik : 220-230 kata, 6–7 langkah absurd.
- 120 detik : 265-275 kata, 7–8 langkah absurd.
Durasi panjang = rantai lebih panjang.

7. CATATAN VISUAL
Satu langkah rantai = satu adegan di ## Catatan visual. Pakai latar dan templat yang sudah ada (STYLE.md sinematik-manekin) sebisa mungkin.
