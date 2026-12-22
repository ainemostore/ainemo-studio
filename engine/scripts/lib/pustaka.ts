/**
 * PUSTAKA ASET ainemo (keputusan pemilik 2026-12-18): SFX + musik + transisi untuk SEMUA studio.
 *   engine/public/pustaka/sfx/katalog.json        ±900 SFX (CC0: Wyzowl SFX Kit, Kenney) + SFX generator ainemo
 *   engine/public/pustaka/musik-katalog.json      ±300 lagu (CC0: FreePD) dengan mood otomatis (tempo/energi/kunci)
 *   engine/public/pustaka/musik/<id>.ogg          file lagu (pembeli: dipasang dari satu ZIP ainemo-musik-<versi>.zip)
 *   aset-saya/sfx/, aset-saya/musik/              aset milik pengguna sendiri (tanggung jawab lisensinya ada pada pengguna)
 *   aset-saya/pustaka.json                        favorit + koreksi mood oleh pengguna (tidak pernah disentuh pembaruan)
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { random } from "remotion";
import { ENGINE, ROOT } from "./paths.ts";

export const DIR_PUSTAKA = join(ENGINE, "public", "pustaka");
export const DIR_SAYA = join(ROOT, "aset-saya");
const AUDIO = new Set([".wav", ".mp3", ".ogg", ".m4a", ".flac"]);

export type Sfx = { id: string; nama: string; kategori: string; sub?: string; tag: string[]; durasi: number; file: string; sumber: string; lisensi: string; tautan?: string; ket?: string; cocok?: string[]; hindari?: string[]; sinkron?: number | null };
export type Lagu = { id: string; judul: string; mood: string; mood_lain: string[]; tempo: number; energi: string; durasi: number; mayor: boolean; file: string; sumber: string; lisensi: string; tautan?: string; terpasang?: boolean; moodAsli?: string };
type Saya = { favorit: string[]; mood: Record<string, string> };

const json = <T>(f: string, cadangan: T): T => (existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as T) : cadangan);
const fileSaya = () => join(DIR_SAYA, "pustaka.json");
export const bacaSaya = (): Saya => ({ favorit: [], mood: {}, ...json<Partial<Saya>>(fileSaya(), {}) });
export const simpanSaya = (s: Saya) => {
  mkdirSync(DIR_SAYA, { recursive: true });
  writeFileSync(fileSaya(), JSON.stringify(s, null, 1), "utf8");
};

/** kurasi musik (2026-12-22): kelompok tema, lagu yang tidak cocok jadi latar, dan koreksi mood otomatis yang salah */
export type PilihanMusik = { tema: Record<string, string[]>; bukanLatar: string[]; koreksiMood: Record<string, string> };
export const pilihanMusik = (): PilihanMusik => ({ tema: {}, bukanLatar: [], koreksiMood: {}, ...json<Partial<PilihanMusik>>(join(DIR_PUSTAKA, "musik-pilihan.json"), {}) });

/** isi pustaka lengkap (untuk tab Pustaka & pemilihan otomatis) */
export const bacaPustaka = () => {
  const s = json<{ kategori: Record<string, string>; suara: Sfx[] }>(join(DIR_PUSTAKA, "sfx", "katalog.json"), { kategori: {}, suara: [] });
  const saya = bacaSaya();
  const lagu = json<Lagu[]>(join(DIR_PUSTAKA, "musik-katalog.json"), []).map((l) => ({
    ...l,
    moodAsli: l.mood,
    mood: saya.mood[l.id] ?? pilihanMusik().koreksiMood[l.id] ?? l.mood,
    terpasang: existsSync(join(ENGINE, "public", l.file)),
  }));
  // aset milik pengguna
  const milik = (sub: "sfx" | "musik") => {
    const d = join(DIR_SAYA, sub);
    if (!existsSync(d)) return [];
    return readdirSync(d)
      .filter((f) => AUDIO.has(extname(f).toLowerCase()))
      .map((f) => ({ id: `saya-${sub}-${f}`, nama: f.replace(/\.[^.]+$/, ""), file: `aset-saya/${sub}/${f}`, ukuran: statSync(join(d, f)).size, mood: saya.mood[`saya-${sub}-${f}`] ?? null }));
  };
  return { sfx: s, lagu, saya: { sfx: milik("sfx"), musik: milik("musik") }, favorit: saya.favorit };
};

