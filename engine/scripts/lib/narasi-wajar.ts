/**
 * UJI NARASI WAJAR (ide di-ACC pemilik 2026-12-22): setiap andalan wajib punya ≥ 5 kalimat naskah wajar yang HARUS lolos dan
 * ≥ 3 kalimat/isi salah yang HARUS ditolak pemeriksa. Mencegah kasus "uji hijau, tapi naskah normal ditolak".
 * Gelombang 0A = 15 andalan Mesin Langit; 35 andalan Geografi lain: narasi-wajar-geo.ts (Gelombang 0B). Dijalankan oleh `ainemo uji-pemeriksa`.
 */
type P = Record<string, unknown>;
export type NarasiWajar = { /** kosong = Antariksa & Tata Surya */ kategori?: string; andalan: string; params: P; lolos: string[]; tolak: { kalimat: string; params?: P; harap: RegExp }[] };
const TAK_DISEBUT = /tampil di layar tetapi tidak disebut/;
const SALAH_DIMENSI = /narasi membahas dimensi/;

export const NARASI_WAJAR: NarasiWajar[] = [
  {
    andalan: "ant-planet-dekat",
    params: { benda: "Jupiter" },
    lolos: [
      "Jupiter berdiameter seratus empat puluh ribu kilometer.",
      "Suhu puncak awan Jupiter sekitar minus 110 derajat celsius.",
      "Jupiter jaraknya lima kali lebih jauh dari Matahari dibanding Bumi.",
      "Bintik merah raksasa di Jupiter perlahan menyusut sejak dulu.",
      "Permukaan Jupiter seluas seratus dua puluh kali permukaan Bumi.",
    ],
    tolak: [
      { kalimat: "Planet raksasa ini penuh badai.", harap: TAK_DISEBUT },
      { kalimat: "Jupiter hampir seluas banyak negara digabung.", params: { benda: "Jupiter", tempel: { Jupiter: "Rusla" } }, harap: /tidak ditemukan di data peta/ },
      { kalimat: "Pluto hampir seluas Rusia.", params: { benda: "Pluto" }, harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-deret-ukuran",
    params: { benda: ["Bumi", "Mars"] },
    lolos: [
      "Bumi berdiameter dua kali lipat dari Mars.",
      "Mars jauh lebih kecil dibanding Bumi.",
      "Kalau dijajarkan Mars cuma separuh lebarnya Bumi.",
      "Permukaan Mars seluas semua daratan di Bumi.",
      "Bumi dan Mars sama-sama planet berbatu.",
    ],
    tolak: [
      { kalimat: "Bumi adalah rumah kita.", harap: TAK_DISEBUT },
      { kalimat: "Bumi dan Nibiru bersebelahan.", params: { benda: ["Bumi", "Nibiru"] }, harap: /tidak dikenal Mesin Langit/ },
      { kalimat: "Mars dan Bumi itu setara luas Indonesia dikali banyak.", harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-orbit",
    params: { sorot: ["Neptunus"], sampai: "Neptunus" },
    lolos: [
      "Neptunus jaraknya empat setengah miliar kilometer dari Matahari.",
      "Neptunus butuh seratus enam puluh lima tahun untuk sekali mengelilingi Matahari.",
      "Orbit Neptunus membentang sejauh tiga puluh kali jarak Bumi ke Matahari.",
      "Neptunus adalah planet paling jauh di tata surya.",
      "Lintasan orbit Neptunus panjangnya puluhan miliar kilometer.",
    ],
    tolak: [
      { kalimat: "Planet terjauh ini sangat dingin.", harap: TAK_DISEBUT },
      { kalimat: "Jarak Jakarta ke Tokyo hampir enam ribu kilometer.", params: {}, harap: SALAH_DIMENSI },
      { kalimat: "Palung Mariana punya kedalaman sebelas ribu meter.", params: {}, harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-zoom-kosmik",
    params: { sampai: "galaksi" },
    lolos: [
      "Jarak Bumi ke Bulan sekitar tiga ratus delapan puluh ribu kilometer.",
      "Galaksi Bima Sakti berdiameter seratus ribu tahun cahaya.",
      "Cahaya Matahari menempuh perjalanan sejauh seratus lima puluh juta kilometer.",
      "Tata surya kita cuma titik kecil di galaksi.",
      "Dari Bumi kita mundur sampai melihat Bima Sakti.",
    ],
    tolak: [
      { kalimat: "Jarak Sabang ke Merauke lima ribu kilometer.", harap: SALAH_DIMENSI },
      { kalimat: "Gunung setinggi delapan ribu meter itu sulit didaki.", harap: SALAH_DIMENSI },
      { kalimat: "Lebar sungai itu empat puluh kilometer.", harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-gerhana-jalur",
    params: { gerhana: "2027-08-02", sorot: ["Mesir"], kota: [{ nama: "Luxor", lat: 25.69, lon: 32.64 }] },
    lolos: [
      "Jalur gerhana membentang sepanjang ribuan kilometer melewati Luxor di Mesir.",
      "Di Luxor Mesir gerhana total berlangsung paling lama.",
      "Bayangan Bulan saat gerhana selebar dua ratus lima puluh kilometer melintasi Luxor di Mesir.",
      "Warga Mesir di Luxor bisa melihat gerhana ini.",
      "Gerhana melesat dari Mesir bagian Luxor ke Laut Merah.",
    ],
    tolak: [
      { kalimat: "Gerhana total akan melintasi Mesir.", harap: /kota Luxor tampil/ },
      { kalimat: "Gerhana total akan melintasi Luxor.", harap: /Mesir tampil di layar/ },
      { kalimat: "Sungai Nil di Luxor Mesir panjangnya enam ribu kilometer.", harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-gerhana-peta",
    params: { gerhana: "2027-08-02", sorot: ["Aljazair", "Tunisia"] },
    lolos: [
      "Jalur gerhana sepanjang ribuan kilometer melewati Aljazair dan Tunisia.",
      "Aljazair dan Tunisia dilewati gerhana di pagi hari.",
      "Bayangan gerhana selebar ratusan kilometer menyapu Aljazair lalu Tunisia.",
      "Gerhana masuk lewat Aljazair kemudian Tunisia.",
      "Tunisia dan Aljazair jadi tempat terbaik menonton gerhana.",
    ],
    tolak: [
      { kalimat: "Gerhana ini cuma dilihat warga Tunisia.", harap: /Aljazair tampil/ },
      { kalimat: "Gerhana ini dilihat jutaan orang.", harap: TAK_DISEBUT },
      { kalimat: "Aljazair dan Tunisia bersuhu minus 5 derajat celsius di gurun.", harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-gerhana-langit",
    params: { momen: "total" },
    lolos: [
      "Saat gerhana total langit mendadak gelap seperti malam.",
      "Matahari jaraknya empat ratus kali lebih jauh dibanding Bulan.",
      "Suhu udara turun beberapa derajat celsius saat gerhana.",
      "Matahari berdiameter empat ratus kali lebih besar dari Bulan.",
      "Korona Matahari baru terlihat saat tertutup penuh.",
    ],
    tolak: [
      { kalimat: "Jarak Jakarta ke Palu seribu enam ratus kilometer.", harap: SALAH_DIMENSI },
      { kalimat: "Gunung itu menjulang setinggi tiga ribu meter.", harap: SALAH_DIMENSI },
      { kalimat: "Jurang sedalam seratus meter ada di sana.", harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-siang-malam",
    params: { waktu: "2026-03-20T19:00", fokus: "Indonesia", kota: [{ nama: "Jakarta", lat: -6.2, lon: 106.82 }] },
    lolos: [
      "Saat Jakarta gelap separuh Bumi yang lain disinari Matahari.",
      "Jakarta bergerak dari sisi malam ke sisi siang.",
      "Bumi berputar pada porosnya sampai Jakarta bertemu fajar.",
      "Suhu Jakarta naik beberapa derajat celsius begitu disinari Matahari.",
      "Di Jakarta malam berlangsung sekitar dua belas jam.",
    ],
    tolak: [
      { kalimat: "Separuh Bumi sedang gelap gulita.", harap: /kota Jakarta tampil/ },
      { kalimat: "Jakarta punya dua musim.", params: { kota: [{ nama: "Tokyo", lat: 35.7, lon: 139.7 }] }, harap: /kota Tokyo tampil/ },
      { kalimat: "Jarak Jakarta ke Tokyo enam ribu kilometer.", harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-musim",
    params: { tandai: ["2026-06-21", "2026-12-21"] },
    lolos: [
      "Musim terjadi karena sumbu Bumi miring saat mengelilingi Matahari.",
      "Jarak Bumi ke Matahari ternyata bukan penyebab musim.",
      "Bulan Juni belahan utara condong ke Matahari.",
      "Suhu bisa turun sampai minus 30 derajat celsius saat Matahari rendah.",
      "Bumi sejauh seratus lima puluh juta kilometer dari Matahari.",
    ],
    tolak: [
      { kalimat: "Jarak London ke Paris tiga ratus kilometer.", harap: SALAH_DIMENSI },
      { kalimat: "Sungai itu lebarnya dua kilometer.", harap: SALAH_DIMENSI },
      { kalimat: "Puncak tertinggi di sana selalu bersalju.", harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-fase-bulan",
    params: { fase: "siklus" },
    lolos: [
      "Bentuk Bulan berubah karena sudut cahaya Matahari ikut berubah.",
      "Bulan jaraknya tidak berubah banyak selama satu siklus.",
      "Bulan purnama muncul saat seluruh sisi terangnya menghadap Bumi.",
      "Bulan sabit cuma terlihat sebagian kecil.",
      "Satu siklus fase Bulan berlangsung dua puluh sembilan hari.",
    ],
    tolak: [
      { kalimat: "Jarak Surabaya ke Bali cukup dekat.", harap: SALAH_DIMENSI },
      { kalimat: "Terpanas di Bumi ada di gurun itu.", harap: SALAH_DIMENSI },
      { kalimat: "Palung itu sangat gelap.", harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-iss",
    params: { orbit: 1, kota: [{ nama: "Jakarta", lat: -6.2, lon: 106.82 }] },
    lolos: [
      "Stasiun antariksa melintas di atas Jakarta pada ketinggian empat ratus kilometer.",
      "ISS lewat di atas Jakarta dalam hitungan menit.",
      "Astronot melihat Jakarta sebagai titik cahaya kecil.",
      "Dari Jakarta stasiun antariksa tampak seperti bintang yang bergerak.",
      "Stasiun antariksa sudah melaju sejauh ribuan kilometer sejak melewati Jakarta.",
    ],
    tolak: [
      { kalimat: "Stasiun antariksa mengitari Bumi enam belas kali sehari.", harap: /kota Jakarta tampil/ },
      { kalimat: "Gunung dekat Jakarta punya ketinggian tiga ribu meter.", harap: SALAH_DIMENSI },
      { kalimat: "Jarak Jakarta ke Bandung seratus lima puluh kilometer.", harap: SALAH_DIMENSI },
    ],
  },
  {
    andalan: "ant-terbang-planet",
    params: { benda: "Mars", dari: "valles-marineris", ke: "olympus-mons", fitur: ["olympus-mons"] },
    lolos: [
      "Olympus Mons di Mars menjulang setinggi dua puluh dua kilometer.",
      "Gunung Olympus Mons di Mars berdiameter enam ratus kilometer.",
      "Dari ngarai raksasa Mars kita terbang ke Olympus Mons.",
      "Suhu di sekitar Olympus Mons di Mars bisa minus 100 derajat celsius.",
      "Olympus Mons berada di Mars bukan di Bumi.",
    ],
    tolak: [
      { kalimat: "Mars punya gunung berapi raksasa.", harap: /fitur Olympus Mons tampil/ },
      { kalimat: "Olympus Mons adalah gunung raksasa.", harap: /Mars tampil di layar/ },
      { kalimat: "Olympus Mons ada di Mars.", params: { benda: "Mars", ke: "gunung-ngawur" }, harap: /fitur "gunung-ngawur" tidak dikenal/ },
    ],
  },
  {
    andalan: "ant-kawah",
    params: { kawah: "chicxulub" },
    lolos: [
      "Asteroid itu membentuk kawah Chicxulub yang lebarnya seratus delapan puluh kilometer.",
      "Kawah Chicxulub berdiameter seratus delapan puluh kilometer.",
      "Hantaman asteroid di Chicxulub mengakhiri zaman dinosaurus.",
      "Kawah Chicxulub sedalam dua puluh kilometer sesaat setelah tumbukan asteroid.",
      "Chicxulub kini terkubur di bawah Semenanjung Yucatan.",
    ],
    tolak: [
      { kalimat: "Batu raksasa jatuh dan mengubah segalanya.", harap: /kawah Chicxulub tampil/ },
      { kalimat: "Kawah itu sangat besar.", params: { kawah: "kawah-ngawur" }, harap: /tidak dikenal/ },
      { kalimat: "Asteroid jatuh di Chicxulub.", params: { kawah: "vredefort" }, harap: /kawah Vredefort tampil/ },
    ],
  },
  {
    andalan: "ant-komet",
    params: { benda: "halley", sorot: ["Bumi"] },
    lolos: [
      "Komet Halley terakhir terlihat dari Bumi pada tahun 1986.",
      "Halley kembali mendekati Bumi setiap tujuh puluh enam tahun.",
      "Komet Halley melaju sejauh miliaran kilometer sebelum kembali ke dekat Bumi.",
      "Inti komet Halley berdiameter sekitar sebelas kilometer saja dilihat dari Bumi.",
      "Ekor Halley selalu menjauhi Matahari saat melintas di dekat Bumi.",
    ],
    tolak: [
      { kalimat: "Benda ini mendekati Bumi setiap puluhan tahun.", harap: /Komet Halley tampil/ },
      { kalimat: "Halley mendekati Matahari setiap puluhan tahun.", harap: TAK_DISEBUT },
      { kalimat: "Komet itu lewat dekat Bumi.", params: { benda: "komet-ngawur" }, harap: /tidak dikenal/ },
    ],
  },
  {
    andalan: "ant-wahana",
    params: { wahana: "voyager-1" },
    lolos: [
      "Voyager 1 sudah melaju sejauh dua puluh lima miliar kilometer.",
      "Voyager 1 jaraknya paling jauh dari Bumi di antara semua wahana.",
      "Voyager 1 melewati Jupiter lalu Saturnus.",
      "Voyager 1 meninggalkan tata surya sejak lama.",
      "Wahana Voyager 1 diluncurkan pada tahun 1977.",
    ],
    tolak: [
      { kalimat: "Manusia pernah mengirim robot sangat jauh.", harap: /wahana Voyager 1 tampil/ },
      { kalimat: "Voyager 2 melewati Uranus.", harap: /wahana Voyager 1 tampil/ },
      { kalimat: "Wahana ini melaju kencang.", params: { wahana: "wahana-ngawur" }, harap: /tidak dikenal/ },
    ],
  },
];
