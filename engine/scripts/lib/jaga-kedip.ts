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

/** Vektor gerak kasar integer ±3 px (tanpa diam) untuk mendeteksi gerak searah halus (riak air, panah, teks geser). */
const VEK_KASAR: [number, number][] = [];
for (let dy = -3; dy <= 3; dy++)
  for (let dx = -3; dx <= 3; dx++)
    if (dx !== 0 || dy !== 0) VEK_KASAR.push([dx, dy]);

/** Baca kecerahan piksel dengan interpolasi bilinear (mendukung kecepatan pecahan mis. 0,5 atau 1,5 px/frame). */
const sampleBilinear = (buf: Uint8Array, base: number, fx: number, fy: number): number => {
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const dx = fx - x0;
  const dy = fy - y0;
  const x1 = x0 + 1 < W ? x0 + 1 : x0;
  const y1 = y0 + 1 < H ? y0 + 1 : y0;
  const top = buf[base + y0 * W + x0] * (1 - dx) + buf[base + y0 * W + x1] * dx;
  const bot = buf[base + y1 * W + x0] * (1 - dx) + buf[base + y1 * W + x1] * dx;
  return top * (1 - dy) + bot * dy;
};

/** Jarak Birchfield-Tomasi: jarak `vc` ke rentang [min, max] 4 piksel sudut sekitar (fx, fy) — tahan fase sub-piksel garis tipis. */
const jarakSubPiksel = (buf: Uint8Array, base: number, fx: number, fy: number, vc: number): number => {
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = x0 + 1 < W ? x0 + 1 : x0;
  const y1 = y0 + 1 < H ? y0 + 1 : y0;
  const a = buf[base + y0 * W + x0];
  const b = buf[base + y0 * W + x1];
  const c = buf[base + y1 * W + x0];
  const d = buf[base + y1 * W + x1];
  const lo = Math.min(a, b, c, d);
  const hi = Math.max(a, b, c, d);
  return vc < lo ? lo - vc : vc > hi ? vc - hi : 0;
};

/** Rata-rata selisih patch (2R+1)×(2R+1) antara frame i dan frame i-1 / i+1 yang digeser (vx, vy). */
const patchErrSub = (buf: Uint8Array, p: number, c: number, q: number, cx: number, cy: number, R: number, vx: number, vy: number): number => {
  let e = 0;
  let cnt = 0;
  for (let oy = -R; oy <= R; oy++) {
    const yy = cy + oy;
    const py = yy - vy;
    const ny = yy + vy;
    if (yy < 0 || yy >= H || py < 0 || py > H - 1 || ny < 0 || ny > H - 1) continue;
    for (let ox = -R; ox <= R; ox++) {
      const xx = cx + ox;
      const px = xx - vx;
      const nx = xx + vx;
      if (xx < 0 || xx >= W || px < 0 || px > W - 1 || nx < 0 || nx > W - 1) continue;
      const vc = buf[c + yy * W + xx];
      e += Math.abs(vc - sampleBilinear(buf, p, px, py)) + Math.abs(vc - sampleBilinear(buf, q, nx, ny));
      cnt++;
    }
  }
  return cnt >= 9 ? e / (2 * cnt) : 999;
};

/**
 * PEREDAM FALSE POSITIVE GERAK SEARAH HALUS (keputusan pemilik 2026-12-19):
 * hanya dijalankan pada sel yang lolos ambang awal (overhead sangat kecil). Mencari vektor geser searah (vx, vy)
 * sub-piksel di sekitar pusat massa piksel pemicu. Syarat asimetri keras: arah maju (+v) wajib jauh lebih cocok
 * daripada diam (0,0) MAUPUN arah balik (-v) — sehingga kedip asli (z-fighting diam/bergerak, shadow acne bergaris)
 * yang simetris/berlawanan TIDAK PERNAH diredam.
 */
