# Menulis naskah ainemo

Naskah dibacakan oleh suara ElevenLabs, lalu ditranskripsi Whisper dan **disejajarkan kata per kata**
dengan `## Narasi` untuk subtitle. Jadi naskah sekaligus menjadi teks subtitle. Cara menulisnya
menentukan kualitas suara *dan* ketepatan subtitle.

## Format `script.md`

```markdown
# Kenapa Kita Haus?

- Kategori: Kesehatan
- Gaya: combo
- Mood musik: tenang-positif
- Durasi: 80 dtk (±180 kata)

## Narasi

Pernah merasa haus padahal baru saja minum? …

## Catatan visual

- hook: karakter berpikir di pulau, bola tanda tanya muncul
- …

## Sumber

- https://… (klaim "dua persen")
```

Hanya bagian `## Narasi` yang dihitung, direkam, dan dipakai untuk subtitle. Jangan menaruh
arahan panggung, kurung siku, atau emoji di dalamnya.

## Panjang

| durasi | kata | adegan |
|---|---|---|
| 60 dtk | ±140 | 8–11 |
| 80 dtk | ±180 | 10–14 |
| 100 dtk | ±230 | 12–17 |
| 120 dtk | ±280 | 15–20 |

Validator memberi peringatan jika selisihnya lebih dari 15%. Suara ElevenLabs berbahasa Indonesia
rata-rata ±2,3 kata/detik.

## Struktur

1. **Hook kuat & campuran sesuai topik (0–4 dtk, diperbarui pemilik 2026-12-20 di SEMUA studio):** penonton harus berhenti scroll seketika.
   Kalimat pertama WAJIB **6–16 kata** (untuk **lo-gue cerita beneran** boleh **maks. 1 koma alami**; untuk **formal & absurd** tetap tanpa koma), memilih variasi pola yang paling kuat & cocok dari **Bank 6 Pola Hook Campuran** (jangan mengulang pola 3 video terakhir di `aset-saya/riwayat-hook.json`):
   - **Skenario langsung:** *"Kalau lo terjebak di lift yang jatuh, lompat malah bikin kepala lo hancur duluan."*
   - **Pengandaian ekstrem:** *"Gimana jadinya kalau lo nahan kencing sampai enam jam tiap hari?"*
   - **Kebiasaan harian:** *"Setiap kali lo nenggak es teh pas lagi gerah, pembuluh darah mulut lo langsung kaget."*
   - **Bongkar anggapan/mitos:** *"Kebanyakan orang mikir mesin mobil wajib dipanasin lama, padahal bensin lo kebuang percuma."*
   - **Angka/waktu menohok:** *"Cuma butuh sembilan puluh detik tanpa oksigen sebelum sel otak lo mulai rusak permanen."*
   - **Pertanyaan / kontradiksi tajam:** *"Kenapa air laut yang melimpah justru bikin tubuh lo makin dehidrasi kalau diminum?"*
   Kalimat kedua langsung mengunci rasa penasaran atau menaikkan taruhan dengan fakta bersumber dan menyambung ke penjelasan utama.
   DILARANG hanya mengulang judul mentah-mentah, salam, "Pernah nggak sih", "Tahukah kamu/lo", "di video ini", atau pembuka datar
   (*"Lagi kepanasan… lo langsung…"*). Visual frame 0 = aksi/subjek utama, kamera sudah bergerak.
2. **Alur 100% nyambung topik & TANPA ANALOGI (pemilik 2026-12-20):** setiap kalimat WAJIB langsung menjawab isi judul secara
   runtut sebab-akibat (A memicu B → B memicu C → kesimpulan). DILARANG melenceng ke info tempelan/brosur di luar judul,
   dan **DILARANG memakai analogi/perumpamaan** baik kata baku (*ibarat, bayangkan, bagaikan, laksana*) maupun kiasan lisan (*kayak/mirip/seperti pabrik, polisi, tentara, jalan tol, pompa, komputer, benteng, roket, magnet, baterai, bom waktu*). Jelaskan proses
   aslinya secara lugas dan jelas.
