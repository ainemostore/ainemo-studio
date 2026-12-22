/**
 * STORYBOARD HEMAT (di-ACC pemilik 2026-12-22, kelima studio & ketiga mesin AI):
 *  1. Hanya adegan yang BERUBAH atau yang tadinya bermasalah digambar ulang; gambar adegan lain dipakai lagi.
 *  2. Mengubah bunyi/musik/catatan tidak mengubah sidik → storyboard yang sudah bersih tidak digambar ulang.
 *  3. Maksimal 5 putaran per tugas AI (`MAKS_PUTARAN`); sesudahnya AI wajib berhenti dan pemilik yang memutuskan.
 * Sidik satu adegan = isi adegan tanpa bunyi + waktu tayang + kata subtitle + kode yang benar-benar dipakai adegan itu.
 * Kode bersama di engine/src berubah → semua adegan digambar ulang (tidak menebak).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { createRequire } from "node:module";
import type TS from "typescript";
import { ENGINE, proj } from "./paths.ts";
import { tanpaBunyi } from "./pemilik.ts";

export const MAKS_PUTARAN = 5;
/** dimuat hanya saat storyboard; tidak terpasang → seluruh file adegan dihitung satu kesatuan (semua digambar ulang, tetap benar) */
const muatTs = (): typeof TS | null => {
  try {
    return createRequire(import.meta.url)("typescript") as typeof TS;
  } catch {
    return null;
  }
};
const SRC = join(ENGINE, "src");
const PRIBADI = join(SRC, "cinematic", "pribadi");
const sidik = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 16);
const baca = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");

/** sidik kode bersama: seluruh engine/src kecuali adegan pribadi & kode bunyi */
export const sidikKodeBersama = () => {
  const h = createHash("sha1");
  const jalan = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const f = join(d, e.name);
      if (e.isDirectory()) {
        if (f !== PRIBADI && f !== join(SRC, "audio") && f !== join(SRC, "geografi", "bunyi")) jalan(f);
      } else if (/\.(tsx?|css|glsl|json)$/.test(e.name)) h.update(`${relative(SRC, f).replace(/\\/g, "/")}\n${baca(f)}`);
    }
  };
  jalan(SRC);
  return h.digest("hex").slice(0, 16);
};

type Bagian = { nama: string[]; teks: string; pakai: Set<string> };
type Berkas = { bagian: Bagian[]; impor: Map<string, string>; kunci: Map<string, Set<string>>; semua: string };

const uraikan = (file: string): Berkas => {
  const semua = baca(file);
  const ts = muatTs();
  if (!ts) return { bagian: [], impor: new Map(), kunci: new Map(), semua };
  const sf = ts.createSourceFile(file, semua, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const idDi = (n: TS.Node) => {
    const s = new Set<string>();
    const k = (x: TS.Node) => {
      if (ts.isIdentifier(x)) s.add(x.text);
      ts.forEachChild(x, k);
    };
    k(n);
    return s;
  };
  const bagian: Bagian[] = [];
  const impor = new Map<string, string>();
  const kunci = new Map<string, Set<string>>();
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st)) {
      for (const n of idDi(st)) impor.set(n, (st.moduleSpecifier as TS.StringLiteral).text);
      continue;
    }
    const nama: string[] = [];
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) nama.push(...idDi(d.name));
    else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isEnumDeclaration(st)) && st.name) nama.push(st.name.text);
    // peta `"id-adegan": Komponen` (KODE_SCENES / PRIVATE_SCENES)
    const cari = (x: TS.Node) => {
      if (ts.isPropertyAssignment(x) && ts.isStringLiteral(x.name) && !kunci.has(x.name.text)) kunci.set(x.name.text, idDi(x.initializer));
      ts.forEachChild(x, cari);
    };
    cari(st);
    bagian.push({ nama, teks: st.getText(sf), pakai: idDi(st) });
  }
  return { bagian, impor, kunci, semua };
};

