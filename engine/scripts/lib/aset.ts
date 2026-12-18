/**
 * ASET NYATA PER PROYEK — studio 3D Explainer Documentary (keputusan pemilik 2026-12-18).
 *
 *   projects/<slug>/aset/              foto & video (diisi pemilik dan/atau `ambil-aset`)
 *   projects/<slug>/aset/sumber.txt    satu baris per file:  file | sumber | tautan | catatan
 *                                      catatan boleh berisi rentang penting, mis. "1:20-2:05 menteri bicara"
 *   projects/<slug>/aset/berita.json   judul asli + media + tanggal dari artikel (`ambil-aset --url`) → kartu berita
 *   projects/<slug>/aset/indeks.json   hasil `aset`: shot per video, lembar kontak, transkrip (disimpan, dipakai ulang)
 *   projects/<slug>/aset/.indeks/      gambar mini & LEMBAR KONTAK — AI melihat lembar ini, BUKAN video utuh (hemat token)
 *   projects/<slug>/aset/.pakai/       klip & foto siap pakai (`klip`, `foto`) → disalin `prepare` ke public/projects/<slug>/aset/
 *
 * Video panjang tidak ditonton frame per frame: ffmpeg memotongnya per shot (deteksi pergantian gambar), satu gambar
 * mini per shot disusun jadi lembar kontak 5×5 bernomor + jam-menit, dan ucapan (bila ada) ditranskripsi Whisper.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, join, relative } from "node:path";
import { proj, ENGINE, ROOT } from "./paths.ts";
import { pexelsKey } from "./assets.ts";

const FOTO = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const VIDEO = new Set([".mp4", ".mov", ".mkv", ".webm", ".m4v", ".avi"]);
const SEL = 5; // kolom & baris lembar kontak
const CW = 300;
const CH = 200;
const LBL = 30;

export type Shot = { id: string; mulai: number; selesai: number };
export type AsetFile = {
  kode: string;
  file: string;
  jenis: "foto" | "video";
  ukuran: number;
  mtime: number;
  lebar: number;
  tinggi: number;
  durasi?: number;
  adaSuara?: boolean;
  sumber?: string;
  tautan?: string;
  catatan?: string;
  rentang?: [number, number];
  shots?: Shot[];
  dibuang?: number; // shot gelap/kosong yang tidak dimasukkan lembar
  transkrip?: string;
};
export type IndeksAset = { dibuat: string; lembar: string[]; files: AsetFile[] };
export type Berita = { file: string; judul: string; media: string; tanggal: string | null; tautan: string };

export const dirAset = (slug: string) => {
  const d = join(proj(slug).dir, "aset");
  return { d, indeks: join(d, "indeks.json"), md: join(d, "indeks.md"), mini: join(d, ".indeks"), pakai: join(d, ".pakai"), sumber: join(d, "sumber.txt"), berita: join(d, "berita.json") };
};

/**
 * PERPUSTAKAAN FOOTAGE BERSAMA (keputusan pemilik 2026-12-18): aset-saya/footage/ — foto & video yang bisa dipakai SEMUA
 * proyek. Diindeks sekali (shot + lembar kontak + transkrip, disimpan & dipakai ulang), kodenya berawalan "L"
 * (LV1-03 = shot ke-3 video pustaka ke-1, LF2 = foto pustaka ke-2). Folder ini milik pengguna: TIDAK pernah ikut edisi jual.
 */
export const DIR_FOOTAGE = join(ROOT, "aset-saya", "footage");
type Folder = { d: string; indeks: string; md: string; mini: string; sumber: string; prefix: "" | "L"; nama: string; rel: string };
const folderProyek = (slug: string): Folder => ({ ...dirAset(slug), prefix: "", nama: `proyek ${slug}`, rel: "aset" });
export const folderFootage = (): Folder => ({
  d: DIR_FOOTAGE,
  indeks: join(DIR_FOOTAGE, "indeks.json"),
  md: join(DIR_FOOTAGE, "indeks.md"),
  mini: join(DIR_FOOTAGE, ".indeks"),
  sumber: join(DIR_FOOTAGE, "sumber.txt"),
  prefix: "L",
  nama: "perpustakaan footage bersama",
  rel: "aset-saya/footage",
});
const adaMedia = (d: string) => existsSync(d) && readdirSync(d).some((f) => !f.startsWith(".") && (FOTO.has(extname(f).toLowerCase()) || VIDEO.has(extname(f).toLowerCase())));

export const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
/** "2:14" / "134" / "1:02:03" → detik */
export const detik = (s: string) => s.trim().split(":").reduce((a, b) => a * 60 + Number(b.replace(",", ".")), 0);
const rentangDari = (s?: string): [number, number] | undefined => {
  const m = s?.match(/(\d+(?::\d+){0,2}(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?::\d+){0,2}(?:[.,]\d+)?)/);
  if (!m) return undefined;
  const a = detik(m[1]);
  const b = detik(m[2]);
  return b > a ? [a, b] : undefined;
};

const probe = (f: string) => {
  const j = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", f], { encoding: "utf8" })) as {
    streams: { codec_type: string; width?: number; height?: number }[];
    format?: { duration?: string };
  };
  const v = j.streams.find((s) => s.codec_type === "video");
  return { lebar: v?.width ?? 0, tinggi: v?.height ?? 0, durasi: Number(j.format?.duration) || 0, adaSuara: j.streams.some((s) => s.codec_type === "audio") };
};

/** sumber.txt → peta nama file → {sumber, tautan, catatan} */
export const bacaSumber = (slug: string, file?: string) => {
  const sumber = file ?? dirAset(slug).sumber;
  const out = new Map<string, { sumber?: string; tautan?: string; catatan?: string }>();
  if (!existsSync(sumber)) return out;
  for (const line of readFileSync(sumber, "utf8").split(/\r?\n/)) {
    if (!line.includes("|") || line.trim().startsWith("#")) continue;
    const [f, s, t, ...c] = line.split("|").map((x) => x.trim());
    if (f) out.set(f.toLowerCase(), { sumber: s || undefined, tautan: t || undefined, catatan: c.join(" | ") || undefined });
  }
  return out;
};

