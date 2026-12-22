# Katalog pustaka Geografi
<!-- otomatis: npm run ainemo -- katalog-geo, jangan diedit -->

**Semua isi folder ini adalah ALAT dan CONTOH, bukan adegan siap tempel** (pemilik 2026-12-22). Alat (bahan, air, bola Bumi, bendera, data) dipakai bebas;
`contoh/` hanya dipelajari caranya, lalu adegannya dirakit baru sesuai naskah. Versi bergambar: `docs/katalog-geografi/index.html`.

| Folder | Isi |
|---|---|
| `bahan/` | tekstur & air realistis |
| `objek/` | pohon, batu, gunung api, bangunan + perakitnya |
| `alam/` | **medan asli per lokasi**, bioma, panggung alam, mistar, label 3D |
| `lempeng/` | penampang bumi |
| `bumi/` | bola Bumi, peta satelit, medan ketinggian asli |
| `negara/` | bendera, garis tepi, label, rute |
| `langit/` | planet, orbit, gerhana, komet, wahana |
| `panggung/` | kamera, cahaya, tampilan Look A |
| `data/` | lempeng, kerajaan, benda langit |
| `bunyi/` | suasana & SFX yang mengikuti ucapan |
| `aturan/` | buku visual, kamus visual, pemeriksa |
| `contoh/` | adegan contoh (bukan untuk ditempel) |
| `alat/` | unduh data, uji, katalog |
| `uji/` | galeri & lembar contoh |

Di luar folder ini hanya: gambar peta `engine/public/geo/`, tekstur planet `engine/public/antariksa/`, suara `engine/public/pustaka/`, panduan `styles/geografi-3d/`, adegan video `engine/src/cinematic/pribadi/`.

## Medan asli per lokasi — seluruh Bumi (±82° lintang)
Folder: `alam/medan-asli.tsx`. gunung, lembah, danau, pantai, dan dasar laut dari data ketinggian + citra satelit nyata; 8 suasana cahaya yang bisa diubah; cek satu tempat: npm run ainemo -- medan-cek <lat> <lon> <lebarKm>

- `asli-merapi` Merapi & Merbabu: -7,54 · 110,45
- `asli-krakatau` Kepulauan Krakatau: -6,10 · 105,42, senja
- `asli-semeru` Semeru & Tengger: -8,11 · 112,92, pagi
- `asli-danau` Danau kaldera: air mengikuti tepi aslinya
- `asli-palung` Palung Mariana: dasar laut asli

## Bentang alam — 17
Folder: `alam/ · contoh/`. medan 3D penuh sampai cakrawala, 8 jenis permukaan (gunung, es, tropis, gurun, vulkanik, pantai, dasar laut, rawa)

- `al-gunung-tropis` Gunung tropis: medan 3D, hutan sampai tebing
- `al-gunung-salju` Gunung bersalju: salju di tempat tinggi & landai
- `dim-jarak` Pegunungan: rantai panjang, benih dari nama lokasi
- `al-lembah-jurang` Lembah & jurang: tebing kiri-kanan, air di dasar
- `al-jurang-es` Jurang es: palung gletser
- `dim-kedalaman` Laut dalam & palung: menyelam sampai dasar
- `dim-lebar` Sungai & selat: pepohonan di tepi, air beriak
- `al-rawa` Rawa bakau: petak lumpur, akar tunjang
- `al-tanjung` Tanjung: daratan meruncing ke laut
- `al-kawah` Kawah: bibir tinggi, dasar cekung
- `al-gunung-api` Gunung api & retakan lava: deretan kerucut, lava membara
- `dim-arus` Pesisir & arus: laut dengan arah arus
- `al-gurun` Gurun: bukit pasir & tebing
- `dim-iklim` Daratan beku: gunung es & kutub
- `al-lapisan-es` Lapisan es: penampang es di atas batu
- `dim-waktu` Danau/laut surut: muka air turun
- `al-tenggelam` Pulau tenggelam: muka air naik

## Lempeng & gempa — 5 kejadian, 10 wilayah asli
Folder: `lempeng/ · data/data-lempeng.ts`. sunda, jepang, kuril, chile, alaska, ryukyu, izu, tonga, solomon, meksiko

