/**
 * CARI-FOTO — lapis 3 Pabrik Adegan (kartu foto, di-ACC pemilik 2026-12-19; CLAUDE.md cara kerja no. 12d).
 * Mencari foto benda NYATA berlisensi bebas lalu menyiapkannya untuk KartuFoto:
 *   1. Openverse (api.openverse.org, tanpa kunci; maks. 20 hasil/halaman untuk akses anonim)
 *   2. cadangan: Wikimedia Commons (API MediaWiki)
 * Hanya lisensi CC0 / Public Domain / CC BY (bukan BY-SA, bukan NC/ND) — sesuai aturan lisensi proyek.
 * Hasil: projects/<slug>/aset/.pakai/<nama>.png (latar dipotong otomatis, scripts/potong-latar.mjs) atau .jpg (--tanpa-potong),
 * foto asli di aset/<nama>-asli.<ext>, catatan lisensi di aset/kredit-foto.json (dibaca paket unggah) + aset/sumber.txt.
 * Berjalan di PC pengguna (butuh internet).
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ENGINE, proj } from "./paths.ts";

export type FotoBebas = { url: string; judul: string; pembuat: string; lisensi: string; lisensiUrl: string; halaman: string; w: number; h: number; sumber: "Openverse" | "Wikimedia Commons" };
export type KreditFoto = FotoBebas & { nama: string; file: string; kata: string; tanggal: string };

const UA = { "User-Agent": "ainemo-studio (https://ainemo.store) cari-foto" };
const BEBAS = /^(cc0|pdm|by)$/i;

const openverse = async (kata: string): Promise<FotoBebas[]> => {
  const u = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(kata)}&license=cc0,pdm,by&page_size=20&mature=false`;
  const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Openverse HTTP ${r.status}`);
  const j = (await r.json()) as { results?: Record<string, unknown>[] };
  return (j.results ?? [])
    .filter((x) => BEBAS.test(String(x.license ?? "")))
    .map((x) => ({
      url: String(x.url ?? ""),
      judul: String(x.title ?? kata),
      pembuat: String(x.creator ?? "tidak diketahui"),
      lisensi: `${String(x.license).toUpperCase() === "PDM" ? "Public Domain Mark" : `CC ${String(x.license).toUpperCase()}`} ${x.license_version ?? ""}`.trim(),
      lisensiUrl: String(x.license_url ?? ""),
      halaman: String(x.foreign_landing_url ?? ""),
      w: Number(x.width ?? 0),
      h: Number(x.height ?? 0),
      sumber: "Openverse" as const,
    }))
    .filter((x) => x.url.startsWith("http"));
};

const wikimedia = async (kata: string): Promise<FotoBebas[]> => {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(`${kata} filetype:bitmap`)}&gsrnamespace=6&gsrlimit=50&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1600`;
  const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Wikimedia HTTP ${r.status}`);
  const j = (await r.json()) as { query?: { pages?: Record<string, { title: string; imageinfo?: Record<string, unknown>[] }> } };
  const out: FotoBebas[] = [];
  for (const p of Object.values(j.query?.pages ?? {})) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const em = (ii.extmetadata ?? {}) as Record<string, { value?: string }>;
    const lis = (em.LicenseShortName?.value ?? "").trim();
    // CC0 / Public domain / CC BY x.x (BUKAN BY-SA / NC / ND)
    if (!/^(cc0|public domain|pd|cc by \d|cc-by-\d)/i.test(lis) || /sa|nc|nd/i.test(lis.replace(/^cc by(-| )/i, ""))) continue;
    out.push({
      url: String(ii.thumburl ?? ii.url ?? ""),
      judul: p.title.replace(/^File:/, ""),
      pembuat: (em.Artist?.value ?? "tidak diketahui").replace(/<[^>]+>/g, "").trim(),
      lisensi: lis,
      lisensiUrl: em.LicenseUrl?.value ?? "",
      halaman: String(ii.descriptionurl ?? ""),
      w: Number(ii.thumbwidth ?? ii.width ?? 0),
      h: Number(ii.thumbheight ?? ii.height ?? 0),
      sumber: "Wikimedia Commons",
    });
  }
  return out.filter((x) => x.url.startsWith("http"));
};

/** skor sederhana: cukup besar, rasio wajar (bukan panorama/strip), judul memuat kata kunci */
const skor = (f: FotoBebas, kata: string) => {
  const kk = kata.toLowerCase().split(/\s+/);
  const cocok = kk.filter((k) => f.judul.toLowerCase().includes(k)).length / Math.max(1, kk.length);
  const besar = Math.min(1, Math.min(f.w, f.h) / 700);
  const rasio = f.w && f.h ? Math.max(f.w, f.h) / Math.min(f.w, f.h) : 3;
  return cocok * 2 + besar + (rasio < 1.8 ? 0.6 : 0) + (f.lisensi.startsWith("CC0") || /public/i.test(f.lisensi) ? 0.2 : 0);
};

