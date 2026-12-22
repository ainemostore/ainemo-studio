/**
 * UJI PEMERIKSA GEOGRAFI (2026-12-17): kasus tetap untuk pemeriksa wajib (Buku Visual, kode khusus, negara disebut,
 * globe 25 %, templat beruntun, angka HUD, globe/peta terlalu lebar). Dijalankan: `npm run ainemo -- uji-pemeriksa`.
 * Setiap perubahan pemeriksa wajib tetap lulus semua kasus ini (tidak boleh ada kasus salah yang lolos / kasus benar ditolak).
 */
import { bacaKamera, ID_GERAK, lintasanKamera, periksaKamera } from "../aturan/gerak-kamera.ts";
import { cekKodeAdegan, cekNaskahMirip, miripGambar, sidikNaskah } from "./sidik-adegan.ts";
import { negaraDiucapkan } from "../negara/ucap-negara.ts";
import { lokasiAsli, ubinAsli } from "../bumi/geo-core.ts";
import { cariZonaLempeng, ZONA_LEMPENG } from "../data/data-lempeng.ts";
import { ID_BUNYI_GEO, rancangBunyiGeo } from "../bunyi/bunyi-geo.ts";
import { salahLempeng } from "../aturan/periksa/dimensi.ts";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { angkaCocok, angkaDiucapkan } from "../../scene/angka-ucap.ts";
import { periksaGeo, type KotaRingkas } from "../aturan/periksa-geo.ts";
import { projectSchema, type CaptionWord } from "../../scene/schema.ts";
import { resolveProject } from "../../scene/timing.ts";
import { bboxOf, cariNegara, intiNegara, poligonUtuh, ringArea, type Negara } from "../bumi/geo-core.ts";
import { PUBLIC } from "../../../scripts/lib/paths.ts";
import { ANDALAN_ANTARIKSA, cariAndalan, KEJUJURAN, SEMUA_ANDALAN } from "../aturan/buku-visual.ts";
import { variasiGerak } from "../aturan/kamera-variasi.ts";
import { KERAJAAN } from "../data/kerajaan.ts";
import { susunLabel } from "../aturan/label-susun.ts";
import { GERAK_PETA, GERAK_GLOBE } from "../aturan/rencana-geo.ts";
import { nilaiStudioJudul } from "../../scene/studios.ts";
import { JUDUL_RANCU, JUDUL_UJI } from "../../../scripts/lib/judul-uji.ts";
import { NARASI_GEO } from "./narasi-wajar-geo.ts";
import { panduanTertinggal } from "./panduan-geo.ts";
import { periksaLonjakanKamera } from "../aturan/kamera-halus.ts";
import { KAMUS_VISUAL_NYATA, PRIORITAS_KAMUS, ringkasanKamusUntukPrompt } from "../aturan/kamus-visual-nyata.ts";
import { STUDIOS } from "../../scene/studios.ts";
import { isTemplatAngkasa } from "../../../scripts/lib/coverage.ts";
import { NARASI_WAJAR } from "./narasi-wajar.ts";

const baca = <T,>(n: string): T[] => {
  const f = join(PUBLIC, "geo", `${n}.json`);
  if (!existsSync(f)) throw new Error(`data peta belum ada: ${f} (jalankan npm run ainemo -- geo-data)`);
  const d = JSON.parse(readFileSync(f, "utf8")) as { f: T[] };
  return d.f;
};

/** caption buatan: tiap kalimat 4 dtk, kata merata */
const caption = (kalimat: string[]): CaptionWord[] => {
  const out: CaptionWord[] = [];
  kalimat.forEach((k, i) => {
    const kata = k.split(/\s+/);
    kata.forEach((w, j) => {
      const s = i * 4000 + (j * 3800) / kata.length;
      out.push({ text: (j ? " " : i ? " " : "") + w, startMs: Math.round(s), endMs: Math.round(s + 3800 / kata.length), timestampMs: null, confidence: null });
    });
  });
  return out;
};

type Kasus = { nama: string; kategori: string; kalimat: string[]; adegan: { cinematic?: string; params: Record<string, unknown> }[]; harap: RegExp | null };

const KALIMAT = [
  "Rusia kelihatan raksasa di peta dunia yang biasa kita buka tiap hari.",
  "Padahal luas Afrika hampir dua kali lipat luas Rusia yang terkenal itu.",
  "Peta itu dibuat untuk pelaut yang butuh arah di tengah laut lepas.",
  "Luas Rusia sekitar tujuh belas juta seratus ribu kilometer persegi.",
];
const AFR = ["Mesir", "Sudan", "Libya", "Chad", "Niger", "Mali", "Aljazair", "Nigeria"];

