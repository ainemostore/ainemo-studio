/**
 * 100+ JUDUL UJI tebakan studio (Gelombang 0B, 2026-12-22). Aturan: tebakan "yakin" memblokir proyek di studio lain, jadi TIDAK BOLEH
 * pernah salah; judul yang ragu cukup disarankan. Tambah judul nyata di sini setiap kali pemilik/pembeli menemukan tebakan keliru.
 * `null` = topik milik gelombang berikutnya / lintas studio: tidak boleh diblokir ke studio selain yang tertulis di `boleh`.
 */
import type { StudioId } from "../../src/scene/studios.ts";
const G: StudioId = "geografi-3d", S: StudioId = "sinematik-manekin", B: StudioId = "bedah-mekanisme", A: StudioId = "anatomi-3d", D: StudioId = "explainer-dokumenter";
const J = (studio: StudioId, judul: string) => judul.split("\n").map((x) => x.trim()).filter(Boolean).map((x) => ({ judul: x, studio }));

/** judul → studio yang benar (yakin = studio ini, atau null; tidak boleh studio lain) */
export const JUDUL_UJI: { judul: string; studio: StudioId }[] = [
  ...J(G, `Rusia Hampir Seluas Pluto
    Rusia Ternyata Lebih Luas dari Benua Antartika
    Kenapa Pluto Bukan Planet Lagi?
    Seberapa Besar Jupiter Dibanding Bumi?
    Gerhana Terlama 2 Agustus 2027
    Gerhana Matahari Total Melintasi Indonesia 2016
    Kenapa Ada Siang dan Malam?
    Perjalanan Voyager 2 Keluar Tata Surya
    Satelit Buatan Mengelilingi Bumi
    Kisah Komet Halley
    Kenapa Saturnus Punya Cincin?
    Negara Terkecil di Dunia
    Kenapa Perbatasan Belgia dan Belanda Aneh?
    Berapa Zona Waktu di Rusia?
    Ukuran Asli Greenland di Peta
    Jarak Sabang ke Merauke Setara London ke Istanbul
    Bagaimana Jika Indonesia Tanpa Pulau Jawa
    Rute Kapal Jakarta ke Rotterdam Lewat Terusan Suez
    Kenapa Pesawat Tidak Terbang Melewati Tibet?
    Gunung Tertinggi di Tiap Benua
    Danau Terdalam di Dunia
    Sungai Terpanjang di Dunia
    Palung Mariana Sedalam Apa?
    Kota Terdingin di Dunia
    Negara dengan Penduduk Terbanyak
    Kenapa Mesir Ada di Dua Benua?
    Kalau Bumi Dikeringkan di Mana Dasar Laut Paling Dalam
    Point Nemo Titik Paling Sepi di Bumi
    Pulau Sentinel Utara
    Bir Tawil Tanah Tak Bertuan
    Misteri Segitiga Bermuda
    Pulau Diomede Beda 21 Jam
    Kabel Internet Bawah Laut Global
    Jalur Kereta Terpanjang di Dunia
    Terusan Kra Thailand vs Selat Malaka
    Kenapa Jembatan Selat Sunda Belum Terbangun?
    Bagaimana Jika Terusan Suez Ditutup Permanen?
    Bagaimana Jika Semua Es di Kutub Mencair?
    Kota yang Tenggelam Jika Es Mencair
    Bagaimana Jika Gurun Sahara Jadi Hutan
    Saat Sumatra Jawa Kalimantan Masih Menyatu
    Pangea Terbelah
    Tabrakan India Membentuk Himalaya
    Megathrust Selat Sunda dan Mentawai
    Bahaya Megathrust Selatan Jawa
    Kenapa Swiss Mustahil Diserang?
    Geopolitik Selat Malaka
    Ekspansi Kekaisaran Mongol
    Wilayah Majapahit Seluas Apa?`),
  ...J(S, `Cara Selamat dari Arus Balik
    Cara Selamat dari Tsunami
    Apa yang Harus Dilakukan Saat Lift Jatuh
    4 Langkah Selamat Kalau Mobil Jatuh ke Sungai
    Pertolongan Pertama Saat Tersedak
    Tenggelamnya Titanic
    Siapa Penemu Lampu Pijar?
    Asal-Usul Sepatu
    Kenapa Kita Suka Menunda?
    Kenapa Kita Takut Gelap?
    Bagaimana Inflasi Terjadi?
    Kenapa Harga Emas Naik Terus?
    Cara Menabung dengan Gaji Kecil
    Kenapa Nasi Padang Awet Tanpa Kulkas?
    Benarkah Makan Malam Bikin Gemuk?
    Bagaimana Tempe Dibuat?
    Kenapa Langit Biru?
    Kenapa Petir Menyambar Pohon?
    Bahaya Berteduh di Bawah Pohon Saat Petir
    Psikologi Kenapa Orang Suka Gosip`),
  ...J(B, `Membedah Cara Kerja Kulkas
    Membedah CPU
    Cara Kerja Jam Tangan Mekanik Tanpa Baterai
    Cara Magicom Tahu Nasi Matang Tanpa Chip
    Mitos Mesin Mobil Harus Dipanaskan
    Isi Dalam AC Rumah
    Bagaimana Lift Tidak Jatuh Saat Tali Putus: Mekanisme Rem Lift
    Cara Kerja Mesin Jet Pesawat
    Bagaimana Transistor Bekerja di Microchip
    Cara Kerja WiFi
    Cara Kerja Panel Surya
    Kenapa Baterai Lithium Bisa Meledak?
    Cara Kerja Rem ABS`),
  ...J(A, `Bahaya Merokok
    Apa yang Terjadi pada Nasi di Perutmu
    Cara Kerja Jantung Memompa Darah
    Kenapa Begadang Merusak Tubuh?
    Apa yang Terjadi pada Tubuh Tanpa Air 3 Hari
    Bagaimana Virus Menyerang Sel Tubuh
    Kenapa Ginjal Bisa Rusak karena Minuman Manis?
    Tubuh Manusia di Luar Angkasa
    Paru-Paru Perokok vs Paru-Paru Sehat
    Kenapa Tulang Bisa Menyambung Sendiri?
    Bagaimana Sel Darah Putih Melawan Bakteri
    Apa Itu Diabetes?`),
  ...J(D, `Kemiskinan di Indonesia
    Kasus Pembunuhan yang Belum Terpecahkan
    Skandal Korupsi Terbesar di Indonesia
    Naik Turunnya Brand Nokia
    Kenapa Startup Ini Bangkrut?
    Misteri Hilangnya Pesawat MH370
    Kisah Berdirinya Perusahaan Honda
    Penipuan Investasi Bodong Terbesar
    Hasil Pemilu dan Janji Presiden
    Teori Konspirasi Paling Terkenal`),
];
/** judul rancu: boleh di beberapa studio → tidak boleh diblokir sama sekali */
export const JUDUL_RANCU = [
  "Sejarah Perang Dunia 2 di Pasifik",
  "Cara Kerja Terusan Panama",
  "Bagaimana Jika Bulan Hilang?",
  "Kisah Pertempuran Surabaya",
  "Perang Diponegoro 1825",
  "Taktik Supit Urang Jenderal Soedirman",
  "Krakatau 1883",
];