3. **1 Paragraf utuh khusus lo-gue cerita beneran (pemilik 2026-12-20):** untuk gaya `informal` & `kasar` dengan alur `beneran`, seluruh `## Narasi` WAJIB ditulis sebagai **1 paragraf tunggal** tanpa baris kosong pemecah paragraf agar tempo & intonasi ElevenLabs mengalir rata tanpa jeda mati antar paragraf.
4. **Isi:** 3–5 tahapan sebab-akibat yang saling nyambung. Satu gagasan = satu sampai dua kalimat = satu adegan.
5. **Payoff/twist:** fakta paling kuat disimpan dekat akhir (penting untuk Mitos vs Fakta).
6. **Penutup:** satu sampai dua kalimat tuntas yang langsung menutup jawaban judul (bukan brosur/iklan layanan masyarakat). Jangan mengarang slogan channel;
   pakai slogan hanya jika pengguna pernah memberikannya.
7. **Akhir tuntas — DILARANG kata/kalimat menggantung (aturan pemilik 2026-12-13, MENGHAPUS aturan loop naskah 2026-12-12):**
   kalimat terakhir narasi harus kalimat utuh yang selesai dan bisa berdiri sendiri. Jangan menulis akhir yang sengaja
   terpotong agar "nyambung" ke kalimat pertama (contoh terlarang: "…sebelum suatu malam nanti", "…setiap kali kamu").
   Perintah `naskah` menolak akhir yang berhenti di kata sambung/depan. Gambar akhir boleh tetap mirip frame 0
   (`"loop": true` hanya untuk visual), tetapi narasi selalu tuntas.

## Gaya bahasa & teknis TTS

- Pilihan gaya bahasa (`formal`, `informal`, `kasar`) WAJIB diikuti 100% — jangan pernah menulis gaya buku/formal lalu cuma mengganti "kamu" → "lo".
- **Tulis angka seperti diucapkan** ("dua ribu tahun", "tujuh puluh persen"). Alasannya: suara
  membacanya dengan benar, subtitle tampil sama persis dengan ucapan, dan penyelarasan Whisper
  tetap akurat.
- Singkatan ditulis lengkap atau sesuai cara diucapkan ("vitamin C" boleh, "dll." tidak).
- Tanda baca mengikuti aturan koma di bawah: titik di akhir kalimat, tanda tanya untuk pertanyaan; khusus **lo-gue cerita beneran** wajib memakai koma natural untuk jeda napas TTS (dan ditulis dalam 1 paragraf utuh), sedangkan **formal & absurd** tetap memakai diet koma lama (kalimat ≤ 18 kata tanpa koma). Hindari titik koma, tanda kurung, dan garis miring.
- Kalimat pertama tiap adegan sebaiknya diawali kata yang khas, karena 2–4 kata pertamanya
  menjadi `cue` di scene.json. Hindari dua kalimat yang dibuka dengan kata yang sama berdekatan
  ("Ini…", "Ini…"); cue bisa salah tangkap.

## Akurasi

- Cek setiap klaim faktual dengan WebSearch, terutama angka, kesehatan, sejarah, dan rekor
  ("tertua", "terbesar"). Utamakan sumber primer atau lembaga resmi (WHO, Kemenkes, jurnal,
  ensiklopedia). Tulis tautannya di `## Sumber`.
- Tubuh & Medis (X-Ray) / How to & Survival: tulis sebagai informasi umum, bukan nasihat medis. Hindari dosis, diagnosis, atau
  klaim menyembuhkan. Bila relevan, tambahkan "konsultasikan ke tenaga kesehatan".
- Jika fakta populer ternyata keliru atau diperdebatkan, katakan begitu, atau pilih sudut
  lain. Video fakta yang salah merusak kepercayaan channel.

## Serah terima ke pengguna

Jalankan `npm run ainemo -- naskah <slug>`. Perintah ini menulis `projects/<slug>/elevenlabs/narasi.txt`
berisi narasi murni tanpa markdown, sehingga bisa langsung ditempel ke ElevenLabs. Kirim juga narasinya
dalam blok kode, sebutkan bahwa hasilnya disimpan sebagai `projects/<slug>/audio/voice.mp3`, lalu tutup
dengan pertanyaan apakah voice sudah tersimpan. Rekaman sebaiknya mengikuti naskah kata per kata;
improvisasi membuat subtitle memakai hasil Whisper mentah. Storyboard baru disusun setelah suara ada.

