/**
 * ATURAN KEBERSIHAN FOLDER (keputusan pemilik 2026-12-18, permanen) — perintah:  npm run ainemo -- bersih [--hapus] [--json]
 *
 * Tujuan: folder REMOTION tidak menumpuk sampah uji coba. Pemindai ini HANYA melihat "zona uji" yang sudah ditetapkan
 * (lihat CLAUDE.md → "Kebersihan folder"); folder lain (node_modules, .bundle, .cache, galeri-geo, kit/dist, kit/rilis-repo,
 * kit/keys, pustaka, referensi-geo, output/<tanggal>, proyek aktif, .secrets.json) TIDAK PERNAH disentuh.
 *
 *   A. selalu sampah (umur berapa pun): file sementara `.tmp-*`, `*.tmp`, `*.tmp.js` (di luar ui/ yang sedang dipakai), arsip
 *      kerja `*.tgz` di engine/, docs/, Claude outputs/; salinan staging engine/public/projects/<slug> yang proyeknya sudah tidak ada.
 *   B. artefak uji berumur > UMUR_JAM (24 jam): isi output/uji/, output/<tanggal>/uji-*, docs/tinjau-*, projects/uji-<…>/build.
 *      KECUALI file/folder yang dirujuk sebagai bukti ACC di CLAUDE.md, KEPUTUSAN.md, styles/**\/STYLE.md, atau
 *      .claude/skills/ainemo/references/*.md (nama atau path-nya tertulis di sana).
 *   C. cadangan docs/cadangan-YYYY-MM-DD: hanya 3 terbaru yang disimpan.
 *
 * Tanpa --hapus hanya melaporkan (aman). --hapus dijalankan hanya setelah pemilik setuju.
 */
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";
import { ENGINE, OUTPUT, PROJECTS, PUBLIC, ROOT } from "./paths.ts";

export const UMUR_JAM = 24;
export const SIMPAN_CADANGAN = 3;

/** file sementara / arsip kerja — juga dipakai build-kit & rilis (tidak boleh ikut edisi jual) */
export const NAMA_SAMPAH = /^\.tmp-|\.tmp$|\.tmp\.js$|\.tgz$/i;

/**
 * Penjaga rilis: path relatif (pakai "/") di dalam paket jual yang TIDAK boleh ada. null = boleh.
 */
export const sampahRilis = (rel: string): string | null => {
  const r = rel.split(sep).join("/");
  const n = r.split("/").pop() ?? "";
  if (NAMA_SAMPAH.test(n)) return "file sementara / arsip kerja";
  if (/^docs\/tinjau-/.test(r)) return "arsip tinjau/uji pribadi";
  if (/^output\/uji(\/|$)/.test(r)) return "klip uji pribadi";
  if (/^projects\/(?!BACA\.txt$)./.test(r)) return "proyek pribadi";
  if (/^output\/(?!BACA\.txt$)./.test(r)) return "video pribadi";
  if (/^engine\/public\/projects\/./.test(r)) return "staging proyek pribadi";
  return null;
};

export type Sampah = { path: string; mb: number; umurJam: number; alasan: string };

const rel = (p: string) => relative(ROOT, p).split(sep).join("/");
const ada = (p: string) => existsSync(p);

/** ukuran (byte) & mtime terbaru, rekursif */
const ukur = (p: string): { b: number; m: number } => {
  const st = statSync(p);
  if (!st.isDirectory()) return { b: st.size, m: st.mtimeMs };
  let b = 0;
  let m = st.mtimeMs;
  for (const n of readdirSync(p)) {
    const u = ukur(join(p, n));
    b += u.b;
    m = Math.max(m, u.m);
  }
  return { b, m };
};

/** teks semua dokumen aturan (untuk mengenali file bukti ACC yang dirujuk) */
const teksRujukan = () => {
  const f: string[] = [join(ROOT, "CLAUDE.md"), join(ROOT, "KEPUTUSAN.md")];
  const st = join(ROOT, "styles");
  if (ada(st)) for (const d of readdirSync(st)) f.push(join(st, d, "STYLE.md"));
  const ref = join(ROOT, ".claude", "skills", "ainemo", "references");
  if (ada(ref)) for (const n of readdirSync(ref)) if (n.endsWith(".md")) f.push(join(ref, n));
  return f.filter(ada).map((x) => readFileSync(x, "utf8")).join("\n");
};

