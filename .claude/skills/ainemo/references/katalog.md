# Katalog engine ainemo (otomatis dari src/scene/catalog.ts)

## Kategori → gaya lama cadangan, mood (gaya terpakai selalu sinematik)
- Cara Kerja & Mekanisme: isometric, elektronik-modern
- How to & Survival: combo, percaya-diri
- Simulasi "What If" (lama, kini FORMAT what-if): lowpoly, megah-petualangan
- Tubuh & Medis (X-Ray): combo, tenang-positif
- Mitos vs Fakta (lama, kini FORMAT mitos-fakta): combo, twist-misterius
- Sains & Alam: lowpoly, kagum-ambient
- Teknologi & Inovasi: isometric, elektronik-modern
- Sejarah & Rekonstruksi: lowpoly, sinematik
- Geografi & Fakta Dunia (lama, hanya proyek lama): lowpoly, megah-petualangan
- Negara & Perbatasan Unik: lowpoly, twist-misterius
- Perbandingan Ukuran & Skala: lowpoly, kagum-ambient
- Rute & Jalur Dunia: lowpoly, megah-petualangan
- Peta Data & Statistik: lowpoly, percaya-diri
- Tempat Ekstrem & Flyover: lowpoly, megah-petualangan
- Sejarah di Peta: lowpoly, sinematik
- Antariksa & Tata Surya: lowpoly, kagum-ambient
- Psikologi & Kebiasaan: flat3d, lembut-reflektif
- Makanan & Gizi: flat3d, hangat-ceria
- Uang & Ekonomi: isometric, percaya-diri

## Format cerita (berlaku di semua studio; `- Format:` di script.md, 2026-12-17)
- penjelasan: Penjelasan — menjelaskan apa/kenapa/bagaimana sebuah topik (bawaan)
- mitos-fakta: Mitos vs Fakta — menguji kebenaran klaim populer lalu membuktikan faktanya (mood twist-misterius)
- what-if: Simulasi "What If" — skenario pengandaian/ekstrem dan akibatnya langkah demi langkah (mood megah-petualangan)
- how-to: How to (langkah praktis) — langkah berurutan yang bisa langsung dipraktikkan
- kisah: Kisah (kronologi) — cerita berurutan waktu: awal, titik balik, akhir

