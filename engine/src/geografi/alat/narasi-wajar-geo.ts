/**
 * UJI NARASI WAJAR · 24 andalan kategori + 11 andalan dimensi (Gelombang 0B, 2026-12-22). ≥ 5 kalimat harus lolos, ≥ 3 harus ditolak.
 * Kalimat bertanda R = diambil dari naskah video pemilik "Rusia Ternyata Lebih Luas dari Benua Antartika"; sisanya campuran formal & lo-gue.
 */
import type { NarasiWajar } from "./narasi-wajar.ts";
const SEBUT = /tidak disebut/;
const DIM = /narasi membahas dimensi/;
const N = "Negara & Perbatasan Unik", U = "Perbandingan Ukuran & Skala", R = "Rute & Jalur Dunia", D = "Peta Data & Statistik", E = "Tempat Ekstrem & Flyover", S = "Sejarah di Peta";
const w = (kategori: string, andalan: string, params: Record<string, unknown>, lolos: string, tolak: NarasiWajar["tolak"]): NarasiWajar => ({ kategori, andalan, params, lolos: lolos.split("\n").map((x) => x.trim()).filter(Boolean), tolak });
const GIB = { fokus: { lon: -5.6, lat: 36 }, wilayah: { x0: -7.2, y0: 35.3, x1: -4.3, y1: 37 }, rute: [[-6.9, 35.95], [-4.6, 36.05]] };

