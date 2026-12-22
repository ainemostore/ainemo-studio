# Antariksa & Tata Surya

<!-- otomatis: dibuat oleh `ainemo panduan-geo`, jangan diedit -->
Tema: **Langit Malam (angkasa hitam pekat, matahari keemasan)** · mood musik: kagum-ambient

| andalan | templat | dikunci | wajib diisi | gambar | kapan dipakai |
|---|---|---|---|---|---|
| `ant-planet-dekat` Planet dari dekat | `planet-dekat` | `{}` | `benda` | asli | satu benda langit memenuhi layar dan berputar pelan (tekstur asli NASA); opsional `tempel` {Pluto: "Rusia"} = siluet negara asli ditempel di permukaannya dengan UKURAN SEBENARNYA |
| `ant-deret-ukuran` Deret ukuran asli | `deret-planet` | `{}` | `benda` | asli | 2–5 benda langit berjajar dengan perbandingan ukuran ASLI (jari-jari km), muncul satu per satu + label nama; opsional `tempel` per benda (negara asli ukuran sebenarnya) |
| `ant-orbit` Orbit Tata Surya | `orbit-tatasurya` | `{"jarak":"padat"}` | — | asli | Matahari + orbit planet dengan posisi ASLI pada `tanggal` (persamaan Kepler), planet bergerak `hariPerDetik`; `sorot` = planet yang dibahas (label); `sampai` = planet terluar (bawaan Neptunus, isi Pluto bila dibahas). Jarak orbit dipadatkan (akar) & ukuran planet diperbesar agar terlihat — jangan dipakai untuk membandingkan jarak tanpa narasi menyebutnya |
| `ant-zoom-kosmik` Zoom skala kosmik | `zoom-kosmik` | `{}` | — | ilustratif | satu tarikan kamera keluar: Bumi → orbit Bulan (jarak asli) → Tata Surya → Bima Sakti (`sampai`: galaksi \| tatasurya) dengan label Bumi, Bulan, Matahari, Bima Sakti |
| `ant-gerhana-jalur` Jalur gerhana di Bumi | `gerhana-jalur` | `{}` | `gerhana` | asli | bola Bumi asli + jalur gelap total yang dihitung dari posisi Matahari & Bulan + bayangan inti/penumbra bergerak sesuai jam UT; `dari`/`sampai` "HH:MM" UT = potongan jalur yang dibahas kalimat, `sorot` = negara yang DISEBUT (label bendera), `kota` [{nama, lat, lon}] = kota yang disebut, `zoom` = jarak kamera (bawaan 2.6; 1.8 dekat, 4 jauh) |
| `ant-gerhana-peta` Jalur gerhana di peta datar | `gerhana-peta` | `{}` | `gerhana` | asli | peta datar citra satelit asli dengan jalur gelap total & bayangan bergerak — untuk jalur UTUH, wilayah luas, atau daftar banyak negara (bingkai otomatis dari potongan `dari`/`sampai` + `kota`; jalur yang melewati garis tanggal tetap utuh). `sorot`/`kota` seperti ant-gerhana-jalur |
| `ant-gerhana-langit` Gerhana dari darat | `gerhana-langit` | `{}` | — | ilustratif | pemandangan dari darat: Bulan bergeser menutup Matahari, langit menggelap & bintang muncul, korona saat total, cincin berlian (`momen`: lengkap \| total \| masuk \| sebagian — sebagian = lokasi di luar jalur, Matahari tidak pernah tertutup penuh) |
| `ant-siang-malam` Siang dan malam | `siang-malam` | `{}` | — | asli | Matahari di kanan layar, Bumi berputar ke timur dengan garis siang–malam ASLI untuk `waktu` "YYYY-MM-DDTHH:MM" (UT) dan lampu kota di sisi malam; `jam` = jam yang dilewati dalam adegan (bawaan 6; kota bergerak dari malam ke siang), `fokus` = negara/{lat,lon} yang dibahas (lintang kamera), `kota` = pin kota yang disebut, `zoom` |
| `ant-musim` Musim & sumbu Bumi | `musim-sumbu` | `{}` | — | asli | Bumi mengelilingi Matahari (posisi asli per tanggal) dengan sumbu miring 23,44° yang selalu menunjuk arah sama; `dari`/`sampai` tanggal, `tandai` tanggal penting (solstis/ekuinoks) sebagai Bumi bayangan berlabel, `dekat: true` = kamera mengikuti Bumi agar belahan yang condong ke Matahari terlihat |
| `ant-fase-bulan` Fase Bulan | `fase-bulan` | `{}` | — | asli | atas: diagram orbit Bulan dilihat dari atas (cahaya Matahari dari kiri); bawah: Bulan seperti terlihat dari Bumi dengan bagian terang yang benar + nama fase; `fase` = daftar (baru, sabit, kuartal-awal, cembung, purnama, cembung-akhir, kuartal-akhir, sabit-akhir) atau "siklus", `belahan` utara \| selatan \| khatulistiwa (arah sabit) |
| `ant-iss` Jejak ISS | `jejak-iss` | `{}` | — | ilustratif | ISS (420 km, inklinasi 51,64°, 92,9 menit) mengitari Bumi dan jejak tanahnya bergeser ke barat tiap putaran; `orbit` = jumlah putaran dalam adegan, `mulai` = bujur awal, `kota` = pin kota yang disebut. Posisi ilustratif (bukan data waktu nyata) |
| `ant-terbang-planet` Terbang di planet lain | `terbang-planet` | `{}` | `benda` | perkiraan | terbang rendah di atas permukaan benda langit (peta NASA + relief & detail prosedural); `dari`/`ke` = {lat,lon} atau nama fitur, `fitur` = fitur yang DISEBUT (pin+label), `tinggi` (bawaan 0.06). Fitur Mars: olympus-mons, valles-marineris, hellas, gale, jezero, tharsis, arsia-mons, kutub-utara (posisi tepat); Bulan/Merkurius ilustratif |
| `ant-kawah` Kawah tumbukan | `kawah-tumbukan` | `{}` | `kawah` | perkiraan | asteroid jatuh → kilat → gelombang kejut → kawah berdiameter ASLI di bola Bumi; `kawah` = chicxulub \| vredefort \| sudbury \| popigai \| manicouagan \| barringer atau {nama, lat, lon, diameterKm}; `momen` tumbukan \| sekarang |
| `ant-komet` Lintasan komet/asteroid | `lintasan-komet` | `{}` | `benda` | perkiraan | orbit komet/asteroid (Kepler, digambar di bidang ekliptika) + ekor menjauhi Matahari yang memanjang dekat Matahari; `benda` = halley \| hale-bopp \| encke \| ceres \| vesta atau {nama, a, e, peri, tPeri, retro}; `dari`/`sampai` tanggal; `sorot` planet yang disebut |
| `ant-wahana` Lintasan wahana | `lintasan-wahana` | `{}` | `wahana` | perkiraan | wahana melintas antarplanet lewat titik singgah ASLI (planet berada di tempatnya pada tanggal singgah) + label tahun; `wahana` = voyager-1 \| voyager-2 \| new-horizons atau `singgah` [{benda, tanggal}] + `nama`; `dari`/`sampai` tanggal |