const hitungKedipAsliDiSel = (buf: Uint8Array, p: number, c: number, q: number, x0: number, y0: number): number => {
  const pts: [number, number][] = [];
  for (let y = y0; y < y0 + CH; y++) {
    for (let x = x0; x < x0 + CW; x++) {
      const k = y * W + x;
      const vp = buf[p + k];
      const vc = buf[c + k];
      const vq = buf[q + k];
      if (Math.abs(vp - vq) <= SAMA && Math.min(Math.abs(vc - vp), Math.abs(vc - vq)) > BEDA) pts.push([x, y]);
    }
  }
  if (!pts.length) return 0;
  let sx = 0;
  let sy = 0;
  for (const [x, y] of pts) {
    sx += x;
    sy += y;
  }
  const mx = Math.round(sx / pts.length);
  const my = Math.round(sy / pts.length);
  const R = 3;
  const m0 = patchErrSub(buf, p, c, q, mx, my, R, 0, 0);
  let bestVx = 0;
  let bestVy = 0;
  let bestErr = m0;
  for (const [dx, dy] of VEK_KASAR) {
    const e = patchErrSub(buf, p, c, q, mx, my, R, dx, dy);
    if (e < bestErr) {
      bestErr = e;
      bestVx = dx;
      bestVy = dy;
    }
  }
  const candBase: [number, number][] = bestVx === 0 && bestVy === 0 ? [[0, 0]] : [[bestVx, bestVy], [0, 0]];
  for (const [bx, by] of candBase) {
    for (const dy of [-0.5, 0, 0.5]) {
      for (const dx of [-0.5, 0, 0.5]) {
        const vx = bx + dx;
        const vy = by + dy;
        if (vx === 0 && vy === 0) continue;
        const e = patchErrSub(buf, p, c, q, mx, my, R, vx, vy);
        if (e < bestErr) {
          bestErr = e;
          bestVx = vx;
          bestVy = vy;
        }
      }
    }
  }
  if (bestVx === 0 && bestVy === 0) return pts.length;
  const oppErr = patchErrSub(buf, p, c, q, mx, my, R, -bestVx, -bestVy);
  if (!(bestErr < m0 * 0.65 && bestErr < oppErr * 0.65)) return pts.length;
  let asli = 0;
  for (const [x, y] of pts) {
    const px = x - bestVx;
    const py = y - bestVy;
    const nx = x + bestVx;
    const ny = y + bestVy;
    if (px < 0 || px > W - 1 || py < 0 || py > H - 1 || nx < 0 || nx > W - 1 || ny < 0 || ny > H - 1) continue;
    const vc = buf[c + y * W + x];
    if (Math.max(jarakSubPiksel(buf, p, px, py, vc), jarakSubPiksel(buf, q, nx, ny, vc)) > BEDA) asli++;
  }
  return asli;
};

/** Inti pemindai kedip pada buffer abu-abu mentah 135×240 (dipakai `cariKedip` & uji otomatis tanpa perlu ffmpeg). */
export const cariKedipBuf = (buf: Uint8Array, fps: number, kecuali: [number, number][] = [], footage: [number, number][] = []): Kedip[] => {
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
      for (let s = 0; s < f.length; s++) {
        if (hit[s] / per <= SEL || (adaFootage[i] && selFootage(s))) continue;
        // verifikasi gerak searah halus (riak air, panah, teks geser) agar tidak salah dianggap kedip
        const asli = hitungKedipAsliDiSel(buf, p, c, q, (s % KOLOM) * CW, Math.floor(s / KOLOM) * CH);
        f[s] = asli / per > SEL ? 1 : 0;
      }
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

/** `kecuali` = rentang frame [a, b] yang tidak diperiksa (transisi adegan); `footage` = rentang adegan berklip video */
export const cariKedip = (mp4: string, fps: number, kecuali: [number, number][] = [], footage: [number, number][] = []): Kedip[] => {
  const buf = execFileSync("ffmpeg", ["-v", "error", "-i", mp4, "-vf", `scale=${W}:${H}:flags=area,format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1 << 30 });
  return cariKedipBuf(buf, fps, kecuali, footage);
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
