/**
 * PENCATAT WAKTU & PERKIRAAN (ide di-ACC pemilik 2026-12-19): setiap still / render / storyboard / tugas AI mencatat lama tiap
 * tahapnya per studio di PC ini → aset-saya/riwayat-waktu.json (milik pengguna, tidak ikut edisi jual; tiap pembeli punya
 * sendiri). Studio & CMD menampilkan perkiraan sebelum mulai, dihitung dari rata-rata video sebelumnya di PC ini; selama
 * belum ada riwayat dipakai angka awal (render nasi Anatomi 2026-12-19: 1907 frame dalam 97 dtk di RTX 5060).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { totalmem } from "node:os";
import { ROOT } from "./paths.ts";

export type CatatanWaktu = {
  at: string;
  jenis: "render" | "cek" | "still" | "storyboard" | "ai";
  studio: string;
  slug: string;
  /** detik per tahap, mis. { bundling, cek, render, periksa } atau { ai } */
  tahap: Record<string, number>;
  total: number;
  /** jumlah frame video (render) / gambar (still) */
  frame?: number;
  tugas?: string;
  mesin?: string;
  ok?: boolean;
};
const FILE = join(ROOT, "aset-saya", "riwayat-waktu.json");
export const bacaRiwayatWaktu = (): CatatanWaktu[] => {
  try {
    const j = JSON.parse(readFileSync(FILE, "utf8"));
    return Array.isArray(j) ? (j as CatatanWaktu[]) : [];
  } catch {
    return [];
  }
};
export const catatWaktu = (c: Omit<CatatanWaktu, "at">) => {
  try {
    mkdirSync(join(ROOT, "aset-saya"), { recursive: true });
    const r = [...bacaRiwayatWaktu(), { at: new Date().toISOString(), ...c }].slice(-300);
    writeFileSync(FILE, JSON.stringify(r, null, 1));
  } catch {
    /* pencatat waktu tidak boleh menggagalkan render */
  }
};

/** angka awal per studio: detik render per frame video (GPU setara RTX 5060), sebelum ada riwayat di PC ini */
const AWAL_SPF: Record<string, number> = { "anatomi-3d": 0.051, "explainer-dokumenter": 0.06, "sinematik-manekin": 0.08, "bedah-mekanisme": 0.08, "geografi-3d": 0.14 };
const AWAL_AI: Record<string, number> = { naskah: 240, animasi: 420, revisi: 240 };
const rata = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null);

export type Perkiraan = { still: number; render: number; storyboard: number | null; ai: Record<string, number>; total: number; dariRiwayat: boolean; n: number };
/** perkiraan detik untuk video `durasiDtk` di studio `studio` (rata-rata 8 catatan terakhir yang berhasil) */
export const perkiraanWaktu = (studio: string, durasiDtk: number, fps = 30): Perkiraan => {
  const r = bacaRiwayatWaktu().filter((x) => x.studio === studio && x.ok !== false);
  const frame = Math.round((durasiDtk + 1.2) * fps);
  const ren = r.filter((x) => x.jenis === "render" && x.frame).slice(-8);
  const spf = rata(ren.map((x) => (x.tahap.render ?? x.total) / x.frame!)) ?? AWAL_SPF[studio] ?? 0.08;
  const lain = rata(ren.map((x) => x.total - (x.tahap.render ?? 0))) ?? 60; // bundling + cek + pemeriksaan
  const still = rata(r.filter((x) => x.jenis === "still").slice(-8).map((x) => x.total)) ?? 100;
  const sb = studio === "geografi-3d" ? (rata(r.filter((x) => x.jenis === "storyboard").slice(-8).map((x) => x.total)) ?? 90) : null;
  const ai: Record<string, number> = {};
  for (const t of Object.keys(AWAL_AI)) ai[t] = rata(r.filter((x) => x.jenis === "ai" && x.tugas === t).slice(-8).map((x) => x.total)) ?? AWAL_AI[t];
  const render = spf * frame + lain;
  return { still, render, storyboard: sb, ai, total: ai.naskah + ai.animasi + still + (sb ?? 0) + render, dariRiwayat: ren.length > 0, n: ren.length };
};
export const menit = (d: number) => (d < 90 ? `${Math.round(d)} dtk` : `${(d / 60).toFixed(1)} menit`);

/**
 * SARAN OTOMATIS (ide di-ACC pemilik 2026-12-19): bila render penuh diperkirakan > 10 menit, sarankan versi cek dulu;
 * bila memori komputer kecil untuk angka "Paralel" yang dipakai, sarankan angka yang lebih aman.
 */
export const BATAS_LAMA_DTK = 600;
export const paralelAman = (ramGb: number) => (ramGb <= 8 ? 2 : ramGb <= 16 ? 3 : ramGb <= 24 ? 4 : 6);
export const saranRender = (pk: Perkiraan, paralel: number, ramGb = Math.round(totalmem() / 1024 ** 3)): string[] => {
  const s: string[] = [];
  if (pk.render > BATAS_LAMA_DTK)
    s.push(`Render penuh diperkirakan lama (±${menit(pk.render)}). Buat versi cek ½ ukuran dulu (±${menit(pk.render * 0.4)}) untuk memastikan isinya benar: npm run ainemo -- render-cek <slug> / tombol "Render versi cek" di studio.`);
  const aman = paralelAman(ramGb);
  if (paralel > aman) s.push(`Memori komputer ini ${ramGb} GB: angka "Paralel" ${paralel} bisa membuat render macet. Pakai ${aman} (kotak Paralel di studio, atau --concurrency ${aman}).`);
  return s;
};