Contoh `params` (isi ganti sesuai narasi):
```json
{"cinematic":"planet-dekat","params":{"andalan":"ant-planet-dekat","benda":"Pluto","tempel":{"Pluto":"Rusia"}}}
{"cinematic":"deret-planet","params":{"andalan":"ant-deret-ukuran","benda":["Bumi","Pluto"],"tempel":{"Bumi":"Rusia","Pluto":"Rusia"}}}
{"cinematic":"orbit-tatasurya","params":{"andalan":"ant-orbit","sorot":["Bumi","Pluto"],"sampai":"Pluto","tanggal":"2015-07-14"}}
{"cinematic":"zoom-kosmik","params":{"andalan":"ant-zoom-kosmik","sampai":"galaksi"}}
{"cinematic":"gerhana-jalur","params":{"andalan":"ant-gerhana-jalur","gerhana":"2027-08-02","dari":"09:50","sampai":"10:20","sorot":["Mesir"],"kota":[{"nama":"Luxor","lat":25.69,"lon":32.64}]}}
{"cinematic":"gerhana-peta","params":{"andalan":"ant-gerhana-peta","gerhana":"2027-08-02","sorot":["Aljazair","Tunisia","Libya","Mesir"],"dari":"08:52","sampai":"09:50"}}
{"cinematic":"gerhana-langit","params":{"andalan":"ant-gerhana-langit","momen":"lengkap"}}
{"cinematic":"siang-malam","params":{"andalan":"ant-siang-malam","waktu":"2026-03-20T19:00","jam":8,"fokus":"Indonesia","kota":[{"nama":"Jakarta","lat":-6.2,"lon":106.82}]}}
{"cinematic":"musim-sumbu","params":{"andalan":"ant-musim","dari":"2026-03-20","sampai":"2027-03-20","tandai":["2026-06-21","2026-12-21"]}}
{"cinematic":"fase-bulan","params":{"andalan":"ant-fase-bulan","fase":"siklus","belahan":"khatulistiwa"}}
{"cinematic":"jejak-iss","params":{"andalan":"ant-iss","orbit":1,"mulai":60,"kota":[{"nama":"Jakarta","lat":-6.2,"lon":106.82}]}}
{"cinematic":"terbang-planet","params":{"andalan":"ant-terbang-planet","benda":"Mars","dari":"valles-marineris","ke":"olympus-mons","fitur":["olympus-mons"]}}
{"cinematic":"kawah-tumbukan","params":{"andalan":"ant-kawah","kawah":"chicxulub","momen":"tumbukan"}}
{"cinematic":"lintasan-komet","params":{"andalan":"ant-komet","benda":"halley","dari":"1985-06-01","sampai":"1986-08-01","sorot":["Bumi"]}}
{"cinematic":"lintasan-wahana","params":{"andalan":"ant-wahana","wahana":"voyager-2"}}
```
<!-- /otomatis -->

