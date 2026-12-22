# ainemo Studio 1.2.11 — pabrik video animasi 3D (Remotion + three.js)

Ini edisi jual ainemo Studio yang dipasang oleh pembeli. "Pemilik channel" / "pengguna" di bawah berarti pembeli ini.
Baca seluruhnya sebelum bekerja di folder ini.

## Khusus edisi ini
- **Nama channel & logo pengguna**: `config.json` (channelName, handle) dan `brand/logo.png`. Pakai nama channel
  itu bila perlu menyebut channel (mis. paket unggah). Jangan menyebut channel atau merek lain.
- **Mesin AI milik pengguna sendiri (salah satu, dipilih di Pengaturan awal)**: akun Claude, **API KEY pribadi**
  (ainemo.store 99 model lewat `ANTHROPIC_BASE_URL=https://ainemo.store` + model pilihan pengguna, atau API key Anthropic
  resmi; disimpan di `engine/.secrets.json`), atau Antigravity CLI dengan akun Google pengguna (membaca `AGENTS.md`).
  Saat memakai API KEY pribadi, kamu mungkin berjalan di atas model non-Claude: tetap ikuti semua aturan di file ini.
  Jangan pernah menampilkan atau menyalin API key.
- **Akun milik pengguna sendiri**: Claude Code login dengan akun Claude pengguna (bila memilih mesin itu); suara direkam di akun ElevenLabs
  pengguna; token Sketchfab (opsional) milik pengguna di `engine/.secrets.json`. Jangan pernah menyalin token,
  `license.key`, atau isi `.secrets.json` ke chat, kode, log, atau output.
- **Lisensi produk**: bila perintah `npm run ainemo -- …` berhenti dengan pesan lisensi, minta pengguna membuka studio
  → Pengaturan awal. Jangan mencoba melewati atau mengubah pemeriksaan lisensi.
- **Remotion**: gratis untuk individu & tim hingga 3 orang; organisasi 4 orang atau lebih wajib lisensi Remotion
  sendiri (lihat `LISENSI-PIHAK-KETIGA.md`).
- **Render**: Windows dengan GPU NVIDIA bila ada (`--gl=angle`); tanpa GPU tetap jalan tetapi lebih lambat.
- **MODE TEMPLAT HIBRIDA (edisi pembeli, 2026-12-15; per studio sejak 2026-12-16; Geografi v7 sejak 2026-12-21)**: susun adegan dari templat siap pakai MILIK STUDIO PROYEK di scene.json lebih dulu — studio Sinematik: `manekin-aksi` (params latar rumah|dapur|lorong|studio × aksi berdiri|tunjuk|jalan|lari|duduk|bangun|angkat|dorong|tarik|merangkak|jongkok, kamera lebar|dekat|samping|depan, mulai, arah, palet, asap, api, kulkas) dan templat infografik (stat-hero, crowd-ratio, compare-bars, cycle, hero-headline, xray-organ, benar-salah, kurva-data, ikon-kaca); studio Bedah Mekanisme: cutaway-model, model-showcase, bongkar-mesin, aliran-dalam (`styles/bedah-mekanisme/STYLE.md`); studio Geografi 3D (VERSI 7): padukan adegan andalan Buku Visual + 10 andalan dimensi `dim-*` (maks. 2× per mode dimensi dalam 1 video) + **adegan 3D kustom sekali-pakai khusus topik** (`engine/src/cinematic/pribadi/<slug>.tsx`, `params.andalan: "kustom"`, panduan `.claude/skills/geografi-3d-nyata/SKILL.md` & `styles/geografi-3d/STYLE.md`) agar setiap video unik. Di SEMUA 5 studio, seluruh kode `pribadi/<slug>.tsx` otomatis dihapus saat `clean <slug> --yes` dan storyboard wajib bersih (0 masalah & 0 kedip) sebelum render. Templat studio lain ditolak validator. Sebutkan di ringkasan adegan mana yang memakai kode kustom beserta alasannya. Detail params Sinematik: `.claude/skills/ainemo/references/sinematik.md` → "Templat manekin-aksi".
- **Lisensi per studio**: studio yang tidak termasuk lisensi pengguna terkunci; perintah engine untuk proyek studio itu berhenti dengan pesan lisensi. Jangan mencoba melewatinya — sarankan pengguna menghubungi penjual.



## Tujuan
Membuat video edukasi/fakta vertikal secara berulang. Pengguna cukup memberi **judul**; Claude menentukan kategori,
menulis naskah, membangun adegan 3D, lalu merender MP4.


## Format perintah pemilik (sejak 2026-12-12)
Pemilik memulai video dengan format ini (di chat atau di form ainemo studio):
```
Judul    : <judul video>
Durasi   : 60 / 80 / 100 / 120 detik   (kosong = 80)
Kategori : <salah satu kategori milik studio> atau "otomatis"   (kosong = otomatis)
Format   : otomatis / penjelasan / mitos-fakta / what-if / how-to / kisah   (kosong = otomatis; lihat "Format cerita")
Catatan  : <opsional: sudut pandang, fakta yang wajib masuk, gaya seri mis. "Membedah">
Bahasa   : formal / informal (lo-gue) / kasar (lo-gue + kata kasar)   (kosong = formal)
Alur     : beneran / absurd   (kosong = beneran)
Style    : sinematik-manekin / bedah-mekanisme / geografi-3d / anatomi-3d / explainer-dokumenter   (kosong = sinematik-manekin; lihat "Lima studio gaya")
```
Hanya **Judul** yang wajib. Claude yang menentukan slug, mood musik, palet, naskah, dan seluruh adegan.
**Kata "Karakter 3D" / "karakter" / "orang" di Catatan atau naskah = tokoh utama resmi style proyek** (style
`sinematik-manekin`: TOKOH UTAMA KAPSUL `TokohUtama`, tanpa ditanyakan; id style tetap `sinematik-manekin`). **Karakter (keputusan pemilik 2026-12-16, menggantikan manekin kayu): TOKOH UTAMA = karakter kartun 3D kapsul `TokohUtama` (`engine/src/cinematic/kapsul.tsx`)** — cowok ±24 tahun, rambut textured crop + fade samping warna hitam kecokelatan (rujukan foto pemilik), kaos hitam lengan pendek, celana levis, sepatu hitam; tampilannya dikunci di `TOKOH_UTAMA` dan sama di semua video. Manekin kayu TIDAK dipakai lagi kecuali pemilik memintanya. **Karakter tambahan/lain** (ibu-ibu, bapak-bapak, warga, penjual, pembeli, petugas, pejabat, presiden, kerumunan, dll.) wajib dipisahkan dari tokoh utama dan memakai `Kapsul` jenis `bapak` / `ibu` / `cowok` / `cewek` (wajah kartun, tubuh kapsul berbaju, tangan bulat, tanpa papan nama bertulisan) sesuai gender & umur. Rangka & gerak keduanya = pustaka gerak yang sudah di-ACC (`gerak/*.ts`, rangka `solveMannequin`).
Setiap aksi karakter utama dipecah menjadi langkah nyata berurutan
(raih → pegang → tarik/dorong → lepas, tumpuan diam) dan dibuat sebagai gerak prosedural; aksi yang belum ada di pustaka
wajib lolos klip uji dulu. Detail per style: `styles/<id>/STYLE.md`.

## Gaya bahasa naskah — ATURAN MUTLAK (ditetapkan pemilik 2026-12-13; diperkuat 2026-12-20, berlaku permanen di SEMUA studio)
Pemilik memilih satu dari tiga gaya (studio: pilihan "Gaya bahasa"; chat: baris `Bahasa`). Kosong = formal.
Gaya dicatat di kepala script.md sebagai `- Gaya bahasa: formal|informal|kasar`.
1. **formal** — Bahasa Indonesia baku, sapaan "kamu" (bukan "Anda"), tanpa slang, tanpa lo/gue, tanpa kata kasar.
2. **informal** — bahasa **lo-gue lisan asli**, TANPA kata kasar. DILARANG menulis teks buku/artikel baku lalu cuma mengganti "kamu" → "lo".
   - Wajib pakai diksi lo-gue asli: `lo`/`gue`, `nggak`, `udah`, `kalau`, `terus`/`habis itu`/`nggak lama`, `cuma`, `aja`, `banget`, `biar`, `pas`, `bakal`, `bikin`, `punya`, `pakai`, `bisa`, `soalnya`, `makanya`, `gara-gara`, `padahal`, `malah`, `emang`.
   - **DILARANG kata/frasa baku atau buku di gaya informal & kasar** (ditolak keras oleh perintah `naskah` di SEMUA alur, baik cerita beneran maupun absurd — daftar pusat `KATA_BAKU_INFORMAL` di `engine/scripts/lib/gaya-bahasa.ts`): `tidak`, `sudah`, `telah`, `jika`, `bila`, `apabila`, `lalu` (sebagai kata sambung), `kemudian`, `hanya`, `saja`, `sangat`, `tetapi`, `namun`, `sehingga`, `melainkan`, `akibatnya`, `oleh karena itu`, `oleh sebab itu`, `dengan demikian`, `maka dari itu`, `selain itu`, `pada saat`, `serta`, `tersebut`, `yakni`, `yaitu`, `merupakan`, `sebaiknya`, `seolah-olah`, `agar`, `supaya`, `mengapa`, `ketika`, `memiliki`, `menggunakan`, `membuat`, `menjadi`, `terjadi`, `menyebabkan`, `disebabkan`, `mengandung`, `menghasilkan`, `mengakibatkan`, `ingin`, `akan`, `dapat <kata kerja>`, `kamu`, `Anda`, `saya`, `aku`, `fenomena ini disebut`, `sesaat kemudian`, `anjuran`, `kurang efektif`, `bersuhu`, frasa ceramah/artikel/brosur.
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