export const NARASI_GEO: NarasiWajar[] = [
  // ---------------------------------------------------------------- Negara & Perbatasan Unik
  w(N, "nb-menukik", { negara: "Rusia" }, `Karena terlalu lebar negara ini, Rusia, dibagi menjadi 11 zona waktu yang berbeda.
    Rusia memang punya bentuk yang aneh di peta.
    Kalau lo lihat peta, Rusia nempel sama banyak negara.
    Rusia berbatasan dengan empat belas negara sekaligus.
    Yang unik, Rusia punya wilayah yang terpisah dari daratannya.`, [
    { kalimat: "Negara ini punya batas yang aneh.", harap: SEBUT },
    { kalimat: "Indonesia punya banyak pulau.", harap: /Rusia tampil/ },
    { kalimat: "Palung di dekat Rusia itu sedalam sepuluh ribu meter.", harap: DIM },
  ]),
  w(N, "nb-relief", { negara: "Nepal" }, `Nepal diapit dua raksasa Asia.
    Garis batas Nepal ngikutin pegunungan di utara.
    Nepal nggak punya laut sama sekali.
    Bentuk Nepal memanjang dari barat ke timur.
    Orang Nepal tinggal di lembah sampai pegunungan.`, [
    { kalimat: "Negara kecil ini terjepit di tengah.", harap: SEBUT },
    { kalimat: "Bhutan juga nggak punya laut.", harap: /Nepal tampil/ },
    { kalimat: "Gunung di Nepal menjulang setinggi delapan ribu meter.", harap: DIM },
  ]),
  w(N, "nb-bertetangga", { sorot: ["Mesir", "Sudan"] }, `Mesir dan Sudan punya sengketa batas yang aneh.
    Di antara Mesir dan Sudan ada tanah yang nggak diklaim siapa pun.
    Sudan ada tepat di selatan Mesir.
    Mesir nolak wilayah itu, dan Sudan juga nolak.
    Garis batas Mesir sama Sudan ditarik lurus di gurun.`, [
    { kalimat: "Mesir punya batas lurus di gurun.", harap: /Sudan/ },
    { kalimat: "Dua negara ini sama-sama menolak.", harap: SEBUT },
    { kalimat: "Mesir dan Sudan dipisahkan jarak yang jauh, sejauh ribuan kilometer.", harap: DIM },
  ]),
  w(N, "nb-garis", { titik: [{ lat: -2.6, lon: 140.98 }, { lat: -9.1, lon: 141.02 }] }, `Garis batas ini hampir lurus dari utara ke selatan.
    Batasnya ditarik lurus di atas peta oleh penjajah.
    Garis lurus itu ngebelah satu pulau jadi dua.
    Cuma ada satu bagian yang bengkok ngikutin sungai.
    Panjang batas ini sekitar tujuh ratus kilometer.`, [
    { kalimat: "Di sana ada jurang yang sangat curam.", harap: DIM },
    { kalimat: "Suhunya mencapai minus 40 derajat celsius.", harap: DIM },
    { kalimat: "Batasnya ada di sini.", params: { titik: ["Jakarta", "Papua Nugini"] }, harap: SEBUT },
  ]),
  // ---------------------------------------------------------------- Perbandingan Ukuran & Skala
  w(U, "uk-seret-siluet", { negara: "Rusia", ke: "Afrika" }, `Proyeksi Mercator meregangkan wilayah di dekat kutub, sehingga Rusia tampak lebih besar dari Afrika.
    Padahal luas Afrika yang sebenarnya hampir dua kali lipat luas seluruh Rusia.
    Kalau Rusia digeser ke Afrika, ukurannya langsung nyusut.
    Rusia kelihatan raksasa di peta, padahal Afrika jauh lebih gede.
    Coba lo taruh Rusia di atas Afrika.`, [
    { kalimat: "Rusia kelihatan raksasa di peta dinding.", harap: /Afrika/ },
    { kalimat: "Afrika itu benua yang besar.", harap: /Rusia/ },
    { kalimat: "Jarak Rusia ke Afrika sekitar empat ribu kilometer.", harap: DIM },
  ]),
  w(U, "uk-globe-asli", { sorot: ["Rusia"], fokus: "Rusia" }, `Rusia memang negara terluas di dunia dengan luas lebih dari 17 juta km persegi.
    Jadi, Rusia memang raksasa di Bumi.
    Rusia membentang di dua benua sekaligus.
    Di bola Bumi, ukuran asli Rusia baru kelihatan.
    Rusia hampir seluas dua kali Kanada.`, [
    { kalimat: "Negara terluas di dunia ada di utara.", harap: SEBUT },
    { kalimat: "Kanada ada di posisi kedua.", harap: /Rusia/ },
    { kalimat: "Rusia punya danau sedalam seribu enam ratus meter.", harap: DIM },
  ]),
  w(U, "uk-luas-kelompok", { kelompok: { Prancis: ["FRA"] } }, `Selisihnya hanya sekitar setengah juta kilometer persegi atau kurang lebih seluas Prancis.
    Prancis itu negara terluas di Uni Eropa.
    Luas Prancis sekitar tiga kali Pulau Jawa.
    Prancis muat berkali-kali di sana.
    Wilayah Prancis berbentuk hampir segi enam.`, [
    { kalimat: "Selisihnya cuma setengah juta kilometer persegi.", harap: SEBUT },
    { kalimat: "Jerman lebih kecil dari itu.", harap: /Prancis/ },
    { kalimat: "Gunung tertinggi di Prancis menjulang setinggi empat ribu meter.", harap: DIM },
  ]),
  w(U, "uk-tokoh-skala", { negara: "Singapura" }, `Singapura bisa lo kelilingin dalam sehari.
    Seluruh Singapura lebih kecil dari Jakarta.
    Singapura itu negara kota yang mungil.
    Jalan kaki lintas Singapura cuma butuh beberapa jam.
    Singapura seluas kira-kira tujuh ratus kilometer persegi.`, [
    { kalimat: "Negara ini mungil banget.", harap: SEBUT },
    { kalimat: "Vatikan bisa dikelilingi dalam sejam.", params: { negara: "Vatikan" }, harap: /terlalu kecil/ },
    { kalimat: "Singapura bersuhu minus 5 derajat celsius.", harap: DIM },
  ]),
  // ---------------------------------------------------------------- Rute & Jalur Dunia
  w(R, "rt-terbang-rendah", GIB, `Kapal harus lewat selat sempit ini.
    Selat ini lebarnya cuma empat belas kilometer.
    Jalur pelayaran ini selalu penuh.
    Rutenya melewati dua benua sekaligus.
    Panjangnya cuma sekitar enam puluh kilometer.`, [
    { kalimat: "Kota tua itu sangat indah.", harap: /garis panjang rute/ },
    { kalimat: "Udara di sana hangat sepanjang tahun, cocok buat liburan.", harap: /garis panjang rute/ },
    { kalimat: "Suhunya mencapai minus 10 derajat celsius di jalur itu.", harap: DIM },
  ]),
  w(R, "rt-rute-peta", { titik: ["Jakarta", "Tokyo"] }, `Pesawat dari Jakarta ke Tokyo terbang melengkung.
    Penerbangan Jakarta ke Tokyo butuh tujuh jam.
    Jarak Jakarta ke Tokyo sekitar lima ribu delapan ratus kilometer.
    Dari Jakarta lo bisa langsung terbang ke Tokyo.
    Rute Jakarta Tokyo selalu ramai.`, [
    { kalimat: "Dari Jakarta ke Jepang butuh tujuh jam.", params: { titik: ["Jakarta", "Korea Selatan"] }, harap: SEBUT },
    { kalimat: "Laut di antara Jakarta dan Tokyo itu sedalam enam ribu meter.", harap: DIM },
    { kalimat: "Jakarta dan Tokyo berada di patahan aktif.", harap: DIM },
  ]),
  w(R, "rt-rute-globe", { titik: ["Jakarta", "Mumbai"] }, `Pesawat Jakarta ke Mumbai terbang melengkung ke utara.
    Jarak Jakarta ke Mumbai sekitar empat ribu enam ratus kilometer.
    Di bola Bumi rute Jakarta Mumbai kelihatan lurus.
    Dari Jakarta ke Mumbai lo lewat beberapa negara.
    Penerbangan Jakarta Mumbai bisa enam jam.`, [
    { kalimat: "Penerbangan Jakarta ke sana lama.", params: { titik: ["Jakarta", "Mesir"] }, harap: SEBUT },
    { kalimat: "Jakarta dan Mumbai dipisahkan jurang budaya yang curam sekali di dasar jurang.", harap: DIM },
    { kalimat: "Suhu Mumbai bisa minus 5 derajat celsius, beda sama Jakarta.", harap: DIM },
  ]),
  w(R, "rt-negara-dilalui", { sorot: ["Mesir", "Arab Saudi"] }, `Kapal melewati Mesir lalu menyusuri pantai Arab Saudi.
    Mesir dan Arab Saudi mengapit laut sempit itu.
    Jalurnya diapit Mesir sama Arab Saudi.
    Arab Saudi ada di timur, dan Mesir di barat.
    Mesir narik ongkos, sementara Arab Saudi nggak.`, [
    { kalimat: "Kapal melewati Mesir menuju Eropa.", harap: /Arab Saudi/ },
    { kalimat: "Kapal harus lewat dua negara.", harap: SEBUT },
    { kalimat: "Laut antara Mesir dan Arab Saudi punya kedalaman dua ribu meter.", harap: DIM },
  ]),
  // ---------------------------------------------------------------- Peta Data & Statistik
  w(D, "dt-batang", { data: { Indonesia: 280, Malaysia: 34 } }, `Penduduk Indonesia jauh lebih banyak dari Malaysia.
    Indonesia punya dua ratus delapan puluh juta orang, Malaysia cuma tiga puluh empat juta.
    Malaysia kalah jauh dari Indonesia.
    Kalau dibandingin, Indonesia delapan kali Malaysia.
    Indonesia nomor satu, dan Malaysia nomor enam.`, [
    { kalimat: "Penduduk Indonesia paling banyak.", harap: /Malaysia/ },
    { kalimat: "Negara ini paling padat.", harap: SEBUT },
    { kalimat: "Gunung di Indonesia dan Malaysia setinggi empat ribu meter.", harap: DIM },
  ]),
  w(D, "dt-wilayah-warna", { data: { Jepang: 48, "Korea Selatan": 44, Tiongkok: 39 } }, `Umur rata-rata Jepang paling tua, disusul Korea Selatan dan Tiongkok.
    Jepang, Korea Selatan, dan Tiongkok sama-sama menua.
    Seluruh Asia Timur menua dengan cepat.
    Tiongkok nyusul Jepang dan Korea Selatan.
    Di Asia angkanya naik terus tiap tahun.`, [
    { kalimat: "Jepang paling tua penduduknya.", harap: SEBUT },
    { kalimat: "Eropa juga menua.", harap: SEBUT },
    { kalimat: "Jepang, Korea Selatan, dan Tiongkok ada di patahan aktif.", harap: DIM },
  ]),
  w(D, "dt-sorot", { sorot: ["India"] }, `India sekarang negara berpenduduk terbanyak.
    India nyalip posisi pertama.
    Satu dari enam orang di dunia tinggal di India.
    Penduduk India tembus satu koma empat miliar.
    India masih terus tumbuh.`, [
    { kalimat: "Negara ini nomor satu di dunia.", harap: SEBUT },
    { kalimat: "Tiongkok turun ke posisi dua.", harap: /India/ },
    { kalimat: "Jarak India ke Tiongkok sekitar tiga ribu kilometer.", harap: DIM },
  ]),
  w(D, "dt-sebaran", { negara: "Indonesia", sebaran: { ikon: "orang", dari: "barat" } }, `Lebih dari separuh orang Indonesia tinggal di Pulau Jawa.
    Penduduk Indonesia nggak nyebar rata.
    Indonesia punya tujuh belas ribu pulau lebih.
    Sebagian besar kota Indonesia ada di barat.
    Orang Indonesia numpuk di satu pulau.`, [
    { kalimat: "Penduduknya menumpuk di satu pulau.", harap: SEBUT },
    { kalimat: "Malaysia lebih sepi.", harap: /Indonesia/ },
    { kalimat: "Indonesia seluas Eropa Barat.", harap: DIM },
  ]),
  // ---------------------------------------------------------------- Tempat Ekstrem & Flyover
  w(E, "ek-flyover", { fokus: GIB.fokus, wilayah: GIB.wilayah }, `Tempat ini nyaris tidak bisa dihuni.
    Dari udara semuanya kelihatan kosong.
    Gunung di sini menjulang setinggi dua ribu meter.
    Lo nggak bakal nemu orang di sini.
    Angin di lembah ini bisa ngangkat batu.`, [
    { kalimat: "Laut di sini punya kedalaman tiga ribu meter.", harap: DIM },
    { kalimat: "Suhunya mencapai minus 60 derajat celsius.", harap: DIM },
    { kalimat: "Lempeng samudra menyusup lewat subduksi di bawah sini.", harap: DIM },
  ]),
  w(E, "ek-menukik", { negara: "Nepal", titik: "Kathmandu" }, `Di Nepal ada gunung yang paling ditakuti pendaki.
    Nepal nyimpen puncak paling mematikan.
    Setiap tahun ratusan orang datang ke Nepal.
    Desa di Nepal ini nggak punya jalan.
    Oksigen di pegunungan Nepal tipis banget.`, [
    { kalimat: "Tempat ini sangat berbahaya.", harap: SEBUT },
    { kalimat: "Tibet ada di utaranya.", harap: /Nepal/ },
    { kalimat: "Puncak di Nepal menjulang setinggi delapan ribu meter.", harap: DIM },
  ]),
  w(E, "ek-peta", { sorot: ["Islandia"] }, `Islandia berada tepat di atas dua lempeng yang saling menjauh.
    Islandia penuh gunung api aktif.
    Di Islandia api dan es ketemu.
    Islandia sepi banget, cuma empat ratus ribu orang.
    Kalau musim dingin, Islandia hampir gelap terus.`, [
    { kalimat: "Pulau ini penuh gunung api.", harap: SEBUT },
    { kalimat: "Greenland tertutup es.", harap: /Islandia/ },
    { kalimat: "Islandia punya magma di kerak bumi yang tipis.", harap: DIM },
  ]),
  w(E, "ek-jalur", { titik: ["Jakarta", "Sydney"] }, `Dari Jakarta lo harus terbang dulu ke Sydney.
    Perjalanan Jakarta ke Sydney baru permulaan.
    Jalurnya mulai dari Jakarta lewat Sydney.
    Kapal berangkat dari Jakarta dan mampir di Sydney.
    Jarak Jakarta ke Sydney sekitar lima ribu lima ratus kilometer.`, [
    { kalimat: "Dari Jakarta terbang ke selatan.", params: { titik: ["Jakarta", "Selandia Baru"] }, harap: SEBUT },
    { kalimat: "Jurang di dekat Sydney sangat curam, jauh dari Jakarta.", harap: DIM },
    { kalimat: "Jakarta sampai Sydney bersuhu minus 3 derajat celsius.", harap: DIM },
  ]),
  // ---------------------------------------------------------------- Sejarah di Peta
  w(S, "sj-wilayah", { kerajaan: "Majapahit", abad: 14, sorot: ["Indonesia", "Malaysia"] }, `Majapahit menguasai sebagian besar Nusantara pada abad keempat belas.
    Pada abad ke-14 pengaruh Majapahit sampai ke Malaysia.
    Abad keempat belas itu puncaknya Majapahit.
    Di abad empat belas, Majapahit ditakutin banyak kerajaan.
    Kapal Majapahit menguasai laut pada abad ke-14.`, [
    { kalimat: "Kerajaan besar ini berjaya pada abad ke-14.", harap: /Majapahit tampil/ },
    { kalimat: "Majapahit menguasai Nusantara.", harap: /tidak diucapkan/ },
    { kalimat: "Kekaisaran Romawi berjaya pada tahun 117.", params: { kerajaan: "Kekaisaran Romawi", tahun: 117, sorot: ["Italia"] }, harap: /bukan hanya/ },
    { kalimat: "Majapahit berdiri pada tahun 1945.", params: { kerajaan: "Majapahit", tahun: 1945, sorot: ["Indonesia", "Malaysia"] }, harap: /di luar masa/ },
    { kalimat: "Majapahit menyerang ke mana-mana.", params: { sorot: ["Indonesia"] }, harap: /isi params\.kerajaan/ },
  ]),
  w(S, "sj-globe", { kerajaan: "Kekaisaran Romawi", tahun: -27, sorot: ["Italia", "Spanyol", "Prancis", "Yunani", "Mesir", "Tunisia"] }, `Pada tahun 27 sebelum masehi Romawi berubah jadi kekaisaran.
    Kekaisaran Romawi lahir tahun 27 SM.
    Tahun 27 sebelum masehi, Romawi punya kaisar pertama.
    Romawi menguasai hampir seluruh pesisir laut ini sejak 27 sebelum masehi.
    Sejak tahun dua puluh tujuh sebelum masehi, Romawi nggak lagi republik.`, [
    { kalimat: "Pada tahun 27 Romawi berubah jadi kekaisaran.", harap: /tidak diucapkan/ },
    { kalimat: "Tahun 27 sebelum masehi, sebuah kekaisaran lahir.", harap: /Romawi tampil/ },
    { kalimat: "Romawi berdiri tahun 27 sebelum masehi.", params: { kerajaan: "Kekaisaran Romawi", tahun: -27, sorot: ["Italia", "Spanyol", "India"] }, harap: /India tidak termasuk/ },
  ]),
  w(S, "sj-ekspedisi", { titik: ["Lisbon", "Dakar"] }, `Armada itu berlayar dari Lisbon sampai Dakar.
    Mereka berangkat dari Lisbon dan akhirnya tiba di Dakar.
    Perjalanan Lisbon ke Dakar makan waktu berbulan-bulan.
    Dari Lisbon ke Dakar, separuh awaknya mati.
    Jalur Lisbon Dakar diubah demi menghindari badai.`, [
    { kalimat: "Mereka berangkat dari Lisbon.", params: { titik: ["Lisbon", "India"] }, harap: SEBUT },
    { kalimat: "Kapal dari Lisbon ke Dakar tenggelam di palung.", harap: DIM },
    { kalimat: "Mereka kedinginan sampai minus 8 derajat celsius antara Lisbon dan Dakar.", harap: DIM },
  ]),
  w(S, "sj-negara", { negara: "Indonesia", tahun: 1945 }, `Indonesia merdeka pada tahun 1945.
    Tahun seribu sembilan ratus empat puluh lima, Indonesia lahir.
    Sebelum 1945 Indonesia masih dijajah.
    Di tahun 1945 peta Indonesia belum seperti sekarang.
    Pada 1945 Indonesia baru punya delapan provinsi.`, [
    { kalimat: "Indonesia merdeka setelah ratusan tahun.", harap: /tidak diucapkan/ },
    { kalimat: "Tahun 1945 negara ini lahir.", harap: SEBUT },
    { kalimat: "Kekaisaran Mongol berkuasa pada tahun 1250.", params: { negara: "Mongolia", kerajaan: "Mongol", tahun: 1250 }, harap: /bukan hanya/ },
  ]),
  // ---------------------------------------------------------------- 11 andalan dimensi
  w(R, "dim-jarak-peta", { titik: ["Sabang", "Merauke"], nilai: 5200, satuan: "KM" }, `Jarak Sabang ke Merauke sekitar lima ribu dua ratus kilometer.
    Dari Sabang sampai Merauke, Indonesia terbentang sejauh lima ribu kilometer.
    Sabang dan Merauke dipisahkan jarak yang gila, jaraknya lima ribu kilometer lebih.
    Kalau lo jalan dari Sabang ke Merauke, panjangnya setara London ke Istanbul bolak-balik.
    Sabang ke Merauke itu perjalanan panjang.`, [
    { kalimat: "Laut di antara Sabang dan Merauke punya kedalaman tujuh ribu meter.", harap: DIM },
    { kalimat: "Dari Sabang ke ujung timur sejauh itu.", params: { titik: ["Sabang", "Papua Nugini"], nilai: 5200 }, harap: SEBUT },
    { kalimat: "Gunung antara Sabang dan Merauke menjulang setinggi lima ribu meter.", harap: DIM },
  ]),
  w(E, "dim-kedalaman", { nilai: 10984, satuan: "M", lokasi: "PALUNG MARIANA" }, `Palung Mariana punya kedalaman sebelas ribu meter.
    Dasar laut di sini gelap total.
    Lo harus menyelam sedalam sebelas kilometer.
    Palung ini lebih dalam dari tinggi Everest.
    Di kedalaman segitu, tekanannya bisa ngeremukin kapal selam.`, [
    { kalimat: "Gunung ini menjulang setinggi delapan ribu meter.", harap: DIM },
    { kalimat: "Palung ini sedalam sepuluh Monas.", params: { nilai: 10984, pembanding: "burj" }, harap: /pembanding "burj" tidak disebut/ },
    { kalimat: "Lebar sungai ini empat puluh kilometer.", harap: DIM },
  ]),
  w(E, "dim-jurang", { nilai: 1857, satuan: "M", lokasi: "GRAND CANYON" }, `Grand Canyon terbentuk selama jutaan tahun.
    Jurang ini dipahat sungai pelan-pelan.
    Tebing curam di ngarai ini nyaris tegak.
    Kalau lo jatuh ke dasar jurang ini, nggak ada yang selamat.
    Dasar lembah ini jauh banget dari bibirnya.`, [
    { kalimat: "Palung ini berada di dasar laut.", harap: DIM },
    { kalimat: "Puncak tertinggi di sini tertutup salju.", harap: DIM },
    { kalimat: "Curah hujan tertinggi ada di sini.", harap: DIM },
  ]),
  w(E, "dim-ketinggian", { nilai: 8849, satuan: "MDPL", lokasi: "EVEREST" }, `Everest menjulang setinggi delapan ribu delapan ratus meter.
    Di ketinggian ini manusia susah napas.
    Puncak tertinggi di dunia tertutup salju abadi.
    Gunung ini menjulang sampai jalur pesawat.
    Pendaki harus naik sampai delapan ribu mdpl.`, [
    { kalimat: "Kedalaman laut ini sebelas ribu meter.", harap: DIM },
    { kalimat: "Jarak Jakarta ke Tokyo jauh.", harap: DIM },
    { kalimat: "Subduksi bikin gunung api muncul.", harap: DIM },
  ]),
  w(E, "dim-lempeng", { jenisLempeng: "subduksi" }, `Zona subduksi ini menyimpan energi selama ratusan tahun.
    Lempeng samudra menyusup ke bawah lempeng benua.
    Megathrust ini bisa lepas kapan aja.
    Kerak bumi di sini terus bergesekan.
    Magma naik lewat celah patahan.`, [
    { kalimat: "Arus laut di sini sangat kencang.", harap: DIM },
    { kalimat: "Gunung ini menjulang setinggi tiga ribu meter.", harap: DIM },
    { kalimat: "Lebar selat ini dua puluh kilometer.", harap: DIM },
    { kalimat: "Dua lempeng ini saling menjauh.", harap: /jenisLempeng/ },
  ]),
  w(R, "dim-lebar", { nilai: 24, satuan: "KM", jenisBentang: "selat" }, `Lebar selat ini cuma dua puluh empat kilometer.
    Kawah itu berdiameter seratus kilometer.
    Lebar sungai ini bisa puluhan kilometer.
    Selat ini lebarnya nggak seberapa.
    Terusan itu selebar lapangan bola.`, [
    { kalimat: "Laut ini punya kedalaman dua ribu meter.", harap: DIM },
    { kalimat: "Puncak tertinggi ada di seberang.", harap: DIM },
    { kalimat: "Angin monsun bertiup dari barat.", harap: DIM },
  ]),
  w(E, "dim-jarak", { nilai: 7000, satuan: "KM", jenisJarak: "pegunungan" }, `Pegunungan ini membentang sepanjang tujuh ribu kilometer.
    Panjang sungai ini enam ribu kilometer lebih.
    Retakan ini terbentang sejauh ribuan kilometer.
    Pegunungan itu panjangnya ngalahin jarak antarbenua.
    Sungai ini mengular sepanjang beberapa negara.`, [
    { kalimat: "Jarak Jakarta ke Tokyo lima ribu delapan ratus kilometer.", harap: /DILARANG memakai "dim-jarak"/ },
    { kalimat: "Jaraknya jauh dari Sabang sampai Merauke.", harap: /DILARANG memakai "dim-jarak"/ },
    { kalimat: "Laut ini punya kedalaman tiga ribu meter.", harap: DIM },
  ]),
  w(U, "dim-luas", { negara: "Antartika", nilai: 14, satuan: "JUTA KM²" }, `Bahkan, seluruh benua Antartika yang luasnya sekitar 14 juta kilometer persegi masih kalah dari Rusia.
    Antartika dua kali lebih luas dari Australia.
    Antartika seluas dua kali Australia.
    Es Antartika menutupi hampir seluruh benuanya.
    Antartika itu benua terluas kelima.`, [
    { kalimat: "Benua ini seluas dua kali Australia.", harap: SEBUT },
    { kalimat: "Antartika kalah luas.", params: { negara: "Antartika", bandingNegara: "Rusia", nilai: 14 }, harap: /Rusia/ },
    { kalimat: "Suhu di Antartika bisa minus 80 derajat celsius.", harap: DIM },
  ]),
  w(R, "dim-arus", { jenisArus: "hangat" }, `Arus laut hangat ini memanaskan pesisir.
    Angin monsun mendorong kapal ke timur.
    Arus teluk bikin musim dingin di sini lebih hangat.
    Aliran sungai bawah laut ini nggak pernah berhenti.
    Ribuan kapal melintas tiap hari di sini.`, [
    { kalimat: "Palung ini sedalam tujuh ribu meter.", harap: DIM },
    { kalimat: "Puncak tertinggi tertutup salju.", harap: DIM },
    { kalimat: "Suhunya mencapai minus 30 derajat celsius.", harap: DIM },
  ]),
  w(E, "dim-iklim", { jenisIklim: "dingin", nilai: -67, satuan: "°C" }, `Suhunya mencapai minus 67 derajat celsius.
    Kota terdingin di bumi ini tetap dihuni.
    Air mendidih langsung membeku di suhu ini.
    Di sini lo bisa ngerasain minus 60 tiap musim dingin.
    Suhu ekstrem bikin mesin mobil nggak boleh mati.`, [
    { kalimat: "Jurang ini sangat curam.", harap: DIM },
    { kalimat: "Jarak Jakarta ke Moskow sembilan ribu kilometer.", harap: DIM },
    { kalimat: "Wilayah ini seluas India.", harap: DIM },
  ]),
  w(S, "dim-waktu", { jenisUbah: "menyusut" }, `Danau ini menyusut drastis dalam lima puluh tahun.
    Airnya surut dan nyisain garam.
    Dulu kapal berlabuh di sini.
    Sekarang yang tersisa cuma gurun.
    Garis pantainya mundur pelan-pelan.`, [
    { kalimat: "Danau ini sedalam enam puluh meter.", harap: DIM },
    { kalimat: "Puncak tertinggi kelihatan dari sini.", harap: DIM },
    { kalimat: "Jarak Jakarta ke Tokyo jauh sekali.", harap: DIM },
  ]),
];