## KATEGORI KE-7 · ANTARIKSA & TATA SURYA — "MESIN LANGIT" (disetujui pemilik 2026-12-22, TAHAP 1)
Topik planet, orbit, Bulan, Matahari, galaksi, bintang, komet, asteroid, satelit, dan skala kosmik yang visualnya
benda langit / orbit / peta / perbandingan skala. Pembagian dengan Sinematik: antariksa yang dijelaskan lewat **tokoh atau
eksperimen fisika** (mis. "Apa jadinya kalau kamu melayang tanpa baju astronot") tetap **Sains & Alam** di Sinematik.
- **Satu mesin bersama** (`engine/src/geografi/langit/antariksa.tsx` + data murni `engine/src/geografi/data/antariksa-data.ts`):
  tekstur ASLI NASA (`engine/public/antariksa/`, NASA 3D Resources — domain publik, kredit otomatis di paket unggah),
  posisi planet dari **persamaan Kepler** pada `tanggal` (deterministik, tanpa internet, jalan di ketiga mesin AI).
- **Benda tersedia:** Matahari, Merkurius, Venus, Bumi, Bulan, Mars, Jupiter, Saturnus (+cincin), Uranus, Neptunus, Pluto, Charon.
  Jujur: tekstur Merkurius = turunan perkiraan dari permukaan Bulan; Uranus = gradien halus (aslinya memang nyaris polos);
  sisi jauh Bulan = cerminan sisi dekat. Matahari & Bima Sakti prosedural.