/** pergantian shot dengan ffmpeg (skala kecil, cepat) → potongan [mulai, selesai] */
const potongShot = (f: string, a: number, b: number) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-v", "info", "-ss", String(a), "-to", String(b), "-i", f, "-an", "-sn", "-vf", "scale=240:-2,select=gt(scene\\,0.3),showinfo", "-f", "null", "-"], {
    encoding: "utf8",
    maxBuffer: 1 << 28,
  });
  const cuts = [...(r.stderr ?? "").matchAll(/pts_time:([\d.]+)/g)].map((m) => a + Number(m[1])).filter((t) => t > a + 0.2 && t < b - 0.2);
  const tepi = [a, ...cuts, b];
  let seg: [number, number][] = [];
  for (let i = 0; i < tepi.length - 1; i++) {
    const s = tepi[i];
    const e = tepi[i + 1];
    if (seg.length && e - s < 0.6) seg[seg.length - 1][1] = e; // potongan super pendek digabung
    else seg.push([s, e]);
  }
  // shot panjang (wawancara, b-roll statis) dipecah tiap ±5 dtk supaya bagian berbeda tetap terlihat
  seg = seg.flatMap(([s, e]) => {
    const n = Math.max(1, Math.round((e - s) / 5));
    return Array.from({ length: n }, (_, k) => [s + ((e - s) * k) / n, s + ((e - s) * (k + 1)) / n] as [number, number]);
  });
  return seg;
};

const gambarMini = (f: string, t: number, out: string) => {
  execFileSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", "-ss", t.toFixed(2), "-i", f, "-frames:v", "1", "-vf", `scale=${CW}:${CH}:force_original_aspect_ratio=decrease`, "-q:v", "4", out]);
};

const svgTeks = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** susun lembar kontak 5×5 (sharp): tiap sel = gambar mini + label kode & waktu */
const lembarKontak = async (sel: { gambar: string; label: string }[], out: string) => {
  const sharp = (await import("sharp")).default;
  const W = SEL * CW;
  const H = Math.ceil(sel.length / SEL) * (CH + LBL);
  const comp: { input: Buffer | string; left: number; top: number }[] = [];
  for (let i = 0; i < sel.length; i++) {
    const x = (i % SEL) * CW;
    const y = Math.floor(i / SEL) * (CH + LBL);
    const g = await sharp(sel[i].gambar).resize(CW - 8, CH - 6, { fit: "contain", background: "#111" }).toBuffer();
    comp.push({ input: g, left: x + 4, top: y + 3 });
    const svg = `<svg width="${CW}" height="${LBL}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#000"/><text x="8" y="21" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="700" fill="#ffd51e">${svgTeks(sel[i].label)}</text></svg>`;
    comp.push({ input: Buffer.from(svg), left: x, top: y + CH });
  }
  await sharp({ create: { width: W, height: H, channels: 3, background: "#222" } }).composite(comp).jpeg({ quality: 80 }).toFile(out);
};

const gelap = async (gambar: string) => {
  const sharp = (await import("sharp")).default;
  const st = await sharp(gambar).stats();
  const rata = st.channels.slice(0, 3).reduce((a, c) => a + c.mean, 0) / 3;
  const sebar = st.channels.slice(0, 3).reduce((a, c) => a + c.stdev, 0) / 3;
  return rata < 14 || sebar < 6; // hitam / layar polos
};

/** Kelompokkan kata Whisper jadi baris "[m:ss] teks" (pisah di jeda > 0,8 dtk atau 14 kata) */
const barisTranskrip = (caps: { text: string; startMs: number; endMs: number }[]) => {
  const out: string[] = [];
  let buf: string[] = [];
  let t0 = 0;
  let akhir = 0;
  for (const c of caps) {
    if (buf.length && (c.startMs - akhir > 800 || buf.length >= 14)) {
      out.push(`[${mmss(t0 / 1000)}] ${buf.join("").trim()}`);
      buf = [];
    }
    if (!buf.length) t0 = c.startMs;
    buf.push(c.text);
    akhir = c.endMs;
  }
  if (buf.length) out.push(`[${mmss(t0 / 1000)}] ${buf.join("").trim()}`);
  return out.join("\n");
};

/**
 * Buat/perbarui indeks aset. File yang tidak berubah (ukuran + waktu ubah sama) dipakai ulang dari indeks lama.
 * opsi.transkrip: transkripsi ucapan di video (Whisper, GPU) — untuk mencari kutipan dari kata-katanya.
 */