export const KASUS: Kasus[] = [
  {
    nama: "video benar (andalan, negara disebut, HUD diucapkan)",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: KALIMAT,
    adegan: [
      { cinematic: "globe", params: { andalan: "uk-globe-asli", sorot: ["Rusia"], fokus: "Rusia" } },
      { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok", data: Object.fromEntries(AFR.map((x) => [x, 1])), kelompok: { Afrika: AFR }, hud: { angka: 1.8, desimal: 1, satuan: "KALI" } } },
      { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } },
      { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok", hud: { angka: 17.1, desimal: 1, satuan: "JUTA KM²" } } },
    ],
    harap: null,
  },
  {
    nama: "kode adegan khusus ditolak",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: KALIMAT,
    adegan: [{ cinematic: "pd-proyeksi", params: {} }, { cinematic: "globe", params: { andalan: "uk-globe-asli" } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }],
    harap: /kode adegan khusus/,
  },
  {
    nama: "andalan kosong ditolak",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: KALIMAT,
    adegan: [{ cinematic: "globe", params: {} }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }],
    harap: /params\.andalan belum diisi/,
  },
  {
    nama: "andalan kategori lain ditolak",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: KALIMAT,
    adegan: [{ cinematic: "peta-data", params: { andalan: "dt-batang", data: { Rusia: 17 } } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }],
    harap: /tidak ada di Buku Visual/,
  },
  {
    nama: "negara tidak disebut (kasus Indonesia) ditolak",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: KALIMAT,
    adegan: [{ cinematic: "globe", params: { andalan: "uk-globe-asli", sorot: ["Rusia"] } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok", data: { Indonesia: 1 } } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }],
    harap: /Indonesia tampil di layar tetapi tidak disebut/,
  },
  {
    nama: "globe lebih dari 25 % ditolak",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: KALIMAT,
    adegan: [{ cinematic: "globe", params: { andalan: "uk-globe-asli", sorot: ["Rusia"] } }, { cinematic: "globe", params: { andalan: "uk-globe-asli" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }],
    harap: /globe tampil .* % video \(maks\. 25 %\)/,
  },
  {
    nama: "templat sama 3× berturut-turut ditolak",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: KALIMAT,
    adegan: [{ cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }],
    harap: /lebih dari 2× berturut-turut/,
  },
  {
    nama: "angka HUD tidak diucapkan ditolak",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: KALIMAT,
    adegan: [{ cinematic: "peta-data", params: { andalan: "uk-luas-kelompok", hud: { angka: 99 } } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }],
    harap: /angka HUD 99 tidak diucapkan/,
  },
  {
    nama: "benua terlalu lebar untuk globe besar ditolak",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: ["Afrika itu benua yang luasnya hampir dua kali Rusia.", ...KALIMAT.slice(1)],
    adegan: [{ cinematic: "globe", params: { andalan: "uk-globe-asli", sorot: ["Brasil", "Jepang"] } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }],
    harap: /terlalu lebar untuk globe besar/,
  },
  {
    nama: "wilayah terlalu lebar untuk peta datar ditolak",
    kategori: "Peta Data & Statistik",
    kalimat: ["Rusia dan Brasil dan Australia punya wilayah yang sangat luas.", ...KALIMAT.slice(1)],
    adegan: [{ cinematic: "peta-data", params: { andalan: "dt-wilayah-warna", data: { Rusia: 17, Brasil: 8.5, Australia: 7.7 } } }, { cinematic: "peta-dunia", params: { andalan: "dt-sorot" } }, { cinematic: "peta-data", params: { andalan: "dt-wilayah-warna" } }, { cinematic: "peta-dunia", params: { andalan: "dt-sorot" } }],
    harap: /terlalu lebar\/terlalu dekat kutub untuk peta datar/,
  },
  {
    nama: "negara terlalu kecil untuk tokoh skala ditolak",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: ["Vatikan adalah negara terkecil di dunia yang ada di tengah kota.", ...KALIMAT.slice(1)],
    adegan: [{ cinematic: "manekin-skala", params: { andalan: "uk-tokoh-skala", negara: "Vatikan" } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }],
    harap: /terlalu kecil untuk tokoh skala/,
  },
  // ---------- Polisi Logika Dimensi Spasial (Geografi v5, 2026-12-20)
  {
    nama: "narasi kedalaman laut tapi pakai peta datar ditolak",
    kategori: "Tempat Ekstrem & Flyover",
    kalimat: [
      "Palung Mariana punya kedalaman sebelas ribu meter di bawah permukaan laut.",
      "Letak titik ekstrem itu berada di dekat Filipina di Samudra Pasifik.",
      "Pesawat terbang melintasi jalur utara menuju kawasan tersebut.",
      "Peta dunia memperlihatkan posisinya yang terpencil dari daratan besar.",
    ],
    adegan: [
      { cinematic: "peta-dunia", params: { andalan: "ek-peta", hud: { angka: 11000, satuan: "M" } } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta", sorot: ["Filipina"] } },
      { cinematic: "rute", params: { andalan: "ek-jalur" } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta" } },
    ],
    harap: /narasi membahas dimensi KEDALAMAN/,
  },
  {
    nama: "narasi kedalaman + lebar + perubahan waktu dengan andalan dimensi lintas-kategori lolos",
    kategori: "Tempat Ekstrem & Flyover",
    kalimat: [
      "Palung Mariana punya kedalaman sebelas ribu meter di bawah permukaan laut.",
      "Lebar sungai Amazon saat musim hujan mencapai empat puluh kilometer.",
      "Laut Aral menyusut hingga sembilan puluh persen sejak tahun seribu sembilan ratus enam puluh.",
      "Suhu di Siberia bisa membeku di suhu minus enam puluh tujuh derajat celcius.",
    ],
    adegan: [
      { cinematic: "potongan-vertikal", params: { andalan: "dim-kedalaman", lokasi: "PALUNG MARIANA", nilai: 11000, satuan: "M", hud: { angka: 11000, satuan: "M" } } },
      { cinematic: "ukur-bentang", params: { andalan: "dim-lebar", lokasi: "SUNGAI AMAZON", nilai: 40, satuan: "KM", hud: { angka: 40, satuan: "KM" } } },
      { cinematic: "dinamika-peta", params: { andalan: "dim-waktu", lokasi: "LAUT ARAL", nilai: 90, satuan: "%", hud: { angka: 90, satuan: "%" } } },
      { cinematic: "dinamika-peta", params: { andalan: "dim-iklim", lokasi: "SIBERIA", nilai: -67, satuan: "°C", hud: { angka: -67, satuan: "°C" } } },
    ],
    harap: null,
  },
  {
    nama: "narasi jurang tapi pakai mode ketinggian ditolak",
    kategori: "Tempat Ekstrem & Flyover",
    kalimat: [
      "Grand Canyon adalah jurang sedalam seribu delapan ratus meter.",
      "Letak tebing raksasa itu berada di wilayah barat Amerika Serikat.",
      "Pesawat melintasi jalur utara menuju kawasan tersebut.",
      "Peta dunia menampilkan posisinya dari pandangan atas.",
    ],
    adegan: [
      { cinematic: "potongan-vertikal", params: { andalan: "dim-ketinggian", lokasi: "GRAND CANYON", nilai: 1800, satuan: "M", hud: { angka: 1800, satuan: "M" } } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta", sorot: ["Amerika Serikat"] } },
      { cinematic: "rute", params: { andalan: "ek-jalur" } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta" } },
    ],
    harap: /narasi membahas dimensi JURANG/,
  },
  {
    nama: "narasi perbandingan luas tapi hanya peta-dunia polos ditolak",
    kategori: "Negara & Perbatasan Unik",
    kalimat: ["Pulau Kalimantan hampir enam kali lebih luas dari Pulau Jawa.", ...KALIMAT.slice(1)],
    adegan: [
      { cinematic: "peta-dunia", params: { andalan: "nb-bertetangga", hud: { angka: 6, satuan: "KALI" } } },
      { cinematic: "rute", params: { andalan: "nb-garis" } },
      { cinematic: "peta-dunia", params: { andalan: "nb-bertetangga" } },
      { cinematic: "rute", params: { andalan: "nb-garis" } },
    ],
    harap: /narasi membahas dimensi LUAS/,
  },
  {
    nama: "pembanding Burj Khalifa tanpa disebut di narasi ditolak (Geografi v6)",
    kategori: "Tempat Ekstrem & Flyover",
    kalimat: [
      "Jurang Gletser Denman sedalam tiga ribu lima ratus meter di bawah laut.",
      "Letak titik ekstrem itu berada di dekat Australia di selatan bumi.",
      "Pesawat terbang melintasi jalur utara menuju kawasan tersebut.",
      "Peta dunia memperlihatkan posisinya yang terpencil dari daratan besar.",
    ],
    adegan: [
      { cinematic: "potongan-vertikal", params: { andalan: "dim-jurang", lokasi: "GLETSER DENMAN", nilai: 3500, satuan: "M", bioma: "es", pembanding: "burj", hud: { angka: 3500, satuan: "M" } } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta", sorot: ["Australia"] } },
      { cinematic: "rute", params: { andalan: "ek-jalur" } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta" } },
    ],
    harap: /pembanding "burj" tidak disebut di narasi/,
  },
  {
    nama: "garis panjang terbang-bumi tanpa bahas jarak/rute/batas/jalur/terusan/jalan ditolak (deteksi naskah)",
    kategori: "Rute & Jalur Dunia",
    kalimat: [
      "Lewat radar penembus es ilmuwan berhasil membuka wujud asli pegunungan batu di bawahnya.",
      "Peta dunia menampilkan kawasan lautan lepas dengan sangat jelas.",
      "Kawasan dingin itu tertutup es tebal sepanjang tahun.",
      "Sebagian wilayahnya dikelilingi lautan biru luas.",
    ],
    adegan: [
      { cinematic: "terbang-bumi", params: { andalan: "rt-terbang-rendah", fokus: { lon: 162.6, lat: -76.5 }, wilayah: { x0: 159.5, y0: -78.2, x1: 165.5, y1: -74.8 }, rute: [[162.9, -77.6], [162.3, -75.4]] } },
      { cinematic: "peta-dunia", params: { andalan: "rt-negara-dilalui" } },
      { cinematic: "rute", params: { andalan: "rt-rute-peta" } },
      { cinematic: "peta-dunia", params: { andalan: "rt-negara-dilalui" } },
    ],
    harap: /garis panjang rute di "terbang-bumi".*tidak membahas jarak, rute, batas, jalur, terusan, atau jalan/,
  },
  {
    nama: "garis panjang terbang-bumi lolos bila narasi membahas terusan/jalur pelayaran",
    kategori: "Rute & Jalur Dunia",
    kalimat: [
      "Terusan Suez membuka jalur pelayaran pendek antara Eropa dan Asia.",
      "Peta dunia menampilkan kawasan lautan lepas dengan sangat jelas.",
      "Kapal dagang melintasi koridor strategis tiap hari.",
      "Sebagian wilayahnya dikelilingi lautan biru luas.",
    ],
    adegan: [
      { cinematic: "terbang-bumi", params: { andalan: "rt-terbang-rendah", fokus: { lon: 32.3, lat: 30.6 }, wilayah: { x0: 29.3, y0: 27.4, x1: 35.2, y1: 31.9 }, rute: [[32.3, 31.27], [32.55, 29.95]] } },
      { cinematic: "peta-dunia", params: { andalan: "rt-negara-dilalui" } },
      { cinematic: "rute", params: { andalan: "rt-rute-peta" } },
      { cinematic: "peta-dunia", params: { andalan: "rt-negara-dilalui" } },
    ],
    harap: null,
  },
  {
    nama: "adegan 3D kustom unik (andalan: kustom) lolos di Studio Geografi v7",
    kategori: "Tempat Ekstrem & Flyover",
    kalimat: [
      "Gimana jadinya kalau semua lautan Bumi dikuras habis.",
      "Peta dunia menampilkan kawasan lautan luas.",
      "Rute penerbangan melewati pasifik.",
      "Sebagian wilayah dikelilingi lautan.",
    ],
    adegan: [
      { cinematic: "uji-bumi-kering", params: { andalan: "kustom" } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta" } },
      { cinematic: "rute", params: { andalan: "ek-jalur" } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta" } },
    ],
    harap: null,
  },
  {
    nama: "templat dimensi sama dipakai > 2× dalam 1 video ditolak (anti-monoton v7)",
    kategori: "Tempat Ekstrem & Flyover",
    kalimat: [
      "Palung Jawa sedalam 7.200 meter di selatan Indonesia.",
      "Palung Puerto Rico sedalam 8.400 meter di Atlantik.",
      "Palung Tonga sedalam 10.800 meter di Pasifik Selatan.",
      "Challenger Deep sedalam 10.935 meter.",
    ],
    adegan: [
      { cinematic: "potongan-vertikal", params: { andalan: "dim-kedalaman", lokasi: "PALUNG JAWA", nilai: 7200, satuan: "M" } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta" } },
      { cinematic: "potongan-vertikal", params: { andalan: "dim-kedalaman", lokasi: "PALUNG TONGA", nilai: 10800, satuan: "M" } },
      { cinematic: "potongan-vertikal", params: { andalan: "dim-kedalaman", lokasi: "CHALLENGER DEEP", nilai: 10935, satuan: "M" } },
    ],
    harap: /dipakai 3× dalam 1 video.*MAKSIMAL 2× per video/,
  },
  {
    nama: "jarak antar kota/negara (London–Istanbul) pakai dim-jarak gunung palsu ditolak",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: [
      "Jarak London ke Istanbul aja cuma dua ribu lima ratus kilometer.",
      "Peta dunia menampilkan kawasan Eropa dan Timur Tengah.",
      "Rusia kelihatan raksasa di peta biasa.",
      "Peta itu dibuat untuk pelaut.",
    ],
    adegan: [
      { cinematic: "ukur-bentang", params: { andalan: "dim-jarak", lokasi: "LONDON — ISTANBUL", dari: "LONDON", ke: "ISTANBUL", nilai: 2500, satuan: "KM" } },
      { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } },
      { cinematic: "globe", params: { andalan: "uk-globe-asli", sorot: ["Rusia"] } },
      { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } },
    ],
    harap: /DILARANG memakai "dim-jarak".*jarak antar kota\/negara\/benua/,
  },
  {
    nama: "jarak antar kota/negara (London–Istanbul & Sabang–Merauke) pakai dim-jarak-peta lolos",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: [
      "Jarak London ke Istanbul aja cuma dua ribu lima ratus kilometer.",
      "Dari Sabang sampai Merauke jaraknya tembus lima ribu dua ratus kilometer.",
      "Rusia kelihatan raksasa di peta biasa.",
      "Peta itu dibuat untuk pelaut.",
    ],
    adegan: [
      { cinematic: "rute", params: { andalan: "dim-jarak-peta", titik: ["London", "Istanbul"], nilai: 2500, satuan: "KM" } },
      { cinematic: "rute", params: { andalan: "dim-jarak-peta", titik: [{ lat: 5.89, lon: 95.32, nama: "Sabang" }, { lat: -8.49, lon: 140.4, nama: "Merauke" }], nilai: 5200, satuan: "KM" } },
      { cinematic: "globe", params: { andalan: "uk-globe-asli", sorot: ["Rusia"] } },
      { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } },
    ],
    harap: null,
  },
  {
    nama: "panjang bentang alam fisik (Pegunungan Andes) pakai dim-jarak tetap lolos",
    kategori: "Tempat Ekstrem & Flyover",
    kalimat: [
      "Pegunungan Andes membentang sepanjang tujuh ribu kilometer di Amerika Selatan.",
      "Peta dunia menampilkan pesisir barat Amerika Selatan.",
      "Rute penerbangan melewati pasifik.",
      "Sebagian wilayah dikelilingi lautan.",
    ],
    adegan: [
      { cinematic: "ukur-bentang", params: { andalan: "dim-jarak", lokasi: "PEGUNUNGAN ANDES", jenisJarak: "pegunungan", bioma: "gunung", nilai: 7000, satuan: "KM", dari: "UTARA", ke: "SELATAN" } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta" } },
      { cinematic: "rute", params: { andalan: "ek-jalur" } },
      { cinematic: "peta-dunia", params: { andalan: "ek-peta" } },
    ],
    harap: null,
  },
  // Mesin Langit (kategori ke-7 Antariksa & Tata Surya, 2026-12-22)
  {
    nama: "video antariksa benar (4 andalan Mesin Langit) lolos",
    kategori: "Antariksa & Tata Surya",
    kalimat: [
      "Pluto adalah planet kerdil yang permukaannya dingin dan diselimuti es nitrogen.",
      "Bumi jauh lebih besar dibanding Pluto yang mungil itu.",
      "Bumi dan Pluto sama-sama mengelilingi Matahari di orbitnya masing-masing.",
      "Dari Bumi kita bisa terus mundur sampai melihat seluruh galaksi Bima Sakti.",
    ],
    adegan: [
      { cinematic: "planet-dekat", params: { andalan: "ant-planet-dekat", benda: "Pluto" } },
      { cinematic: "deret-planet", params: { andalan: "ant-deret-ukuran", benda: ["Bumi", "Pluto"] } },
      { cinematic: "orbit-tatasurya", params: { andalan: "ant-orbit", sorot: ["Bumi", "Pluto"], sampai: "Pluto" } },
      { cinematic: "zoom-kosmik", params: { andalan: "ant-zoom-kosmik", sampai: "galaksi" } },
    ],
    harap: null,
  },
  {
    nama: "luas negara vs planet (Rusia di Pluto, tempel) lolos lintas-kategori",
    kategori: "Perbandingan Ukuran & Skala",
    kalimat: [
      "Rusia kelihatan raksasa di peta dunia yang biasa kita buka tiap hari.",
      "Rusia di Bumi ternyata hampir seluas seluruh permukaan planet kerdil Pluto.",
      "Peta itu dibuat untuk pelaut yang butuh arah di tengah laut lepas.",
      "Rusia tetap sedikit lebih kecil daripada Pluto.",
    ],
    adegan: [
      { cinematic: "globe", params: { andalan: "uk-globe-asli", sorot: ["Rusia"], fokus: "Rusia" } },
      { cinematic: "deret-planet", params: { andalan: "ant-deret-ukuran", benda: ["Bumi", "Pluto"], tempel: { Bumi: "Rusia", Pluto: "Rusia" } } },
      { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } },
      { cinematic: "planet-dekat", params: { andalan: "ant-planet-dekat", benda: "Pluto", tempel: { Pluto: "Rusia" } } },
    ],
    harap: null,
  },
  {
    nama: "siang–malam, musim, fase Bulan, ISS (Mesin Langit tahap 2) lolos dalam satu video",
    kategori: "Antariksa & Tata Surya",
    kalimat: [
      "Saat Jakarta masih gelap separuh Bumi yang lain sedang disinari Matahari.",
      "Musim terjadi karena sumbu Bumi miring saat mengelilingi Matahari.",
      "Bentuk Bulan berubah karena sudut cahaya Matahari yang kita lihat ikut berubah.",
      "Stasiun Antariksa Internasional mengitari Bumi setiap sembilan puluh tiga menit.",
    ],
    adegan: [
      { cinematic: "siang-malam", params: { andalan: "ant-siang-malam", waktu: "2026-03-20T19:00", jam: 8, kota: [{ nama: "Jakarta", lat: -6.2, lon: 106.82 }] } },
      { cinematic: "musim-sumbu", params: { andalan: "ant-musim", tandai: ["2026-06-21", "2026-12-21"] } },
      { cinematic: "fase-bulan", params: { andalan: "ant-fase-bulan", fase: "siklus" } },
      { cinematic: "jejak-iss", params: { andalan: "ant-iss", orbit: 1 } },
    ],
    harap: null,
  },
  {
    nama: "terbang di Mars, kawah Chicxulub, komet Halley, Voyager 2 (Mesin Langit tahap 3) lolos",
    kategori: "Antariksa & Tata Surya",
    kalimat: [
      "Di Mars ada gunung berapi Olympus Mons yang tingginya hampir tiga kali Everest.",
      "Enam puluh enam juta tahun lalu asteroid menghantam Semenanjung Yucatan dan membentuk kawah Chicxulub.",
      "Komet Halley terakhir terlihat dari Bumi pada tahun 1986.",
      "Voyager 2 menjadi satu-satunya wahana yang pernah mengunjungi Uranus dan Neptunus.",
    ],
    adegan: [
      { cinematic: "terbang-planet", params: { andalan: "ant-terbang-planet", benda: "Mars", dari: "valles-marineris", ke: "olympus-mons", fitur: ["olympus-mons"] } },
      { cinematic: "kawah-tumbukan", params: { andalan: "ant-kawah", kawah: "chicxulub" } },
      { cinematic: "lintasan-komet", params: { andalan: "ant-komet", benda: "halley", sorot: ["Bumi"] } },
      { cinematic: "lintasan-wahana", params: { andalan: "ant-wahana", wahana: "voyager-2" } },
    ],
    harap: null,
  },
  {
    nama: "benda langit tampil tanpa disebut narasi ditolak",
    kategori: "Antariksa & Tata Surya",
    kalimat: [
      "Planet kerdil ini sangat dingin dan jauh dari Matahari.",
      "Bumi jauh lebih besar dibanding Pluto yang mungil itu.",
      "Bumi dan Pluto sama-sama mengelilingi Matahari.",
      "Dari Bumi kita mundur sampai melihat galaksi Bima Sakti.",
    ],
    adegan: [
      { cinematic: "planet-dekat", params: { andalan: "ant-planet-dekat", benda: "Saturnus" } },
      { cinematic: "deret-planet", params: { andalan: "ant-deret-ukuran", benda: ["Bumi", "Pluto"] } },
      { cinematic: "orbit-tatasurya", params: { andalan: "ant-orbit", sorot: ["Bumi", "Pluto"], sampai: "Pluto" } },
      { cinematic: "zoom-kosmik", params: { andalan: "ant-zoom-kosmik" } },
    ],
    harap: /Saturnus tampil di layar tetapi tidak disebut/,
  },
];

const ANGKA: [string, number][] = [
  ["tujuh belas juta seratus ribu", 17.1],
  ["seribu lima ratus enam puluh sembilan", 1569],
  ["tiga puluh koma tiga tujuh juta", 30.37],
  ["empat belas kali", 14],
  ["dua ribu dua puluh lima", 2025],
  ["hampir dua kali lipat", 1.8],
];

export const ujiPemeriksa = (log: (s: string) => void) => {
  const negara = baca<Negara>("negara-50m");
  const kota = baca<KotaRingkas>("kota");
  let gagal = 0;
  for (const [teks, hud] of ANGKA) {
    const a = angkaDiucapkan(teks.split(" ").map((text, i) => ({ text, startMs: i * 100 })));
    const ok = a.some((x) => angkaCocok(x.nilai, hud));
    if (!ok) gagal++;
    log(`${ok ? "✔" : "✖"} angka «${teks}» cocok dengan HUD ${hud}`);
  }
  for (const k of KASUS) {
    const cap = caption(k.kalimat);
    const project = projectSchema.parse({
      title: `Uji ${k.nama}`,
      slug: "uji-pemeriksa",
      category: k.kategori,
      durationSec: 60,
      scenes: k.adegan.map((a, i) => ({ id: `a${i + 1}`, cinematic: a.cinematic, params: a.params, ...(i ? { start: i * 4 } : {}) })),
    });
    const res = resolveProject(project, cap, k.kalimat.length * 4, 30, undefined, { slug: "uji-pemeriksa", salt: 0 });
    const r = periksaGeo({ project, scenes: res.scenes, captions: cap, negara, kota });
    const ok = k.harap ? r.errors.some((e) => k.harap!.test(e)) : r.errors.length === 0;
    if (!ok) gagal++;
    log(`${ok ? "✔" : "✖"} ${k.nama}${ok ? "" : ` — error: ${r.errors.join(" | ") || "(tidak ada)"}`}`);
  }
  let jml = ANGKA.length + KASUS.length;
  const cek = (ok: boolean, nama: string) => {
    jml++;
    if (!ok) gagal++;
    log(`${ok ? "✔" : "✖"} ${nama}`);
  };
  // UJI NARASI WAJAR (pemilik 2026-12-22): 5 kalimat harus lolos + 3 harus ditolak per andalan
  const periksaKalimat = (kategori: string, andalan: string, templat: string, params: Record<string, unknown>, kalimat: string) => {
    const ks = [kalimat, "Kalimat netral pertama tanpa isi khusus.", "Kalimat netral kedua tanpa isi khusus."];
    const cap = caption(ks);
    const netral = { cinematic: "uji-netral", params: { andalan: "kustom" } };
    const project = projectSchema.parse({ title: "Uji narasi wajar", slug: "uji-pemeriksa", category: kategori, durationSec: 60, scenes: [{ id: "a1", cinematic: templat, params: { andalan, ...params } }, { id: "a2", ...netral, start: 4 }, { id: "a3", ...netral, start: 8 }] });
    const res = resolveProject(project, cap, 12, 30, undefined, { slug: "uji-pemeriksa", salt: 0 });
    return periksaGeo({ project, scenes: res.scenes, captions: cap, negara, kota }).errors.filter((e) => e.includes('"a1"'));
  };
  for (const n of [...NARASI_WAJAR, ...NARASI_GEO]) {
    const kat = n.kategori ?? "Antariksa & Tata Surya";
    const a = cariAndalan(kat, n.andalan);
    const salah: string[] = [];
    if (!a) salah.push("andalan tidak dikenal");
    else {
      if (n.lolos.length < 5 || n.tolak.length < 3) salah.push("minimal 5 kalimat lolos + 3 ditolak");
      for (const k of n.lolos) {
        const e = periksaKalimat(kat, a.id, a.templat, n.params, k);
        if (e.length) salah.push(`harusnya LOLOS «${k}»: ${e[0].slice(0, 160)}`);
      }
      for (const t of n.tolak) {
        const e = periksaKalimat(kat, a.id, a.templat, t.params ?? n.params, t.kalimat);
        if (!e.some((x) => t.harap.test(x))) salah.push(`harusnya DITOLAK «${t.kalimat}»: ${e[0]?.slice(0, 160) ?? "(lolos)"}`);
      }
    }
    cek(!salah.length, `narasi wajar ${n.andalan}: ${n.lolos.length} lolos + ${n.tolak.length} ditolak${salah.length ? ` — ${salah.join(" | ")}` : ""}`);
  }
  const semuaNarasi = [...NARASI_WAJAR, ...NARASI_GEO];
  const tanpaNarasi = SEMUA_ANDALAN.map((x) => x.andalan.id).filter((id) => !semuaNarasi.some((n) => n.andalan === id));
  cek(!tanpaNarasi.length, `semua ${SEMUA_ANDALAN.length} andalan punya uji narasi wajar (${semuaNarasi.reduce((m, n) => m + n.lolos.length, 0)} kalimat lolos, ${semuaNarasi.reduce((m, n) => m + n.tolak.length, 0)} ditolak)${tanpaNarasi.length ? ` — belum: ${tanpaNarasi.join(", ")}` : ""}`);
  // adegan kustom: negara di params baku tetap wajib disebut
  cek(periksaKalimat("Sejarah di Peta", "kustom", "uji-hero", { sorot: ["Brasil"] }, "Kerajaan itu runtuh perlahan.").some((e) => /Brasil tampil/.test(e)), "adegan kustom menampilkan negara yang tidak disebut ditolak");
  cek(!periksaKalimat("Sejarah di Peta", "kustom", "uji-hero", { sorot: ["Brasil"] }, "Brasil pernah jadi pusat kerajaan Portugal.").length, "adegan kustom dengan negara yang disebut lolos");
  // Kamus Visual: id prioritas prompt wajib ada (dulu 5 dari 12 salah ketik & hilang diam-diam)
  const idHilang = PRIORITAS_KAMUS.filter((id) => !KAMUS_VISUAL_NYATA.some((e) => e.id === id));
  cek(!idHilang.length && PRIORITAS_KAMUS.every((id) => ringkasanKamusUntukPrompt().includes(`[${id}:`)), `Kamus Visual: ${PRIORITAS_KAMUS.length} aturan prioritas sampai ke prompt AI${idHilang.length ? ` — id tidak ada: ${idHilang.join(", ")}` : ""}`);
  // Pengawas kamera: gerak halus lolos, sentakan tertangkap, juga pada adegan berskala kecil
  const kam = (skala: number, sentak: boolean) => (t: number) => ({ pos: { x: skala * (0.3 * t + (sentak && t > 3 ? 1.2 : 0)), y: skala, z: 6 * skala }, look: { x: 0, y: 0, z: 0 } });
  cek(!periksaLonjakanKamera(kam(1, false), 6) && !periksaLonjakanKamera(kam(0.1, false), 6, 30, 0.1), "pengawas kamera meloloskan gerak halus (skala 1 & 0,1)");
  cek(!!periksaLonjakanKamera(kam(1, true), 6) && !!periksaLonjakanKamera(kam(0.1, true), 6, 30, 0.1), "pengawas kamera menangkap sentakan (skala 1 & 0,1)");
  // setiap templat Mesin Langit jelas aturan layar penuhnya: mode angkasa, kecuali gerhana-peta (peta datar)
  const tplLangit = [...new Set(ANDALAN_ANTARIKSA.map((a) => a.templat))];
  cek(tplLangit.every((t) => isTemplatAngkasa(t) === (t !== "gerhana-peta")) && STUDIOS["geografi-3d"].templat.filter((t) => !tplLangit.includes(t)).every((t) => !isTemplatAngkasa(t)), "mode layar penuh angkasa hanya untuk templat Mesin Langit (peta tetap ketat)");
  // ---------------------------------------------------------------- Gelombang 0B (2026-12-22)
  // 100+ judul: tebakan yang memblokir tidak boleh pernah salah; maks. 15 % ragu
  const salahJudul = JUDUL_UJI.filter((x) => { const y = nilaiStudioJudul(x.judul).yakin; return y && y !== x.studio; });
  const ragu = JUDUL_UJI.filter((x) => !nilaiStudioJudul(x.judul).yakin);
  const blokirRancu = JUDUL_RANCU.filter((x) => nilaiStudioJudul(x).yakin);
  cek(JUDUL_UJI.length >= 100 && !salahJudul.length && ragu.length <= JUDUL_UJI.length * 0.15 && !blokirRancu.length, `tebakan studio: ${JUDUL_UJI.length} judul uji, 0 salah, ${ragu.length} ragu; judul rancu tidak diblokir${salahJudul.length ? ` — SALAH: ${salahJudul.map((x) => x.judul).join(" | ")}` : ""}${blokirRancu.length ? ` — terblokir: ${blokirRancu.join(" | ")}` : ""}`);
  const a3Salah = [...new Set(KERAJAAN.flatMap((k) => k.wilayah))].filter((c) => !negara?.some((x) => x.a3 === c));
  cek(!a3Salah.length && KERAJAAN.every((k) => k.masa[0] < k.masa[1]), `daftar kerajaan sah (${KERAJAAN.length} kerajaan)${a3Salah.length ? ` — kode negara salah: ${a3Salah.join(", ")}` : ""}`);
  const tanpaKj = SEMUA_ANDALAN.map((x) => x.andalan.id).filter((id) => !KEJUJURAN[id]);
  cek(!tanpaKj.length, `semua andalan punya kartu kejujuran (asli/perkiraan/ilustratif)${tanpaKj.length ? ` — belum: ${tanpaKj.join(", ")}` : ""}`);
  const basi = panduanTertinggal();
  cek(!basi.length, `panduan per kategori sinkron dengan buku-visual.ts${basi.length ? ` — jalankan: npm run ainemo -- panduan-geo (${basi.join(", ")})` : ""}`);
  // negara utuh & berbendera (pemilik 2026-12-22)
  if (negara) {
    const potong = negara.filter((x) => {
      const besar = poligonUtuh(x).reduce((a, p) => (Math.abs(ringArea(p[0])) > Math.abs(ringArea(a[0])) ? p : a));
      return !intiNegara(x).includes(besar);
    });
    const rus = cariNegara(negara, "Rusia")!;
    const br = bboxOf(intiNegara(rus));
    cek(!potong.length && br.x0 < 30 && br.x1 > 188, `bidikan kamera mencakup daratan terbesar tiap negara (${negara.length} negara; Rusia utuh sampai Chukotka)${potong.length ? ` — terpotong: ${potong.map((x) => x.n).join(", ")}` : ""}`);
  }
  // label anti-tumpuk: 4 kota berdekatan (kasus Palembang–Bangka Belitung) harus bersih
  const dekat = [[500, 900], [540, 915], [520, 950], [600, 905]].map(([x, y]) => ({ titik: [{ x, y }], w: 220, h: 52 }));
  cek(susunLabel(dekat).sisa === 0, "label kota berdekatan tidak bertumpuk");
  cek(susunLabel([{ titik: [{ x: 500, y: 900 }], w: 220, h: 52, tegak: "tengah" }]).jangkar[0].join() === "0.5,0.5", "label negara tunggal tetap tepat di tengah negaranya");
  // variasi kamera: tiap gerak rencana benar-benar mengubah kamera, tetapi kecil
  const mati = [...GERAK_PETA, ...GERAK_GLOBE].filter((g) => { const p = variasiGerak(g, 7, 0), q = variasiGerak(g, 7, 1); return Math.abs(p.az - q.az) + Math.abs(p.el - q.el) + Math.abs(p.jarak - q.jarak) * 50 < 1 || Math.max(Math.abs(p.az), Math.abs(q.az), Math.abs(p.el), Math.abs(q.el)) > 8; });
  cek(!mati.length, `variasi kamera Mesin Langit memakai semua gerak rencana${mati.length ? ` — bermasalah: ${mati.join(", ")}` : ""}`);
  // panggung: setiap file templat Geografi memakai panggung berpengawas kamera
  const rumah = join(PUBLIC, "..", "src", "geografi");
  const cari = (d: string, f: string): string | null => readdirSync(d, { withFileTypes: true }).reduce<string | null>((h, e) => h ?? (e.isDirectory() ? cari(join(d, e.name), f) : e.name === f ? join(d, f) : null), null);
  const bacaCine = (f: string) => readFileSync(cari(rumah, f) ?? join(rumah, f), "utf8");
  const berpengawas = ["panggung-inti.tsx", "panggung-bumi.tsx", "geo-skala.tsx", "templat-bumi.tsx"].filter((f) => !/periksaLonjakanKamera/.test(bacaCine(f)));
  const tanpaPanggung = ["antariksa.tsx", "antariksa-bumi.tsx", "antariksa-gerhana.tsx", "antariksa-jelajah.tsx", "templat-geo.tsx", "templat-geo2.tsx", "templat-geo-vertikal.tsx", "templat-geo-bentang.tsx", "templat-geo-dinamika.tsx"].filter((f) => !/<(PanggungGeoInti|PanggungLangit|PanggungBumi|GeoPanggung|PanggungAlam|PanggungDimensi)\b/.test(bacaCine(f)) || (/<CineCanvas\b/.test(bacaCine(f)) && !/useJagaKamera\(/.test(bacaCine(f))));
  cek(!berpengawas.length && !tanpaPanggung.length, `semua templat Geografi memakai panggung berpengawas kamera${[...berpengawas, ...tanpaPanggung].length ? ` — periksa: ${[...berpengawas, ...tanpaPanggung].join(", ")}` : ""}`);
  // pustaka realistis (pemilik 2026-12-22): templat bentang alam wajib memakai bahan & air nyata; zona lempeng dikenali dari nama lokasi
  const bentang = ["templat-geo-vertikal.tsx", "templat-geo-bentang.tsx", "templat-geo-dinamika.tsx", "lempeng-nyata.tsx"].filter((f) => !/bahanMedan\(/.test(bacaCine(f)) || !/(airBioma|bahanAir)\(/.test(bacaCine(f)));
  cek(!bentang.length && /shadow-camera-left=\{-38\}/.test(bacaCine("geo-skala.tsx")), `bentang alam memakai pustaka realistis + bayangan matahari selebar medan${bentang.length ? ` — belum: ${bentang.join(", ")}` : ""}`);
  cek(cariZonaLempeng("", "ZONA SUBDUKSI JAWA")?.samudra === "LEMPENG INDO-AUSTRALIA" && cariZonaLempeng("", "TOHOKU")?.samudra === "LEMPENG PASIFIK" && !cariZonaLempeng("", "PARIS") && Object.values(ZONA_LEMPENG).every((z) => z.profil.every((d, i, a) => !i || d >= a[i - 1])), "data lempeng asli: zona dikenali dari lokasi & lempeng selalu menurun");
  cek(!salahLempeng({ jenisLempeng: "subduksi" }, "Lempeng samudra menyusup ke bawah lempeng benua.") && !!salahLempeng({ jenisLempeng: "geser" }, "Lempeng samudra menyusup ke bawah.") && !!salahLempeng({ jenisLempeng: "asal" }, ""), "jenis gerak lempeng harus sama dengan narasi");
  // bunyi mengikuti isi (pemilik 2026-12-22): kata kejadian berbunyi tepat di katanya, sangkalan dilewati, tidak berulang, suasana sesuai tempat
  {
    const kap = (t: string) => t.split(" ").map((w, i) => ({ text: ` ${w}`, startMs: i * 400, endMs: i * 400 + 350, timestampMs: null, confidence: 1 }));
    const ad = (cinematic: string, params: Record<string, unknown>) => [{ id: "a", cinematic, params, mulai: 0, akhir: 8 }];
    const a1 = rancangBunyiGeo(ad("potongan-vertikal", { mode: "ketinggian", bioma: "gunung" }), kap("Gunung ini pernah meletus dahsyat sekali"), () => 0);
    const a2 = rancangBunyiGeo(ad("potongan-vertikal", { mode: "ketinggian", bioma: "gunung" }), kap("Gunung ini tidak pernah meletus lagi"), () => 0);
    const a3 = rancangBunyiGeo(ad("potongan-vertikal", { mode: "kedalaman" }), kap("Palung ini sangat dalam"), () => 0);
    const katalogId = new Set((JSON.parse(readFileSync(join(PUBLIC, "pustaka", "sfx", "katalog.json"), "utf8")) as { suara: { id: string }[] }).suara.map((x) => x.id));
    const hilang = ID_BUNYI_GEO.filter((id) => !katalogId.has(id));
    cek(a1.bunyi.some((b) => b.id === "g-letusan" && Math.abs(b.detik - 1.2) < 0.01) && a1.suasana[0]?.id === "angin-gunung", "bunyi letusan jatuh tepat di kata \"meletus\" + suasana angin gunung");
    cek(!a2.bunyi.length && a3.suasana[0]?.id === "bawah-air", "kalimat menyangkal tidak dibunyikan; laut dalam bersuasana bawah air");
    cek(!hilang.length, `semua bunyi Geografi ada di pustaka${hilang.length ? ` — hilang: ${hilang.join(", ")}` : ""}`);
  }
  // pustaka = rujukan (pemilik 2026-12-22): templat ditolak di video baru, salinan contoh ketahuan walau angkanya diganti, medan asli sah
  {
    const spek = { title: "x", slug: "uji-x", category: "Tempat Ekstrem & Flyover", durationSec: 6, scenes: [] } as unknown as Parameters<typeof periksaGeo>[0]["project"];
    const sc = [{ spec: { id: "a", cinematic: "terbang-bumi", params: { andalan: "ek-flyover" } }, startSec: 0, endSec: 6 }] as unknown as Parameters<typeof periksaGeo>[0]["scenes"];
    const larang = periksaGeo({ project: spek, scenes: sc, captions: [], negara: null, kota: null, tanpaTemplat: true });
    cek(larang.errors.some((e) => /DILARANG ditempel/.test(e)), "templat contoh ditolak di video baru edisi pribadi");
    const negaraUji = (JSON.parse(readFileSync(join(PUBLIC, "geo", "negara-50m.json"), "utf8")) as { f: Parameters<typeof negaraDiucapkan>[0] }).f;
    const kosong = { lama: [], video: [] };
    const contoh = bacaCine("templat-geo-vertikal.tsx").replace(/\b\d+\.\d+\b/g, "9.9");
    cek(cekKodeAdegan("uji-x", contoh, kosong).errors.length > 0, "adegan contoh yang disalin lalu diganti angkanya ketahuan");
    const t1 = "Kenapa batu di puncak Everest bisa nyimpen sisa hewan laut? Soalnya dulu tempat itu dasar laut yang dalam sekali.";
    const riw = { lama: [], video: [{ slug: "lama", tanggal: "", naskah: sidikNaskah(t1) }] };
    cek(cekNaskahMirip("uji-x", t1, riw).errors.length > 0 && !cekNaskahMirip("uji-x", "Dalam satu malam gunung ini kehilangan dua pertiga tingginya. Ombaknya sampai ke Banten dan Lampung.", riw).errors.length, "naskah yang mengulang video lama ditolak, naskah baru lolos");
    const g = (v: number[]) => ({ id: "a", v, w: new Array(9).fill(80) });
    const a = Array.from({ length: 192 }, (_, i) => (i % 2 ? 1 : -1));
    cek(miripGambar(g(a), g(a)) > 0.99 && miripGambar(g(a), g(a.map((_, i) => (i < 96 ? 1 : -1)))) < 0.2, "sidik gambar membedakan komposisi");
    // Buku Gerak Kamera (pemilik 2026-12-22): mulus, negara utuh, tidak berulang
    const P3 = (v: [number, number, number]) => ({ x: v[0], y: v[1], z: v[2] });
    const patah = ID_GERAK.flatMap((gerak) => [3, 8].flatMap((dur) => [false, true].filter((terbalik) => { const f = lintasanKamera(bacaKamera({ gerak, terbalik })!, { pusat: [0, 1, 0], ukuran: 6, lantai: (x, z) => Math.sin(x) + Math.cos(z * 0.7) }, dur, 5); return periksaLonjakanKamera((t) => ({ pos: P3(f(t).pos), look: P3(f(t).look) }), dur); }).map(() => gerak)));
    cek(ID_GERAK.length === 12 && !patah.length, `12 gerakan kamera mulus tanpa sentakan${patah.length ? `: ${patah.join(", ")}` : ""}`);
    const kam = (xs: string[]) => xs.map((g, i) => ({ id: `a${i}`, kamera: { gerak: g, arah: i * 50 }, adaNegara: false }));
    const V1 = ["terbang-rendah", "derek-naik", "geser-samping", "menukik", "orbit-lambat", "spiral-puncak"];
    cek(!periksaKamera(kam(V1), []).length && periksaKamera(kam(["dorong-pelan", "dorong-pelan"]), []).length > 0 && periksaKamera(kam(V1), [{ slug: "lama", kamera: V1.map((g) => `${g}/normal/0`) }]).length >= 2 && periksaKamera([{ id: "a", kamera: { gerak: "sisir-tele" }, adaNegara: true }], []).length > 0 && periksaKamera([{ id: "a", kamera: undefined, adaNegara: false }], []).length > 0, "gerakan berulang, urutan video lama, negara terpotong, dan adegan tanpa gerakan ditolak");
    // negara disebut → bendera + garis batas (pemilik 2026-12-22)
    const kp = (t: string) => t.split(" ").map((w, i) => ({ text: ` ${w}`, startMs: i * 400, endMs: i * 400 + 350, timestampMs: null, confidence: 1 }));
    const a3 = (t: string) => negaraDiucapkan(negaraUji, kp(t), 0, 99).map((q) => q.x.a3).join();
    cek(a3("Bayangannya melewati Spanyol dan bagian utara Maroko.") === "ESP,MAR" && a3("Kapal melintas di Laut Cina Selatan menuju Samudra Hindia.") === "" && a3("Jeddah dan Mekah di Arab Saudi.") === "SAU" && a3("Pegunungan Andes ada di Amerika Selatan.") === "" && a3("Korea Selatan dan Sudan Selatan") === "KOR,SDS", `nama negara di narasi dikenali tepat (${a3("Korea Selatan dan Sudan Selatan")})`);
    const adg = (p: Record<string, unknown>, kode: boolean) => periksaGeo({ project: spek, scenes: [{ spec: { id: "a", cinematic: "uji-kustom", params: { andalan: "kustom", ...p } }, startSec: 0, endSec: 6 }] as unknown as Parameters<typeof periksaGeo>[0]["scenes"], captions: kp("Gempa itu mengguncang Jepang dengan sangat keras."), negara: negaraUji, kota: null, pribadiKeys: new Set(["uji-kustom"]), tanpaTemplat: true, kodeBerbendera: kode }).errors.length;
    cek(adg({}, true) > 0 && adg({ sorot: ["Jepang"] }, false) > 0 && adg({ sorot: ["Jepang"] }, true) === 0, "negara disebut tanpa bendera ditolak; berbendera lolos");
    const u = ubinAsli(lokasiAsli({ lat: -8.108, lon: 112.922, lebarKm: 40 })!);
    cek(!!u.citra && u.dekat.tiles.length <= 64 && u.jauh.tiles.length <= 48 && !lokasiAsli({ lat: 95, lon: 0, lebarKm: 10 }), "medan asli: ubin secukupnya, lokasi salah ditolak");
  }
  log(gagal ? `✖ ${gagal} kasus uji pemeriksa GAGAL` : `✔ semua ${jml} kasus uji pemeriksa lulus`);
  return gagal;
};
