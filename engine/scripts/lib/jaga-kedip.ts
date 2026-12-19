/**
 * PEMERIKSA KEDIP (permintaan pemilik 2026-12-18): setelah render, video dipindai mencari bagian yang BERKEDIP —
 * piksel yang di satu frame berbeda dari frame sebelum DAN sesudahnya, padahal frame sebelum & sesudahnya sama
 * (ciri z-fighting 3D, bayangan bergaris, tekstur bergetar). Animasi yang wajar TIDAK ikut tertangkap: huruf subtitle yang
 * muncul, tulisan tangan, gerak kamera, dan transisi (jendela transisi dikecualikan) mengubah piksel secara menetap,
 * bukan bolak-balik.
 * Layar dibagi 9×16 sel; satu sel dihitung berkedip bila > 4 % pikselnya berkedip di sebuah frame, dan dilaporkan bila
 * itu terjadi ≥ 5 kali dalam 1 detik. Dikalibrasi pada render uji-explainer 2026-12-18 (video berkedip → tertangkap
 * hampir di seluruh durasi; video yang sudah diperbaiki → 0 temuan).
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const W = 135;
const H = 240;
const KOLOM = 9;
const BARIS = 16;
const CW = W / KOLOM;
const CH = H / BARIS;
const BEDA = 14; // selisih kecerahan yang dihitung kedip
const SAMA = 8; // frame sebelum & sesudah dianggap sama
const SEL = 0.04; // porsi piksel berkedip dalam satu sel
const MIN = 5; // kali dalam jendela 1 detik

export type Kedip = { mulaiDtk: number; selesaiDtk: number; posisi: string[]; puncak: number };

const namaPosisi = (r: number, c: number) => `${r < 5 ? "atas" : r < 11 ? "tengah" : "bawah"}-${c < 3 ? "kiri" : c < 6 ? "tengah" : "kanan"}`;

/**
 * Area bingkai foto/klip NYATA (studio 3D Explainer Documentary): rekaman asli bergerak & berbintik kompresi — bukan kedip
 * 3D. Selama adegan berklip video, sel di area bingkai (kolom 1–8, baris 1–11 ≈ x 120–1080, y 120–1440 px) tidak diperiksa;
 * meja 3D di sekelilingnya tetap diperiksa. (Kalibrasi ulang 2026-12-19 pada render kemiskinan-di-indonesia: 5 temuan palsu
 * di klip YouTube → 0.)
 */
const selFootage = (k: number) => {
  const r = Math.floor(k / KOLOM);
  const c = k % KOLOM;
  return r >= 1 && r <= 11 && c >= 1 && c <= 8;
};