**Alur lurus nyambung & TANPA ANALOGI — SEMUA gaya, SEMUA studio (keputusan pemilik 2026-12-20, permanen):**
- **Wajib 100% nyambung terus dengan judul dan isi:** setiap kalimat wajib langsung menjelaskan inti judul secara runtut sebab-akibat (A memicu B → B memicu C → jawaban tuntas). DILARANG melenceng ke fakta tempelan, info brosur/iklan layanan masyarakat, atau kalimat pengisi di luar topik judul.
- **DILARANG analogi-analogi / perumpamaan:** jangan memakai perbandingan mengada-ada baik kata baku (*ibarat, bayangkan, bagaikan, laksana, umpamakan*) maupun kiasan lisan (*kayak/mirip/seperti jalan tol, pompa, pabrik, polisi, tentara, komputer, benteng, roket, magnet, baterai, bom waktu*). Jelaskan langsung mekanisme dan fakta yang sebenarnya terjadi secara jelas dan mudah dipahami.

**Hook kuat & campuran + koma natural & 1 paragraf — revisi pemilik 2026-12-20, permanen di SEMUA studio:**
Tujuan: menahan scroll seketika di 2–4 detik pertama dengan variasi pembuka yang selalu segar sesuai topik, dan membuat voiceover ElevenLabs mengalir alami dengan jeda napas yang tepat.
- **Hook (kalimat pertama): WAJIB kuat & nampol, 6–16 kata** (menggantikan aturan lama 6–14 kata). DILARANG hanya mengulang judul mentah-mentah atau memakai pembuka datar/template (*"Lagi kepanasan… lo langsung…"*, *"Pernah nggak sih…"*, *"Tahukah lo…"*). Kalimat ke-2 langsung mengunci rasa penasaran dan menyambung ke proses inti.
- **Bank 6 Pola Hook Campuran sesuai topik** (`POLA_HOOK` di `gaya-bahasa.ts`, rotasi otomatis lewat `aset-saya/riwayat-hook.json` agar 3 video terakhir tidak memakai pola yang sama):
  1. Skenario langsung: *"Kalau lo [situasi topik], [konsekuensi mengejutkan]."*
  2. Pengandaian ekstrem: *"Gimana jadinya kalau lo [skenario topik]?"*
  3. Kebiasaan harian: *"Setiap kali lo [aksi harian], [efek tersembunyi di topik]."*
  4. Bongkar anggapan/mitos: *"Kebanyakan orang mikir [mitos], padahal [fakta tajam]."*
  5. Angka/waktu menohok: *"Cuma butuh [waktu/angka kecil] buat [efek besar di topik]."*
  6. Pertanyaan / kontradiksi tajam: *"Kenapa [fenomena nyata] bisa [akibat ekstrem]?"* atau *"Yang… malah…"*
- **KHUSUS narasi lo-gue (`informal` & `kasar`) + Cerita Beneran (aturan permanen 2026-12-20):**
  - **WAJIB 1 paragraf utuh:** seluruh `## Narasi` ditulis menyambung dalam **1 paragraf tunggal** tanpa baris kosong pemecah paragraf (mencegah jeda mati & perubahan intonasi mendadak di ElevenLabs).
  - **WAJIB ada tanda koma alami** (Validator Koma Cerdas — anti-0-koma & anti-overkoma): pakai koma natural untuk jeda napas TTS (mis. *"Kalau lo…, …"*, *"Pas…, …"*, sebelum *"soalnya/biar/sementara/padahal"*, atau rincian). Hook boleh **maks. 1 koma alami**, kalimat isi **maks. 2 koma**, minimal ~1 koma per 55 kata (menolak 0 koma atau terlalu kering), tetap DILARANG koma setelah kata sambung pembuka pendek di awal kalimat (*Eh, Nah, Tapi, Terus, Soalnya, Makanya, Awalnya, Akhirnya*).
- **Formal & Alur Absurd:** tetap memakai aturan diet koma sebelumnya (kalimat sampai 18 kata = 0 koma, termasuk hook; kalimat lebih dari 18 kata = maksimal 1 koma; tanpa koma setelah kata sambung pembuka), dan tidak dibatasi 1 paragraf.
- **Kalimat isi:** mengalir wajar 8–16 kata, satu gagasan jelas per kalimat, saling menyambung sebab-akibat. Tetap bersih TTS (tanpa tanda kutip, tanda seru, markdown, bintang, emoji).
- Contoh narasi lo-gue cerita beneran yang benar (1 paragraf, hook campuran kuat, ada koma natural, tanpa analogi): *"Kalau lo terjebak di lift yang jatuh, lompat malah bikin kepala lo hancur duluan. Soalnya lift yang jatuh bebas meluncur sekitar delapan puluh kilometer per jam, sementara dorongan lompat terkuat kaki manusia cuma sekitar delapan kilometer per jam. Kalau lo tetap berdiri tegak, seluruh hentakan benturan bakal numpuk di kaki terus ngeremukin panggul dan tulang belakang lo."*
Perintah `naskah` MENOLAK: hook di luar 6–16 kata, hook pembuka template, kata baku di gaya informal/kasar (SEMUA alur), kata ganti bukan lo-gue di informal/kasar, analogi baku maupun lisan, narasi lo-gue cerita beneran > 1 paragraf atau 0 koma/terlalu kering atau > 1 koma di hook / > 2 koma di kalimat isi, pelanggaran diet koma pada formal/absurd, serta koma setelah kata sambung pembuka. MEMPERINGATKAN: kalimat sangat pendek (< 8 kata) lebih dari 35% naskah, kalimat > 22 kata, koma terlalu rapat di lo-gue cerita beneran, atau diksi lisan informal terlalu tipis. Aturan keras lain tetap (kata kasar hanya gaya 3, tidak di akhir kalimat, tanpa pola "Jangan <kata kasar>", akhir tuntas).

**Alur cerita (pemilik 2026-12-15):** pilihan "Alur cerita" di studio (chat: baris `Alur : beneran / absurd`, kosong = beneran),
dicatat di kepala script.md `- Alur cerita: beneran|absurd`. Beneran = tanpa aturan alur tambahan (untuk gaya lo-gue mengikuti aturan 1 paragraf + koma natural + hook campuran di atas). Absurd = WAJIB ikuti
`.claude/skills/ainemo/references/alur-absurd.md` (revisi pemilik 2026-12-15 malam "TUTORIAL ABSURD BERANTAI" dari 5 video
referensi: hook "Kalau…" + respons tenang 6–16 kata tanpa koma, FULL ABSURD TANPA FAKTA, rantai langkah absurd sebab-akibat yang boleh
banyak kejutan & pindah lokasi, nada serius/datar, detail lokal spesifik, callback; kata sambung khas per gaya bahasa, "Anda" dilarang di semua gaya; disetujui 2026-12-15: kata kasar HANYA daftar lama
bego/tolol/idiot/bodoh maks. 4 di kalimat berargumen — umpatan lain dilarang; ending kembali ke masalah awal dengan
nasib konyol lewat callback/twist, wajib kalimat utuh yang tuntas).
Revisi naskah juga mengikuti alur yang tercatat di script.md.

**Hook & akhir (aturan pemilik 2026-12-13; diperbarui 2026-12-20):** hook wajib kuat & campuran sesuai topik di 2–4 detik pertama (kalimat 1 = 6–16 kata; lo-gue cerita beneran boleh maks. 1 koma alami, formal/absurd tanpa koma; rotasi pola otomatis lewat `aset-saya/riwayat-hook.json`; kalimat 2 langsung menyambung & mengunci rasa penasaran). Akhir narasi WAJIB tuntas: DILARANG kata/kalimat
menggantung yang disambung ke awal video (aturan loop naskah lama dihapus) dan hindari penutup gaya brosur. Detail: `references/naskah.md` → Struktur.

### Format cerita (keputusan pemilik 2026-12-17; diperkuat 2026-12-20; khusus Geografi 3D disederhanakan 2026-12-21)
Format = CARA bercerita, terpisah dari kategori (topik) dan studio. Dicatat di kepala script.md `- Format: <id>`
(studio: pilihan "🧩 Format"; chat: baris `Format`; kosong/otomatis = Claude memilih dari judul). Daftar resmi: `engine/src/scene/format.ts`.
**Khusus Studio Geografi 3D Maps (keputusan pemilik 2026-12-21):** dropdown `Format` dan `Alur cerita` disembunyikan di form Proyek Baru (`engine/ui/app.js`, otomatis `penjelasan` + `beneran`) agar fokus murni pada kategori Geografi (kini 7) (pada studio lainnya selain Geografi 3D tetap tampil seperti biasa).
Di studio (`ownerSettings`, `engine/scripts/ui.ts`), format cerita WAJIB diteruskan ke SETIAP tahap AI (naskah, animasi & render,
revisi, lanjut, paket) agar pola visual & warna babak di `styles/<id>/STYLE.md` selalu diikuti sampai render; tampil sebagai chip `🧩`
di halaman proyek dan dilengkapi keterangan korelasi dinamis (`#adv-hint`: Topik × Gaya cerita × Mood musik) di form Proyek Baru.
| id | Nama | Pola naskah & visual | Mood musik |
|---|---|---|---|
| `penjelasan` | Penjelasan (bawaan) | apa/kenapa/bagaimana sebuah topik | ikut kategori |
| `mitos-fakta` | Mitos vs Fakta | hook = klaim populer → uji/bukti → putusan fakta; visual benar vs salah, pembuktian 3D, twist dekat akhir | twist-misterius |
| `what-if` | Simulasi "What If" | pengandaian → akibat berantai langkah demi langkah → kesimpulan; visual simulasi, skala ekstrem | megah-petualangan |
| `how-to` | How to (langkah praktis) | masalah → langkah berurutan → hasil; visual cara salah vs benar | ikut kategori |
| `kisah` | Kisah (kronologi) | awal → titik balik → akhir, urut waktu | ikut kategori |
Tanda di judul: "Benarkah/Mitos/…atau hoaks?/Apakah benar" → mitos-fakta; "Bagaimana jika/Apa yang terjadi kalau/What if/
Seandainya" → what-if; "Kisah/Tragedi/Tenggelamnya/Asal-usul/Detik-detik" → kisah; "Cara …(bukan cara kerja)/Langkah/Tips" → how-to.
Contoh lintas studio: "Mitos Mesin Mobil Harus Dipanaskan" → Bedah Mekanisme · Cara Kerja & Mekanisme · mitos-fakta;
"Bagaimana Jika Indonesia Tanpa Pulau Jawa" → Geografi · Peta Data & Statistik · what-if. Cara menerapkan format di tiap
studio: bagian "Format cerita" di `styles/<id>/STYLE.md`. Proyek lama berkategori "Mitos vs Fakta" / 'Simulasi "What If"'
tetap diterima (formatnya dibaca dari kategori lama).