- `dim-lempeng` Subduksi: lempeng laut turun, magma naik
- `al-gempa` Gempa: gelombang dari titik patah
- `al-tumbukan` Tumbukan benua: tanah terlipat jadi gunung
- `al-pisah` Lempeng menjauh: magma mengisi celah
- `al-geser` Sesar geser: dua blok bergeser ke samping

## Bahan, tumbuhan & bangunan — 13 bahan, 7 objek, 1 bangunan
Folder: `bahan/ · objek/`. batu pasir, granit, tanah, pasir, kayu, kulit kayu, keramik, kaca, logam, es, batang kurma, daun, air · hutan rimbun, cemara, bakau, kurma, rumput, batu, gunung api · kuil Mesir + perakit bangunan (kotak, putaran, menara)

- `pus-bahan` Bahan: tekstur dihitung kode
- `pus-objek` Tumbuhan & batu: ribuan batang tetap ringan
- `pus-kuil` Kuil Mesir: bangunan pertama di pustaka

## Antariksa — 12 benda langit, 5 komet/asteroid, 6 kawah tumbukan, 3 wahana, 1 galaksi
Folder: `langit/ · data/antariksa-data.ts`. Matahari, Merkurius, Venus, Bumi, Bulan, Mars, Jupiter, Saturnus, Uranus, Neptunus, Pluto, Charon · Komet Halley, Komet Hale-Bopp, Komet Encke, Ceres, Vesta · Chicxulub, Vredefort, Sudbury, Popigai, Manicouagan, Kawah Barringer · Voyager 1, Voyager 2, New Horizons

- `ant-planet-dekat` Planet dari dekat: asli · planet-dekat
- `ant-deret-ukuran` Deret ukuran asli: asli · deret-planet
- `ant-orbit` Orbit Tata Surya: asli · orbit-tatasurya
- `ant-zoom-kosmik` Zoom skala kosmik: ilustratif · zoom-kosmik
- `ant-gerhana-jalur` Jalur gerhana di Bumi: asli · gerhana-jalur
- `ant-gerhana-peta` Jalur gerhana di peta datar: asli · gerhana-peta
- `ant-gerhana-langit` Gerhana dari darat: ilustratif · gerhana-langit
- `ant-siang-malam` Siang dan malam: asli · siang-malam
- `ant-musim` Musim & sumbu Bumi: asli · musim-sumbu
- `ant-fase-bulan` Fase Bulan: asli · fase-bulan
- `ant-iss` Jejak ISS: ilustratif · jejak-iss
- `ant-terbang-planet` Terbang di planet lain: perkiraan · terbang-planet
- `ant-kawah` Kawah tumbukan: perkiraan · kawah-tumbukan
- `ant-komet` Lintasan komet/asteroid: perkiraan · lintasan-komet
- `ant-wahana` Lintasan wahana: perkiraan · lintasan-wahana

## Negara, peta & rute — 242 negara, 241 bendera, 502 kota, 462 sungai, 412 danau, 44 kerajaan
Folder: `bumi/ · negara/ · contoh/`. Tarumanagara, Sriwijaya, Mataram, Pajajaran, Singasari, Majapahit, Kesultanan Malaka, Kesultanan Demak, Kesultanan Aceh, Kesultanan Banten, Kesultanan Ternate, Kesultanan Gowa, Hindia Belanda, Kekaisaran Mongol, Dinasti Han, Dinasti Tang, Dinasti Ming, Dinasti Qing, Kekaisaran Jepang, Kekaisaran Khmer, Ayutthaya, Kesultanan Mughal, Kekaisaran Maurya, Kekaisaran Persia, Kekhalifahan Umayyah, Kekhalifahan Abbasiyah, Kekaisaran Utsmaniyah, Kekaisaran Romawi, Bizantium, Yunani Kuno, Kekaisaran Aleksander Agung, Kekaisaran Napoleon, Austria-Hungaria, Jerman Nazi, Uni Soviet, Kekaisaran Rusia, Imperium Britania, Mesir Kuno, Kartago, Kerajaan Aksum, Kekaisaran Mali, Kekaisaran Inka, Kekaisaran Aztek, Peradaban Maya