const indeksFolder = async (A: Folder, opsi: { transkrip?: boolean; bahasa?: string; model?: string; log: (s: string) => void }) => {
  if (!existsSync(A.d)) throw new Error(`folder aset belum ada: ${A.d}`);
  mkdirSync(A.mini, { recursive: true });
  const lama = existsSync(A.indeks) ? (JSON.parse(readFileSync(A.indeks, "utf8")) as IndeksAset) : null;
  const src = bacaSumber("", A.sumber);
  const files = readdirSync(A.d)
    .filter((f) => !f.startsWith(".") && (FOTO.has(extname(f).toLowerCase()) || VIDEO.has(extname(f).toLowerCase())))
    .sort((a, b) => a.localeCompare(b));
  if (!files.length) return { dibuat: new Date().toISOString(), lembar: [], files: [] } as IndeksAset;
  const hasil: AsetFile[] = [];
  let nf = 0;
  let nv = 0;
  for (const f of files) {
    const full = join(A.d, f);
    const st = statSync(full);
    const jenis = FOTO.has(extname(f).toLowerCase()) ? "foto" : "video";
    const kode = `${A.prefix}${jenis === "foto" ? `F${++nf}` : `V${++nv}`}`;
    const info = src.get(f.toLowerCase()) ?? {};
    const pakaiLama = lama?.files.find((x) => x.file === f && x.ukuran === st.size && x.mtime === Math.round(st.mtimeMs) && x.kode === kode);
    if (pakaiLama && (!opsi.transkrip || !pakaiLama.adaSuara || pakaiLama.transkrip)) {
      hasil.push({ ...pakaiLama, ...info, rentang: rentangDari(info.catatan) ?? pakaiLama.rentang });
      continue;
    }
    const pr = probe(full);
    const e: AsetFile = { kode, file: f, jenis, ukuran: st.size, mtime: Math.round(st.mtimeMs), lebar: pr.lebar, tinggi: pr.tinggi, ...info };
    if (jenis === "video") {
      e.durasi = pr.durasi;
      e.adaSuara = pr.adaSuara;
      e.rentang = rentangDari(info.catatan);
      const [a, b] = e.rentang ?? [0, pr.durasi];
      opsi.log(`• ${kode} ${f}: ${mmss(pr.durasi)}${e.rentang ? ` (hanya ${mmss(a)}–${mmss(b)} sesuai sumber.txt)` : ""} — memotong per shot… (${A.nama})`);
      const seg = potongShot(full, a, b);
      const shots: Shot[] = [];
      let buang = 0;
      for (let i = 0; i < seg.length; i++) {
        const id = `${kode}-${String(shots.length + 1).padStart(2, "0")}`;
        const g = join(A.mini, `${id}.jpg`);
        const [s, t] = seg[i];
        gambarMini(full, (s + t) / 2, g);
        if (!existsSync(g) || (await gelap(g))) {
          buang++;
          continue;
        }
        shots.push({ id, mulai: Math.round(s * 100) / 100, selesai: Math.round(t * 100) / 100 });
      }
      e.shots = shots;
      e.dibuang = buang;
      opsi.log(`  ${shots.length} shot${buang ? ` (+${buang} gelap/kosong dibuang)` : ""}`);
      if (opsi.transkrip && pr.adaSuara) {
        const { transcribeVoice } = await import("./captions.ts");
        opsi.log(`  transkripsi ucapan ${kode}…`);
        const { captions } = await transcribeVoice(full, opsi.model ?? "large-v3-turbo", opsi.log, opsi.bahasa ?? "indonesian");
        const teks = barisTranskrip(captions);
        e.transkrip = join(".indeks", `${kode}.transkrip.txt`);
        writeFileSync(join(A.d, e.transkrip), teks, "utf8");
      }
    } else {
      const sharp = (await import("sharp")).default;
      await sharp(full).rotate().resize(CW, CH, { fit: "inside" }).jpeg({ quality: 80 }).toFile(join(A.mini, `${kode}.jpg`));
    }
    hasil.push(e);
  }

  const idx: IndeksAset = { dibuat: new Date().toISOString(), lembar: lama?.lembar ?? [], files: hasil };
  writeFileSync(A.indeks, JSON.stringify(idx, null, 2), "utf8");
  opsi.log(`✔ indeks ${A.nama}: ${nf} foto, ${nv} video`);
  return idx;
};

/** susun lembar kontak dari daftar sel → <folder>/.indeks/<awalan>-NN.jpg (25 sel per lembar) */
const buatLembar = async (A: Folder, sel: { gambar: string; label: string }[], awalan: string) => {
  const lembar: string[] = [];
  for (let i = 0; i < sel.length; i += SEL * SEL) {
    const nama = join(".indeks", `${awalan}-${String(lembar.length + 1).padStart(2, "0")}.jpg`);
    await lembarKontak(sel.slice(i, i + SEL * SEL), join(A.d, nama));
    lembar.push(nama);
  }
  return lembar;
};
const selFile = (A: Folder, e: AsetFile, shots = e.shots ?? []) =>
  e.jenis === "foto" ? [{ gambar: join(A.mini, `${e.kode}.jpg`), label: `${e.kode} ${e.file.slice(0, 20)}` }] : shots.map((s) => ({ gambar: join(A.mini, `${s.id}.jpg`), label: `${s.id} ${mmss(s.mulai)}-${mmss(s.selesai)}` }));

// ------------------------------------------------------------------ --cari: hanya momen yang relevan (pemilik 2026-12-18)
export type Temuan = { kode: string; file: string; folder: string; detik: number; teks: string; kata: string; semua?: boolean };
const normal = (x: string) => x.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
/** cari kata di transkrip (baris "[m:ss] teks") & catatan sumber.txt; kembalikan temuan berurutan */
const cariDiFolder = (A: Folder, idx: IndeksAset, kata: string[]): Temuan[] => {
  const out: Temuan[] = [];
  for (const e of idx.files) {
    const cat = normal(`${e.catatan ?? ""} ${e.file}`);
    for (const k of kata) if (cat.includes(k)) out.push({ kode: e.kode, file: e.file, folder: A.rel, detik: e.rentang?.[0] ?? 0, teks: `(catatan/nama file) ${e.catatan && e.catatan !== "-" ? e.catatan : e.file}`, kata: k, semua: true });
    if (!e.transkrip || !existsSync(join(A.d, e.transkrip))) continue;
    for (const baris of readFileSync(join(A.d, e.transkrip), "utf8").split(/\r?\n/)) {
      const m = /^\[(\d+(?::\d+)+)\]\s*(.*)$/.exec(baris);
      if (!m) continue;
      const k = kata.find((x) => normal(m[2]).includes(x));
      if (k) out.push({ kode: e.kode, file: e.file, folder: A.rel, detik: detik(m[1]), teks: m[2].slice(0, 160), kata: k });
    }
  }
  return out;
};
const JENDELA: [number, number] = [8, 14]; // shot di sekitar ucapan: 8 dtk sebelum s/d 14 dtk sesudah