### Kategori WAJIB cocok dengan judul
Kategori menentukan mood musik dan palet, jadi tidak boleh meleset. Selalu cocokkan judul dengan pedoman di bawah,
**termasuk saat pemilik sudah memilih kategori**. Bila pilihan pemilik tidak cocok dengan isi judul, pakai kategori yang
benar, lalu sebutkan perubahan beserta alasannya dalam satu kalimat (di chat, atau di ringkasan studio).
Bila Kategori "otomatis" atau kosong, Claude WAJIB memilih sendiri sesuai judul — hanya dari kategori milik studio proyek (lihat "Lima studio gaya").
**Kategori = TOPIK judul** (isinya tentang apa). Kata "Benarkah/Mitos/Bagaimana jika/What if" TIDAK menentukan kategori
maupun studio — itu FORMAT cerita (lihat "Format cerita" di bawah); abaikan kata itu dan nilai topiknya.
Urutan cek (pakai yang pertama cocok; nomor 1–2 lama "Mitos vs Fakta" & "Simulasi What If" kini FORMAT, 2026-12-17):
3. **How to & Survival**: cara melakukan/menyelamatkan diri ("Cara selamat…", "Apa yang harus dilakukan saat…",
   pertolongan pertama, trik praktis).
4. **Sejarah & Rekonstruksi**: peristiwa, tokoh, penemuan, tragedi/misteri di masa lalu ("Kisah…", "Asal-usul…",
   "Tenggelamnya…", "Siapa penemu…").
5. **Studio Anatomi 3D (4 kategori, pemilik 2026-12-17; menggantikan "Tubuh & Medis (X-Ray)")**: tubuh manusia →
   **Organ & Cara Kerja Tubuh** (cara kerja organ & sistem), **Penyakit & Pertahanan Tubuh** (virus, bakteri, imun, penyakit),
   **Kebiasaan & Efek ke Tubuh** (rokok, begadang, gula, duduk lama, olahraga), **Tubuh di Batas Ekstrem** (ketinggian,
   dingin, tanpa air, luar angkasa). Perjalanan makanan di dalam tubuh → studio ini; makanannya sendiri → Makanan & Gizi.
6. **Makanan & Gizi**: makanan/minuman, gizi, pencernaan, proses produksi makanan, sains kuliner.
7. **Psikologi & Kebiasaan**: pikiran, emosi, perilaku, ilusi, dopamin, fokus, produktivitas, kebiasaan mental.
8. **Uang & Ekonomi**: uang, kekayaan, bank, inflasi, harga, investasi, rantai pasok.
9. **Cara Kerja & Mekanisme**: cara kerja/bagian dalam benda atau mesin yang sudah ada (seri "Membedah <benda>":
   kulkas, AC, mesin mobil, pesawat, lift, kunci). Fokusnya mekanisme fisik yang bisa dibongkar.
10. **Teknologi & Inovasi**: teknologi digital/canggih dan masa depan (microchip/CPU, AI, internet, satelit, energi baru,
    megastruktur masa depan). Fokusnya sinyal/data/inovasi, bukan bongkar mesin harian.
11. **Geografi (studio Geografi 3D Maps, 7 kategori — pemilik 2026-12-16 & 2026-12-22)**: topik yang lulus "uji peta" (sebagian besar
    adegannya bisa diceritakan di atas peta/globe/rute/perbandingan skala). Pilih salah satu: **Negara & Perbatasan Unik**,
    **Perbandingan Ukuran & Skala**, **Rute & Jalur Dunia**, **Peta Data & Statistik**, **Tempat Ekstrem & Flyover**,
    **Sejarah di Peta** (definisi & templat: `styles/geografi-3d/STYLE.md`). Fenomena alam yang intinya mekanisme/kimia/
    mikroba → Sains & Alam (no. 12), walaupun menyebut nama tempat. Kategori lama "Geografi & Fakta Dunia" tidak dipakai lagi.
    **Kategori ke-7 Antariksa & Tata Surya (pemilik 2026-12-22, "Mesin Langit")**: planet, orbit, Bulan, Matahari, galaksi,
    bintang, komet, asteroid, satelit, skala kosmik yang visualnya benda langit/orbit/peta/skala. Antariksa lewat tokoh atau
    eksperimen fisika tetap Sains & Alam (Sinematik). Detail: STYLE.md geografi-3d "MESIN LANGIT".
    Mesin Langit LENGKAP (tahap 1–3, 2026-12-22): 15 andalan — planet, orbit, zoom kosmik, gerhana (`gerhana-data`), siang–malam,
    musim, fase Bulan, ISS, terbang di planet lain, kawah tumbukan, komet/asteroid, wahana.
    **Look A "Sinematik gelap" = tampilan bawaan SEMUA video Geografi (ACC pemilik 2026-12-22)**: grading teal–oranye, laut
    gelap tanpa kontur, warna negara tetap & pekat (`warnaTetap`), label besar, subtitle 35 px huruf biasa (pemilik 2026-12-22, sebelumnya 50 px). Detail: STYLE.md geografi-3d.
    **Andalan antariksa baru TANPA video uji (pemilik 2026-12-22):** wajib `contoh` (galeri still otomatis) + kasus `uji-pemeriksa`
    + still dicek ketepatan fisikanya + `tsc` lolos; video nyata pemilik = uji akhir. Detail: STYLE.md geografi-3d "MESIN LANGIT".
11b. **Studio 3D Explainer Documentary (7 kategori — pemilik 2026-12-18)**: dokumenter dari foto, berita, dokumen, dan data —
    **Berita & Politik** (isu terkini, kebijakan, data resmi), **Kasus Kriminal** (kasus yang diproses hukum), **Misteri Belum
    Terpecahkan**, **Sejarah Masa Lalu** (sejarah dari arsip/foto; rekonstruksi 3D dengan tokoh → Sinematik · Sejarah & Rekonstruksi),
    **Penjelajah Dunia** (tempat/budaya lewat foto & berita; bila sebagian besar bisa di atas peta → Geografi), **Penjelajah Waktu**
    (dulu vs sekarang), **Kisah Brand & Tokoh** (naik-turunnya perusahaan/merek/tokoh). Contoh: "Kemiskinan di Indonesia" → Berita & Politik.
12. **Sains & Alam**: fenomena alam, fisika, kimia, antariksa lewat tokoh/eksperimen (planet & orbit → Antariksa & Tata Surya no. 11), cuaca, laut, hewan, tumbuhan (selain yang sudah di atas).
Pembeda yang sering tertukar: benda/mesin dibongkar → Cara Kerja & Mekanisme; chip/AI/internet/inovasi →
Teknologi & Inovasi. Organ & penyakit → Anatomi 3D; otak dari sisi organ/saraf → Anatomi 3D, dari sisi perilaku → Psikologi & Kebiasaan.
Contoh: "Membedah Cara Kerja Kulkas" → Cara Kerja & Mekanisme; "Membedah CPU" → Teknologi & Inovasi;
"Bagaimana Jika Bulan Hilang?" → Sains & Alam + format What If; "Cara Selamat dari Arus Balik" → How to & Survival;
"Bahaya Merokok" → Anatomi 3D · Kebiasaan & Efek ke Tubuh; "Kenapa Langit Biru?" → Sains & Alam; "Tenggelamnya Titanic" →
Sejarah & Rekonstruksi; "Negara Terkecil di Dunia" → Negara & Perbatasan Unik; "Kenapa Kita Suka Menunda?" →
Psikologi & Kebiasaan; "Benarkah Makan Malam Bikin Gemuk?" → Makanan & Gizi + format Mitos vs Fakta; "Bagaimana Inflasi Terjadi?" →
Uang & Ekonomi; "Apa yang Terjadi pada Nasi di Perutmu" → Anatomi 3D · Organ & Cara Kerja Tubuh (perjalanan di dalam tubuh).

### Penutup setiap proyek (wajib)
Setiap kali video selesai dirender dan dilaporkan, akhiri dengan **dua pertanyaan** ke pemilik:
1. "Video sudah final? Kalau ya, proyek `<slug>` akan dibersihkan: yang dihapus folder `projects/<slug>/`, staging, dan
   cache render; yang disimpan MP4, SRT, dan paket unggah. Boleh dihapus?"
2. "Topik berikutnya apa? (format: Judul / Durasi / Kategori / Format / Catatan)"
Saat pemilik menyetujui final: buat paket unggah (bila belum), jalankan `clean`, lalu tanyakan lagi topik berikutnya.
Di studio (tanpa chat), tulis kedua pertanyaan itu di akhir ringkasan. Pembersihan tetap hanya dijalankan setelah
pemilik menyetujui (tombol Final/clean di studio, atau jawaban di chat).

