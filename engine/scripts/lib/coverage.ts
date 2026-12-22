/**
 * Pemeriksa "layar penuh": mendeteksi area latar kosong (langit polos, lantai polos, void) pada still.
 * Frame diperkecil ke 108×192 lalu dibagi grid 9×16 sel (tiap sel 120×120 px asli).
 * Sel dianggap kosong bila hampir tanpa detail lokal (lihat DETAIL_EMPTY). Yang dinilai adalah WILAYAH kosong
 * (sel kosong yang menyambung, ≥ MIN_BLANK_REGION sel): langit/lantai/void polos selalu membentuk wilayah besar,
 * sedangkan bidang polos objek pada close-up (baju, sofa) hanya sel-sel terpencar → tidak dihitung.
 *
 * Kalibrasi khusus Studio Geografi (`opts.geo = true`, keputusan pemilik 2026-12-20):
 * batas tepi peta, kutub, langit, dan ukuran globe ≥ 80 % sudah dijaga matematis oleh `PengawasGeo` (`sutradara.tsx`).
 * Agar tidak lagi bentrok dengan shader laut halus anti-kedip, pada mode `geo` permukaan laut/peta berwarna valid
 * (chroma ≥ 24 & luma ≥ 22) atau berdetail ≥ 1,15 dianggap terisi; hanya void gelap/abu polos/WebGL blank yang ditolak.
 */
import { execFileSync } from "node:child_process";

const W = 108;
const H = 192;
const COLS = 9;
const ROWS = 16;
const CW = W / COLS;
const CH = H / ROWS;

export type Coverage = {
  /** sel kosong yang termasuk wilayah kosong menyambung ≥ MIN_BLANK_REGION — ini yang dinilai */
  blankCells: number;
  /** wilayah kosong terbesar (sel) */
  largestBlank: number;
  /** semua sel tanpa detail, termasuk yang terpencar */
  emptyCells: number;
  totalCells: number;
  /** baris (0 = atas) → jumlah sel kosong */
  rows: number[];
  /** peta teks ROWS baris × COLS kolom: '#' terisi, '.' kosong */
  map: string[];
  /** nilai detail per sel (untuk kalibrasi) */
  detail: number[][];
};

/**
 * Detail = rata-rata |Laplacian| (high-pass) per sel. Gradien langit, vignette, dan lantai polos ≈ 0;
 * objek, tekstur rumput, dan tepi bangun ≫. Dikalibrasi pada render ainemo (lihat skill).
 */
export const DETAIL_EMPTY = 2.0;
/** ambang detail khusus peta/laut halus Geografi */
export const DETAIL_EMPTY_GEO = 1.15;
/** ukuran minimum wilayah kosong menyambung (8 arah) yang dihitung */
export const MIN_BLANK_REGION = 4;
export const MIN_BLANK_REGION_GEO = 6;
/** maksimal sel di wilayah kosong menyambung per gambar (dari 144) */
export const MAX_BLANK_CELLS = 8;
/**
 * MODE ANGKASA (Gelombang 0A, 2026-12-22): di templat Mesin Langit, langit hitam berbintang adalah isi adegan yang benar — bukan
 * latar kosong. Yang ditolak hanya frame yang nyaris seluruhnya hitam/mati (> 110 dari 144 sel = benda langitnya tidak tergambar).
 */
export const MAX_BLANK_CELLS_ANGKASA = 110;
/** gerhana-peta = peta datar penuh → tetap memakai aturan peta */
const TEMPLAT_ANGKASA = new Set(["planet-dekat", "deret-planet", "orbit-tatasurya", "zoom-kosmik", "gerhana-jalur", "gerhana-langit", "siang-malam", "musim-sumbu", "fase-bulan", "jejak-iss", "terbang-planet", "kawah-tumbukan", "lintasan-komet", "lintasan-wahana"]);
export const isTemplatAngkasa = (cinematic: string | null | undefined): boolean => TEMPLAT_ANGKASA.has(String(cinematic ?? "").replace(/^sinematik /, ""));
/** penampang bawah laut: dasar palung memang makin gelap → toleransi lebih besar, frame hitam tetap ditolak */
export const MAX_BLANK_CELLS_PENAMPANG = 24;
/** SATU sumber batas sel kosong per templat Geografi (storyboard, render, dan galeri memakainya) */
export const batasKosong = (cinematic: string | null | undefined, geo = true): number => {
  if (!geo) return MAX_BLANK_CELLS;
  if (isTemplatAngkasa(cinematic)) return MAX_BLANK_CELLS_ANGKASA;
  return /(^|\s)potongan-vertikal$/.test(String(cinematic ?? "")) ? MAX_BLANK_CELLS_PENAMPANG : MAX_BLANK_CELLS;
};