/** `kecuali` = rentang frame [a, b] yang tidak diperiksa (transisi adegan); `footage` = rentang adegan berklip video */
export const cariKedip = (mp4: string, fps: number, kecuali: [number, number][] = [], footage: [number, number][] = []): Kedip[] => {
  const buf = execFileSync("ffmpeg", ["-v", "error", "-i", mp4, "-vf", `scale=${W}:${H}:flags=area,format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1 << 30 });
  const N = W * H;
  const n = Math.floor(buf.length / N);
  const dilewati = new Uint8Array(n);
  for (const [a, b] of kecuali) for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i++) dilewati[i] = 1;
  const adaFootage = new Uint8Array(n);
  for (const [a, b] of footage) for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i++) adaFootage[i] = 1;
  // flag[i][sel] = sel berkedip di frame i
  const flag: Uint8Array[] = [];
  const hit = new Float32Array(KOLOM * BARIS);
  const per = CW * CH;
  for (let i = 1; i < n - 1; i++) {
    const f = new Uint8Array(KOLOM * BARIS);
    if (!dilewati[i]) {
      hit.fill(0);
      const p = (i - 1) * N;
      const c = i * N;
      const q = (i + 1) * N;
      for (let y = 0; y < H; y++) {
        const r = Math.floor(y / CH) * KOLOM;
        for (let x = 0; x < W; x++) {
          const k = y * W + x;
          const vp = buf[p + k];
          const vc = buf[c + k];
          const vq = buf[q + k];
          if (Math.abs(vp - vq) <= SAMA && Math.min(Math.abs(vc - vp), Math.abs(vc - vq)) > BEDA) hit[r + Math.floor(x / CW)]++;
        }
      }
      for (let s = 0; s < f.length; s++) f[s] = hit[s] / per > SEL && !(adaFootage[i] && selFootage(s)) ? 1 : 0;
    }
    flag.push(f);
  }
  // jendela 1 detik bergeser ½ detik; jendela yang bersambung digabung jadi satu temuan
  const temuan: Kedip[] = [];
  const langkah = Math.round(fps / 2);
  for (let s = 0; s < flag.length; s += langkah) {
    const jumlah = new Uint16Array(KOLOM * BARIS);
    for (let i = s; i < Math.min(flag.length, s + fps); i++) for (let k = 0; k < jumlah.length; k++) jumlah[k] += flag[i][k];
    const sel: number[] = [];
    let puncak = 0;
    jumlah.forEach((v, k) => {
      if (v >= MIN) sel.push(k);
      puncak = Math.max(puncak, v);
    });
    if (!sel.length) continue;
    const mulai = (s + 1) / fps;
    const selesai = Math.min(n, s + 1 + fps) / fps;
    const posisi = [...new Set(sel.map((k) => namaPosisi(Math.floor(k / KOLOM), k % KOLOM)))];
    const akhir = temuan[temuan.length - 1];
    if (akhir && mulai <= akhir.selesaiDtk + 0.01) {
      akhir.selesaiDtk = selesai;
      akhir.posisi = [...new Set([...akhir.posisi, ...posisi])];
      akhir.puncak = Math.max(akhir.puncak, puncak);
    } else temuan.push({ mulaiDtk: mulai, selesaiDtk: selesai, posisi, puncak });
  }
  return temuan;
};

const dtk = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/** jalankan pemeriksa, tulis laporan JSON, cetak ✖ per temuan; kembalikan jumlah temuan */
export const periksaKedip = (mp4: string, fps: number, kecuali: [number, number][], laporan: string, log: (s: string) => void, footage: [number, number][] = []) => {
  log("• pemeriksa kedip: memindai bagian yang berkedip…");
  const t = cariKedip(mp4, fps, kecuali, footage);
  writeFileSync(laporan, JSON.stringify({ at: new Date().toISOString(), video: mp4, jumlah: t.length, temuan: t }, null, 2), "utf8");
  if (!t.length) {
    log("✔ pemeriksa kedip: tidak ada bagian yang berkedip");
    return 0;
  }
  for (const k of t.slice(0, 20)) log(`✖ [QA] kedip di ${dtk(k.mulaiDtk)}–${dtk(k.selesaiDtk)} · posisi ${k.posisi.slice(0, 4).join(", ")}${k.posisi.length > 4 ? ", …" : ""}`);
  if (t.length > 20) log(`  … dan ${t.length - 20} lagi (lihat ${laporan})`);
  log(`✖ pemeriksa kedip: ${t.length} bagian berkedip — perbaiki sebelum video final (laporan: ${laporan})`);
  return t.length;
};

/**
 * KEDIP DARI 3 GAMBAR DIAM BERURUTAN (ide di-ACC pemilik 2026-12-19): dipakai `still` — tiap adegan dirender 3 frame
 * berurutan (f, f+1, f+2), lalu dihitung sel yang bolak-balik dengan aturan yang sama seperti pemindai video. Kedip
 * ketahuan dalam ±1 menit sebelum render penuh. Dilaporkan bila ≥ 2 sel berkedip (satu sel bisa kebetulan).
 */
const abuDariPng = (f: string) => execFileSync("ffmpeg", ["-v", "error", "-i", f, "-vf", `scale=${W}:${H},format=gray`, "-f", "rawvideo", "-"], { maxBuffer: W * H * 4 });
export const kedipDariGambar = (a: string, b: string, c: string): string[] => {
  const [A, B, C] = [abuDariPng(a), abuDariPng(b), abuDariPng(c)];
  const hit = new Array<number>(KOLOM * BARIS).fill(0);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (Math.abs(B[i] - A[i]) > BEDA && Math.abs(C[i] - A[i]) < SAMA) hit[Math.min(BARIS - 1, Math.floor(y / CH)) * KOLOM + Math.min(KOLOM - 1, Math.floor(x / CW))]++;
    }
  const sel = hit.map((n, k) => ({ k, kedip: n / (CW * CH) > SEL })).filter((x) => x.kedip);
  if (sel.length < 2) return [];
  return [...new Set(sel.map(({ k }) => namaPosisi(Math.floor(k / KOLOM), k % KOLOM)))];
};