/** kode yang dipakai satu adegan: komponennya + semua fungsi/bahan yang ia pakai (berantai), termasuk file pribadi lain */
const pembacaKode = (slug: string) => {
  const cache = new Map<string, Berkas>();
  const buka = (f: string) => cache.get(f) ?? (cache.set(f, uraikan(f)), cache.get(f)!);
  const utuh = (f: string, sudah = new Set<string>()): string => {
    if (sudah.has(f) || !existsSync(f)) return "";
    sudah.add(f);
    const b = buka(f);
    return b.semua + [...new Set(b.impor.values())].filter((x) => x.startsWith("./")).map((x) => utuh(join(PRIBADI, x), sudah)).join("\n");
  };
  const utama = join(PRIBADI, `${slug}.tsx`);
  if (!muatTs()) return () => utuh(utama) + utuh(join(PRIBADI, "index.tsx"));
  return (id: string): string => {
    for (const f of [utama, join(PRIBADI, "index.tsx")]) {
      if (!existsSync(f)) continue;
      const b = buka(f);
      const awal = b.kunci.get(id);
      if (!awal) continue;
      const antre = [...awal];
      const kenal = new Set(antre);
      const ikut = new Set<Bagian>(b.bagian.filter((x) => !x.nama.length));
      for (const x of ikut) for (const n of x.pakai) if (!kenal.has(n)) (kenal.add(n), antre.push(n));
      while (antre.length) {
        const n = antre.pop()!;
        for (const x of b.bagian)
          if (x.nama.includes(n) && !ikut.has(x)) {
            ikut.add(x);
            for (const m of x.pakai) if (!kenal.has(m)) (kenal.add(m), antre.push(m));
          }
      }
      const luar = new Set([...kenal].map((n) => b.impor.get(n)).filter((x): x is string => !!x));
      return [...b.bagian.filter((x) => ikut.has(x)).map((x) => x.teks), ...[...luar].sort().map((x) => (x.startsWith("./") ? utuh(join(PRIBADI, x)) : x))].join("\n");
    }
    return "";
  };
};

export type AdeganSidik = { id: string; cinematic?: string; waktu: unknown; subtitle: string; /** adegan sebelumnya masih terlihat (transisi) di gambar pertama */ transisi: boolean };
/** sidik tiap adegan (urut tayang) */
export const sidikAdegan = (slug: string, adegan: AdeganSidik[], tambahan: unknown, aman: string[]): string[] => {
  const mentah = existsSync(proj(slug).scene) ? baca(proj(slug).scene) : "{}";
  const isi = tanpaBunyi(slug, mentah) as { scenes?: Record<string, unknown>[] } & Record<string, unknown>;
  const { scenes = [], ...umum } = isi;
  const dasar = JSON.stringify([umum, tambahan]);
  const kode = pembacaKode(slug);
  const sendiri = adegan.map((a, i) => sidik(JSON.stringify([dasar, i, scenes.find((s) => s.id === a.id), a.waktu, a.subtitle, aman.includes(a.id), a.cinematic ? kode(a.cinematic) : ""])));
  return sendiri.map((s, i) => (adegan[i].transisi && i > 0 ? sidik(s + sendiri[i - 1]) : s));
};

export type HasilAdegan = { sidik: string; frame: number[]; masalah: string[]; qa: string[] };
export type HasilStoryboard = { mesin: string; adegan: Record<string, HasilAdegan> };
const hasilFile = (slug: string) => join(proj(slug).build, "storyboard", "hasil.json");
export const bacaHasil = (slug: string): HasilStoryboard | null => {
  try {
    return JSON.parse(readFileSync(hasilFile(slug), "utf8")) as HasilStoryboard;
  } catch {
    return null;
  }
};
export const simpanHasil = (slug: string, h: HasilStoryboard) => writeFileSync(hasilFile(slug), JSON.stringify(h, null, 1), "utf8");

// ------------------------------------------------------------------ batas putaran
type Putaran = { tugas: string; ke: number };
const putaranFile = (slug: string) => join(proj(slug).build, "storyboard-putaran.json");
/** nomor tugas AI (diisi studio saat memanggil AI); kosong = dijalankan manual dari CMD, tanpa batas */
const tugasKini = () => process.env.AINEMO_TUGAS ?? "";
export const putaranKini = (slug: string): number => {
  try {
    const p = JSON.parse(readFileSync(putaranFile(slug), "utf8")) as Putaran;
    return p.tugas === tugasKini() ? p.ke : 0;
  } catch {
    return 0;
  }
};
export const batasTercapai = (slug: string) => !!tugasKini() && putaranKini(slug) >= MAKS_PUTARAN;
export const tambahPutaran = (slug: string): number => {
  const ke = tugasKini() ? putaranKini(slug) + 1 : 1;
  mkdirSync(proj(slug).build, { recursive: true });
  writeFileSync(putaranFile(slug), JSON.stringify({ tugas: tugasKini(), ke } satisfies Putaran), "utf8");
  return ke;
};

/** "kedip di adegan A · latar kosong di adegan B" — bahasa sederhana untuk kartu progres */
export const alasanSingkat = (h: [string, string[]][]): string => {
  const per = new Map<string, string[]>();
  for (const [id, m] of h) for (const x of new Set(m)) per.set(x, [...(per.get(x) ?? []), id]);
  return [...per].map(([x, ids]) => `${x} di adegan ${ids.slice(0, 3).join(", ")}${ids.length > 3 ? ` +${ids.length - 3} lagi` : ""}`).join(" · ");
};