/**
 * Buat/perbarui indeks aset proyek + perpustakaan footage bersama, lalu lembar kontak.
 *  - tanpa `cari`: lembar kontak semua foto & shot (proyek; pustaka hanya bila proyek kosong atau `pustaka: true`)
 *  - `cari` ("miskin, kota, sembako"): transkrip dibuat otomatis, kata dicari di transkrip & catatan; lembar kontak HANYA
 *    shot di sekitar temuan. Video yang tidak memuat kata apa pun (atau tanpa ucapan) → lembar penuh video itu (aman, tidak
 *    ada yang terlewat). Daftar temuan (teks, murah dibaca AI) → aset/temuan.md.
 */
export const indeksAset = async (slug: string, opsi: { transkrip?: boolean; cari?: string; pustaka?: boolean; bahasa?: string; model?: string; log: (s: string) => void }) => {
  const P = folderProyek(slug);
  const L = folderFootage();
  const kata = (opsi.cari ?? "").split(",").map((x) => normal(x.trim())).filter((x) => x.length >= 3);
  const transkrip = opsi.transkrip || kata.length > 0;
  const adaP = adaMedia(P.d);
  const pakaiL = adaMedia(L.d) && (opsi.pustaka || kata.length > 0 || !adaP);
  if (!adaP && !pakaiL) throw new Error(`folder aset kosong: ${P.d} — isi dulu foto/video (tombol 📁 di studio), atau isi perpustakaan footage bersama ${L.d}`);
  const idxP = adaP ? await indeksFolder(P, { ...opsi, transkrip }) : ({ dibuat: new Date().toISOString(), lembar: [], files: [] } as IndeksAset);
  const idxL = pakaiL ? await indeksFolder(L, { ...opsi, transkrip }) : null;
  const sumberList: { A: Folder; idx: IndeksAset }[] = [{ A: P, idx: idxP }, ...(idxL ? [{ A: L, idx: idxL }] : [])];

  let temuan: Temuan[] = [];
  const lembarP: string[] = [];
  const lembarL: string[] = [];
  for (const { A, idx } of sumberList) {
    const sel: { gambar: string; label: string }[] = [];
    const hits = kata.length ? cariDiFolder(A, idx, kata) : [];
    temuan = temuan.concat(hits);
    for (const e of idx.files) {
      const h = hits.filter((t) => t.kode === e.kode);
      if (!kata.length) sel.push(...selFile(A, e));
      else if (h.length && e.jenis === "video") {
        // hanya shot di sekitar ucapan/catatan yang cocok
        // temuan di Catatan/nama file = seluruh video (atau rentang di Catatan, yang sudah membatasi shot saat indeks)
        const dekat = h.some((t) => t.semua) ? (e.shots ?? []) : (e.shots ?? []).filter((s) => h.some((t) => s.selesai >= t.detik - JENDELA[0] && s.mulai <= t.detik + JENDELA[1]));
        sel.push(...selFile(A, e, dekat.length ? dekat : e.shots));
      } else if (h.length || A.prefix === "") {
        // foto yang cocok, atau file PROYEK tanpa temuan (mis. video tanpa ucapan) → semua shot: tidak ada yang terlewat
        sel.push(...selFile(A, e));
      }
      // file PUSTAKA tanpa temuan dilewati (sudah dicari di transkrip & Catatan) — inilah penghematannya
    }
    const l = await buatLembar(A, sel, A.prefix ? `proyek-${slug}` : kata.length ? "cari" : "lembar");
    (A.prefix ? lembarL : lembarP).push(...l);
    if (!A.prefix) idxP.lembar = l;
    else if (idxL && !kata.length) idxL.lembar = l;
    opsi.log(`  ${A.nama}: ${sel.length} sel → ${l.length} lembar kontak${kata.length ? ` (${hits.length} temuan)` : ""}`);
  }
  writeFileSync(P.indeks, JSON.stringify(idxP, null, 2), "utf8");
  if (idxL) writeFileSync(L.indeks, JSON.stringify(idxL, null, 2), "utf8");
  writeFileSync(P.md, ringkasan(slug, idxP, idxL, lembarL, kata), "utf8");
  if (kata.length) {
    const T = [`# Temuan --cari "${opsi.cari}" — ${slug}`, "", `Baca daftar ini DULU (teks, murah). Pilih kandidat per kalimat narasi, lalu buka HANYA lembar kontak yang memuat shot kandidat.`, ""];
    if (!temuan.length) T.push("(tidak ada kata yang ditemukan — lembar kontak berisi semua shot; lihat indeks.md)");
    for (const t of temuan) T.push(`- ${t.kode} ${mmss(t.detik)} [${t.kata}] ${t.teks}  · ${t.folder}/${t.file}`);
    writeFileSync(join(P.d, "temuan.md"), T.join("\n") + "\n", "utf8");
    opsi.log(`✔ --cari: ${temuan.length} temuan → aset/temuan.md (baca dulu sebelum lembar kontak)`);
  }
  opsi.log(`✔ indeks aset ${slug}: ${lembarP.length + lembarL.length} lembar kontak → aset/indeks.md`);
  return idxP;
};

/** indeks perpustakaan footage bersama saja (sekali; dipakai ulang semua proyek) */
export const indeksFootage = async (opsi: { transkrip?: boolean; bahasa?: string; model?: string; log: (s: string) => void }) => {
  const L = folderFootage();
  mkdirSync(L.d, { recursive: true });
  if (!adaMedia(L.d)) throw new Error(`perpustakaan footage masih kosong: ${L.d}`);
  const idx = await indeksFolder(L, opsi);
  idx.lembar = await buatLembar(L, idx.files.flatMap((e) => selFile(L, e)), "lembar");
  writeFileSync(L.indeks, JSON.stringify(idx, null, 2), "utf8");
  writeFileSync(L.md, ringkasan("(pustaka)", idx, null, [], []), "utf8");
  opsi.log(`✔ perpustakaan footage: ${idx.files.length} file, ${idx.lembar.length} lembar kontak → aset-saya/footage/indeks.md`);
  return idx;
};