## Spesifikasi video
- Rasio 9:16, 1080×1920, 30 fps, H.264, yuv420p, CRF ~18.
- Durasi bisa dipilih: 60 / 80 / 100 / 120 detik (naskah ±140 / ±180 / ±230 / ±280 kata, bahasa Indonesia; 60 dtk = 8–11 adegan, keputusan pemilik 2026-12-14).
- **Alur "Sudah punya MP3" (pemilik 2026-12-14; revisi 2026-12-16; diperbaiki total 2026-12-21 Pilihan A — berlaku di SEMUA 5 studio & 3 mesin AI):** pemilik mengunggah suara jadi di studio → **kode** mentranskripsi dengan Whisper (`transcribe <slug> --narasi-dari-suara`) → **1× panggilan AI ringan di server (`rumuskanJudulDariTranskrip` di `ui.ts`)** merumuskan judul dari transkrip → **server langsung memindahkan folder proyek ke slug judul (`pindahProyekSuara` dengan fallback `cpSync` anti-`EPERM` Windows)** SEBELUM AI animasi mulai (0× `pindah-suara` oleh AI, 0× error `EPERM` 3× mengulang!) → **SATU tugas AI animasi & storyboard** langsung di folder final: lengkapi kepala `script.md`, **rapikan typo ejaan Whisper** pada istilah ilmiah/nama tempat di `captions.json` (ubah `text` saja, jaga spasi awal & `startMs`/`endMs` tetap utuh) dan `## Narasi` tanpa mengubah/menambah/membuang kata yang diucapkan, tulis Catatan visual & Sumber → `naskah <slug>` → bangun adegan 3D → `validate` → `storyboard <slug>` bersih 0 masalah & 0 kedip. Langkah di studio: 1 Suara (kamu) → 2 Transkripsi (otomatis) → 3 Animasi & render (checklist 5 tahap berurutan; `Preview still` dihapus; `Render manual` dilipat ke `🔧 Alat manual & cadangan`) → 4 Tinjau & revisi → 5 Final. Durasi mengikuti panjang MP3; fakta keliru di rekaman dilaporkan di ringkasan, bukan diubah di narasi.
- Font: Plus Jakarta Sans (judul/subtitle) + Inter.
- Logo: `brand/logo.png`, **pojok kanan atas** di setiap video.
- **Di layar animasi HANYA logo brand + subtitle (keputusan pemilik 2026-12-14, permanen, semua topik).** Tidak ada
  keterangan teks apa pun: tanpa judul, angka/label data, legenda, langkah, putusan, hitung mundur, atau HUD bertulisan.
  Angka & penjelasan disampaikan lewat narasi + subtitle dan visual 3D (proporsi, ikon kaca, warna). Engine mematikannya
  lewat sakelar `TEKS_LAYAR = false` (`engine/src/cinematic/labels.tsx`); QA mencatat `✖ [QA] teks di layar` dan gerbang
  render menolak bila ada teks selain subtitle.
  **Pembaruan permanen 2026-12-21 (SEMUA 5 studio — menghapus pengecualian judul header Geografi):** judul header overlay (`HudData` di `engine/src/geografi/panggung/hud-geo.tsx`) **DIMATIKAN TOTAL (`HUD_HEADER = false`)** — di area header atas layar kelima studio **HANYA logo brand (`ainemo.store`)**, tanpa teks judul/kicker/sub HUD kiri-atas yang mengganggu visual 3D. Label 3D yang menyatu di dalam dunia 3D Geografi (mistar kedalaman/ketinggian `-1.500 M`, `4.700 M`, pin lokasi `LabelLokasi`, bendera negara, dan garis bentang geodesik) tetap tampil alami.
  **Tambahan v2.1 (pemilik 2026-12-17):** studio Geografi juga WAJIB menampilkan **label negara kecil (bendera + nama)**
  untuk setiap negara yang disebut, dengan warna berbeda per negara; titik & garis rute berwarna sian (lihat STYLE.md v2.1).
  **Diganti 2026-12-22 (pemilik, studio Geografi, permanen):** nama negara TIDAK ditulis lagi. Benderanya mengisi bentuk negara di atas medan
  satelit + garis tepi kuning yang tergambar (`engine/src/geografi/negara/bendera-negara.tsx`). Objek utama WAJIB utuh & di tengah layar sepanjang adegan
  (`JagaUtuh`), dan teks/label dilarang bertumpuk atau menempel ke subtitle (`catatLabel`). Ketiganya diperiksa tiap frame → render ditolak bila dilanggar.
  **Objek & alam REALISTIS dengan engine sendiri, tanpa Sculta (pemilik 2026-12-22, permanen, mulai dari studio Geografi):** bangunan, tumbuhan, dan bentang alam
  WAJIB memakai pustaka `engine/src/geografi/bahan/bahan-nyata.ts` (`bahanNyata`, `bahanMedan`, `bahanAir`) + `objek-nyata.tsx`; dilarang benda/medan berwarna polos.
  Objek baru yang di-ACC ditambahkan ke pustaka itu supaya terpakai di video berikutnya. Lembar contoh: komposisi `UjiBahan`.
  **Pengecualian studio 3D Explainer Documentary (pemilik 2026-12-18):** judul kinetik, kartu bukti (berita/hitungan/data/kutipan),
  tulisan tangan & stabilo boleh — hanya lewat templat `dok-*` (lapisan `data-qa-teks-studio`); subtitle studio ini bergaya khas
  (`engine/src/dokumenter/subtitle.tsx`): kata kunci sans tebal huruf besar, kata sambung serif miring, kata aktif merah muda per huruf.
- Subtitle: **tanpa kotak/blok latar**, hanya teks (beri outline/bayangan agar terbaca), disinkronkan **per kata**
  dengan voice-over (timestamp kata dari Whisper), kata yang sedang diucapkan disorot.

## Lima studio gaya (keputusan pemilik 2026-12-16; studio ke-4 Anatomi 3D 2026-12-17; studio ke-5 3D Explainer Documentary 2026-12-18)
Aplikasi = **satu mesin bersama + lima studio gaya**. Studio proyek dicatat di kepala script.md `- Style video: <id>` (kosong =
`sinematik-manekin`). **Sebelum naskah/storyboard/adegan, baca dan ikuti `styles/<id>/STYLE.md` studio proyek seluruhnya.**
Daftar resmi kategori & templat per studio: `engine/src/scene/studios.ts` (dipakai validator & studio).

| Studio (id) | Kategori (DIKUNCI, pembeli hanya melihat ini) | Tokoh | Latar/palet | Templat milik studio |
|---|---|---|---|---|
| 🎬 Sinematik (`sinematik-manekin`) | How to & Survival, Sains & Alam, Sejarah & Rekonstruksi, Psikologi & Kebiasaan, Makanan & Gizi, Uang & Ekonomi | TokohUtama kapsul + Kapsul tambahan | DNA sinematik + grid pemindai, palet per kategori | manekin-aksi, benar-salah, kurva-data, ikon-kaca, stat-hero, crowd-ratio, compare-bars, cycle, hero-headline (+ xray-organ hanya proyek lama "Tubuh & Medis") |
| ⚙️ Bedah Mekanisme (`bedah-mekanisme`) | Cara Kerja & Mekanisme, Teknologi & Inovasi | TANPA tokoh (fokus mesin) | DNA sinematik + biru-baja/oranye, landasan logam, rak komponen `PanggungBengkel` | cutaway-model, model-showcase, bongkar-mesin, aliran-dalam (+ Bongkar/Cutaway, pustaka kulkas/mobil/lift/jam/chip) |
| 🌍 Geografi 3D Maps (`geografi-3d`) | Negara & Perbatasan Unik, Perbandingan Ukuran & Skala, Rute & Jalur Dunia, Peta Data & Statistik, Tempat Ekstrem & Flyover, Sejarah di Peta, Antariksa & Tata Surya (Mesin Langit 2026-12-22; UI fokus kategori tanpa dropdown Format/Alur) | TokohUtama HANYA untuk skala (`manekin-skala`) | VERSI 2 "Bumi Sinematik" + VERSI 3 "Atlas 3D Modern" + VERSI 6.1 "Perspektif Dunia Nyata 3D & Gimbal Pro" + **VERSI 7 "Arsitektur Hibrida Kustom per Topik"** (2026-12-21: skill khusus `.claude/skills/geografi-3d-nyata/SKILL.md`, adegan 3D kustom sekali-pakai `pribadi/<slug>.tsx` dengan `andalan: "kustom"` otomatis terhapus saat `clean`, batas anti-monoton maks. 2× per templat dimensi, 6 bioma alam penuh sampai cakrawala bebas tepi kotak & gurun paksa, kamera Gimbal Pro, `HUD_HEADER = false` tanpa judul header overlay, poligon Bumi asli A+B untuk luas, nol pembanding asing tanpa narasi) | terbang-bumi, peta-dunia, globe, peta-negara, zoom-angkasa, ukuran-asli, manekin-skala, rute, peta-data, potongan-vertikal, ukur-bentang, banding-luas, dinamika-peta (+ adegan 3D kustom unik `andalan: "kustom"` di `pribadi/<slug>.tsx`) |
| 🫀 Anatomi 3D (`anatomi-3d`, 2026-12-17) | Organ & Cara Kerja Tubuh, Penyakit & Pertahanan Tubuh, Kebiasaan & Efek ke Tubuh, Tubuh di Batas Ekstrem | TokohUtama kapsul sebagai pembuka, lalu tubuh kaca hologram | DNA sinematik + tosca medis, laboratorium hologram `PanggungLab` | xray-organ, jalur-tubuh, sehat-vs-rusak (2026-12-19; tubuh-kaca, potong-organ, mikro, aliran-darah menyusul — lihat STYLE.md & docs/rencana-studio-tubuh.md) |
| 🔎 3D Explainer Documentary (`explainer-dokumenter`, 2026-12-18) | Berita & Politik, Kasus Kriminal, Misteri Belum Terpecahkan, Sejarah Masa Lalu, Penjelajah Dunia, Penjelajah Waktu, Kisah Brand & Tokoh | TANPA tokoh kapsul (manusia hanya lewat foto/klip nyata; terduga belum terbukti = siluet) | dunia 3D "Meja Investigasi" menerus (`engine/src/dokumenter/dunia-meja.tsx`), terang abu/sepia; Kasus Kriminal & Misteri gelap; subtitle khas gaya yapping guy | dok-judul, dok-foto, dok-berita, dok-angka, dok-lini-masa, dok-peta, dok-kutipan (`engine/src/dokumenter/templat-dok.tsx`; panduan `styles/explainer-dokumenter/PANDUAN-ADEGAN.md`) |