/** variasi kata kunci bila hasil kosong (2026-12-19: "microwave oven" 0 hasil bebas di 20 teratas) — kata utuh, lalu dipersingkat */
const variasiKata = (kata: string) => {
  const k = kata.trim().split(/\s+/);
  return [...new Set([kata.trim(), k.slice(-2).join(" "), k.slice(0, 2).join(" "), k[k.length - 1]].filter((x) => x && x.length > 2))];
};
export const cariFotoBebas = async (kata: string, log: (s: string) => void = () => {}) => {
  const hasil: FotoBebas[] = [];
  const mati = new Set<string>();
  for (const kk of variasiKata(kata)) {
    for (const [nama, f] of [["Openverse", openverse], ["Wikimedia Commons", wikimedia]] as const) {
      if (mati.has(nama)) continue;
      try {
        const r = await f(kk);
        log(`• ${nama}: ${r.length} foto berlisensi bebas untuk "${kk}"`);
        hasil.push(...r);
      } catch (e) {
        mati.add(nama);
        log(`! ${nama} tidak bisa dihubungi (${(e as Error).message}) — mencoba sumber berikutnya`);
      }
      if (hasil.length >= 6) break;
    }
    if (hasil.length >= 6) break;
  }
  const unik = [...new Map(hasil.map((x) => [x.url, x])).values()];
  return unik.sort((a, b) => skor(b, kata) - skor(a, kata));
};

/** unduh foto terbaik → aset/.pakai/<nama>.png|jpg + catat kredit. `kata` sebaiknya bahasa Inggris (mis. "plate of rice"). */
export const unduhFotoBebas = async (slug: string, kata: string, o: { nama?: string; potong?: boolean; pilih?: number; log?: (s: string) => void } = {}) => {
  const log = o.log ?? (() => {});
  const p = proj(slug);
  if (!existsSync(p.dir)) throw new Error(`proyek ${slug} tidak ada`);
  const nama = (o.nama ?? kata).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "foto";
  const daftar = await cariFotoBebas(kata, log);
  if (!daftar.length) throw new Error(`tidak ada foto CC0/CC BY untuk "${kata}" — coba kata kunci lain (bahasa Inggris lebih banyak hasil), unggah foto sendiri lewat 📁 Unggah aset, atau pakai benda 3D prosedural bila ada (lapis 2)`);
  const dirAset = join(p.dir, "aset");
  const pakai = join(dirAset, ".pakai");
  mkdirSync(pakai, { recursive: true });
  const sharp = (await import("sharp")).default;
  for (const f of daftar.slice(o.pilih ?? 0, (o.pilih ?? 0) + 4)) {
    try {
      const r = await fetch(f.url, { headers: UA, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      const asli = join(dirAset, `${nama}-asli.jpg`);
      await sharp(buf).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 90 }).toFile(asli);
      let file: string;
      if (o.potong === false) {
        file = `${nama}.jpg`;
        await sharp(asli).toFile(join(pakai, file));
      } else {
        file = `${nama}.png`;
        const rr = spawnSync(process.execPath, [join(ENGINE, "scripts", "potong-latar.mjs"), asli, join(pakai, file)], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
        if (rr.status !== 0) throw new Error(`potong latar gagal: ${(rr.stderr || rr.stdout).trim().slice(0, 200)}`);
      }
      const kredit: KreditFoto = { ...f, nama, file, kata, tanggal: new Date().toISOString().slice(0, 10) };
      const fk = join(dirAset, "kredit-foto.json");
      const lama = existsSync(fk) ? (JSON.parse(readFileSync(fk, "utf8")) as KreditFoto[]) : [];
      writeFileSync(fk, JSON.stringify([...lama.filter((x) => x.nama !== nama), kredit], null, 1));
      appendFileSync(join(dirAset, "sumber.txt"), `${file} — "${f.judul}" oleh ${f.pembuat}, ${f.lisensi} (${f.sumber}) ${f.halaman}\n`);
      log(`✔ ${file} ← "${f.judul}" oleh ${f.pembuat} · ${f.lisensi} · ${f.sumber}`);
      log(`  pakai di scene.json: { "jenis": "foto", "src": "aset/${file}" }`);
      return kredit;
    } catch (e) {
      log(`! foto "${f.judul}" gagal (${(e as Error).message}) — mencoba foto berikutnya`);
    }
  }
  throw new Error(`semua foto kandidat untuk "${kata}" gagal diunduh`);
};

/** kredit foto yang dipakai scene.json (untuk paket unggah) */
export const kreditFotoDipakai = (slug: string, sceneJson: string): string[] => {
  const fk = join(proj(slug).dir, "aset", "kredit-foto.json");
  if (!existsSync(fk)) return [];
  const daftar = JSON.parse(readFileSync(fk, "utf8")) as KreditFoto[];
  return daftar.filter((k) => sceneJson.includes(`aset/${k.file}`)).map((k) => `Foto "${k.judul}" oleh ${k.pembuat} — ${k.lisensi} (${k.sumber}) ${k.halaman}`);
};