- **Aturan pemeriksa Mesin Langit (2026-12-22):** semua benda/negara/kota/kawah/komet/wahana yang tampil wajib disebut narasi; jarak/diameter/suhu benda langit dijawab `ant-*`; langit hitam berbintang bukan layar kosong; andalan baru wajib punya `menjawab` + uji narasi wajar (≥ 5 lolos, ≥ 3 ditolak) di `engine/src/geografi/alat/narasi-wajar.ts`.
- **Look A "Sinematik gelap" = bawaan kategori ini** (tema Buku Visual `Langit Malam`).
- **4 andalan (tahap 1)** — milik kategori ini DAN lintas-kategori (boleh di 6 kategori Geografi lain):
  | andalan | templat | wajib diisi | kapan |
  |---|---|---|---|
  | `ant-planet-dekat` | `planet-dekat` | `benda` | satu benda memenuhi layar, berputar pelan; opsional `tempel: {"Pluto":"Rusia"}` |
  | `ant-deret-ukuran` | `deret-planet` | `benda` (2–5) | perbandingan UKURAN ASLI (jari-jari km), muncul satu per satu + label; opsional `tempel` per benda |
  | `ant-orbit` | `orbit-tatasurya` | – | Matahari + orbit, posisi asli pada `tanggal`, `sorot` = planet yang dibahas, `sampai` = planet terluar, `hariPerDetik` |
  | `ant-zoom-kosmik` | `zoom-kosmik` | – | satu tarikan kamera: Bumi → orbit Bulan (jarak asli) → Tata Surya → Bima Sakti (`sampai`: galaksi/tatasurya) |
- **Tempel negara (ukuran sebenarnya):** siluet negara ASLI dipindah ke planet lain dengan jarak permukaan yang sama (proyeksi
  azimut berjarak sama) — mis. Rusia di atas Pluto (Rusia ±17,1 juta km² hampir menutupi Pluto ±17,6 juta km²). Lolos
  pemeriksa dimensi LUAS. Bagian negara yang lebih jauh dari setengah keliling planet tidak muat (terpotong jujur).
- **Skala jujur:** `orbit-tatasurya` memakai jarak "padat" (akar) & ukuran planet diperbesar agar terlihat — JANGAN dipakai
  untuk membandingkan jarak antarplanet kecuali narasi menyebut bahwa jaraknya dipadatkan. Ukuran asli → `ant-deret-ukuran`.
- **Pemeriksa:** benda langit di `benda`/`sorot` WAJIB disebut di narasi adegan (aturan no. 12a); nama benda tak dikenal ditolak.
- **TAHAP 2 · GERHANA MATAHARI (2026-12-22, di-ACC pemilik 2026-12-22)**:
  - Data jalur DIHITUNG sendiri: `npm run ainemo -- gerhana-data <YYYY-MM-DD>` (pustaka MIT `astronomy-engine`, kerucut umbra
    Bulan k2 = 0,272281, Bumi WGS84) → `engine/public/antariksa/gerhana/<tanggal>.json` (pusat + batas utara/selatan per 30 dtk,
    lebar, durasi). Cocok dengan NASA: 2027-08-02 puncak 10:06:35 UT 25,49°LU 33,19°BT, terlama 6m23s, lebar 259 km;
    2016-03-09 terlama 4m10s di Pasifik, Palu 1m57s pukul 00:38:50 UT. Gerhana baru = jalankan perintah itu dulu.
  - `ant-gerhana-jalur` (`gerhana-jalur`): bola Bumi + jalur menyala (bagian yang sudah dilewati merah, sisanya oranye pudar)
    + bayangan inti & penumbra bergerak sesuai jam UT `dari`/`sampai`; `zoom` < 3 = kamera mengunci bayangan; `sorot`
    negara & `kota` [{nama, lat, lon}] WAJIB yang disebut kalimat itu.
  - `ant-gerhana-peta` (`gerhana-peta`): peta datar citra satelit untuk jalur utuh/wilayah luas; bingkai maks. 75° bujur, jalur
    lebih panjang diikuti kamera; melewati garis tanggal tetap utuh.
  - `ant-gerhana-langit` (`gerhana-langit`): dari darat — `momen` lengkap | total (korona) | masuk | sebagian (luar jalur).
  - Jam `dari`/`sampai` ambil dari data hitungan (cek lama & jam di kota: `durasiDiLokasi` di src/geografi/alat/gerhana-data.ts).