/** ringkasan untuk AI: lihat lembar kontak (bukan video), baca transkrip/temuan bila perlu, lalu pilih dengan `klip` / `foto` */
const ringkasan = (slug: string, idx: IndeksAset, idxL: IndeksAset | null, lembarL: string[], kata: string[]) => {
  const L = [`# Indeks aset — ${slug}`, "", `Dibuat ${idx.dibuat}. LIHAT lembar kontak di bawah (Read gambar) — JANGAN membuka video utuh.`, ""];
  if (kata.length) L.push(`**--cari aktif** (${kata.join(", ")}): baca aset/temuan.md DULU, lalu buka hanya lembar yang memuat shot kandidat.`, "");
  L.push("## Lembar kontak", ...idx.lembar.map((l) => `- aset/${l.replace(/\\/g, "/")}`), ...lembarL.map((l) => `- aset-saya/footage/${l.replace(/\\/g, "/")} (pustaka bersama)`), "", "## File proyek");
  const baris = (e: AsetFile, rel: string) => {
    const sumber = e.sumber ? ` · sumber: ${e.sumber}${e.tautan && e.tautan !== "-" ? ` (${e.tautan})` : ""}` : " · ⚠ sumber belum dicatat di sumber.txt";
    if (e.jenis === "foto") L.push(`- ${e.kode} foto ${e.file} ${e.lebar}×${e.tinggi}${sumber}${e.catatan ? ` · ${e.catatan}` : ""}`);
    else {
      L.push(`- ${e.kode} video ${e.file} ${mmss(e.durasi ?? 0)} ${e.lebar}×${e.tinggi}, ${e.shots?.length ?? 0} shot${e.adaSuara ? ", ada suara" : ""}${sumber}${e.catatan ? ` · ${e.catatan}` : ""}`);
      if (e.transkrip) L.push(`  transkrip: ${rel}/${e.transkrip.replace(/\\/g, "/")}`);
    }
  };
  for (const e of idx.files) baris(e, "aset");
  if (idxL?.files.length) {
    L.push("", "## Perpustakaan footage bersama (aset-saya/footage — kode berawalan L)");
    for (const e of idxL.files) baris(e, "aset-saya/footage");
  }
  L.push("", "## Memakai", `- klip: npm run ainemo -- klip ${slug} <id-shot, mis. V1-03 / LV2-05> [--mulai m:ss --selesai m:ss] [--suara]`, `- foto: npm run ainemo -- foto ${slug} <kode, mis. F2 / LF1> [--potong | --siluet | --kedalaman | --buram-wajah]`, "- hasil ada di aset/.pakai/ → di scene.json dirujuk sebagai \"aset/<nama>\" (klip dari pustaka disalin ke proyek)");
  return L.join("\n") + "\n";
};

/** file aset berdasarkan kode: proyek (V1, F2) atau perpustakaan footage bersama (LV1, LF2) */
const cariAset = (slug: string, kode: string, jenis: "foto" | "video") => {
  const pustaka = kode.startsWith("L");
  const A = pustaka ? folderFootage() : folderProyek(slug);
  if (!existsSync(A.indeks)) throw new Error(pustaka ? "perpustakaan footage belum diindeks — jalankan: npm run ainemo -- footage --transkrip" : `indeks belum ada — jalankan: npm run ainemo -- aset ${slug}`);
  const idx = JSON.parse(readFileSync(A.indeks, "utf8")) as IndeksAset;
  const e = idx.files.find((x) => x.kode === kode && x.jenis === jenis);
  if (!e) throw new Error(`${jenis} ${kode} tidak ada di indeks ${A.nama}`);
  return { e, path: join(A.d, e.file), A };
};