- **Studio Geografi = BUKU VISUAL + PERSPEKTIF DUNIA NYATA 3D, GIMBAL PRO, & ARSITEKTUR HIBRIDA KUSTOM PER TOPIK v7 (pemilik 2026-12-17 & 2026-12-21, wajib untuk SEMUA 7 kategori):** sebelum menulis `script.md`/`scene.json` studio Geografi, AI WAJIB membaca `styles/geografi-3d/STYLE.md` (inti), SATU file kategori proyek di `styles/geografi-3d/kategori/`, `dimensi.md` bila memakai `dim-*`, dan **`.claude/skills/geografi-3d-nyata/SKILL.md`** (adegan kustom). Tabel andalan di file itu dibuat dari `buku-visual.ts`: setelah mengubah andalan jalankan `npm run ainemo -- panduan-geo`. Kerajaan & tahun wajib diucapkan narasi (`src/geografi/data/kerajaan.ts`). Video dirakit secara hibrida dari adegan andalan 7 kategori + **11 andalan dimensi spasial lintas-kategori** (`dim-jarak-peta` untuk jarak antar kota/negara/benua di peta satelit nyata, `dim-kedalaman`, `dim-jurang`, `dim-ketinggian`, `dim-lempeng`, `dim-lebar`, `dim-jarak` khusus bentang alam fisik pegunungan/sungai/retakan, `dim-luas`, `dim-arus`, `dim-iklim`, `dim-waktu` → 4 templat 3D penuh sampai cakrawala + `rute`) + **adegan 3D kustom sekali-pakai khusus topik** di `engine/src/cinematic/pribadi/<slug>.tsx` (`params.andalan: "kustom"`, terdaftar di `pribadi/index.tsx`). Standar visual, anti-monoton, & kamera permanen: **(a)** **Anti-Monoton & Kustom per Topik (v7):** satu mode templat dimensi **MAKSIMAL 2× per video** (`MAKS_DIMENSI_PER_VIDEO = 2` di `periksa-geo.ts`, ditolak bila ≥ 3×) agar tidak ada video yang tampak seperti cetakan ulang video sebelumnya — bangun adegan 3D kustom unik (`andalan: "kustom"`) untuk momen hero narasi (otomatis terhapus bersih saat `clean <slug> --yes`), `dim-lempeng` (`subduksi`) memakai kerak samudra & gunung berapi 3D realistis bebas kotak kartun, dan `dim-waktu` tanpa tahun paksa `1960 → 2024`; **(b)** 6 bioma alam otomatis (`es`, `gunung`, `tropis`, `gurun`, `vulkanik`, `sejarah`/`laut`) di semua templat dimensi maupun flyover `terbang-bumi` (`MedanEmas` memudar mulus 18 % tepi ke lautan 14× cakrawala + kabut atmosfer, nol tepi kotak ubin & nol gurun cokelat paksa); **(c)** **Kamera Gimbal Pro & Deteksi Naskah Garis Panjang** di seluruh 7 kategori — `terbang-bumi` meluncur mulus mengikuti koridor (`uCam 0.05→0.50`, `uLook 0.28→0.72`, nol putar balik 180°), **garis cahaya panjang `RuteMenyala` dijaga deteksi naskah (`narasiButuhGarisRute` di `periksa-geo.ts` aturan `2h` + `templat-bumi.tsx`)**: DILARANG & otomatis mati bila kalimat narasi adegan tidak membahas jarak, rute, batas, jalur, terusan, jalan, lintasan, selat, sungai, atau pelayaran/penerbangan (`ek-flyover` selalu `tampilRute: false`), `rute` mengikuti pesawat/ujung rute bergerak (`subjekPadaRute`) + mendukung pelat jarak `<Pelat3D>` (`params.nilai`/`satuan`), `sutradara.tsx` orbit halus terkunci di pivot (±8°–12°, `roll: 0`, bebas whip liar), dan lensa 4K tajam (`dof: 0–0.08`, `grain: 0`); **(d)** **Layar Bersih Tanpa Judul Header (`HUD_HEADER = false`)**: seluruh overlay judul/kicker/sub kiri-atas `HudData` (`hud-geo.tsx`) dimatikan permanen di semua 5 studio (di header atas layar HANYA logo `ainemo.store`, selaras `TEKS_LAYAR = false`), sementara label 3D di dalam dunia 3D (mistar, pin lokasi, bendera negara, garis bentang) tetap tampil bersih dan `sutradara.tsx` otomatis memakai bingkai penuh `AMAN`; **(e)** luas poligon Bumi asli dan **nol pembanding asing** (Burj Khalifa/Eiffel/Monas/Pesawat) kecuali diucapkan narasi; **(f)** **Anotasi Layar-Kunci 90°, Jarak Peta Nyata, 0 Garis Putih Negara 3D, & Kamus Visual Realita 3D 26 Aturan (2026-12-21):** `Pelat3D` (`PELAT_TERKUNCI_LAYAR = true`) selalu ramping, anti-potong tepi 9:16, di atas subtitle, dan `depthTest: false` anti-tertutup batu; `MistarVertikal3D` (`MISTAR_TEGAK_90 = true`) selalu tegak lurus 90° sejajar kamera di kanan aman; `GARIS_PUTIH_NEGARA = false` + `bahanNegara3D(warnaHex)` (material 2-nada atas cerah + dinding samping 38% lebih gelap) menghapus 100% garis putih melayang pada negara 3D yang diwarnai (batas negara latar peta satelit gelap tipis `#081726`, bekas asal `UkuranAsliNegara` siluet pipih transparan sewarna, dan `validate.ts` menolak outline putih di adegan kustom); jarak antar kota/negara/benua WAJIB memakai `dim-jarak-peta` di peta satelit nyata **bingkai penuh 1 frame titik awal (0) → titik akhir (`JARAK_BINGKAI_PENUH = true`)**, garis **merah putus-putus mengalir (`WARNA_GARIS_JARAK = "#ff3b4e"`)**, lencana `<LabelJarak3D>` menempel lengket di tengah busur (0% lari/berubah posisi), kamera 100% kontinu tanpa snap dijaga otomatis `periksaLonjakanKamera` (`kamera-halus.ts`), serta `periksa-geo.ts` aturan `2i` menolak gunung prosedural `dim-jarak` untuk jarak kota/negara; serta `engine/src/geografi/aturan/kamus-visual-nyata.ts` (26 pola kata→wujud 3D nyata + `<PegununganBawahLaut3D>`) dijaga validator dan disuntikkan ke prompt ketiga mesin AI. Kode khusus liar tanpa `"andalan": "kustom"` tetap ditolak `periksa-geo.ts`. Gerbang persetujuan storyboard sebelum render penuh berlaku seragam untuk **semua 5 studio** (2026-12-20); `renderStills` meneruskan `geo: true` untuk Studio Geografi. Detail: `.claude/skills/geografi-3d-nyata/SKILL.md` & `styles/geografi-3d/STYLE.md` (inti).
- **Studio 3D Explainer Documentary (pemilik 2026-12-18):** hanya templat `dok-*` (kode adegan khusus DILARANG); foto/klip NYATA
  dari `projects/<slug>/aset/` (+ `sumber.txt`) — setelah proyek dibuat Claude WAJIB mengingatkan pemilik mengisi folder itu;
  `cek-hukum <slug>` wajib lolos; kartu berita = judul asli + media + tanggal; terduga belum terbukti = siluet, wajah anak diburamkan.
  **Memilih footage hemat token (pemilik 2026-12-18):** AI TIDAK menonton video. Indeks di PC pemilik (0 token):
  `aset <slug> --transkrip --cari "kata1, kata2"` → baca `aset/temuan.md` (teks) DULU, lalu buka HANYA lembar kontak yang memuat
  shot kandidat; potong dengan `klip <slug> <id-shot> --mulai m:ss --selesai m:ss` (3–8 dtk sesuai adegan). Video proyek tanpa
  temuan/tanpa ucapan tetap tampil utuh (tidak ada yang terlewat); video pustaka tanpa temuan dilewati.
  **Perpustakaan footage bersama** `aset-saya/footage/` (kode L…, indeks `footage --transkrip`, dipakai semua proyek; isi lewat
  tombol 📁 Aset → centang pustaka). Folder milik pemilik: TIDAK ikut edisi jual (pembeli mendapat fiturnya, foldernya kosong).
  **Pengecualian teks layar & DNA:** teks bukti/judul kinetik boleh (hanya lewat templat dok-*, ditandai `data-qa-teks-studio`),
  latar terang abu/sepia boleh; logo & subtitle tetap wajib. Detail: `styles/explainer-dokumenter/STYLE.md`.
- **DNA SINEMATIK MODERN wajib di kelima studio** (pemilik 2026-12-16; pengecualian studio 3D Explainer Documentary di atas; revisi pemilik 2026-12-20: **TANPA efek salju / titik bokeh / butiran debu melayang**): latar gelap bergradien bersih (dilarang memakai `<Bokeh>`, butiran debu melayang, partikel `snow`/`dust`, titik LED rak berpendar di `PanggungBengkel`, maupun membuat hujan/taburan titik melayang dekoratif secara manual lewat `<Dots>` — dimatikan permanen lewat `EFEK_SALJU_DEBU = false` di `engine/src/cinematic/stage.tsx`; bintang luar angkasa di belakang globe studio Geografi 3D tetap dipertahankan), kamera selalu
  bergerak + getar genggam, depth of field, bloom, vignette, bingkai HUD tipis tanpa tulisan, benda 3D realistis, di layar hanya
  logo + subtitle. Pembeda studio HANYA warna & elemen set (`engine/src/cinematic/latar-studio.tsx`). Templat studio lain DITOLAK validator; kategori di
  luar studio DITOLAK validator.
- **Judul milik studio lain** (studio, tanpa chat): proyek TIDAK dibuat; studio menampilkan "Judul ini cocok untuk studio …" dengan
  tombol pindah studio (tebakan `tebakStudioJudul`, hanya bila jelas). Di chat: berhenti, beri tahu studio yang cocok.
- Pedoman "Kategori WAJIB cocok dengan judul" tetap berlaku, tetapi pilihan kategori hanya dari kategori milik studio proyek.
- Aturan di CLAUDE.md ini (format perintah, gaya bahasa, hook & akhir, spesifikasi, teknis, QA, audio, pembersihan, lisensi)
  berlaku untuk kelima studio.

## Mode hemat token (permintaan pemilik 2026-12-12)
Ikuti `.claude/skills/ainemo/references/hemat.md` di setiap video.

## 12 kategori channel (revisi pemilik 2026-12-12)
Kategori **tidak mengubah style video**. Kategori menentukan mood musik dan teknik visual yang ditonjolkan; kolom
"Kekuatan visual 3D" di bawah adalah padanan untuk style `sinematik-manekin` (style lain menulis padanannya di STYLE.md-nya).