/** path file pustaka yang aman disajikan (hanya di bawah public/pustaka, public/sfx, atau aset-saya) */
export const fileAman = (rel: string) => {
  if (rel.includes("..") || /^[a-z]:|^\//i.test(rel)) return null;
  if (rel.startsWith("aset-saya/")) return join(ROOT, rel);
  if (rel.startsWith("pustaka/") || rel.startsWith("sfx/")) return join(ENGINE, "public", rel);
  return null;
};

/**
 * Pilih lagu pustaka untuk mood video: hanya yang terpasang, favorit didahulukan, durasi cukup (lagu diulang bila perlu),
 * deterministik per slug, dan tidak memakai lagu yang sama dengan video sebelumnya (riwayat).
 */
export const pilihLagu = (mood: string, seed: string, detik: number, hindari: string[] = [], tema: string | null = null) => {
  const { lagu, favorit } = bacaPustaka();
  const pm = pilihanMusik();
  const kelompok = new Set(tema ? (pm.tema[tema] ?? []) : []);
  const bukan = new Set(pm.bukanLatar);
  const layak = lagu.filter((l) => l.terpasang && (!bukan.has(l.id) || favorit.includes(l.id)));
  const dariTema = layak.filter((l) => kelompok.has(l.id));
  const cocok = dariTema.length ? dariTema : layak.filter((l) => l.mood === mood || l.mood_lain.includes(mood));
  if (!cocok.length) return null;
  const skor = (l: Lagu) => (l.mood === mood ? 2 : 1) + (favorit.includes(l.id) ? 3 : 0) + (l.durasi >= detik ? 1 : 0) - (hindari.includes(l.id) ? 10 : 0) + random(`${seed}-${l.id}`);
  return [...cocok].sort((a, b) => skor(b) - skor(a))[0];
};

/** Pilih SFX dari kategori/tag (variasi deterministik per kunci, favorit didahulukan) */
export const pilihSfx = (opsi: { kategori?: string; tag?: string[]; kunci: string; maksDurasi?: number }) => {
  const { sfx, favorit } = bacaPustaka();
  let c = sfx.suara.filter((x) => (!opsi.kategori || x.kategori === opsi.kategori) && (!opsi.maksDurasi || x.durasi <= opsi.maksDurasi));
  if (opsi.tag?.length) {
    const t = c.filter((x) => opsi.tag!.some((g) => x.tag.includes(g) || x.id.includes(g)));
    if (t.length) c = t;
  }
  if (!c.length) return null;
  return [...c].sort((a, b) => (favorit.includes(b.id) ? 1 : 0) - (favorit.includes(a.id) ? 1 : 0) || random(`${opsi.kunci}${a.id}`) - random(`${opsi.kunci}${b.id}`))[0];
};

/** Pasang paket musik (ZIP ainemo-musik-<versi>.zip berisi paket-musik.json + file lagu semua mood) */
export const pasangMusik = (zip: string, sidikFn: (buf: Buffer, rel: string) => string, log: (s: string) => void = () => {}) => {
  const tmp = join(ROOT, `.musik-sementara-${Date.now()}`);
  mkdirSync(tmp, { recursive: true });
  try {
    const r = process.platform === "win32" ? spawnSync("tar", ["-xf", zip, "-C", tmp], { encoding: "utf8", windowsHide: true }) : spawnSync("unzip", ["-q", "-o", zip, "-d", tmp], { encoding: "utf8" });
    if (r.status !== 0) throw new Error("ZIP tidak bisa dibuka (rusak / bukan ZIP)");
    let akar = tmp;
    if (!existsSync(join(akar, "paket-musik.json"))) {
      const sub = readdirSync(tmp).map((n) => join(tmp, n)).find((d) => statSync(d).isDirectory() && existsSync(join(d, "paket-musik.json")));
      if (!sub) throw new Error("ini bukan paket musik (paket-musik.json tidak ada)");
      akar = sub;
    }
    const m = JSON.parse(readFileSync(join(akar, "paket-musik.json"), "utf8")) as { jenis: string; mood: string; versi: string; file: Record<string, string> };
    if (m.jenis !== "paket-musik") throw new Error("paket-musik.json tidak dikenal");
    const files = Object.keys(m.file);
    for (const rel of files) {
      if (!/^engine\/public\/pustaka\/musik\/[a-z0-9-]+\.ogg$/.test(rel)) throw new Error(`file di luar wilayah paket musik: ${rel}`);
      const f = join(akar, rel);
      if (!existsSync(f)) throw new Error(`paket tidak utuh: ${rel}`);
      if (sidikFn(readFileSync(f), rel) !== m.file[rel]) throw new Error(`paket rusak: ${rel} — unduh ulang`);
    }
    for (const rel of files) {
      mkdirSync(join(ROOT, "engine", "public", "pustaka", "musik"), { recursive: true });
      copyFileSync(join(akar, rel), join(ROOT, rel));
    }
    log(`✔ paket musik "${m.mood}" ${m.versi}: ${files.length} lagu terpasang`);
    return { mood: m.mood, jumlah: files.length };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
};

// ------------------------------------------------ PILIHAN TRANSISI (Pratinjau transisi, pemilik 2026-12-19)
/** 👍/👎 pemilik per jenis transisi; milik pengguna (aset-saya), tidak ikut edisi jual */
export const FILE_PILIHAN_TRANSISI = join(DIR_SAYA, "transisi-pilihan.json");
export const bacaPilihanTransisi = (): { tolak: string[]; suka: string[] } => {
  try {
    const j = JSON.parse(readFileSync(FILE_PILIHAN_TRANSISI, "utf8")) as { tolak?: string[]; suka?: string[] };
    return { tolak: Array.isArray(j.tolak) ? j.tolak : [], suka: Array.isArray(j.suka) ? j.suka : [] };
  } catch {
    return { tolak: [], suka: [] };
  }
};
export const simpanPilihanTransisi = (p: { tolak: string[]; suka: string[] }) => {
  mkdirSync(DIR_SAYA, { recursive: true });
  writeFileSync(FILE_PILIHAN_TRANSISI, JSON.stringify({ ...p, diubah: new Date().toISOString() }, null, 2));
};