/** potong klip pendek dari shot (atau rentang bebas di dalam video yang sama) → aset/.pakai/<id>.mp4 */
export const potongKlip = (slug: string, id: string, opsi: { mulai?: number; selesai?: number; suara?: boolean; nama?: string }) => {
  const A = dirAset(slug);
  const { e, path: berkas } = cariAset(slug, id.split("-")[0], "video");
  const sh = e.shots?.find((s) => s.id === id);
  const a = opsi.mulai ?? sh?.mulai;
  const b = opsi.selesai ?? sh?.selesai;
  if (a === undefined || b === undefined || b <= a) throw new Error(`rentang klip tidak valid untuk ${id}`);
  mkdirSync(A.pakai, { recursive: true });
  const out = join(A.pakai, `${opsi.nama ?? id}.mp4`);
  const args = ["-hide_banner", "-v", "error", "-y", "-ss", a.toFixed(2), "-to", b.toFixed(2), "-i", berkas, "-vf", "scale='min(1080,iw)':-2,fps=30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];
  args.push(...(opsi.suara && e.adaSuara ? ["-c:a", "aac", "-b:a", "160k"] : ["-an"]), out);
  execFileSync("ffmpeg", args);
  return { out, durasi: b - a, sumber: e.sumber, tautan: e.tautan };
};

/**
 * siapkan foto → aset/.pakai/:
 *  - default: dikecilkan (maks 1600 px) → <kode>.jpg
 *  - buramWajah: wajah terdeteksi diburamkan dulu (null = semua, [2,3] = nomor dari `wajah`) — anak/orang dilindungi
 *  - potong / siluet: latar dihapus / siluet hitam (pelaku-terduga yang belum jelas) → <kode>-potong.png / <kode>-siluet.png
 *  - kedalaman: + peta kedalaman <kode>-kedalaman.png untuk "foto hidup" (parallax 3D)
 */
export const siapkanFoto = async (
  slug: string,
  kode: string,
  opsi: { potong?: boolean; siluet?: boolean; buramWajah?: number[] | null | false; kedalaman?: boolean; log?: (s: string) => void },
) => {
  const A = dirAset(slug);
  const log = opsi.log ?? (() => {});
  const { e, path: asal } = cariAset(slug, kode, "foto");
  mkdirSync(A.pakai, { recursive: true });
  mkdirSync(A.mini, { recursive: true });
  const sharp = (await import("sharp")).default;
  let src = asal;
  const hasil: string[] = [];
  if (opsi.buramWajah !== undefined && opsi.buramWajah !== false) {
    const { deteksiWajah, buramWajah } = await import("./model-lokal.ts");
    const w = await deteksiWajah(src, log);
    const tmp = join(A.mini, `${kode}-buram.jpg`);
    const n = await buramWajah(src, w, opsi.buramWajah, tmp);
    log(`• ${n} wajah diburamkan`);
    src = tmp;
  }
  if (opsi.potong || opsi.siluet) {
    const out = join(A.pakai, `${kode}${opsi.siluet ? "-siluet" : "-potong"}.png`);
    const r = spawnSync(process.execPath, [join(ENGINE, "scripts", "potong-latar.mjs"), src, out, ...(opsi.siluet ? ["siluet"] : [])], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    if (r.status !== 0) throw new Error(`potong latar gagal: ${(r.stderr || r.stdout).trim()}`);
    hasil.push(out);
  } else {
    const out = join(A.pakai, `${kode}.jpg`);
    await sharp(src).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toFile(out);
    hasil.push(out);
  }
  if (opsi.kedalaman) {
    const { petaKedalaman } = await import("./model-lokal.ts");
    const out = join(A.pakai, `${kode}-kedalaman.png`);
    await petaKedalaman(hasil[0].endsWith(".jpg") ? hasil[0] : src, out, log);
    hasil.push(out);
  }
  return { out: hasil.join(", "), sumber: e.sumber };
};

/** daftar wajah di foto + pratinjau bernomor (.indeks/<kode>-wajah.jpg) — AI melihatnya untuk memilih yang diburamkan */
export const periksaWajah = async (slug: string, kode: string, log: (s: string) => void) => {
  const A = dirAset(slug);
  const { path: asal } = cariAset(slug, kode, "foto");
  mkdirSync(A.mini, { recursive: true });
  const { deteksiWajah, pratinjauWajah } = await import("./model-lokal.ts");
  const w = await deteksiWajah(asal, log);
  const out = join(A.mini, `${kode}-wajah.jpg`);
  await pratinjauWajah(asal, w, out);
  return { wajah: w, pratinjau: out };
};

/** dipanggil `prepare`: salin aset/.pakai/ → public/projects/<slug>/aset/ */
export const salinAsetPakai = (slug: string, publicDir: string) => {
  const { pakai } = dirAset(slug);
  if (!existsSync(pakai)) return 0;
  const tuju = join(publicDir, "aset");
  mkdirSync(tuju, { recursive: true });
  let n = 0;
  for (const f of readdirSync(pakai)) {
    copyFileSync(join(pakai, f), join(tuju, f));
    n++;
  }
  return n;
};

// ---------------------------------------------------------------- AMBIL ASET OTOMATIS (jalan di PC pemilik)
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 ainemo-studio";
const namaAman = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "aset";
const entitas = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
const tanpaHtml = (s: string) => entitas(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** nilai <meta property|name|itemprop="k" content="…"> (urutan atribut bebas) */
export const metaHtml = (html: string, ...kunci: string[]) => {
  for (const k of kunci) {
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
      const nama = tag.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1];
      if (nama?.toLowerCase() !== k.toLowerCase()) continue;
      const isi = tag.match(/\bcontent\s*=\s*"([^"]*)"/i)?.[1] ?? tag.match(/\bcontent\s*=\s*'([^']*)'/i)?.[1];
      if (isi) return entitas(isi).trim();
    }
  }
  return null;
};

/** data artikel dari HTML: judul asli, media, tanggal terbit, foto utama */
export const dataArtikel = (html: string, url: string) => {
  const u = new URL(url);
  const judul = metaHtml(html, "og:title", "twitter:title") ?? (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ? tanpaHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)![1]) : null);
  const media = metaHtml(html, "og:site_name", "application-name") ?? u.hostname.replace(/^www\./, "");
  const tanggal = metaHtml(html, "article:published_time", "og:published_time", "pubdate", "publishdate", "date", "datePublished", "dtm_publish", "content_PublishedDate") ?? html.match(/"datePublished"\s*:\s*"([^"]+)"/)?.[1] ?? null;
  let foto = metaHtml(html, "og:image", "og:image:url", "twitter:image", "twitter:image:src");
  if (foto) foto = new URL(foto, u).toString();
  return { judul, media, tanggal, foto };
};

const unduh = async (url: string, out: string, maksMB = 200) => {
  const r = await fetch(url, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > maksMB * 1e6) throw new Error(`file terlalu besar (${(buf.length / 1e6).toFixed(0)} MB)`);
  writeFileSync(out, buf);
  return buf.length;
};

const catatSumber = (slug: string, baris: string) => {
  const { sumber } = dirAset(slug);
  if (existsSync(sumber) && readFileSync(sumber, "utf8").includes(baris.split(" | ")[0] + " |")) return;
  appendFileSync(sumber, (existsSync(sumber) && !readFileSync(sumber, "utf8").endsWith("\n") ? "\n" : "") + baris + "\n", "utf8");
};

