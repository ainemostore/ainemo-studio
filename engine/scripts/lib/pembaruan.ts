/**
 * Pembaruan aplikasi untuk EDISI JUAL (audit langkah 4, 2026-12-15) — hanya memakai Node + git, tanpa node_modules,
 * supaya tetap jalan walau pembeli sudah mengubah bagian lain aplikasi.
 *
 * Aturan inti (disetujui pemilik): FILE YANG DIUBAH PEMBELI TIDAK PERNAH DISENTUH UPDATE.
 *   - Setiap rilis membawa `ainemo-rilis.json`: versi, catatan, dan sidik (sha256) setiap file milik aplikasi.
 *   - Saat memasang versi baru, setiap file dibandingkan dengan sidik versi yang terpasang:
 *       masih asli            → diganti versi baru
 *       sudah diubah/dihapus  → dibiarkan; versi baru ditaruh di `pembaruan-tertunda/<versi>/<path>` untuk dibandingkan
 *   - Wilayah milik pembeli (proyek, video, brand, adegan pribadi, pengaturan, lisensi, token) tidak pernah masuk
 *     daftar sidik, jadi tidak pernah tersentuh sama sekali.
 *   - Update tidak pernah otomatis: pembeli menekan "Cek" lalu "Pasang" sendiri, dan bisa mematikan tawaran update.
 *   - "Kembalikan ke versi asli": file yang dirusak pembeli bisa dipulihkan dari git (salinan pembeli dicadangkan dulu).
 * Git hanya dipakai untuk MENGAMBIL versi baru dari gudang rilis (origin); tidak pernah merge/pull ke file pembeli.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { DIR_PAKET, paketGaya } from "./paket-gaya.ts";
import { studioDariPathPaket } from "../../src/scene/studios.ts";

export type Rilis = { produk: string; versi: string; tanggal: string; catatan: string[]; file: Record<string, string> };
export type State = { terpasang?: string; off?: boolean; cek?: { at: string; versi: string | null; ada: boolean; catatan: string[]; galat?: string } };
export type Ubahan = { path: string; jenis: "diubah" | "dihapus" };

export const MANIFEST = "ainemo-rilis.json";
const STATE = ".ainemo-pembaruan.json";
export const TERTUNDA = "pembaruan-tertunda";
export const CADANGAN = "cadangan-pembaruan";

/** wilayah milik pembeli: tidak pernah masuk daftar sidik, tidak pernah ditimpa/dihapus update */
export const WILAYAH_PEMBELI = [
  ".git/",
  "projects/",
  "output/",
  "brand/",
  "config.json",
  "license.key",
  "engine/.secrets.json",
  "engine/.mesin.json",
  "install-log.txt",
  "engine/src/cinematic/pribadi/",
  "engine/public/projects/",
  "engine/public/brand/",
  "engine/public/pustaka/musik/", // lagu pustaka dipasang pembeli per mood (paket musik), tidak ada di gudang rilis
  "aset-saya/", // aset audio milik pembeli + favorit/ubahan mood pustaka
  "engine/node_modules/",
  "node_modules/",
  "engine/.bundle/",
  `${TERTUNDA}/`,
  `${CADANGAN}/`,
  `${DIR_PAKET}/`, // penanda paket gaya terpasang (milik pembeli; isi paket sendiri tetap file aplikasi)
  STATE,
  MANIFEST,
];
export const milikPembeli = (rel: string) => WILAYAH_PEMBELI.some((w) => (w.endsWith("/") ? rel.startsWith(w) : rel === w)) || rel.endsWith(".log");

const TEKS = /\.(md|txt|ts|tsx|js|mjs|cjs|json|css|html|cmd|ps1|vbs|ya?ml|gltf|csv|svg)$/i;
/** sidik isi file; file teks dinormalkan CRLF→LF agar perbedaan akhir baris Windows tidak dianggap "diubah" */
export const sidik = (buf: Buffer, rel: string) => {
  const b = TEKS.test(rel) ? Buffer.from(buf.toString("latin1").replace(/\r\n/g, "\n"), "latin1") : buf;
  return createHash("sha256").update(b).digest("hex");
};

