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

1. **Hook penahan scroll (0–3 dtk, paling lambat 5 dtk) — aturan pemilik 2026-12-13:** penonton harus berhenti scroll
   di 3–5 detik pertama. Kalimat pertama 12–18 kata dalam 1 kalimat utuh tanpa koma (revisi pemilik 2026-12-15), langsung menempatkan PENONTON di
   situasi/taruhan nyata ("Mobil lo nyemplung ke sungai pas hujan deras dan pintunya nggak bisa dibuka."). Kalimat kedua (selesai sebelum detik 5) menaikkan taruhan atau membuka rasa penasaran dengan
   fakta yang benar: angka mengejutkan, batas waktu, bahaya, atau "kebanyakan orang salah/nggak tahu…" (wajib bersumber).
   Tanpa salam, tanpa "di video ini", tanpa pengantar pelan. Visual frame 0 = aksi/subjek utama, kamera sudah bergerak.
   Contoh: "Mobil lo nyemplung ke sungai. Lo cuma punya enam puluh detik sebelum mobil ini jadi kuburan lo."
2. **Janji:** satu kalimat tentang apa yang akan diketahui penonton.
3. **Isi:** 3–5 poin. Satu poin = satu sampai dua kalimat = satu adegan. Urutkan dari yang
   mudah dibayangkan menuju yang paling mengejutkan.
4. **Payoff/twist:** fakta paling kuat disimpan dekat akhir (penting untuk Mitos vs Fakta).
5. **Penutup:** satu kalimat ringkasan atau ajakan ringan. Jangan mengarang slogan channel;
   pakai slogan hanya jika pengguna pernah memberikannya.
6. **Akhir tuntas — DILARANG kata/kalimat menggantung (aturan pemilik 2026-12-13, MENGHAPUS aturan loop naskah 2026-12-12):**
   kalimat terakhir narasi harus kalimat utuh yang selesai dan bisa berdiri sendiri. Jangan menulis akhir yang sengaja
   terpotong agar "nyambung" ke kalimat pertama (contoh terlarang: "…sebelum suatu malam nanti", "…setiap kali kamu").
   Perintah `naskah` menolak akhir yang berhenti di kata sambung/depan. Gambar akhir boleh tetap mirip frame 0
   (`"loop": true` hanya untuk visual), tetapi narasi selalu tuntas.

## Gaya bahasa

- Bahasa Indonesia lisan yang baku-santai: "kamu", kalimat 6–14 kata, satu gagasan per kalimat.
- **Tulis angka seperti diucapkan** ("dua ribu tahun", "tujuh puluh persen"). Alasannya: suara
  membacanya dengan benar, subtitle tampil sama persis dengan ucapan, dan penyelarasan Whisper
  tetap akurat.
- Singkatan ditulis lengkap atau sesuai cara diucapkan ("vitamin C" boleh, "dll." tidak).
- Tanda baca adalah jeda bagi suara dan penanda halaman subtitle: titik di akhir kalimat,
  koma untuk jeda pendek, tanda tanya untuk pertanyaan. Hindari titik koma, tanda kurung, dan
  garis miring.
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

## Gaya bahasa naskah — ATURAN MUTLAK (ditetapkan pemilik 2026-12-13, berlaku permanen)
Pemilik memilih satu dari tiga gaya (studio: pilihan "Gaya bahasa"; chat: baris `Bahasa`). Kosong = formal.
Gaya dicatat di kepala script.md sebagai `- Gaya bahasa: formal|informal|kasar`.
1. **formal** — Bahasa Indonesia baku, sapaan "kamu", tanpa slang, tanpa lo/gue, tanpa kata kasar.
2. **informal** — lisan santai **lo-gue** (lo, gue, nggak, aja, sih, kok, deh), TANPA kata kasar.
3. **kasar** — informal lo-gue **ditambah kata kasar** dari daftar ini saja: **bego, tolol, idiot, bodoh** (revisi pemilik 2026-12-13: "kampungan" & "dungu" DIHAPUS, dilarang dipakai).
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
     (karena, soalnya, jadi, makanya, padahal, tapi, justru, bukan, kalau, bikin, artinya) agar dicek ulang — jangan
     menambah "karena" secara paksa; tulis ulang kalimatnya supaya memang berargumen.
   **Kutipan asli pemilik (2026-12-13) — patokan utama bila ragu:**
   > Yang aku mau: kata-kata kasar ini kamu gunakan di kalimat yang sesuai dan masih ada hubungannya dengan narasi naskah.
   > Jangan memaksa atau dilarang memaksa kata-kata kasar yang terlalu dipaksakan.
   > Kata kasar wajib menyatu di dalam klausa argumentasi, penjelasan sebab-akibat, sanggahan, atau analisis kesalahan berpikir.
   > (Pemilik TIDAK suka pola: Jangan "bego/tolol/dungu/kampungan" … (kalimat lanjutan) — tidak nyambung & dipaksakan.)
**Ritme kalimat & koma — SEMUA gaya, SEMUA alur (revisi pemilik 2026-12-15; revisi koma 2026-12-15 malam: kalimat sampai 18 kata TANPA koma di seluruh narasi):**
Tujuan: voiceover ElevenLabs mengalir seperti orang bercerita, tidak patah-patah, hook tidak terasa kepotong.
- **Hook (kalimat pertama): WAJIB 12–18 kata dalam 1 kalimat utuh TANPA koma** (±3,5–5 dtk audio) — masalah + pemicunya tersampaikan
  dalam satu tarikan napas mulus.
- **Kalimat isi: mayoritas 10–16 kata**, mengalir seperti obrolan santai.
- **Kalimat pendek 5–8 kata HANYA sesekali** sebagai penekanan di momen kaget, twist, atau punchline akhir.
- **Diet koma (seluruh narasi, bukan hanya hook):** kalimat sampai 18 kata = 0 koma — rangkaian 12–18 kata wajib mengalir tanpa
  jeda koma; kalimat lebih dari 18 kata = maksimal 1 koma; DILARANG koma setelah
  kata sambung pembuka (Eh, Nah, Tapi, Terus, Lalu, Soalnya, Makanya, Awalnya, Akhirnya, Gara-gara itu) — tulis langsung
  mengalir ("Eh setengah jam kemudian kamar malah makin gerah.").
- Tetap bersih TTS (tanpa tanda kutip, tanda seru, markdown, bintang, emoji).
- Contoh salah: "Kamar lo gerah banget, jam dua siang. Lo buka pintu kulkas, lebar-lebar. Eh, lo malah kipasan."
  Contoh benar: "Lagi kepanasan gara-gara AC kamar mati lo malah nekat buka pintu kulkas lebar-lebar biar sekamar adem.
  Awalnya lo duduk santai sambil kipasan pakai tutup panci. Eh setengah jam kemudian kamar malah makin gerah."
Perintah `naskah` MENOLAK: hook di luar 12–18 kata, koma pada kalimat sampai 18 kata (termasuk hook), > 1 koma pada kalimat > 18 kata, koma setelah
kata sambung pembuka. MEMPERINGATKAN: kalimat pendek (< 10 kata) lebih dari 25% naskah, kalimat > 22 kata. Aturan keras lain
tetap (kata kasar hanya gaya 3, tidak di akhir kalimat, tanpa pola "Jangan <kata kasar>", akhir tuntas).