/** artikel berita: simpan foto utama + judul asli/media/tanggal (untuk kartu berita) */
export const ambilArtikel = async (slug: string, url: string, log: (s: string) => void) => {
  const A = dirAset(slug);
  mkdirSync(A.d, { recursive: true });
  const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "id-ID,id;q=0.9,en;q=0.5" } });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  const art = dataArtikel(await r.text(), r.url || url);
  if (!art.judul) throw new Error(`judul artikel tidak ditemukan: ${url}`);
  const host = new URL(url).hostname.replace(/^www\./, "").split(".")[0];
  let file = "";
  if (art.foto) {
    const ext = (extname(new URL(art.foto).pathname).toLowerCase().match(/\.(jpe?g|png|webp)$/)?.[0] ?? ".jpg").replace("jpeg", "jpg");
    file = `berita-${namaAman(host)}-${namaAman(art.judul).slice(0, 36)}${ext}`;
    const n = await unduh(art.foto, join(A.d, file), 30);
    if (n < 8000) throw new Error(`foto artikel terlalu kecil/rusak (${n} byte)`);
    catatSumber(slug, `${file} | ${art.media} | ${url} | foto utama artikel "${art.judul}"${art.tanggal ? `, ${art.tanggal.slice(0, 10)}` : ""}`);
  }
  const daftar: Berita[] = existsSync(A.berita) ? JSON.parse(readFileSync(A.berita, "utf8")) : [];
  if (!daftar.some((b) => b.tautan === url)) daftar.push({ file, judul: art.judul, media: art.media, tanggal: art.tanggal, tautan: url });
  writeFileSync(A.berita, JSON.stringify(daftar, null, 2), "utf8");
  log(`✔ ${art.media}: "${art.judul}"${art.tanggal ? ` (${art.tanggal.slice(0, 10)})` : ""}${file ? ` → aset/${file}` : " (tanpa foto)"}`);
};

/** lisensi yang diterima dari Wikimedia Commons: domain publik, CC0, CC BY (sejalan aturan lisensi proyek) */
export const lisensiBoleh = (s: string) => /^(public domain|pd\b|pd-|cc0|cc by \d|cc-by-\d|cc by$)/i.test(s.trim()) && !/sa/i.test(s);

/** cari & unduh foto/video bebas lisensi dari Wikimedia Commons */
export const ambilCommons = async (slug: string, kata: string, opsi: { jumlah: number; video?: boolean; log: (s: string) => void }) => {
  const A = dirAset(slug);
  mkdirSync(A.d, { recursive: true });
  const q = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: `${kata} filetype:${opsi.video ? "video" : "bitmap"}`,
    gsrnamespace: "6",
    gsrlimit: "40",
    prop: "imageinfo",
    iiprop: "url|extmetadata|size|mime",
    iiurlwidth: "1600",
  });
  const r = await fetch(`https://commons.wikimedia.org/w/api.php?${q}`, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`Wikimedia HTTP ${r.status}`);
  type II = { url: string; thumburl?: string; descriptionurl: string; size: number; width: number; height: number; extmetadata?: Record<string, { value: string }> };
  const j = (await r.json()) as { query?: { pages?: Record<string, { title: string; index: number; imageinfo?: II[] }> } };
  const hal = Object.values(j.query?.pages ?? {}).sort((a, b) => a.index - b.index);
  let n = 0;
  for (const p of hal) {
    if (n >= opsi.jumlah) break;
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const lis = tanpaHtml(ii.extmetadata?.LicenseShortName?.value ?? "");
    if (!lisensiBoleh(lis)) continue;
    if (!opsi.video && Math.max(ii.width, ii.height) < 700) continue;
    if (opsi.video && ii.size > 150e6) continue;
    const pembuat = tanpaHtml(ii.extmetadata?.Artist?.value ?? "tidak diketahui").slice(0, 80);
    const asal = opsi.video ? ii.url : (ii.thumburl ?? ii.url);
    const ext = extname(new URL(asal).pathname).toLowerCase() || (opsi.video ? ".webm" : ".jpg");
    const file = `commons-${namaAman(p.title.replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, ""))}${ext}`;
    if (existsSync(join(A.d, file))) continue;
    try {
      await unduh(asal, join(A.d, file), 160);
    } catch (e) {
      opsi.log(`  ! lewati ${p.title}: ${(e as Error).message}`);
      continue;
    }
    catatSumber(slug, `${file} | Wikimedia Commons — ${pembuat} (${lis}) | ${ii.descriptionurl} | cari: ${kata}`);
    opsi.log(`  ✔ ${file} (${lis})`);
    n++;
  }
  opsi.log(`✔ Wikimedia Commons "${kata}": ${n} ${opsi.video ? "video" : "foto"}`);
  return n;
};

/** cari & unduh foto/video dari Pexels (butuh API key gratis: npm run ainemo -- ambil-aset --pexels-key <key>) */
export const ambilPexels = async (slug: string, kata: string, opsi: { jumlah: number; video?: boolean; log: (s: string) => void }) => {
  const key = pexelsKey();
  if (!key) throw new Error("API key Pexels belum ada — daftar gratis di pexels.com/api lalu: npm run ainemo -- ambil-aset --pexels-key <key>");
  const A = dirAset(slug);
  mkdirSync(A.d, { recursive: true });
  const q = new URLSearchParams({ query: kata, per_page: String(Math.min(40, opsi.jumlah * 2)), locale: "id-ID" });
  const r = await fetch(`https://api.pexels.com/${opsi.video ? "videos/search" : "v1/search"}?${q}`, { headers: { Authorization: key, "User-Agent": UA } });
  if (!r.ok) throw new Error(`Pexels HTTP ${r.status}`);
  const j = (await r.json()) as {
    photos?: { id: number; url: string; photographer: string; alt?: string; src: { large2x: string } }[];
    videos?: { id: number; url: string; user: { name: string }; video_files: { link: string; width: number; height: number; file_type: string }[] }[];
  };
  let n = 0;
  for (const it of (opsi.video ? j.videos : j.photos) ?? []) {
    if (n >= opsi.jumlah) break;
    let asal: string;
    let pembuat: string;
    let ext: string;
    if (opsi.video) {
      const v = it as NonNullable<typeof j.videos>[number];
      const fl = v.video_files.filter((f) => f.file_type === "video/mp4" && Math.min(f.width, f.height) <= 1080).sort((a, b) => b.width * b.height - a.width * a.height)[0];
      if (!fl) continue;
      asal = fl.link;
      pembuat = v.user.name;
      ext = ".mp4";
    } else {
      const p = it as NonNullable<typeof j.photos>[number];
      asal = p.src.large2x;
      pembuat = p.photographer;
      ext = ".jpg";
    }
    const file = `pexels-${namaAman(kata)}-${it.id}${ext}`;
    if (existsSync(join(A.d, file))) continue;
    await unduh(asal, join(A.d, file), 150);
    catatSumber(slug, `${file} | Pexels — ${pembuat} | ${it.url} | cari: ${kata}`);
    opsi.log(`  ✔ ${file}`);
    n++;
  }
  opsi.log(`✔ Pexels "${kata}": ${n} ${opsi.video ? "video" : "foto"}`);
  return n;
};