export const analyzeCoverage = (pngPath: string, opts: { geo?: boolean } = {}): Coverage => {
  const isGeo = !!opts.geo;
  const rgb = isGeo
    ? execFileSync("ffmpeg", ["-v", "error", "-i", pngPath, "-vf", `scale=${W}:${H}:flags=area`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], {
        maxBuffer: 1 << 23,
      })
    : null;
  const buf = isGeo
    ? (() => {
        if (!rgb || rgb.length < W * H * 3) throw new Error(`gagal membaca piksel ${pngPath}`);
        const g = new Uint8Array(W * H);
        for (let i = 0; i < W * H; i++) g[i] = Math.round(0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2]);
        return g;
      })()
    : execFileSync("ffmpeg", ["-v", "error", "-i", pngPath, "-vf", `scale=${W}:${H}:flags=area`, "-f", "rawvideo", "-pix_fmt", "gray", "-"], {
        maxBuffer: 1 << 22,
      });
  if (buf.length < W * H) throw new Error(`gagal membaca piksel ${pngPath}`);
  const px = (x: number, y: number) => buf[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  const rows = Array(ROWS).fill(0);
  const map: string[] = [];
  const detail: number[][] = [];
  let empty = 0;
  const detailThresh = isGeo ? DETAIL_EMPTY_GEO : DETAIL_EMPTY;
  const minRegion = isGeo ? MIN_BLANK_REGION_GEO : MIN_BLANK_REGION;
  for (let r = 0; r < ROWS; r++) {
    let line = "";
    const drow: number[] = [];
    for (let c = 0; c < COLS; c++) {
      let acc = 0;
      let chromaAcc = 0;
      let lumAcc = 0;
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let n = 0;
      for (let y = r * CH; y < (r + 1) * CH; y++)
        for (let x = c * CW; x < (c + 1) * CW; x++) {
          acc += Math.abs(4 * px(x, y) - px(x - 1, y) - px(x + 1, y) - px(x, y - 1) - px(x, y + 1));
          if (rgb) {
            const o = (y * W + x) * 3;
            const rr = rgb[o];
            const gg = rgb[o + 1];
            const bb = rgb[o + 2];
            chromaAcc += Math.max(rr, gg, bb) - Math.min(rr, gg, bb);
            lumAcc += buf[y * W + x];
            rAcc += rr;
            gAcc += gg;
            bAcc += bb;
          }
          n++;
        }
      const d = acc / n;
      drow.push(Math.round(d * 10) / 10);
      let isEmpty = d < detailThresh;
      if (isGeo && isEmpty) {
        const avgChroma = chromaAcc / n;
        const avgLum = lumAcc / n;
        // permukaan laut biru / siluet negara berwarna hidup bukan area kosong (void/frame rusak selalu gelap atau abu datar)
        if (avgChroma >= 24 && avgLum >= 22) isEmpty = false;
        // air laut dalam (adegan menyelam): biru jenuh walau gelap — langit malam jauh lebih pudar (kroma ± 25)
        if (avgChroma >= 48 && avgLum >= 12) isEmpty = false;
        // LAUT GELAP Look A (Gelombang 0A, 2026-12-22): teal tua bertekstur (R ≈ 0, G ≈ 0,3–0,85 × B, detail halus > 0,2). Bidang warna
        // rata (detail 0), void hitam, dan langit malam biru murni (G ≈ 0) TETAP dianggap kosong.
        const [mr, mg, mb] = [rAcc / n, gAcc / n, bAcc / n];
        if (isEmpty && d >= 0.2 && mb >= 18 && mr <= 0.25 * mb && mg >= 0.3 * mb && mg <= 0.85 * mb) isEmpty = false;
      }
      if (isEmpty) {
        empty++;
        rows[r]++;
      }
      line += isEmpty ? "." : "#";
    }
    map.push(line);
    detail.push(drow);
  }
  // wilayah kosong: komponen 8-arah dari sel '.'
  const seen = new Set<number>();
  let blank = 0;
  let largest = 0;
  const blankRows = Array(ROWS).fill(0);
  for (let i = 0; i < ROWS * COLS; i++) {
    if (seen.has(i) || map[Math.floor(i / COLS)][i % COLS] !== ".") continue;
    const comp: number[] = [];
    const stack = [i];
    seen.add(i);
    while (stack.length) {
      const k = stack.pop()!;
      comp.push(k);
      const r0 = Math.floor(k / COLS);
      const c0 = k % COLS;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          const j = r * COLS + c;
          if (r < 0 || r >= ROWS || c < 0 || c >= COLS || seen.has(j) || map[r][c] !== ".") continue;
          seen.add(j);
          stack.push(j);
        }
    }
    largest = Math.max(largest, comp.length);
    if (comp.length >= minRegion) {
      blank += comp.length;
      for (const k of comp) blankRows[Math.floor(k / COLS)]++;
    }
  }
  return { blankCells: blank, largestBlank: largest, emptyCells: empty, totalCells: ROWS * COLS, rows: blankRows, map, detail };
};

/** ringkasan satu baris tentang wilayah kosong; null bila tidak ada */
export const coverageProblem = (cv: Coverage): string | null => {
  if (cv.blankCells === 0) return null;
  const third = Math.round(cv.rows.length / 3);
  const top = cv.rows.slice(0, third).reduce((a, b) => a + b, 0);
  const mid = cv.rows.slice(third, cv.rows.length - third).reduce((a, b) => a + b, 0);
  const bottom = cv.rows.slice(cv.rows.length - third).reduce((a, b) => a + b, 0);
  const parts = [top ? `atas ${top}` : "", mid ? `tengah ${mid}` : "", bottom ? `bawah ${bottom}` : ""].filter(Boolean);
  return `${cv.blankCells}/${cv.totalCells} sel di wilayah kosong (${parts.join(", ")}; terbesar ${cv.largestBlank})`;
};
