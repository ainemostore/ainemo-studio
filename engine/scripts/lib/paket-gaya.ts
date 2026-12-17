/**
 * PAKET GAYA (keputusan pemilik 2026-12-17, Tahap 1 "inti + paket gaya") — hanya memakai Node (+ tar/unzip bawaan sistem),
 * tanpa node_modules.
 *
 * Edisi jual dijual dalam tiga bentuk:
 *   - INTI     : mesin + studio + installer, TANPA satu pun gaya. Folder `paket-gaya/` ada tetapi kosong.
 *   - PAKET    : ainemo-gaya-<pendek>-<versi>.zip — isi `STUDIOS[id].paket` (STYLE.md, panduan AI, aset berat) + paket-gaya.json.
 *   - LENGKAP  : inti + semua paket (penanda `paket-gaya/<id>.json` semuanya sudah ada).
 * Instalasi tanpa folder `paket-gaya/` (edisi pribadi, pembeli lama sebelum 2026-12-17) = semua paket dianggap terpasang.
 *
 * Paket terpasang = penanda `paket-gaya/<id>.json` ada DAN `styles/<id>/STYLE.md` ada.
 * File paket milik studio yang BELUM terpasang dilewati pembaruan aplikasi (tidak ditambahkan, tidak dilaporkan "dihapus").
 * Paket yang sudah terpasang ikut diperbarui oleh "Perbarui aplikasi" seperti file aplikasi lain.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { isStudio, STUDIO_IDS, STUDIOS, studioDariPathPaket, type StudioId } from "../../src/scene/studios.ts";

export const DIR_PAKET = "paket-gaya";
export const META_PAKET = "paket-gaya.json";

export type MetaPaket = {
  jenis: "paket-gaya";
  id: StudioId;
  pendek: string;
  nama: string;
  versi: string;
  tanggal: string;
  /** sidik sha256 setiap file paket (path relatif folder instalasi) */
  file: Record<string, string>;
};

/** path relatif (pemisah "/") milik paket `id`? */
export const milikPaket = (id: StudioId, rel: string) => STUDIOS[id].paket.some((p) => (p.endsWith("/") ? rel.startsWith(p) : rel === p));

/** cari studio dari nama pendek / id ("geografi" → "geografi-3d") */
export const studioDariNamaPaket = (x: string): StudioId | null =>
  isStudio(x) ? x : (STUDIO_IDS.find((id) => STUDIOS[id].pendek === x.toLowerCase()) ?? null);

const walk = (dir: string, base: string, out: string[]) => {
  if (!existsSync(dir)) return out;
  const st = statSync(dir);
  if (!st.isDirectory()) {
    out.push(relative(base, dir).split(sep).join("/"));
    return out;
  }
  for (const n of readdirSync(dir).sort()) walk(join(dir, n), base, out);
  return out;
};
/** semua file paket `id` yang ada di folder `root` */
export const filePaket = (root: string, id: StudioId) => {
  const out: string[] = [];
  for (const p of STUDIOS[id].paket) walk(join(root, p.replace(/\/$/, "")), root, out);
  return out;
};

export const paketGaya = (ROOT: string) => {
  const dir = join(ROOT, DIR_PAKET);
  /** sistem paket aktif? (tidak ada folder paket-gaya/ = edisi pribadi / instalasi lama → semua terpasang) */
  const aktif = () => existsSync(dir);
  const meta = (id: StudioId): MetaPaket | null => {
    try {
      return JSON.parse(readFileSync(join(dir, `${id}.json`), "utf8")) as MetaPaket;
    } catch {
      return null;
    }
  };
  const terpasang = (id: StudioId) => !aktif() || (!!meta(id) && existsSync(join(ROOT, "styles", id, "STYLE.md")));
  const daftar = () => STUDIO_IDS.filter(terpasang);
  /** dipakai pembaruan: lewati file milik paket yang belum terpasang */
  const lewati = (rel: string) => {
    if (!aktif()) return false;
    const id = studioDariPathPaket(rel);
    return !!id && !terpasang(id);
  };
  const status = () =>
    STUDIO_IDS.map((id) => ({ id, nama: STUDIOS[id].nama, pendek: STUDIOS[id].pendek, terpasang: terpasang(id), versi: aktif() ? (meta(id)?.versi ?? null) : null }));

  /**
   * Pasang paket dari ZIP. `sidikFn` menghitung sidik (sama dengan pembaruan.ts) untuk memeriksa keutuhan isi paket.
   * Mengembalikan meta paket. Gagal = melempar Error berbahasa Indonesia (tidak ada file yang tertimpa sebagian:
   * semua file diperiksa dulu di folder sementara sebelum disalin).
   */
  const pasang = (zip: string, sidikFn: (buf: Buffer, rel: string) => string, log: (s: string) => void = () => {}) => {
    if (!existsSync(zip)) throw new Error(`berkas ZIP tidak ditemukan: ${zip}`);
    const tmp = join(ROOT, `.paket-sementara-${Date.now()}`);
    mkdirSync(tmp, { recursive: true });
    try {
      const r =
        process.platform === "win32"
          ? spawnSync("tar", ["-xf", zip, "-C", tmp], { encoding: "utf8", windowsHide: true })
          : spawnSync("unzip", ["-q", "-o", zip, "-d", tmp], { encoding: "utf8" });
      if (r.status !== 0) throw new Error(`ZIP tidak bisa dibuka (rusak / bukan ZIP): ${String(r.stderr || r.error?.message || "").trim().split("\n")[0]}`);
      // paket-gaya.json boleh di akar ZIP atau di satu folder di dalamnya
      let akar = tmp;
      if (!existsSync(join(akar, META_PAKET))) {
        const sub = readdirSync(tmp).map((n) => join(tmp, n)).find((d) => statSync(d).isDirectory() && existsSync(join(d, META_PAKET)));
        if (!sub) throw new Error("ini bukan paket gaya (paket-gaya.json tidak ada di dalam ZIP)");
        akar = sub;
      }
      const m = JSON.parse(readFileSync(join(akar, META_PAKET), "utf8")) as MetaPaket;
      if (m.jenis !== "paket-gaya" || !isStudio(m.id)) throw new Error("paket-gaya.json tidak dikenal");
      const files = Object.keys(m.file ?? {});
      if (!files.length) throw new Error("paket kosong");
      for (const rel of files) {
        if (rel.includes("..") || rel.startsWith("/") || /^[a-z]:/i.test(rel) || !milikPaket(m.id, rel))
          throw new Error(`paket berisi file di luar wilayah paket ${STUDIOS[m.id].nama}: ${rel}`);
        const f = join(akar, rel);
        if (!existsSync(f)) throw new Error(`paket tidak utuh, file hilang: ${rel} — unduh ulang ZIP paket`);
        if (sidikFn(readFileSync(f), rel) !== m.file[rel]) throw new Error(`paket rusak, isi file berbeda: ${rel} — unduh ulang ZIP paket`);
      }
      if (!files.includes(`styles/${m.id}/STYLE.md`)) throw new Error("paket tidak berisi STYLE.md");
      log(`• memasang paket ${STUDIOS[m.id].nama} versi ${m.versi} (${files.length} file)`);
      for (const rel of files) {
        const dst = join(ROOT, rel);
        mkdirSync(dirname(dst), { recursive: true });
        copyFileSync(join(akar, rel), dst);
      }
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${m.id}.json`), JSON.stringify(m, null, 1), "utf8");
      log(`✔ paket ${STUDIOS[m.id].nama} terpasang`);
      return m;
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  };

  return { aktif, meta, terpasang, daftar, lewati, status, pasang };
};