export const relAset = (slug: string, f: string) => relative(dirAset(slug).d, f).replace(/\\/g, "/");
export const namaFile = basename;

// ---------------------------------------------------------------- DAFTAR BELANJA FOOTAGE (ide 1, pemilik 2026-12-18)
/**
 * aset/belanja.json ditulis AI setelah narasi ada (transkrip MP3): kebutuhan visual per adegan.
 *  sumber: "commons" | "pexels" → diambil otomatis dengan kata kunci `cari`
 *          "artikel"            → foto utama + judul asli dari `url`
 *          "pemilik"            → tidak bisa otomatis (klip YouTube, foto khusus) → masuk daftar cek pemilik
 *          "tanpa-footage"      → adegan peta/grafik/lini masa/kartu, dibuat engine (tanpa aset)
 */
export type Belanja = {
  adegan: number;
  narasi: string;
  butuh: string;
  jenis?: "foto" | "video";
  sumber: "commons" | "pexels" | "artikel" | "pemilik" | "tanpa-footage";
  cari?: string[];
  url?: string;
  saran?: string;
  hasil?: string[];
};

export const jalankanBelanja = async (slug: string, opsi: { jumlah: number; log: (s: string) => void }) => {
  const A = dirAset(slug);
  const f = join(A.d, "belanja.json");
  if (!existsSync(f)) throw new Error(`aset/belanja.json belum ada — AI menulisnya dari narasi (lihat styles/explainer-dokumenter/PANDUAN-ADEGAN.md)`);
  const daftar = (JSON.parse(readFileSync(f, "utf8")) as { kebutuhan: Belanja[] }).kebutuhan;
  const sebelum = () => new Set(readdirSync(A.d));
  for (const b of daftar) {
    if (b.hasil?.length || !["commons", "pexels", "artikel"].includes(b.sumber)) continue;
    const ada = sebelum();
    try {
      if (b.sumber === "artikel" && b.url) await ambilArtikel(slug, b.url, opsi.log);
      else
        for (const k of b.cari ?? []) {
          const n = b.sumber === "pexels" ? await ambilPexels(slug, k, { jumlah: opsi.jumlah, video: b.jenis === "video", log: opsi.log }) : await ambilCommons(slug, k, { jumlah: opsi.jumlah, video: b.jenis === "video", log: opsi.log });
          if (n > 0) break; // kata kunci cadangan hanya dipakai bila yang pertama kosong
        }
    } catch (e) {
      opsi.log(`! adegan ${b.adegan} (${b.butuh}): ${(e as Error).message}`);
    }
    b.hasil = [...sebelum()].filter((x) => !ada.has(x) && x !== "sumber.txt" && x !== "berita.json");
  }
  writeFileSync(f, JSON.stringify({ kebutuhan: daftar }, null, 2), "utf8");
  // daftar cek untuk pemilik
  const L = [`# Daftar belanja footage — ${slug}`, "", "Taruh file yang masih kurang di folder ini (aset/), catat sumbernya di sumber.txt, lalu jalankan indeks aset.", ""];
  const blok = (judul: string, xs: Belanja[], f2: (b: Belanja) => string) => {
    if (!xs.length) return;
    L.push(`## ${judul}`, ...xs.map(f2), "");
  };
  blok("⏳ Perlu kamu cari sendiri", daftar.filter((b) => b.sumber === "pemilik" || (["commons", "pexels", "artikel"].includes(b.sumber) && !b.hasil?.length)), (b) => `- [ ] Adegan ${b.adegan} — ${b.butuh} (${b.jenis ?? "foto"})${b.saran ? ` · saran: ${b.saran}` : ""}${b.cari?.length ? ` · kata kunci: ${b.cari.join(" / ")}` : ""}\n  narasi: "${b.narasi}"`);
  blok("✅ Sudah diambil otomatis", daftar.filter((b) => b.hasil?.length), (b) => `- Adegan ${b.adegan} — ${b.butuh}: ${b.hasil!.join(", ")}`);
  blok("🧩 Tanpa footage (dibuat engine)", daftar.filter((b) => b.sumber === "tanpa-footage"), (b) => `- Adegan ${b.adegan} — ${b.butuh}`);
  writeFileSync(join(A.d, "BELANJA.md"), L.join("\n"), "utf8");
  const kurang = daftar.filter((b) => b.sumber === "pemilik" || (["commons", "pexels", "artikel"].includes(b.sumber) && !b.hasil?.length)).length;
  opsi.log(`✔ belanja ${slug}: ${daftar.filter((b) => b.hasil?.length).length} otomatis, ${daftar.filter((b) => b.sumber === "tanpa-footage").length} tanpa footage, ${kurang} perlu dicari pemilik → aset/BELANJA.md`);
  return { kurang };
};