- `nb-menukik` Menukik ke negara: asli · zoom-angkasa
- `nb-relief` Relief negara & garis batas: asli · peta-negara
- `nb-bertetangga` Keping negara bertetangga: asli · peta-dunia
- `nb-garis` Garis batas di peta: asli · rute
- `uk-seret-siluet` Siluet diseret di peta: asli · ukuran-asli
- `uk-tokoh-skala` Tokoh sebagai skala: asli · manekin-skala
- `uk-globe-asli` Ukuran asli di bola bumi: asli · globe
- `uk-luas-kelompok` Luas per kelompok: asli · peta-data
- `rt-terbang-rendah` Terbang rendah menyusuri jalur: asli · terbang-bumi
- `rt-rute-peta` Rute di peta: asli · rute
- `rt-rute-globe` Rute melengkung di globe: asli · rute
- `rt-negara-dilalui` Negara yang dilalui jalur: asli · peta-dunia
- `dt-batang` Batang 3D tumbuh dari negara: asli · peta-data
- `dt-wilayah-warna` Peta warna data: asli · peta-data
- `dt-sorot` Negara peringkat disorot: asli · peta-dunia
- `dt-sebaran` Sebaran di dalam negara: asli · peta-negara
- `ek-flyover` Flyover medan ekstrem: asli · terbang-bumi
- `ek-menukik` Menukik ke tempat ekstrem: asli · zoom-angkasa
- `ek-peta` Letak tempat ekstrem: asli · peta-dunia
- `ek-jalur` Jalur menuju tempat ekstrem: asli · rute
- `sj-wilayah` Wilayah masa lalu: perkiraan · peta-dunia
- `sj-globe` Globe masa lalu: perkiraan · globe
- `sj-ekspedisi` Jalur ekspedisi: perkiraan · rute
- `sj-negara` Negara di masa itu: perkiraan · peta-negara
- `dim-jurang` Menukik masuk ke jurang & ngarai 3D penuh: ilustratif · potongan-vertikal
- `dim-ketinggian` Pendakian gunung 3D skala nyata dari permukaan laut: ilustratif · potongan-vertikal
- `dim-jarak-peta` Jarak antar kota, negara, atau benua penuh 1 frame di peta satelit: asli · rute
- `dim-luas` Sorot & ukur luas poligon asli di Bumi 3D: asli · banding-luas

## Buku Gerak Kamera — 12 gerakan
Folder: `aturan/gerak-kamera.ts · panggung/gerak-kamera.ts`. lensa 18–135 mm, goyangan tangan operator, pindah fokus; dipilih menurut rasa kalimat, tidak boleh berulang

- `kam-dorong-pelan` Dorong pelan: penasaran makin dalam · fakta kunci, objek tunggal
- `kam-tarik-ungkap` Tarik & ungkap: ternyata jauh lebih besar · skala, kejutan ukuran
- `kam-derek-naik` Derek naik: megah, terbuka · bentang luas, awal cerita
- `kam-derek-turun` Derek turun: mendarat ke lokasi · dari peta ke tempat nyata
- `kam-orbit-lambat` Orbit lambat: mengamati dari segala sisi · gunung, pulau, bangunan
- `kam-spiral-puncak` Spiral ke puncak: klimaks · momen paling dahsyat (maks. 1×)
- `kam-geser-samping` Geser samping: berjalan melewati · pegunungan panjang, pantai, sungai
- `kam-terbang-rendah` Terbang rendah maju: seperti di dalam pesawat · lembah, laut, mendekati gunung
- `kam-menukik` Menukik: jatuh ke titiknya · kawah, jurang, titik lokasi
- `kam-dolly-zoom` Dolly-zoom: dunia membesar, tegang · bahaya, titik balik (maks. 1×)
- `kam-sisir-tele` Sisir telefoto: mengintai dari jauh · puncak berlapis, kabut, kota di kejauhan
- `kam-lintas-atas` Melintas di atas: satelit / burung · sungai, kota, jejak bencana

## Bunyi — 11 suasana, 19 kelompok kejadian
Folder: `bunyi/`. angin-gunung, angin-gurun, angin-es, ombak, bawah-air, sungai, hutan, hujan, gemuruh-bumi, lava, angkasa

## Aturan — 26 pola kata → wujud 3D, 50 contoh adegan
Folder: `aturan/`. pemeriksa peta, ukuran, dimensi, langit, kerajaan, label, kamera