| No | Kategori | Fokus pembahasan | Kekuatan visual 3D (tetap gaya sinematik) | Mood musik |
|---|---|---|---|---|
| 1 | Cara Kerja & Mekanisme | Bedah bagian dalam mesin, benda harian, otomotif, aviasi | Exploded view & cutaway komponen | elektronik-modern |
| 2 | How to & Survival | Cara selamat dari bahaya, pertolongan pertama, trik fisik praktis | Simulasi langkah + perbandingan benar vs salah | percaya-diri |
| 3 | ~~Simulasi "What If"~~ → FORMAT `what-if` (2026-12-17) | Skenario ekstrem fisika, antariksa, bencana, eksperimen mustahil | Simulasi VFX, kehancuran, skala ekstrem | megah-petualangan |
| 4 | Tubuh & Medis (X-Ray) → di studio Anatomi 3D dipecah jadi 4 kategori (2026-12-17) | Anatomi, reaksi organ, prosedur medis, penyakit | X-ray cutaway tubuh & mikroskopik | per kategori (STYLE.md anatomi-3d) |
| 5 | ~~Mitos vs Fakta~~ → FORMAT `mitos-fakta` (2026-12-17) | Meluruskan kepercayaan populer yang salah kaprah | Perbandingan split-screen / pembuktian 3D | twist-misterius |
| 6 | Sains & Alam | Fisika, antariksa, cuaca ekstrem, laut dalam, fauna | VFX prosedural alam, luar angkasa, hewan 3D | kagum-ambient |
| 7 | Teknologi & Inovasi | Microchip, AI, internet, energi, megastruktur masa depan | Visual futuristik, alur sinyal/data, arsitektur raksasa | elektronik-modern |
| 8 | Sejarah & Rekonstruksi | Peristiwa sejarah, penemuan, rekonstruksi tragedi/misteri nyata | Rekonstruksi 3D kronologis (kapal, bangunan, rute) | sinematik |
| 9 | Geografi & Fakta Dunia → di studio Geografi 3D Maps dipecah jadi 7 kategori (2026-12-16 & 2026-12-22) | Negara, perbatasan aneh, tempat ekstrem, infrastruktur dunia | Peta 3D, bola bumi, rute, peta data, perbandingan skala | per kategori (STYLE.md geografi-3d) |
| 10 | Psikologi & Kebiasaan | Cara kerja otak, ilusi, perilaku manusia, fokus & dopamin | Simulasi aktivitas otak & skenario interaksi | lembut-reflektif |
| 11 | Makanan & Gizi | Efek makanan di pencernaan, proses pabrik, sains kuliner | Visual makro makanan, lini produksi, efek ke organ | hangat-ceria |
| 12 | Uang & Ekonomi | Skala kekayaan, alur rantai pasok, cara kerja bank/inflasi | Tumpukan uang, grafik 3D, simulasi rantai pasok | percaya-diri |

Gaya lama (hanya bila pemilik memintanya eksplisit): Gaya: `lowpoly` (flatShading, faset), `isometric` (OrthographicCamera 45°), `flat3d` (clay, rounded, pastel),
`combo` (panggung isometrik + karakter/ikon flat3d + props lowpoly). Referensi visual yang sudah disetujui:
`docs/gaya-visual-referensi.html` (berisi kode karakter prosedural, tangan bersendi, rig kamera).

## Aturan teknis wajib
- Semua animasi diturunkan dari `useCurrentFrame()` (interpolate/spring). DILARANG `useFrame`, `requestAnimationFrame`,
  `clock`, `Math.random()` — pakai `random(seed)` Remotion.
- Gunakan `@remotion/three` (`ThreeCanvas`). Aset dimuat dengan `delayRender`/`continueRender`; gagal muat = error, bukan fallback.
- DILARANG objek primitif tunggal polos (kubus/silinder/donat) sebagai objek akhir; primitif hanya bagian dari objek gabungan.
- Setiap adegan wajib punya lapisan foreground, midground, background (+ atmosfer). Validator menolak adegan tanpa latar.
- **Animasi penuh satu layar — DILARANG ada latar kosong** (keputusan pemilik channel, berlaku untuk semua video).
  Tidak boleh ada langit, lantai, laut, atau dinding polos yang kosong di atas maupun bawah layar; harus ada objek
  latar yang menghidupkan adegan. Engine mengisinya lewat set lingkungan otomatis (`set`: meadow/town/city/forest/
  sea/studio/room, `engine/src/scene/sets.ts`). `still` melaporkan wilayah kosong per adegan, dan `render` menolak
  video yang melanggar. Transisi `fade` berupa kilatan terang, bukan layar putih.
- **Pemeriksa QA otomatis (sejak 2026-12-14)**: `still` & `render` mencatat `✖ [QA]` untuk karakter (kapsul/manekin) tembus, kepala/leher lepas,
  dan teks bertabrakan (`qa.json`); gerbang render menolak bila still cek punya temuan. Wajib diperbaiki, bukan di-`--force`.
- **Pencatat waktu & perkiraan (pemilik 2026-12-19):** still/render/storyboard/tugas AI mencatat lama tiap tahap per studio di
  `aset-saya/riwayat-waktu.json` (milik pengguna, tidak ikut edisi jual); render menampilkan `⏱ perkiraan` di awal dan baris
  `Waktu` di kotak status; studio menampilkan perkiraan per tahap di kartu Render (`scripts/lib/waktu.ts`).
- **Alur Kerja Seragam, Self-Healing 3 Lapis & Auto-Pilot Langkah 3 (pemilik 2026-12-20, permanen, KELIMA studio & KETIGA mesin AI):**
  - **STORYBOARD HEMAT & SATU KALI PEMERIKSAAN (pemilik 2026-12-22, permanen, menggantikan aturan percobaan lama):** (a) `storyboard` hanya menggambar ulang adegan yang
    BERUBAH atau tadinya bermasalah (sidik per adegan: isi, waktu, subtitle, dan kode yang dipakainya; kode bersama `engine/src` berubah = semua digambar ulang; `--semua` memaksa semua);
    (b) mengubah bunyi/musik/catatan TIDAK mengulang storyboard yang sudah bersih; (c) cek kedip di 3 titik per adegan (awal · tengah · akhir, masing-masing 3 frame berurutan);
    (d) **maksimal 5 putaran per tugas AI** (`MAKS_PUTARAN`), sesudahnya AI WAJIB berhenti dan pemilik memilih di kartu Storyboard: "Tetap render walau ada sisa" atau tulis revisi;
    (e) kartu progres menampilkan alasannya ("Putaran 3 dari 5: memperbaiki kedip di adegan sawah"); (f) sesudah render, cek kedip & pemeriksaan **HANYA 1 KALI, tidak boleh 2 kali**
    (`MAKS_PERBAIKAN_KEDIP = 1`): tanpa render ulang otomatis dan tanpa AI otomatis; bila ada kedip, video ditahan dan pemilik memilih terbitkan atau minta perbaikan. AI menyelesaikan semua adegan,
    script.md, dan bunyi DULU, baru storyboard. Kode: `scripts/lib/storyboard-hemat.ts`, `renderTigaan` (`scripts/lib/render.ts`).
  - **100 % Font Lokal Offline + Aset Anti-Putus:** seluruh 6 keluarga font render dibundel lokal di `engine/public/fonts/*.woff2` (`engine/src/fonts.ts`, `scripts/lib/fonts-lokal.ts`) tanpa `@remotion/google-fonts`; `geo-data.ts` memakai `fetchTahanBanting` (retry 4× + atomic write + fallback ubin DEM/Blue Marble lokal); pemuat tekstur browser (`bumi.tsx`, `citra-bumi.ts`, `geo.tsx`) auto-retry 3× tanpa mengunci cache gagal; lockfile global `engine/.studio/render.lock` (`scripts/lib/net.ts`) mencegah bentrok antar proses render.
  - **Alur kerja Langkah 3 diseragamkan di semua 5 studio** (yang berbeda antar studio hanya warna/pola latar, nama & keterangan studio, dan warna tombol): setelah `validate` & cek pratinjau (Studio Geografi langsung memakai `storyboard` tanpa `still` terpisah agar hemat 50 % Fase 1), AI WAJIB menjalankan `npm run ainemo -- storyboard <slug>` (3 gambar per adegan: awal · tengah · akhir + cek kedip 3 frame) sampai **0 masalah & 0 kedip** lalu **BERHENTI** — DILARANG menjalankan `render` penuh, `setujui-storyboard`, atau `galeri-setujui` sendiri. Bila sakelar **⚡ Auto-Pilot Langkah 3** aktif (bawaan aktif, bisa dimatikan di Langkah 3 atau ⚙ Pengaturan), studio otomatis menyetujui & menjalankan render penuh + Self-Healing QA sampai MP4 terbit di Langkah 4; bila dimatikan, pemilik meninjau di kartu **Storyboard `<Nama Studio>`** lalu menekan **✅ Setujui storyboard & render** (persetujuan berbasis isi hash `scene.json` + `captions.json` + `pribadi/<slug>.tsx` + `sb.ok` — bebas deadlock stempel waktu).
  - **Self-Healing 3 Lapis (`scripts/lib/{render,penyembuh}.ts`, `scripts/ainemo.ts`, `scripts/ui.ts`):** Lapis 1 (0 token AI) auto-retry 1 frame still WebGL kosong sesaat & auto-turun paralel `6 → 4 → 2` bila GPU/Chrome terganggu; Lapis 2 (0 token AI) menandai adegan pemicu kedip dengan **Mode Render Aman** (`build/render-aman.json` → `manifest.renderAman`), dipakai pada render berikutnya bila pemilik meminta perbaikan (sejak 2026-12-22 TANPA render ulang otomatis); Lapis 3 = AI memperbaiki hanya bila pemilik memintanya. Ditambah **Preflight 3 detik** (`preflight` / `/api/preflight`) dan banner deteksi server studio lawas (`/api/restart` 1-klik).
  - **Kalibrasi *Layar Penuh* & *Anti-Kedip*:** `coverage.ts` memakai mode sadar-peta (`geo: true`) untuk Studio Geografi agar laut biru mulus & poligon negara tidak bentrok dengan anti-kedip (sementara void/frame rusak tetap ditolak); `jaga-kedip.ts` meredam *false positive* kilasan outline pergantian kata subtitle di `bawah-tengah` lewat `jendelaGantiSubtitle`.
  - **Kartu Langkah 3 dipisah & didesain ulang (`.step-flow`, jarak 18 px lega):** kartu **Perkiraan waktu** (`.est-card`, 4 blok metrik terstruktur) dipisahkan sepenuhnya dari kartu **Progres nyata 6 tahap** (`.prog-card`, grid 3×2: Transkripsi · Adegan 3D · Cek preview · Storyboard · Render kandidat · QA & publish, ikut aksen warna studio). `hitungProgres` (`scripts/lib/waktu.ts`) kini melacak tahap Storyboard tersendiri sehingga tidak salah melompat ke label "Merender kandidat MP4…" sebelum render dimulai.