/** daftar sidik semua file aplikasi di folder `dir` (dipakai build rilis) */
export const buatDaftarSidik = (dir: string) => {
  const out: Record<string, string> = {};
  const walk = (d: string) => {
    for (const n of readdirSync(d).sort()) {
      const f = join(d, n);
      const rel = relative(dir, f).split(sep).join("/");
      const st = statSync(f);
      if (st.isDirectory()) {
        if (!milikPembeli(`${rel}/`)) walk(f);
      } else if (!milikPembeli(rel)) out[rel] = sidik(readFileSync(f), rel);
    }
  };
  walk(dir);
  return out;
};

export const versiLebihBaru = (a: string, b: string) => {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
};

export const pembaruan = (ROOT: string) => {
  const git = (args: string[], buffer = false) => {
    const r = spawnSync("git", ["-C", ROOT, "-c", "core.autocrlf=false", ...args], { encoding: buffer ? "buffer" : "utf8", maxBuffer: 1 << 30, windowsHide: true });
    return { ok: r.status === 0, out: r.stdout as unknown as string | Buffer, err: String(r.stderr ?? "").trim() || (r.error?.message ?? "") };
  };
  const readState = (): State => {
    try {
      return JSON.parse(readFileSync(join(ROOT, STATE), "utf8")) as State;
    } catch {
      return {};
    }
  };
  const writeState = (s: State) => writeFileSync(join(ROOT, STATE), JSON.stringify(s, null, 2));
  const lokal = (): Rilis | null => {
    try {
      return JSON.parse(readFileSync(join(ROOT, MANIFEST), "utf8")) as Rilis;
    } catch {
      return null;
    }
  };
  const adaGit = () => existsSync(join(ROOT, ".git")) && git(["rev-parse", "HEAD"]).ok;
  const sumber = () => {
    const r = git(["remote", "get-url", "origin"]);
    return r.ok ? String(r.out).trim() || null : null;
  };
  const terpasang = () => readState().terpasang ?? (adaGit() ? String(git(["rev-parse", "HEAD"]).out).trim() : null);
  // paket gaya (2026-12-17): file milik paket yang belum dipasang pembeli tidak ditambahkan & tidak dilaporkan "dihapus"
  const pg = paketGaya(ROOT);

  /** file aplikasi yang sudah diubah / dihapus pembeli (dibanding sidik versi terpasang) */
  const ubahan = (): Ubahan[] => {
    const m = lokal();
    if (!m) return [];
    const out: Ubahan[] = [];
    for (const [rel, h] of Object.entries(m.file)) {
      if (pg.lewati(rel)) continue;
      const f = join(ROOT, rel);
      if (!existsSync(f)) out.push({ path: rel, jenis: "dihapus" });
      else if (sidik(readFileSync(f), rel) !== h) out.push({ path: rel, jenis: "diubah" });
    }
    return out;
  };

  const status = () => {
    const m = lokal();
    const st = readState();
    const tertundaDir = join(ROOT, TERTUNDA);
    return {
      versi: m?.versi ?? null,
      git: adaGit(),
      sumber: sumber(),
      off: !!st.off,
      cek: st.cek ?? null,
      ubahan: ubahan(),
      tertunda: existsSync(tertundaDir) ? readdirSync(tertundaDir) : [],
    };
  };

  const ambil = () => {
    if (!adaGit()) throw new Error("folder ini bukan folder git (dipasang dari ZIP tanpa .git), jadi pembaruan otomatis tidak tersedia");
    if (!sumber()) throw new Error("sumber pembaruan (origin) belum diatur di folder ini");
    const f = git(["fetch", "--depth=1", "-q", "origin", "main"]);
    if (!f.ok) throw new Error(`gagal mengambil pembaruan (cek koneksi internet): ${f.err.split("\n")[0]}`);
    const commit = String(git(["rev-parse", "FETCH_HEAD"]).out).trim();
    const raw = git(["show", `${commit}:${MANIFEST}`]);
    if (!raw.ok) throw new Error("gudang rilis tidak berisi ainemo-rilis.json");
    return { commit, rilis: JSON.parse(String(raw.out)) as Rilis };
  };

  const cek = () => {
    const st = readState();
    try {
      const { rilis } = ambil();
      const now = lokal()?.versi ?? "0.0.0";
      st.cek = { at: new Date().toISOString(), versi: rilis.versi, ada: versiLebihBaru(rilis.versi, now), catatan: rilis.catatan ?? [] };
    } catch (e) {
      st.cek = { at: new Date().toISOString(), versi: null, ada: false, catatan: [], galat: (e as Error).message };
    }
    writeState(st);
    return st.cek;
  };

  /** pasang versi terbaru dengan aturan per file. `log` dipakai untuk laporan baris per baris. */
  const pasang = (log: (s: string) => void) => {
    const { commit, rilis } = ambil();
    const lama = lokal();
    const now = lama?.versi ?? "0.0.0";
    if (!versiLebihBaru(rilis.versi, now)) {
      log(`✔ sudah versi terbaru (${now})`);
      return { diganti: 0, tertunda: [] as string[], dihapus: 0, npm: false };
    }
    log(`• memasang ${rilis.produk} ${rilis.versi} (terpasang: ${now})`);
    const old = lama?.file ?? {};
    const neu = rilis.file;
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const backupDir = join(ROOT, CADANGAN, `sebelum-${rilis.versi}-${stamp}`);
    const blob = (rel: string) => {
      const r = git(["show", `${commit}:${rel}`], true);
      if (!r.ok) throw new Error(`file ${rel} tidak ada di rilis ${rilis.versi}`);
      return r.out as Buffer;
    };
    type Op = { rel: string; aksi: "ganti" | "tambah" | "hapus" | "tertunda" };
    const ops: Op[] = [];
    for (const rel of new Set([...Object.keys(old), ...Object.keys(neu)])) {
      if (milikPembeli(rel) || pg.lewati(rel)) continue;
      const o = old[rel];
      const n = neu[rel];
      const f = join(ROOT, rel);
      const cur = existsSync(f) ? sidik(readFileSync(f), rel) : null;
      if (n && !o) {
        if (cur === null) ops.push({ rel, aksi: "tambah" });
        else if (cur !== n) ops.push({ rel, aksi: "tertunda" });
      } else if (n && o) {
        if (n === o || cur === n) continue;
        ops.push({ rel, aksi: cur === o ? "ganti" : "tertunda" });
      } else if (!n && o && cur === o) ops.push({ rel, aksi: "hapus" });
    }
    // ZIP inti (2026-12-17) = klon sebagian git (isi file diambil saat dibutuhkan): ambil semua isi yang perlu SEKALIGUS,
    // bukan satu per satu saat `git show`. Gagal di sini tidak masalah — `git show` tetap mengambilnya satu per satu.
    if (String(git(["config", "--get", "remote.origin.promisor"]).out).trim() === "true") {
      const perlu = [...new Set(ops.filter((o) => o.aksi !== "hapus").map((o) => o.rel)), MANIFEST];
      const oid: string[] = [];
      for (let i = 0; i < perlu.length; i += 100) {
        const r = git(["ls-tree", "-r", commit, "--", ...perlu.slice(i, i + 100)]);
        for (const l of String(r.out).split("\n")) {
          const m = /^\d+ blob ([0-9a-f]{40,64})\t/.exec(l);
          if (m) oid.push(m[1]);
        }
      }
      if (oid.length) log(`• mengambil ${oid.length} file dari gudang rilis…`);
      for (let i = 0; i < oid.length; i += 200) git(["fetch", "-q", "--no-tags", "--no-write-fetch-head", "--filter=blob:none", "origin", ...oid.slice(i, i + 200)]);
    }
    // terapkan; file asli yang diganti/dihapus dicadangkan dulu → bila gagal di tengah, semua dikembalikan
    const done: { rel: string; hadBackup: boolean }[] = [];
    try {
      for (const op of ops) {
        const f = join(ROOT, op.rel);
        if (op.aksi === "tertunda") {
          const t = join(ROOT, TERTUNDA, rilis.versi, op.rel);
          mkdirSync(dirname(t), { recursive: true });
          writeFileSync(t, blob(op.rel));
          continue;
        }
        const had = existsSync(f);
        if (had) {
          const b = join(backupDir, op.rel);
          mkdirSync(dirname(b), { recursive: true });
          copyFileSync(f, b);
        }
        done.push({ rel: op.rel, hadBackup: had });
        if (op.aksi === "hapus") rmSync(f, { force: true });
        else {
          mkdirSync(dirname(f), { recursive: true });
          writeFileSync(f, blob(op.rel));
        }
      }
      writeFileSync(join(ROOT, MANIFEST), blob(MANIFEST));
    } catch (e) {
      log(`✖ gagal di tengah pemasangan: ${(e as Error).message} — mengembalikan file seperti semula…`);
      for (const d of done.reverse()) {
        const f = join(ROOT, d.rel);
        if (d.hadBackup) copyFileSync(join(backupDir, d.rel), f);
        else rmSync(f, { force: true });
      }
      throw new Error("pembaruan dibatalkan; aplikasi tetap di versi sebelumnya");
    }
    // HEAD git ikut maju hanya bila pembeli tidak membuat commit sendiri (riwayat git pembeli tidak diubah)
    const head = String(git(["rev-parse", "HEAD"]).out).trim();
    if (head === terpasang()) git(["reset", "-q", "--mixed", commit]);
    const st = readState();
    st.terpasang = commit;
    st.cek = { at: new Date().toISOString(), versi: rilis.versi, ada: false, catatan: rilis.catatan ?? [] };
    writeState(st);
    const tertunda = ops.filter((o) => o.aksi === "tertunda").map((o) => o.rel);
    const diganti = ops.filter((o) => o.aksi === "ganti" || o.aksi === "tambah").length;
    const dihapus = ops.filter((o) => o.aksi === "hapus").length;
    const npm = ops.some((o) => (o.aksi === "ganti" || o.aksi === "tambah") && /^engine\/package(-lock)?\.json$/.test(o.rel));
    log(`✔ ${diganti} file diperbarui${dihapus ? `, ${dihapus} file lama dihapus` : ""}`);
    if (tertunda.length) {
      log(`• ${tertunda.length} file TIDAK diperbarui karena sudah kamu ubah sendiri — versi baru dari penjual ada di ${TERTUNDA}/${rilis.versi}/:`);
      for (const t of tertunda) log(`    ${t}`);
    }
    if (diganti || dihapus) log(`• salinan file sebelum diganti: ${relative(ROOT, backupDir).split(sep).join("/")}`);
    return { diganti, tertunda, dihapus, npm };
  };

  /** pulihkan file aplikasi ke versi asli yang terpasang; salinan pembeli dicadangkan dulu */
  const kembalikan = (paths: string[] | "semua") => {
    const m = lokal();
    const c = terpasang();
    if (!m || !c) throw new Error("versi terpasang tidak diketahui (bukan folder git rilis)");
    const list = paths === "semua" ? ubahan().map((u) => u.path) : paths;
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const out: string[] = [];
    for (const rel of list) {
      if (!m.file[rel] || milikPembeli(rel) || pg.lewati(rel)) continue;
      const r = git(["show", `${c}:${rel}`], true);
      if (!r.ok) continue;
      const f = join(ROOT, rel);
      if (existsSync(f)) {
        const b = join(ROOT, CADANGAN, `milikmu-${stamp}`, rel);
        mkdirSync(dirname(b), { recursive: true });
        copyFileSync(f, b);
      }
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, r.out as Buffer);
      out.push(rel);
    }
    return { dipulihkan: out, cadangan: out.length ? `${CADANGAN}/milikmu-${stamp}` : null };
  };

  const setOff = (off: boolean) => {
    const st = readState();
    st.off = off;
    writeState(st);
  };

  /**
   * Paket gaya baru dipasang dari ZIP versi lain (mis. paket 1.1.4 ke aplikasi 1.1.5): file paket yang berbeda dari versi
   * aplikasi terpasang diambil dari gudang rilis (git), supaya paket selalu cocok dengan versi aplikasi.
   */
  const selaraskanPaket = (id: string) => {
    const beda = ubahan()
      .filter((u) => studioDariPathPaket(u.path) === id)
      .map((u) => u.path);
    if (!beda.length) return { beda: 0, dipulihkan: 0 };
    try {
      return { beda: beda.length, dipulihkan: kembalikan(beda).dipulihkan.length };
    } catch {
      return { beda: beda.length, dipulihkan: 0 };
    }
  };

  return { status, cek, pasang, kembalikan, setOff, ubahan, selaraskanPaket };
};