## Gaya bahasa naskah — ATURAN MUTLAK (ditetapkan pemilik 2026-12-13; diperkuat 2026-12-20, berlaku permanen di SEMUA studio)
Pemilik memilih satu dari tiga gaya (studio: pilihan "Gaya bahasa"; chat: baris `Bahasa`). Kosong = formal.
Gaya dicatat di kepala script.md sebagai `- Gaya bahasa: formal|informal|kasar`.
1. **formal** — Bahasa Indonesia baku, sapaan "kamu" (bukan "Anda"), tanpa slang, tanpa lo/gue, tanpa kata kasar.
2. **informal** — bahasa **lo-gue lisan asli**, TANPA kata kasar. DILARANG menulis teks artikel baku lalu cuma mengganti "kamu" → "lo".
   - Gunakan diksi lo-gue asli: `lo`/`gue`, `nggak`, `udah`, `kalau`, `terus`/`habis itu`/`nggak lama`, `cuma`, `aja`, `banget`, `biar`, `pas`, `bakal`, `bikin`, `punya`, `pakai`, `bisa`, `soalnya`, `makanya`, `gara-gara`, `padahal`, `malah`, `emang`.
   - **DILARANG kata/frasa baku di gaya informal & kasar** (ditolak `naskah` di SEMUA alur, daftar `KATA_BAKU_INFORMAL` di `gaya-bahasa.ts`): `tidak`, `sudah`, `telah`, `jika`, `bila`, `apabila`, `lalu` (kata sambung), `kemudian`, `hanya`, `saja`, `sangat`, `tetapi`, `namun`, `sehingga`, `melainkan`, `akibatnya`, `oleh karena itu`, `oleh sebab itu`, `dengan demikian`, `maka dari itu`, `selain itu`, `pada saat`, `serta`, `tersebut`, `yakni`, `yaitu`, `merupakan`, `sebaiknya`, `seolah-olah`, `agar`, `supaya`, `mengapa`, `ketika`, `memiliki`, `menggunakan`, `membuat`, `menjadi`, `terjadi`, `menyebabkan`, `disebabkan`, `mengandung`, `menghasilkan`, `mengakibatkan`, `ingin`, `akan`, `dapat <kata kerja>`, `kamu`, `Anda`, `saya`, `aku`, `fenomena ini disebut`, `sesaat kemudian`, `anjuran`, `kurang efektif`, `bersuhu`.
3. **kasar** — informal lo-gue asli (mengikuti seluruh larangan kata baku di nomor 2) **ditambah kata kasar** dari daftar ini saja: **bego, tolol, idiot, bodoh** (revisi pemilik 2026-12-13: "kampungan" & "dungu" DIHAPUS, dilarang dipakai).
   - Kata kasar ini HANYA boleh di gaya nomor 3. Gaya 1 dan 2 dilarang memakainya.
   - **DILARANG meletakkan kata kasar di akhir kalimat** (sebelum titik/tanya/seru atau akhir paragraf). Selalu taruh di
     tengah kalimat, diikuti kata lain.
   - **ATURAN PEMILIK (2026-12-13, kalimat asli): "Kata kasar wajib menyatu di dalam klausa argumentasi, penjelasan
     sebab-akibat, sanggahan, atau analisis kesalahan berpikir."** Artinya kata kasar hanya muncul di kalimat yang
     berargumen/menjelaskan mengapa sesuatu salah, dan menempel pada hal yang sedang dinilai. Contoh benar:
     "Nyoba dorong pintu? Itu bego karena air di luar neken pintu dengan gaya ratusan kilogram." (sebab-akibat);
     "Mukul kaca depan itu tolol banget, karena kaca berlapis susah pecah." (argumentasi);
     "Mitos nunggu mobil penuh air itu bodoh, karena lo keburu kehabisan napas." (sanggahan + analisis kesalahan berpikir).
     DILARANG pola tempelan "Jangan bego/tolol/idiot/bodoh <kata kerja>…", kata kasar sebagai seruan/hiasan, dan
     menambah kata kasar ke kalimat yang tidak berargumen. Tidak ada kuota: lebih sedikit tapi pas lebih baik.
     `naskah` menolak pola "Jangan <kata kasar>", dan memperingatkan kalimat berkata kasar tanpa penanda argumen
     (karena, soalnya, jadi, makanya, padahal, tapi, justru, bukan, kalau, bikin, artinya, gara-gara) agar dicek ulang — jangan
     menambah "karena" secara paksa; tulis ulang kalimatnya supaya memang berargumen.
   **Kutipan asli pemilik (2026-12-13) — patokan utama bila ragu:**
   > Yang aku mau: kata-kata kasar ini kamu gunakan di kalimat yang sesuai dan masih ada hubungannya dengan narasi naskah.
   > Jangan memaksa atau dilarang memaksa kata-kata kasar yang terlalu dipaksakan.
   > Kata kasar wajib menyatu di dalam klausa argumentasi, penjelasan sebab-akibat, sanggahan, atau analisis kesalahan berpikir.
   > (Pemilik TIDAK suka pola: Jangan "bego/tolol/dungu/kampungan" … (kalimat lanjutan) — tidak nyambung & dipaksakan.)