- **Model Claude studio = Opus TERBARU (pemilik 2026-12-22, permanen):** pilihan model disimpan sebagai nama keluarga (`opus`/`sonnet`/`haiku`), DILARANG mengunci nomor versi di
  `engine/ui/app.js` maupun `scripts/ui.ts`; Claude Code menerjemahkannya ke versi terbaru. Versi yang benar-benar menjawab dicatat di log ("model yang menjawab") dan tampil di ⚙ Pengaturan.
- **Tampilan Studio v1.2.5 (pemilik 2026-12-20, permanen):** lebar body (`.view`) sejajar penuh dengan header (`.topbar`);
  5 tema unik + warna tombol + pola latar per studio (`body[data-studio]`, `src/scene/studios.ts`) dan pratinjau visual 3D nyata
  di `engine/ui/previews/<id>.jpg`; Beranda adaptif (proyek di atas + 4 stat filter interaktif + banner "Giliran kamu"), tombol
  `❓ Panduan`, Studio Switcher + 3 chip contoh judul + opsi lanjutan lipat di Proyek Baru, Pengaturan ber-Tab dengan header/footer
  sticky; Langkah 5 otomatis berstatus `done` (`✔ selesai`) begitu paket unggah selesai dibuat (pembersihan folder bersifat opsional).
  Fitur lama *Jendela pantau CMD* dihapus permanen (log real-time cukup lewat panel Aktivitas di browser).
  Baris log `▶ [jam] still|storyboard|setujui-storyboard|render`, `still frame N`, `render N% (frame`, `⏱ still selesai`, `✔ storyboard`, `VIDEO JADI`, `VIDEO DITERBITKAN`,
  `KANDIDAT DITAHAN QA` WAJIB dipertahankan.
  **PENANDA ADEGAN (pemilik 2026-12-19, wajib untuk AI di ketiga mesin):** setiap selesai membangun/memperbaiki satu adegan,
  jalankan `npm run ainemo -- tandai <slug> <n>/<jumlah adegan>` → baris `▶ adegan n/m selesai` → persen tahap adegan 3D nyata.
- **Dapur Tertutup → Atomic Publish (pemilik 2026-12-19, permanen, kelima studio & ketiga mesin AI):**
  - `render <slug>` menulis lebih dulu ke ruang staging `projects/<slug>/build/render-kandidat.mp4`, lalu menjalankan penjaga frame
    + pemeriksa kedip. Bila **0 kedip**, file langsung di-publish secara atomik ke `output/<tanggal>/<slug>/<slug>.mp4` + `.srt` +
    tanda rilis `build/rilis.json` (`v1`, `v2`, …).
  - Bila ada kedip (`⚠ KANDIDAT DITAHAN QA`), file `output/` **TIDAK disentuh** dan kandidat tetap dikarantina (`build/kandidat.json`).
    **Pemeriksaan hanya 1 kali (pemilik 2026-12-22):** studio berhenti dan pemilik memilih terbitkan atau minta AI memperbaiki.
    Jika setelah diperiksa visual ternyata efek gerak wajar (*false positive*, mis. riak air/partikel), terbitkan secara atomik dengan `npm run ainemo -- terbitkan <slug> --catatan "<penjelasan singkat>"`.
  - Di Studio: Langkah 3 baru selesai setelah video resmi terbit **dan** tugas produksi/QA tidak sedang berjalan. Pada mode revisi
    (Langkah 4), versi lama (`v1`) tetap tampil berlabel *"Versi sebelumnya"* dengan tombol Unduh & Final dikunci sampai versi baru
    (`v2`) lolos QA dan terbit. Kode: `engine/scripts/lib/rilis-video.ts`, `scripts/ainemo.ts`, `scripts/ui.ts`, `ui/app.js`.
