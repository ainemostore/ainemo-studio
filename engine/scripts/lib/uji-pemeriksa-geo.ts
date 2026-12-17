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