**Hook kuat campuran + koma natural & 1 paragraf (revisi pemilik 2026-12-20):**
Tujuan: menahan scroll di 2–4 detik pertama dengan variasi hook sesuai topik dan membuat voiceover ElevenLabs mengalir alami dengan jeda napas yang tepat.
- **Hook (kalimat pertama): WAJIB kuat & campuran sesuai topik, 6–16 kata** — pilih pola yang paling cocok dari Bank 6 Pola Hook (rotasi otomatis lewat `aset-saya/riwayat-hook.json` agar 3 video terakhir tidak berpola sama).
- **Khusus lo-gue (`informal` & `kasar`) Cerita Beneran:**
  - **WAJIB 1 paragraf utuh** tanpa baris kosong pemecah paragraf di `## Narasi`.
  - **WAJIB ada tanda koma alami** (anti-0-koma & anti-overkoma): pakai koma natural untuk jeda napas TTS (mis. *"Kalau lo…, …"*, *"Pas…, …"*, sebelum *"soalnya/biar/sementara/padahal"*). Hook maks. 1 koma alami, kalimat isi maks. 2 koma, minimal ~1 koma per 55 kata, tanpa koma setelah kata sambung pembuka pendek di awal kalimat (*Eh, Nah, Tapi, Terus, Soalnya, Makanya, Awalnya, Akhirnya*).
- **Formal & Alur Absurd:** tetap memakai aturan diet koma sebelumnya (kalimat sampai 18 kata = 0 koma termasuk hook; kalimat lebih dari 18 kata = maksimal 1 koma; tanpa koma setelah kata sambung pembuka), dan tidak dibatasi 1 paragraf.
- **Kalimat isi:** mengalir wajar 8–16 kata, 100% nyambung sebab-akibat dengan judul, **TANPA analogi** (baku maupun lisan). Tetap bersih TTS (tanpa tanda kutip, tanda seru, markdown, bintang, emoji).
- Contoh salah: *"Lagi kepanasan di siang bolong lo langsung nenggak es teh manis dingin sampai kepala tiba-tiba nyut-nyutan. Pembuluh darah lo kayak jalan tol macet sehingga darah mengalir lalu memicu nyeri."* (hook datar, analogi lisan, kata baku, 0 koma).
  Contoh benar (lo-gue cerita beneran, 1 paragraf): *"Kalau lo terjebak di lift yang jatuh, lompat malah bikin kepala lo hancur duluan. Soalnya lift yang jatuh bebas meluncur sekitar delapan puluh kilometer per jam, sementara dorongan lompat terkuat kaki manusia cuma sekitar delapan kilometer per jam. Kalau lo tetap berdiri tegak, seluruh hentakan benturan bakal numpuk di kaki terus ngeremukin panggul dan tulang belakang lo."*
Perintah `naskah` MENOLAK: hook di luar 6–16 kata, hook pembuka template, kata baku di gaya informal/kasar (SEMUA alur), kata ganti bukan lo-gue di informal/kasar, analogi baku maupun lisan, narasi lo-gue cerita beneran > 1 paragraf atau 0 koma/terlalu kering atau > 1 koma di hook / > 2 koma di kalimat isi, pelanggaran diet koma pada formal/absurd, serta koma setelah kata sambung pembuka. MEMPERINGATKAN: kalimat sangat pendek (< 8 kata) lebih dari 35% naskah, kalimat > 22 kata, koma terlalu rapat di lo-gue cerita beneran, atau diksi informal terlalu tipis. Aturan keras lain tetap (kata kasar hanya gaya 3, tidak di akhir kalimat, tanpa pola "Jangan <kata kasar>", akhir tuntas).

