/**
 * UJI PEMERIKSA GEOGRAFI (2026-12-17): kasus tetap untuk pemeriksa wajib (Buku Visual, kode khusus, negara disebut,
 * globe 25 %, templat beruntun, angka HUD, globe/peta terlalu lebar). Dijalankan: `npm run ainemo -- uji-pemeriksa`.
 * Setiap perubahan pemeriksa wajib tetap lulus semua kasus ini (tidak boleh ada kasus salah yang lolos / kasus benar ditolak).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { angkaCocok, angkaDiucapkan } from "../../src/scene/angka-ucap.ts";
import { periksaGeo, type KotaRingkas } from "../../src/scene/periksa-geo.ts";
import { projectSchema, type CaptionWord } from "../../src/scene/schema.ts";
import { resolveProject } from "../../src/scene/timing.ts";
import type { Negara } from "../../src/cinematic/geo-core.ts";
import { PUBLIC } from "./paths.ts";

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
    adegan: [{ cinematic: "globe", params: { andalan: "uk-globe-asli", sorot: ["Mesir", "Afrika Selatan", "Senegal", "Somalia"] } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }, { cinematic: "peta-data", params: { andalan: "uk-luas-kelompok" } }, { cinematic: "ukuran-asli", params: { andalan: "uk-seret-siluet" } }],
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
  log(gagal ? `✖ ${gagal} kasus uji pemeriksa GAGAL` : `✔ semua ${ANGKA.length + KASUS.length} kasus uji pemeriksa lulus`);
  return gagal;
};