export const pindaiSampah = (): Sampah[] => {
  const now = Date.now();
  const teks = teksRujukan();
  const dirujuk = (p: string) => teks.includes(rel(p)) || teks.includes(basename(p));
  const out: Sampah[] = [];
  const tambah = (p: string, alasan: string, syaratUmur: boolean) => {
    if (!ada(p)) return;
    const u = ukur(p);
    const umurJam = (now - u.m) / 3.6e6;
    if (syaratUmur && umurJam < UMUR_JAM) return;
    out.push({ path: rel(p), mb: +(u.b / 1e6).toFixed(2), umurJam: Math.round(umurJam), alasan });
  };

  // A. file sementara & arsip kerja (tidak rekursif ke node_modules/.bundle/.cache)
  const DILINDUNGI = new Set(["node_modules", ".bundle", ".cache", ".git", "pustaka", "galeri-geo", "referensi-geo"]);
  const sapu = (dir: string, dalam: number) => {
    if (!ada(dir) || dalam < 0) return;
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      const st = statSync(p);
      if (st.isDirectory()) {
        if (!DILINDUNGI.has(n)) sapu(p, dalam - 1);
      } else if (NAMA_SAMPAH.test(n)) {
        // ui/*.tmp.js boleh ada sementara studio berjalan — hanya bila > 24 jam
        tambah(p, "file sementara / arsip kerja", /\.tmp\.js$/i.test(n));
      }
    }
  };
  sapu(ENGINE, 2); // root engine, src/, scripts/, ui/, public/ (dangkal)
  sapu(join(ROOT, "docs"), 2);
  sapu(join(ROOT, "Claude outputs"), 2);
  for (const n of readdirSync(ROOT)) if (NAMA_SAMPAH.test(n)) tambah(join(ROOT, n), "file sementara / arsip kerja", false);

  // A. staging yatim
  const stg = join(PUBLIC, "projects");
  if (ada(stg)) for (const s of readdirSync(stg)) if (!ada(join(PROJECTS, s))) tambah(join(stg, s), "staging proyek yang sudah dihapus", false);

  // B. artefak uji > 24 jam (kecuali bukti yang dirujuk)
  const uji = join(OUTPUT, "uji");
  if (ada(uji)) for (const n of readdirSync(uji)) if (!dirujuk(join(uji, n))) tambah(join(uji, n), "klip uji", true);
  // hasil render proyek uji di folder tanggal (output/<tanggal>/uji-<…>) juga artefak uji (pemilik 2026-12-19)
  if (ada(OUTPUT))
    for (const t of readdirSync(OUTPUT).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)))
      for (const n of readdirSync(join(OUTPUT, t)).filter((x) => x.startsWith("uji-"))) if (!dirujuk(join(OUTPUT, t, n))) tambah(join(OUTPUT, t, n), "video uji", true);
  const docs = join(ROOT, "docs");
  if (ada(docs))
    for (const n of readdirSync(docs).filter((x) => x.startsWith("tinjau-"))) {
      const p = join(docs, n);
      if (statSync(p).isDirectory()) {
        // nama folder yang dirujuk TIDAK melindungi seluruh isinya; yang dilindungi hanya file yang dirujuk namanya
        // folder tinjau: isinya yang tidak dirujuk dihapus satu per satu; folder dibiarkan bila masih ada bukti
        const isi = readdirSync(p);
        if (isi.some((x) => dirujuk(join(p, x)))) {
          for (const x of isi) if (!dirujuk(join(p, x))) tambah(join(p, x), "tangkapan/klip tinjau", true);
        } else tambah(p, "folder tinjau", true);
      } else if (!dirujuk(p)) tambah(p, "tangkapan/klip tinjau", true);
    }
  if (ada(PROJECTS)) for (const s of readdirSync(PROJECTS).filter((x) => x.startsWith("uji-"))) tambah(join(PROJECTS, s, "build"), "build proyek uji", true);

  // C. cadangan lama
  if (ada(docs)) {
    const cad = readdirSync(docs).filter((x) => /^cadangan-\d{4}-\d{2}-\d{2}$/.test(x)).sort().reverse();
    for (const n of cad.slice(SIMPAN_CADANGAN)) tambah(join(docs, n), `cadangan lama (disimpan ${SIMPAN_CADANGAN} terbaru)`, false);
  }
  return out;
};

export const hapusSampah = (daftar: Sampah[]) => {
  for (const s of daftar) {
    const p = join(ROOT, ...s.path.split("/"));
    if (!p.startsWith(ROOT + sep)) throw new Error(`menolak menghapus di luar folder proyek: ${p}`);
    rmSync(p, { recursive: true, force: true });
  }
};