## Objek (type)
- `character` [fg] karakter prosedural; wajib `pose`, opsional `look`
- `island` [mg] pulau melayang berumput + batu bawah (combo/lowpoly)
- `islandRound` [mg] pulau bundar low-poly bertebing
- `room` [mg] ruang isometrik: lantai + 2 dinding + jendela
- `stageDisk` [mg] panggung bundar pastel (flat3d)
- `ground` [mg] hamparan tanah berumput bergelombang
- `ocean` [mg] laut low-poly bergelombang
- `road` [mg] jalan dengan marka
- `mountains` [bg] deretan gunung low-poly berpuncak salju
- `hills` [bg] bukit-bukit lembut berlapis
- `sun` [bg] matahari dengan halo
- `moon` [bg] bulan sabit + bintang
- `cityline` [bg] siluet gedung kota berjendela
- `backdrop` [bg] dinding latar studio melengkung + bentuk dekoratif
- `forest` [bg] barisan pohon jauh
- `tree` [mg] pohon cemara dua tingkat
- `roundTree` [mg] pohon tajuk bulat
- `palm` [mg] pohon kelapa
- `bush` [fg] semak bulat bergerombol
- `rocks` [fg] gugusan batu
- `flowers` [fg] rumpun bunga
- `grass` [fg] rumpun rumput
- `cloud` [bg] awan low-poly
- `house` [mg] rumah kecil beratap
- `lighthouse` [mg] mercusuar bergaris + sorotan berputar
- `tower` [mg] gedung tinggi berjendela
- `pyramid` [mg] piramida bertingkat
- `temple` [mg] bangunan kuno berpilar
- `windmill` [mg] turbin angin modern (tiga bilah berputar)
- `boat` [mg] perahu layar (gunakan anim move/float)
- `desk` [mg] meja kerja + monitor grafik + lampu + mug
- `chair` [mg] kursi kantor
- `sofa` [mg] sofa empuk
- `bed` [mg] kasur dengan bantal & selimut
- `bookshelf` [mg] rak buku penuh
- `pottedPlant` [fg] tanaman pot
- `table` [mg] meja makan bundar
- `wallClock` [bg] jam dinding (jarum bergerak)
- `window` [bg] jendela dengan tirai
- `rug` [mg] karpet bundar
- `heart` [fg] hati 3D
- `drop` [fg] tetes air mengilap
- `apple` [fg] apel dengan daun
- `bulb` [fg] bohlam menyala (ide)
- `brain` [fg] otak bergumpal
- `coins` [fg] tumpukan koin (data: tinggi tiap tumpukan)
- `moneyBag` [fg] kantong uang
- `barChart` [fg] grafik batang (data: nilai 0..1, tumbuh)
- `pieChart` [fg] diagram pai (data: proporsi)
- `globe` [fg] bola dunia berputar dengan benua
- `hourglass` [fg] jam pasir
- `clockIcon` [fg] jam alarm
- `magnifier` [fg] kaca pembesar
- `gear` [fg] roda gigi (berputar)
- `check` [fg] lencana centang hijau (FAKTA)
- `cross` [fg] lencana silang merah (MITOS)
- `questionOrb` [fg] bola misteri dengan tanda tanya terbuat dari kapsul
- `pill` [fg] kapsul obat dua warna
- `star` [fg] bintang 3D
- `bolt` [fg] petir/energi
- `shield` [fg] perisai
- `rocket` [fg] roket
- `phoneBig` [fg] smartphone besar dengan layar menyala
- `laptop` [fg] laptop terbuka
- `bookOpen` [fg] buku terbuka
- `bottle` [fg] botol minum
- `mug` [fg] cangkir beruap
- `bowl` [fg] mangkuk makanan
- `carrot` [fg] wortel
- `bread` [fg] roti
- `dna` [fg] heliks DNA berputar
- `atom` [fg] atom dengan elektron mengorbit
- `speech` [fg] balon ucapan berisi ikon (variant: heart|dots|bulb)
- `arrowUp` [fg] panah naik (tren)
- `battery` [fg] baterai (value 0..1)
- `zzz` [fg] gelembung tidur melayang (tanpa huruf)
- `terrain` [mg] tanah luas 96×96 low-poly berpetak warna (colors: 3 hijau) — dipakai set
- `studioFloor` [mg] lantai studio 44×44 bertekstur papan (variant: tiles)
- `mgDonut` [fg] donat persentase terisi bertahap (value 0..1; variant percent = simbol % di tengah; colors: isi, jalur)
- `mgPie` [fg] diagram pai, potongan pertama disorot menjorok (data: proporsi; colors per potongan)
- `mgBars` [fg] batang tumbuh + jalur samar maksimum (data: nilai; variant horizontal/highlight-last/highlight-first; colors per batang)
- `mgPeople` [fg] piktogram orang, sebagian disorot (data: [jumlah, kolom]; value: proporsi disorot; colors: dasar, sorot)
- `mgLine` [fg] garis tren tergambar progresif dengan titik (data: nilai titik; colors: garis, titik, sumbu)
- `mgBubbles` [fg] lingkaran bersarang, luas ∝ nilai (data menurun, mis. [7000,250,69])
- `mgSymbol` [fg] simbol matematika 3D (variant plus/minus/times/divide/equals/percent/up/down)
- `mgBackdrop` [bg] dinding + lantai bergrid infografik (otomatis dari set motion)
- `mgPlinth` [mg] alas podium dua tingkat untuk grafik data 3D (colors: alas, atas, aksen)
- `mgShape` [bg] bentuk dekor melayang (variant cube/ring/sphere/pill/half/cone/plus)
- `wallFrame` [bg] bingkai lukisan dinding bergambar pemandangan (variant: abstract)
- `wallShelf` [bg] rak dinding berisi buku, vas, tanaman
- `floorLamp` [mg] lampu lantai dengan kap
- `birds` [bg] kawanan burung terbang melintas (value = jumlah)
- `fence` [fg] pagar kayu 2,6 panjang
- `cigarette` [fg] rokok besar mendatar dengan bara & asap mengepul (colors: kertas, filter, asap)
- `lungs` [fg] paru-paru bernapas; value 0 = sehat merah muda … 1 = kotor kelabu berbercak
- `noSmoking` [fg] rambu dilarang merokok (cincin merah, garis miring, rokok)