- **TAHAP 2 · POSISI BUMI–BULAN–MATAHARI & SATELIT (ACC pemilik 2026-12-22 "terapkan sistem permanen, tanpa video uji")** —
  satu sistem yang bisa dirangkai dalam SATU video (mis. "Kenapa Ada Siang, Malam, dan Musim?": `ant-siang-malam` →
  `ant-musim` → `ant-fase-bulan`):
  | andalan | templat | params penting | kapan |
  |---|---|---|---|
  | `ant-siang-malam` | `siang-malam` | `waktu` "YYYY-MM-DDTHH:MM" UT, `jam`, `fokus`, `kota` | garis siang–malam ASLI (deklinasi + persamaan waktu), Matahari selalu di kanan layar, kota bergerak dari malam ke siang, lampu kota di sisi malam |
  | `ant-musim` | `musim-sumbu` | `dari`/`sampai` tanggal, `tandai` tanggal, `dekat` | Bumi mengorbit (posisi asli per tanggal), sumbu 23,44° arah tetap, label tanggal; `dekat` = kamera di samping Bumi |
  | `ant-fase-bulan` | `fase-bulan` | `fase` daftar/"siklus", `belahan` utara/selatan/khatulistiwa | diagram orbit (atas) + Bulan dilihat dari Bumi (bawah) dengan sisi terang benar + nama fase; Indonesia → `khatulistiwa` (sabit "tersenyum") |
  | `ant-iss` | `jejak-iss` | `orbit`, `mulai`, `kota` | ISS 420 km / 51,64° / 92,9 menit, jejak tanah bergeser ke barat — posisi ILUSTRATIF (bukan data TLE waktu nyata), narasi jangan menyebut "posisi saat ini" |
- **SISTEM TANPA VIDEO UJI (ACC pemilik 2026-12-22, berlaku untuk tahap 3 dan seterusnya):** andalan antariksa baru dinyatakan
  siap pakai bila (1) punya `contoh` di Buku Visual → otomatis masuk **galeri still** (`npm run ainemo -- galeri --andalan <id>`,
  pemeriksa layar penuh/QA), (2) punya kasus di `uji-pemeriksa` (lolos & tolak), (3) still dicek oleh AI pembuatnya untuk
  ketepatan fisika (arah cahaya, posisi, skala), (4) `tsc` lolos. Video uji per andalan TIDAK dibuat lagi; video nyata
  pemilik menjadi uji akhir.
- **TAHAP 3 · MENJELAJAH (ACC pemilik 2026-12-22, dibuat dengan SISTEM TANPA VIDEO UJI)** — `engine/src/geografi/langit/antariksa-jelajah.tsx`
  (data tetap di file itu: `FITUR`, `KAWAH`, `KOMET`, `WAHANA`):
  | andalan | templat | params penting | catatan jujur |
  |---|---|---|---|
  | `ant-terbang-planet` | `terbang-planet` | `benda`, `dari`/`ke` ({lat,lon} atau nama fitur), `fitur`, `tinggi` (0.2) | peta NASA + relief & detail prosedural; fitur Mars TEPAT (olympus-mons, valles-marineris, hellas, gale, jezero, tharsis, arsia-mons, kutub-utara); Bulan/Merkurius ilustratif; ketinggian regional (bukan permukaan tanah) |
  | `ant-kawah` | `kawah-tumbukan` | `kawah` (chicxulub, vredefort, sudbury, popigai, manicouagan, barringer / {nama,lat,lon,diameterKm}), `momen` tumbukan / sekarang | diameter kawah ASLI di bola Bumi; kawah < 20 km (Barringer) tampil sebagai cincin kecil |
  | `ant-komet` | `lintasan-komet` | `benda` (halley, hale-bopp, encke, ceres, vesta / {nama,a,e,peri,tPeri,retro}), `dari`/`sampai`, `sorot` | orbit Kepler digambar di bidang ekliptika (inklinasi diabaikan); ekor selalu menjauhi Matahari |
  | `ant-wahana` | `lintasan-wahana` | `wahana` (voyager-1, voyager-2, new-horizons / `singgah` [{benda,tanggal}] + `nama`), `dari`/`sampai` | planet berada di posisi asli pada tanggal singgah; lengkung antarplanet = kurva halus (bukan lintasan navigasi) |
  - Pemeriksa: benda di `terbang-planet` wajib disebut narasi (+ planet-dekat/deret/orbit).
