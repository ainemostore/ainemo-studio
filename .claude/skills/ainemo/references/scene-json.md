# scene.json — format & tata letak

Skema sumber: `engine/src/scene/schema.ts` (zod). Contoh lengkap yang lolos validator:
`references/contoh-scene.json` (Tubuh & Medis (X-Ray), 4 adegan). Daftar `type`/pose/shot: `references/katalog.md`.

## Isi

- [Struktur](#struktur)
- [Objek](#objek)
- [Kamera & shot](#kamera--shot)
- [Tata letak per gaya](#tata-letak-per-gaya)
- [Resep adegan](#resep-adegan)

## Struktur

```jsonc
{
  "title": "Kenapa Kita Haus?",
  "slug": "kenapa-kita-haus",
  "category": "Tubuh & Medis (X-Ray)",  // menentukan mood musik & palet (gaya tetap sinematik)
  "style": "combo",                 // opsional: paksa gaya semua adegan
  "mood": "tenang-positif",         // opsional: paksa mood musik
  "set": "meadow",                  // opsional: set lingkungan semua adegan (default: otomatis per adegan)
  "durationSec": 80,                // 80 | 100 | 120 (target; panjang asli = voice + 1,2 dtk)
  "audio": { "musicVolume": 0.42, "duckTo": 0.12, "voiceVolume": 1, "sfxVolume": 0.5 }, // angka bawaan ini = campuran otomatis terukur; jangan diubah
  "scenes": [ /* ≥ 3 adegan */ ]
}
```

Adegan:

| field | arti |
|---|---|
| `id` | nama unik pendek |
| `cue` | 2–4 kata pertama kalimat narasi tempat adegan mulai (adegan pertama selalu 0) |
| `start` | alternatif cue: detik mulai |
| `say` | catatan narasi adegan (untuk manusia) |
| `style` | override gaya adegan ini (mis. satu adegan isometrik di video low-poly) |
| `set` | set lingkungan pengisi layar (lihat "Set lingkungan"); default otomatis |
| `sky` | `{ "top": "#..", "bottom": "#.." }` gradien langit; default per gaya |
| `camera` | pose dasar: `target` [x,y,z], `az`/`el` (derajat), `dist` (faktor jarak dasar) |
| `shots` | rangkaian shot (≥2 disarankan); `dur` = bobot, dinormalisasi ke panjang adegan |
| `transition` | ke adegan berikutnya. **Kosong / `"otomatis"` (default, ACC pemilik 2026-12-18)** = sutradara transisi memilih transisi modern sesuai palet studio (tidak pernah sama 2× berturut-turut, SFX dari pustaka). Boleh ditulis langsung bila memang perlu: `dorong`, `kibas`, `geser-meja`, `tembus`, `fokus`, `tempel`, `sobek`, `balik`, `glitch`, `cahaya`, `iris`, `putar`, `tirai`, atau jenis lama `whip-pan` / `cut` / `fade` / `match`. Geografi: abaikan (larut-silang otomatis) Transisi yang dihapus pemilik (zoom-mundur) atau ditandai 👎 di Pratinjau transisi (aset-saya/transisi-pilihan.json) tidak pernah dipilih dan ditolak validator bila ditulis manual; 👍 lebih sering dipilih. |
| `background` / `midground` / `foreground` | array objek, **masing-masing wajib ≥1** |
| `atmosphere` | ≥1 dari `fog` (true/obj), `particles` {type,count,color}, `clouds` (n), `rays`; opsional `vignette` 0..1 |
| `sfx` | `[{ "at": 1.2, "name": "ding" }]` detik relatif awal adegan |

## Objek

```jsonc
{ "type": "character", "id": "raka", "pose": "bottle", "look": "raka",
  "at": [0.35, 0.17, 0.35], "rotY": 45, "scale": 1,
  "anim": [{ "type": "pop", "at": 0.5 }, { "type": "float" }] }
```

- `at` posisi (y = tinggi alas objek), `rotY` derajat, `rot` [x,y,z] derajat, `scale`.
- `color` / `colors` mengganti palet (urutan warna per objek: lihat komponennya).
- `data` (barChart nilai 0..1, pieChart proporsi, coins tinggi tumpukan), `value` (battery, tower),
  `variant` (speech: heart|dots|bulb, island: bare, room: nowindow).
- Karakter: `pose` wajib; `seat` = duduk di tinggi itu (kursi/sofa standar 0.55, kasur 0.6 untuk
  `sleep`); `look` = preset (dinda, raka, sari, budi, nenek, dokter) atau objek warna + `hairStyle`.
  Pose atas + `seat` bisa digabung: `"pose": "phone", "seat": 0.55` = duduk main HP.
- Anim: `pop`/`rise` (entrance di `at`, otomatis SFX), `out` (keluar di `at`), `move` (`to`, `at`,
  `dur`; karakter `walk` otomatis menghadap arah gerak), `float`, `bob`, `spin`, `sway`, `pulse`.
  Entrance ikon sebaiknya jatuh tepat ketika konsepnya diucapkan — hitung dari `captions.json`
  (detik kata − detik mulai adegan).

Ukuran acuan (satuan dunia): karakter berdiri ±2,2 tinggi, kepala di y≈1,9; ikon ±1; pohon ±1,4;
rumah 2,3; mercusuar 2,8. Ikon melayang enak di y 2,8–4,5 di samping karakter.

## Kamera & shot

Pose kamera = target + azimuth (`az`, 0 = dari depan +z, 45 = sudut isometrik) + elevasi (`el`)
+ jarak. Untuk gaya ortho (isometric, combo) jarak = setengah tinggi bidang pandang (zoom).

| shot | gerak | `amount` |
|---|---|---|
| `establish` | wide pelan, drift | – |
| `push-in` | dorong ke target/targetId | faktor jarak akhir (0.65) |
| `pull-out` | mundur | 0.65 |
| `orbit` | putar mengelilingi target | derajat (40; negatif = arah balik) |
| `close-up` | meluncur ke `targetId` (wajah karakter / pusat ikon) | faktor jarak (0.38) |
| `crane` | naik (negatif = turun) | derajat elevasi (18) |
| `follow` | ikuti objek bergerak | faktor jarak (0.6) |
| `static` | hampir diam | – |

Pose akhir satu shot = pose awal shot berikutnya (gerak menyambung). `cut: true` memulai shot dari
pose segar (potongan tegas). Override akhir: `az`, `el` (derajat absolut), `dist` (faktor), `target`.
Pola andal: `establish → close-up(karakter) → orbit` atau `push-in(ikon) → crane`.

## Tata letak per gaya

Bidang pandang pada jarak dasar (setengah tinggi × setengah lebar, di sekitar target):

| gaya | kamera | target dasar | terlihat (±y × ±x) | panggung khas | alas objek (y) |
|---|---|---|---|---|---|
| lowpoly | persp fov 40, az 0, el 16, jarak 14 | [0,1.3,0] | 5,1 × 2,9 | `islandRound` + `ocean`, atau `ground` | 0.82 di islandRound, 0 di ground |
| isometric | ortho az 45, el 35, half 6,9 | [0,2,0] | 6,9 × 3,9 | `room` (lantai & dinding 24 m dari sudut x/z = −3, tinggi 11) | 0 |
| flat3d | persp fov 30, az 0, el 8, jarak 17 | [0,1.6,0] | 4,6 × 2,6 | `stageDisk` + `backdrop` | 0 (stageDisk 0.06) |
| combo | ortho az 45, el 32, half 5,6 | [0,1.1,0] | 5,6 × 3,15 | `island` (atas rumput y 0.17, 4,4×4,4) | 0.17 |

- Layar 9:16 sempit: susun **vertikal** (karakter di tengah, ikon di atas/samping, panggung di bawah),
  jangan melebar. Untuk ortho az 45, sumbu layar-horizontal adalah arah (1,0,−1).
- Subtitle menempati ±y 1230–1430 px dari 1920 (sepertiga bawah). Jaga wajah/ikon utama di
  separuh atas; arahkan `camera.target` sedikit lebih rendah dari subjek bila perlu.
- Logo di pojok kanan atas: hindari ikon penting di area itu.
- Background low-poly: `mountains` di z −14…−18, `sun` di y 9–11 z −17, `hills` z −8.
  Background isometrik: dinding `room` + `wallClock`/`window` menempel di z −2,98.
- Gaya ortho tidak punya perspektif: objek jauh tidak mengecil — background berupa awan,
  dinding, atau objek yang menempel panggung; selebihnya diisi set lingkungan.

## Set lingkungan — layar penuh, dilarang latar kosong

Aturan pemilik channel untuk **semua** video: tidak boleh ada langit, lantai, atau laut polos di
atas maupun bawah layar. Setiap adegan otomatis mendapat lapisan latar dari `src/scene/sets.ts`.
Objek-objeknya tidak perlu (dan sebaiknya tidak) ditulis ulang di scene.json.

| set | otomatis bila | isi |
|---|---|---|
| `room` | ada objek `room` | ruangan besar, dua baris lukisan/rak/jendela di dinding, perabot di sepanjang dinding, tanaman/karpet di depan |
| `sea` | ada `ocean` | laut berfaset luas, pulau kecil berpalem/mercusuar, perahu, batu karang, gunung berlapis, awan, burung |
| `studio` | gaya flat3d, `backdrop`, atau `stageDisk` | lantai papan, dinding wallpaper + lis, 6 dekor dinding, rak buku, lampu, pot di sisi panggung |
| `city` | ada `cityline`/`tower` | tanah berpetak, gedung, rumah, taman, siluet kota |
| `meadow` | selain di atas | tanah berpetak, pohon, rumah, kincir, bunga, pagar, burung |
| `town`, `forest` | hanya bila ditulis | lebih banyak rumah / pohon rapat |

Cara kerja (penting saat menata objek sendiri):
- Objek ditata dalam koordinat **kamera** dari `camera.target`/`az` adegan: jauh dari kamera = layar
  atas, dekat kamera = layar bawah. Jadi set tetap penuh walau kamera adegan diputar.
- Zona panggung (`island` ±3,3, `islandRound` r 3, `stageDisk` r 3,5) dan radius ±1,5 di sekitar setiap
  objek adegan **dikosongkan**, jadi subjek tidak tertutup. Objek setinggi pohon hanya di pita jauh/samping;
  pita dekat kamera hanya berisi benda rendah (rumput, bunga, batu, pagar) agar zona subtitle tetap bersih.
- Gaya perspektif (lowpoly) juga mendapat hutan & gunung berlapis di cakrawala, 16 awan di 4 ketinggian,
  dan burung. Gaya ortho (combo/isometric) tidak pernah memperlihatkan langit, karena tanah memenuhi layar.
- Warna lantai studio diturunkan dari warna `backdrop`: adegan gelap (paru hitam) mendapat lantai gelap serasi.
- `ground` adegan kini berupa tanah berpetak (tidak polos), dan `stageDisk` punya alur + lampu tepi.

Cek: `still` mencetak `✔ layar penuh` / `✖ LATAR KOSONG` per adegan; `render` menolak bila ada adegan
dengan > 8 dari 144 sel di wilayah kosong menyambung (≥ 4 sel), diukur di titik 15% & 60% adegan.
Patokan kalibrasi: video lama yang ditolak pemilik channel 21–73 sel per frame; versi perbaikan 0.

## Resep adegan

- **Hook** (adegan 1): karakter + ikon `questionOrb`/`magnifier` pop, `establish → push-in`.
- **Penjelasan proses**: gaya isometrik, objek muncul bergiliran (`pop` dengan `at` berbeda) +
  `barChart`/`gear`/`arrowUp`, shot `orbit`.
- **Angka/statistik**: `barChart` (data), `pieChart`, `coins`, `battery` (value) — tumbuh otomatis
  setelah entrance; sertakan `sfx` `ding` saat angka disebut.
- **Mitos vs fakta**: `cross` merah (mitos) lalu adegan `check` hijau (fakta), transisi `cut`
  untuk efek twist; partikel `sparkles` saat fakta.
- **Penutup**: karakter `wave`/`cheer`, `confetti` atau `sparkles`, `crane` naik, `transition` apa pun
  (adegan terakhir tidak bertransisi).