## Set lingkungan (`set`) — aturan layar penuh, otomatis bila tidak ditulis
- `meadow` padang rumput: tanah berpetak, pohon, rumah, bunga, burung; gunung & awan di gaya perspektif
- `town` desa/kota kecil: deretan rumah, pagar, pohon, semak
- `city` kota: gedung tinggi, taman, siluet kota di cakrawala
- `forest` hutan: pohon rapat, semak, batu, barisan hutan di cakrawala
- `sea` laut: laut luas, pulau kecil berpalem, perahu, mercusuar, burung
- `studio` studio (flat3d): lantai papan, dinding panel bilah kayu, cetakan seni minimalis, rak, lampu, tanaman
- `motion` grafik data 3D: dinding & lantai bergrid, bentuk geometris melayang di tepi (untuk adegan angka/persentase)
- `room` ruangan isometrik: lantai kayu, dinding plester & panel bilah, cetakan seni, rak, jendela, perabot

## Pose karakter
- `stand` berdiri santai, bernapas, sesekali menoleh
- `sit` duduk (pakai `seat` = tinggi dudukan, default 0.55)
- `walk` berjalan; pakai `to` + `at`/`dur` untuk berpindah tempat
- `wave` melambai
- `point` menunjuk ke arah `look` (vec3) atau ke depan
- `eat` makan apel/roti, tangan bolak-balik ke mulut
- `sleep` tidur telentang (taruh di atas `bed`), napas pelan
- `phone` memegang HP, ibu jari menggulir
- `bottle` memegang botol minum, sesekali minum
- `book` membaca buku terbuka dengan dua tangan
- `think` berpikir, tangan di dagu
- `cheer` bersorak, dua tangan ke atas
- `smoke` merokok: rokok di tangan, isap lalu hembuskan asap

## Tampilan karakter (look)
- preset: dinda, raka, sari, budi, nenek, dokter

## Shot kamera
- `establish` wide shot pelan, drift kecil
- `push-in` dorong maju ke target (amount = faktor jarak akhir, default 0.65)
- `pull-out` mundur dari target (amount default 0.65 → jarak/0.65)
- `orbit` mengorbit target (amount = derajat, default 40)
- `close-up` meluncur/cut ke objek `targetId` atau titik `target`
- `crane` kamera naik (amount derajat elevasi, default 18; negatif = turun)
- `follow` mengikuti objek bergerak `targetId` (mis. karakter walk)
- `static` diam dengan napas kamera halus

## Animasi objek
- `float` melayang naik-turun (amount, speed)
- `bob` memantul kecil
- `spin` berputar sumbu Y (speed rad/detik)
- `sway` bergoyang kiri-kanan (amount rad)
- `pulse` berdenyut skala
- `pop` muncul membal di detik `at` (+SFX pop)
- `rise` naik dari bawah di detik `at`
- `out` mengecil hilang di detik `at`
- `move` bergerak ke `to` mulai `at` selama `dur`

## Partikel atmosfer
- `sparkles` kerlip bintang kecil
- `dust` debu cahaya melayang
- `bubbles` gelembung naik
- `leaves` daun berjatuhan
- `snow` salju
- `rain` hujan
- `confetti` konfeti warna-warni
- `fireflies` kunang-kunang bercahaya
- `smoke` asap kelabu naik perlahan (polusi, asap rokok)

## SFX: whoosh, pop, ding, swoosh, tick, sparkle, thud, impact, blip, data, servo, zap, transit, hum, motor, fan, hiss, liquid, seal, click
## Mood: ceria-fokus, tenang-positif, megah-petualangan, penasaran-playful, kagum-ambient, lembut-reflektif, sinematik, elektronik-modern, percaya-diri, ringan-upbeat, hangat-ceria, twist-misterius
## Gaya: lowpoly, isometric, flat3d, combo, motion

## Sinematik — templat & komponen baru (program B/E, 2026-12-14)
Templat: `xray-organ`, `benar-salah`, `cutaway-model`, `kurva-data`, `ikon-kaca` (rincian params: references/sinematik.md →
"Templat & visual program B/E"). Komponen bespoke: `Bongkar`, `Cutaway`, `SinarDebu`, `KurvaData3D`, `IkonKaca`
(`src/cinematic/templat.tsx`). Objek: `Kursi`, `Kardus`, `Peti` (`src/cinematic/perabot.tsx`).
Gerak manekin (ACC): `walkGait`, `runGait`, `standUp`/`sitDown`/`seated`, `liftBox`, `pushPull`, `pointAt`/`standFrame`
(`src/cinematic/gerak/`). Pemeriksa: `checkMotion`, `footSlip`, `qaLive` (`gerak/qa.ts`).

