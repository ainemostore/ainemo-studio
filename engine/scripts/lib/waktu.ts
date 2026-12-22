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

export type Perkiraan = { still: number; render: number; storyboard: number; ai: Record<string, number>; total: number; dariRiwayat: boolean; n: number };
/** perkiraan detik untuk video `durasiDtk` di studio `studio` (rata-rata 8 catatan terakhir yang berhasil) */
export const perkiraanWaktu = (studio: string, durasiDtk: number, fps = 30): Perkiraan => {
  const r = bacaRiwayatWaktu().filter((x) => x.studio === studio && x.ok !== false);
  const frame = Math.round((durasiDtk + 1.2) * fps);
  const ren = r.filter((x) => x.jenis === "render" && x.frame).slice(-8);
  const spf = rata(ren.map((x) => (x.tahap.render ?? x.total) / x.frame!)) ?? AWAL_SPF[studio] ?? 0.08;
  const lain = rata(ren.map((x) => x.total - (x.tahap.render ?? 0))) ?? 60; // bundling + cek + pemeriksaan
  const still = rata(r.filter((x) => x.jenis === "still").slice(-8).map((x) => x.total)) ?? 100;
  // Storyboard 3 gambar/adegan berlaku seragam di semua 5 studio (pemilik 2026-12-20)
  const sb = rata(r.filter((x) => x.jenis === "storyboard").slice(-8).map((x) => x.total)) ?? 90;
  const ai: Record<string, number> = {};
  for (const t of Object.keys(AWAL_AI)) ai[t] = rata(r.filter((x) => x.jenis === "ai" && x.tugas === t).slice(-8).map((x) => x.total)) ?? AWAL_AI[t];
  const render = spf * frame + lain;
  return { still, render, storyboard: sb, ai, total: ai.naskah + ai.animasi + still + sb + render, dariRiwayat: ren.length > 0, n: ren.length };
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

/**
 * PROGRES NYATA 6 TAHAP "Animasi & render" (pemilik 2026-12-19, diperbarui 2026-12-20 untuk alur seragam semua 5 studio:
 * Transkripsi → Adegan 3D → Cek preview → Storyboard → Render kandidat → QA & publish).
 * Dihitung dari activity.log sejak tugas AI terakhir dimulai — bukan animasi pura-pura:
 *  1 transkripsi      : selesai bila caption ada / baris "✔ transcribe"
 *  2 adegan 3D        : penanda AI "▶ adegan n/m selesai" (perintah `tandai`); tanpa penanda: waktu ÷ perkiraan AI animasi (maks 95 %)
 *  3 cek preview      : jumlah "still frame" ÷ jumlah adegan (+ cek kedip), selesai di "⏱ still selesai"
 *  4 storyboard       : 3 gambar/adegan (`storyboard <slug>`), selesai di "✔ storyboard" (lalu menunggu persetujuan pemilik)
 *  5 render kandidat  : persen asli "render N%" dari mesin pada percobaan render terakhir (setelah storyboard disetujui)
 *  6 QA & publish     : penjaga frame + pemeriksa kedip (bila ditahan QA, tampil jelas), selesai di "VIDEO JADI" / "VIDEO DITERBITKAN"
 * Persen total = tiap tahap dibobot dengan perkiraan lamanya; sisa waktu = bobot yang belum selesai.
 */
export type Progres = {
  tahap: { nama: string; persen: number; status: "selesai" | "jalan" | "antre" }[];
  aktif: number;
  persen: number;
  label: string;
  berjalanDtk: number;
  sisaDtk: number;
  percobaanRender?: number;
  ditahanQa?: boolean;
};
export const hitungProgres = (log: string, o: { mulaiMs: number; captions: boolean; nAdegan: number; pk: Perkiraan; sekarang?: number }): Progres => {
  const baris = log.split(/\r?\n/);
  // potongan sejak tugas AI terakhir dimulai ("▶ [jam] Claude …" / "▶ [jam] Antigravity …")
  let i0 = 0;
  for (let i = baris.length - 1; i >= 0; i--) if (/^▶ \[[^\]]+\] (Claude|Antigravity)/.test(baris[i])) { i0 = i; break; }
  const seg = baris.slice(i0);
  const idx = (re: RegExp) => { for (let i = seg.length - 1; i >= 0; i--) if (re.test(seg[i])) return i; return -1; };
  const sekarang = o.sekarang ?? Date.now();
  const jalanDtk = Math.max(0, (sekarang - o.mulaiMs) / 1000);
  const iStill = idx(/^▶ \[[^\]]+\] still /);
  const iSb = idx(/^▶ \[[^\]]+\] storyboard /);
  const iSetuju = idx(/^▶ \[[^\]]+\] setujui-storyboard /);
  const iRender = idx(/^▶ \[[^\]]+\] render /);
  const iTerbit = idx(/^▶ \[[^\]]+\] terbitkan /);
  const percobaanRender = seg.filter((l) => /^▶ \[[^\]]+\] render /.test(l)).length;
  const iJadi = idx(/VIDEO JADI|VIDEO DITERBITKAN/);
  const jadi = iJadi >= 0 && (iJadi > iRender || iJadi > iTerbit);
  const iTahan = idx(/KANDIDAT DITAHAN QA/);
  const ditahanQa = !jadi && iTahan > iRender && iRender >= 0;
  // 1 transkripsi
  const t1 = o.captions || idx(/✔ transcribe|✔ transkripsi/) >= 0 ? 100 : 30;
  // 2 adegan 3D
  // penanda AI "▶ adegan n/m selesai" (perintah tandai) lebih diutamakan daripada tebakan waktu
  const iTanda = idx(/^▶ adegan \d+\/\d+ selesai/);
  const tanda = iTanda >= 0 ? /^▶ adegan (\d+)\/(\d+)/.exec(seg[iTanda]) : null;
  const t2 =
    iStill >= 0 || iSb >= 0 || iRender >= 0 || iSetuju >= 0
      ? 100
      : tanda
        ? Math.min(95, Math.round((Number(tanda[1]) / Math.max(1, Number(tanda[2]))) * 95))
        : Math.min(95, Math.round((jalanDtk / Math.max(60, o.pk.ai.animasi)) * 100));
  // 3 cek preview (still)
  let t3 = 0;
  if (iStill >= 0) {
    const batas = iSb > iStill ? iSb : iRender > iStill ? iRender : seg.length;
    const sesudah = seg.slice(iStill, batas);
    if (sesudah.some((l) => /⏱ still selesai/.test(l)) || iSb > iStill || iRender > iStill) t3 = 100;
    else {
      const n = sesudah.filter((l) => /still frame \d+/.test(l)).length;
      const kedip = sesudah.some((l) => /cek kedip:/.test(l)) ? 10 : 0;
      t3 = Math.min(95, Math.round((n / Math.max(1, o.nAdegan)) * 85) + kedip);
    }
  } else if (iSb >= 0 || iRender >= 0 || iSetuju >= 0) t3 = 100;
  // putaran storyboard (pemilik 2026-12-22): "Putaran 3 dari 5: memperbaiki kedip di adegan sawah"
  const iPut = idx(/^▶ putaran storyboard \d+ dari \d+/);
  const put = iPut >= 0 ? /^▶ putaran storyboard (\d+) dari (\d+) · menggambar (\d+) dari \d+ adegan · (.+)$/.exec(seg[iPut]) : null;
  const iSisa = idx(/^✖ putaran storyboard \d+ dari \d+ selesai/);
  const sisaTeks = iSisa > iPut ? /sisa: (.+)$/.exec(seg[iSisa])?.[1] : null;
  const nGambar = put ? Number(put[3]) : o.nAdegan;
  const labelPutaran = !put
    ? null
    : idx(/^⛔ BATAS/) > iPut
      ? `${put[2]} putaran sudah dipakai, masih ada ${sisaTeks ?? "sisa masalah"} · menunggu keputusanmu…`
      : sisaTeks
        ? `Putaran ${put[1]} dari ${put[2]} selesai: memperbaiki ${sisaTeks}…`
        : `Putaran ${put[1]} dari ${put[2]}: ${put[4]}…`;
  // 4 storyboard (3 gambar/adegan)
  let t4 = 0;
  if (iSb >= 0) {
    const batas = iRender > iSb ? iRender : seg.length;
    const sesudah = seg.slice(iSb, batas);
    const gagalSb = sesudah.some((l) => /✖ storyboard punya|⛔ BATAS/.test(l));
    if ((!gagalSb && sesudah.some((l) => /✔ storyboard \d+ gambar|✔ storyboard bersih/.test(l))) || iRender > iSb || iSetuju > iSb) t4 = 100;
    else if (gagalSb) t4 = 90; // masih ada yang harus diperbaiki — jangan tampil "selesai"
    else {
      const n = sesudah.filter((l) => /still frame \d+/.test(l)).length;
      t4 = Math.min(95, Math.max(5, Math.round((n / Math.max(3, nGambar * 3)) * 90)));
    }
  } else if (iRender >= 0 || iSetuju >= 0) t4 = 100;
  // 5 render kandidat & 6 QA & publish (berjalan sesudah storyboard disetujui pemilik)
  let t5 = 0;
  let t6 = 0;
  if (jadi) {
    t5 = 100;
    t6 = 100;
  } else if (iRender >= 0) {
    const sesudah = seg.slice(iRender);
    const m = [...sesudah].reverse().map((l) => /render (\d+)% \(frame/.exec(l)).find(Boolean);
    const pemeriksa = sesudah.some((l) => /penjaga frame|pemeriksa kedip/.test(l));
    if (ditahanQa) {
      t5 = 100;
      t6 = 45;
    } else if (pemeriksa) {
      t5 = 100;
      t6 = 55;
    } else {
      t5 = m ? Math.min(99, Math.max(3, Number(m[1]))) : 3;
      t6 = 0;
    }
  } else if (iSetuju >= 0) {
    t5 = 2;
  }
  const persenTahap = [t1, t2, t3, t4, t5, t6];
  const nama = ["Transkripsi", "Adegan 3D", "Cek preview", "Storyboard", percobaanRender > 1 ? `Render #${percobaanRender}` : "Render kandidat", "QA & publish"];
  const label = [
    "Mencocokkan kata dengan suara…",
    "Claude membangun adegan 3D…",
    "Memeriksa gambar diam tiap adegan…",
    labelPutaran ?? "Menyusun storyboard (3 gambar per adegan)…",
    iRender < 0 && iSetuju < 0 ? "Storyboard selesai · menyiapkan ringkasan untuk persetujuanmu…" : percobaanRender > 1 ? `Merender ulang kandidat #${percobaanRender}…` : "Merender kandidat MP4…",
    ditahanQa ? "QA menemukan kedip · menunggu keputusanmu…" : "Menjalankan QA akhir & publish…",
  ];
  const bobot = [20, o.pk.ai.animasi, o.pk.still, o.pk.storyboard, Math.max(30, o.pk.render * 0.85), Math.max(20, o.pk.render * 0.15)];
  const aktif = persenTahap.findIndex((x) => x < 100);
  const total = bobot.reduce((a, b) => a + b, 0);
  const persen = Math.round((persenTahap.reduce((a, p, i) => a + (p / 100) * bobot[i], 0) / total) * 100);
  const sisa = persenTahap.reduce((a, p, i) => a + (1 - p / 100) * bobot[i], 0);
  return {
    tahap: persenTahap.map((p, i) => ({ nama: nama[i], persen: p, status: p >= 100 ? "selesai" : i === aktif ? "jalan" : "antre" })),
    aktif: aktif < 0 ? 5 : aktif,
    persen: Math.min(aktif < 0 ? 100 : 99, persen),
    label: aktif < 0 ? "Menyelesaikan catatan akhir…" : label[aktif],
    berjalanDtk: jalanDtk,
    sisaDtk: Math.max(0, sisa),
    percobaanRender,
    ditahanQa,
  };
};