- **Sistem Antrean Otomatis / Job Queue (pemilik 2026-12-19, permanen, kelima studio & ketiga mesin AI):**
  - Saat ada proyek yang sedang berjalan, pengguna tetap bisa membuat proyek baru (judul atau unggah 1 maupun banyak MP3 sekaligus
    lewat *multi-file drop*), memulai animasi & render, mengirim revisi, menyetujui storyboard Geografi, atau membuat paket unggah
    untuk proyek lain tanpa pesan tolak.
  - Tugas yang masuk disimpan persisten di `engine/.studio/antrean.json` (milik pengguna, tidak ikut edisi jual) dan dijalankan
    otomatis berurutan satu per satu begitu pekerjaan aktif selesai (0 bentrok `pribadi/index.tsx`, `.bundle/`, maupun GPU/VRAM).
  - Panel Antrean di Beranda & banner di halaman proyek menyediakan kontrol ubah urutan (↑ naik / ↓ turun / ⏫ dahulukan #1),
    **⏸ Jeda / ▶ Lanjutkan antrean** (membiarkan tugas aktif selesai lalu berhenti sebelum item berikutnya), serta batal/kosongkan
    antrean. `clean` tetap ditolak saat tugas lain berjalan karena menghapus `.bundle` bersama.
    Kode: `engine/scripts/lib/antrean.ts`, `scripts/ui.ts`, `ui/app.js`.
- **Versi cek & saran otomatis (pemilik 2026-12-19):** `npm run ainemo -- render-cek <slug>` / tombol "👀 Render versi cek (½ ukuran)"
  = video 540×960 cepat di `projects/<slug>/build/cek.mp4` (boleh tanpa rekaman suara: adegan dibagi rata; bila ada suara, ikut
  menjalankan cek kedip cepat → `build/kedip-cek.json`, kecuali `--tanpa-kedip`) (bukan final, ikut terhapus saat clean). Bila render penuh diperkirakan
  > 10 menit, studio & CMD menyarankan versi cek dulu; bila angka Paralel terlalu besar untuk memori komputer (≤8 GB→2, ≤16→3,
  ≤24→4, selebihnya 6), studio & CMD menyarankan angka yang aman.
- **Penjaga frame (sejak 2026-12-17)**: setelah `render`, video dipindai; frame hitam/rusak terisolasi (kanvas WebGL
  terpotret sebelum selesai digambar di GPU) diganti frame sebelumnya otomatis (`scripts/lib/jaga-frame.ts`, log `penjaga frame`).
- **Pemeriksa kedip & Auto-Repair QA (sejak 2026-12-18; diperkuat 2026-12-19 & 2026-12-20)**:
  - **Pra-render (`still` & `storyboard`)**: setiap adegan diperiksa 3 frame berurutan (`f, f+1, f+2`; `storyboard` di 3 titik per adegan) memakai peredam gerak searah halus (`kedipDariGambar`, `scripts/lib/jaga-kedip.ts`). Temuan kedip di `storyboard` langsung dicatat ke `storyboard.json` (`ok: false`) sehingga tombol persetujuan terkunci sampai AI memperbaikinya.
  - **Pasca-render (`render` & `render-cek`)**: setelah penjaga frame, video dipindai mencari bagian berkedip (`build/kedip.json`). Bila `render` dari studio ditahan QA (`KANDIDAT DITAHAN QA`), pemilik memutuskan di Langkah 3 (terbitkan / minta AI memperbaiki); tidak ada percobaan kedua otomatis (pemilik 2026-12-22) sebelum Atomic Publish.
  - **Anti-kedip Geografi 3D (2026-12-20)**: shader laut `teksturLaut` (`citra-bumi.ts`) bebas bintik putih sub-piksel & memakai peredam `fwidth`, `BlurShader` (`postfx.tsx`) dibatasi halus maks. 1,4 % lebar layar, `HudData` (`hud-geo.tsx`) menghitung dalam 10 langkah rapi anti-getar 30 fps, dan `UkuranAsliNegara` (`templat-geo2.tsx`) menggeser negara lewat basis ortonormal bola utara-atas lurus mengikuti kamera + busur zoom-out halus.
  - Video tidak boleh dianggap final selama ada temuan; cek ulang video lama: `npm run ainemo -- cek-kedip <slug>`. Kode: `scripts/lib/jaga-kedip.ts`.
- **Aturan adegan, karakter, dan gerak ditentukan STYLE.md studio proyek** (lihat "Lima studio gaya"): `styles/<id>/STYLE.md`.

## Audio
- Voice-over direkam pengguna di ElevenLabs → `projects/<slug>/audio/voice.mp3` (wajib ada sebelum render).
- **Pustaka aset (keputusan pemilik 2026-12-18, semua studio, HANYA CC0):** ±900 SFX (`engine/public/pustaka/sfx/katalog.json`:
  Wyzowl SFX Kit + Kenney + generator ainemo) dan ±300 lagu FreePD (`engine/public/pustaka/musik-katalog.json`, mood otomatis,
  bisa dikoreksi pemilik di tab 🎧 Pustaka studio; favorit didahulukan). Bukti lisensi tiap file di katalog (`LISENSI.md`).
- Musik latar, urutan: (1) file musik milik pengguna di `projects/<slug>/audio/`, (2) lagu pustaka sesuai mood (lagu video
  sebelumnya dihindari, `aset-saya/riwayat-musik.json`), (3) generator kode per mood. `- Musik: generator` di kepala script.md
  memaksa generator. Musik di-duck saat narasi; kredit lagu otomatis di paket unggah.
- **Campuran otomatis (pemilik 2026-12-22, semua studio, permanen):** volume musik, SFX, dan suasana DIUKUR terhadap kerasnya rekaman suara (`scripts/lib/keras.ts`):
  musik 13 dB di bawah suara saat bicara dan 7 dB saat jeda, sehingga selalu terdengar di HP. Angka bawaan `audio` di scene.json (0,42/0,12) = otomatis; angka lain =
  sengaja diatur. Intro lagu yang sepi dilewati. Lagu dikurasi di `public/pustaka/musik-pilihan.json` (studio Geografi memilih menurut tema, bukan hanya mood).
  **Dengarkan sebelum render:** `npm run ainemo -- dengar <slug>` → `projects/<slug>/build/dengar.mp3` (seluruh bunyi video, ±10 detik, tanpa render gambar).
- **NAMA NEGARA DISEBUT = BENDERA + ANIMASI GARIS BATAS (pemilik 2026-12-22, ditegaskan dua kali, TANPA PENGECUALIAN templat/kategori):** begitu nama negara diucapkan, benderanya
  memudar masuk mengisi bentuk negaranya lalu garis batas kuning tergambar, tepat di kata itu. Ikon bendera kecil di tengah negara BUKAN pengganti. Tulis negaranya di `params.sorot`;
  adegan kustom memakai `<BenderaBolaUcap>` (globe) / `<BenderaBidangUcap>` (peta datar) dari `src/geografi/negara/bendera-negara.tsx`. Validator menolak video baru yang melanggar.
- **Buku Gerak Kamera studio Geografi (pemilik 2026-12-22, permanen):** 12 gerakan sinematik di `src/geografi/aturan/gerak-kamera.ts` (tabel & cara pakai: STYLE.md geografi-3d). Setiap
  adegan video baru WAJIB `params.kamera` + `useGerakKamera`; gerakan tidak boleh berulang di dalam maupun antar video (ditolak validator).
- **Bunyi studio Geografi (pemilik 2026-12-22, permanen):** tiga lapis dari isi adegan (`src/geografi/bunyi/bunyi-geo.ts`): suasana tempat (angin, ombak, bawah laut,
  gemuruh bumi, angkasa, …), kejadian yang diucapkan (tepat di katanya; sangkalan dilewati), dan gerak yang terlihat. Bunyi yang sama tidak berulang dalam 14 detik.
  Adegan kustom WAJIB mengisi `params.suasana` dan, bila ada kejadian terlihat, `params.bunyi: [{ "kata": "gelap", "id": "g-menggelap" }]`.
- **SFX mengikuti isi naskah (pemilik 2026-12-19, KELIMA studio, ketiga mesin AI):** bunyi kejadian yang terlihat di layar dipasang
  OTOMATIS oleh mesin (`scripts/lib/sfx-aksi.ts` → manifest.sfxAksi). Peta bunyi SEMUA templat: `engine/src/audio/kejadian-bunyi.ts`
  (foto/kartu ditaruh, stabilo, klik kursor, pena, spidol, benang merah, casing dibuka, baut, motor, aliran, pin & HUD peta,
  kamera menukik, pindai X-ray, penumpang tiba, organ rusak, data muncul). Templat baru WAJIB didaftarkan (atau `TANPA("alasan")`):
  validator menolak templat tanpa peta, `kit/uji-paket.ts` menggagalkan rilis bila ada templat tertinggal atau SFX-nya tidak ada di paket.
  Gerak tokoh mode rakit: gerak tokoh + benda → SFX pustaka tepat di detik sentuhan
  (sendok di piring, gelas/wadah diletakkan, tombol, kenop, tuang, mengunyah, meneguk, microwave menyala, lempar). Benda/aksi
  baru WAJIB didaftarkan di tabel PETA file itu; bunyi yang belum ada di pustaka dibuat dengan kode (`sumber: ainemo`).
  Penekanan narasi (mis. ding saat angka penting) TIDAK otomatis: AI boleh menulis `sfx` adegan HANYA sesekali (maks. 3 per video,
  di kalimat penekanan), tidak menimpa ucapan.
- SFX transisi diambil dari pustaka (titik sinkron jatuh di puncak gerak). Pembeli: SFX ikut kit; musik dipasang dari SATU
  ZIP `ainemo-musik-<versi>.zip` (semua mood) (tab Pustaka → Pasang paket musik). Aset milik pengguna di `aset-saya/`.

## Struktur folder
**Rumah studio Geografi (pemilik 2026-12-22): `engine/src/geografi/`** — semua kode, data, aturan, bunyi, dan contoh studio ini; daftar isi `KATALOG.md`
(bergambar: `docs/katalog-geografi/index.html`, perbarui dengan `npm run ainemo -- katalog-geo` setiap kali pustaka bertambah). File Geografi baru WAJIB ditaruh di sana.
```
<folder instalasi>\
  engine\     proyek Remotion bersama (gaya, karakter, kamera, subtitle, generator musik/SFX)
              adegan video per judul HANYA di engine\src\cinematic\pribadi\ (+ pribadi\index.tsx), tidak ikut edisi jual
              + UI localhost `npm run ui` → http://127.0.0.1:4800 (engine\ui, engine\scripts\ui.ts)
              Studio menjalankan Claude Code headless (`claude -p`, akun pemilik) untuk naskah, animasi+render, dan
              revisi — pemilik bisa bekerja sepenuhnya dari browser. Peluncur: `Buka Studio.vbs` di root (tersembunyi, tanpa jendela; matikan lewat ⚙ Pengaturan → Matikan studio). `Buka Studio (mode jendela).cmd` untuk melihat pesan galat.
  brand\      logo.png
  styles\     styles.json + <id>\STYLE.md (aturan visual per style video)
  projects\   <slug>\ script.md, scene.json, audio\voice.mp3
  output\     <YYYY-MM-DD>\<slug>\  ← satu folder per video (keputusan pemilik 2026-12-14), disimpan permanen:
              <slug>.mp4 + <slug>.srt + cover.jpg + unggah.md + youtube/tiktok/instagram/facebook.txt
              (tanggal = hari render pertama; render ulang tetap di folder yang sama)
  docs\       referensi
```


## Pembersihan (wajib)
Setelah pengguna menyatakan video final: simpan hanya folder video `output/<YYYY-MM-DD>/<slug>/` (MP4, SRT, dan paket unggah:
sampul + teks untuk YouTube Shorts, TikTok, Reels Instagram & Facebook — semuanya dalam satu folder, keputusan pemilik 2026-12-14).
Perintah `npm run ainemo -- clean <slug> --yes` otomatis menghapus `projects/<slug>/`, staging `engine/public/projects/<slug>/`,
cache render sementara, **DAN menghapus tuntas kode adegan 3D kustom proyek `engine/src/cinematic/pribadi/<slug>.tsx` serta melepas import/pendaftarannya dari `engine/src/cinematic/pribadi/index.tsx`** (`scripts/lib/pribadi-clean.ts`, keputusan pemilik 2026-12-21, berlaku di SEMUA 5 studio) sehingga nol adegan lama yang tersisa atau didaur ulang ke topik baru. Konfirmasi ke pengguna sebelum menghapus.

## Kebersihan folder — ATURAN DISIPLIN (keputusan pemilik 2026-12-18, permanen)
Tujuan: folder proyek tidak menumpuk sampah uji coba. Perintah pemeriksa: `npm run ainemo -- bersih` (laporan saja) /
`bersih --hapus` (hapus, hanya setelah pemilik setuju), atau tombol **🧹 Kebersihan folder** di studio ⚙ Pengaturan
(Periksa ulang → Bersihkan, dengan konfirmasi; ditolak selama ada tugas berjalan). Kode: `engine/scripts/lib/bersih.ts`, API `/api/bersih`.
Folder `docs/tinjau-*` yang namanya dirujuk TIDAK melindungi seluruh isinya — yang dilindungi hanya file yang namanya tertulis.
1. **Zona uji satu-satunya.** Semua artefak uji (klip, tangkapan cek, lembar kontak uji, proyek uji) HANYA di `output/uji/`,
   `docs/tinjau-<topik>-<tanggal>/`, atau `projects/uji-<nama>/`. DILARANG membuat file `.tmp-*`, `*.tmp`, atau arsip
   cadangan `*.tgz` di `engine/`, `docs/`, `Claude outputs/`, maupun root. Arsip kerja sementara ditaruh di folder sementara
   sistem (di luar folder proyek) dan dihapus di tugas yang sama.
2. **Hapus setelah ACC.** Begitu pemilik meng-ACC hasil uji, artefak uji topik itu dihapus di tugas yang sama (sesudah
   pemilik setuju); yang boleh tersisa hanya file bukti yang dirujuk di STYLE.md / KEPUTUSAN.md / references.
3. **Batas umur 1 hari.** Artefak uji di zona uji yang berumur > 24 jam dan tidak dirujuk = sampah. `docs/cadangan-YYYY-MM-DD`
   hanya 3 terbaru. Proyek yang ditinggal/dibatalkan dilaporkan ke pemilik untuk dihapus (tidak dihapus diam-diam).
4. **Dilindungi (tidak pernah dihapus otomatis):** `node_modules`, `engine/.bundle`, `engine/.cache`, `docs/galeri-geo`,
   `docs/referensi-geo`, `engine/public/pustaka`, `output/<tanggal>/`, proyek aktif, `.secrets.json`.
5. **Wajib di setiap tugas:** sebelum ringkasan akhir jalankan `bersih`; sebutkan hasilnya (jumlah item & MB) di ringkasan,
   dan minta izin pemilik sebelum `--hapus`. Studio (tanpa chat): tulis hasil `bersih` di ringkasan, jangan menghapus.
6. **Rahasia tidak boleh disimpan sebagai file uji** (API key, token): pakai `engine/.secrets.json` atau variabel lingkungan.

## Lisensi
Model 3D dari luar hanya CC0 (Poly Haven, Sketchfab CC0) atau CC BY (Sketchfab, kredit wajib → otomatis di paket
unggah). **Citra/tekstur NASA berstatus domain publik juga diizinkan** (setara CC0; pemilik 2026-12-22), kredit tetap
dicantumkan otomatis di paket unggah (mis. `LANGIT_CREDIT`, `BUMI_CREDIT`). Token Sketchfab pemilik ada di `engine/.secrets.json`: jangan pernah disalin ke chat, kode, log, atau output.
**Data peta/geografi berlisensi CC BY atau ODC-BY juga diizinkan** (pemilik 2026-12-22), syarat: nama pembuat + lisensi WAJIB ditulis
otomatis di paket unggah.
