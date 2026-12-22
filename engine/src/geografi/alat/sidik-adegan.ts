/**
 * SIDIK ADEGAN studio Geografi (pemilik 2026-12-22, langkah 3; khusus edisi pribadi). Tiga sidik tiap video dibandingkan dengan
 * MAKS_LAMA video terakhir + folder `contoh/`, supaya channel tidak tampak seperti cetakan berulang:
 *  1. KODE   : susunan adegan kustom (angka & nama variabel diabaikan) → menempel contoh/adegan lama lalu mengganti angkanya tetap ketahuan.
 *  2. GAMBAR : komposisi & warna gambar storyboard → adegan yang TERLIHAT sama ketahuan walau kodenya berbeda.
 *  3. NASKAH : kalimat, pembuka, penutup, dan kerangka alur.
 * Riwayat: aset-saya/sidik-adegan-geo.json (milik pengguna, tidak ikut edisi jual). `lama` = video sebelum aturan ini, tetap boleh memakai templat.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import type TS from "typescript";
import { isKit } from "../../../scripts/lib/edition.ts";
import { ENGINE, ROOT } from "../../../scripts/lib/paths.ts";

// dimuat saat dibutuhkan saja: paket pembeli tidak memakai sidik adegan
const muatTs = () => createRequire(import.meta.url)("typescript") as typeof TS;

export const MAKS_LAMA = 10;
/** porsi susunan yang sama: satu bagian adegan / seluruh video */
export const BATAS_KODE_BAGIAN = 0.6;
export const BATAS_KODE_VIDEO = 0.3;
export const BATAS_GAMBAR = 0.9;
const FILE = join(ROOT, "aset-saya", "sidik-adegan-geo.json");
type SidikGambar = { id: string; v: number[]; w: number[] };
type Entri = { slug: string; tanggal: string; judul?: string; kode?: Record<string, number[]>; gambar?: SidikGambar[]; naskah?: SidikNaskah; /** urutan tanda Buku Gerak Kamera */ kamera?: string[] };
type Riwayat = { lama: string[]; video: Entri[] };
export const bacaSidik = (f = FILE): Riwayat => {
  try {
    const j = JSON.parse(readFileSync(f, "utf8")) as Partial<Riwayat>;
    return { lama: j.lama ?? [], video: j.video ?? [] };
  } catch {
    return { lama: [], video: [] };
  }
};
/** aturan "dilarang templat tempel" berlaku? (edisi pribadi, bukan video lama yang sudah disetujui pemilik) */
export const wajibRakitBaru = (slug: string, r = bacaSidik()) => !isKit() && !r.lama.includes(slug);
export const simpanSidik = (slug: string, ubah: Partial<Entri>, f = FILE) => {
  if (isKit() || slug.startsWith("uji-")) return;
  const r = bacaSidik(f);
  const lama = r.video.find((e) => e.slug === slug);
  const baru: Entri = { ...(lama ?? { slug }), ...ubah, slug, tanggal: new Date().toISOString().slice(0, 10) };
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify({ lama: r.lama, video: [...r.video.filter((e) => e.slug !== slug), baru].slice(-30) }));
};
const pembanding = (slug: string, r: Riwayat) => r.video.filter((e) => e.slug !== slug).slice(-MAKS_LAMA);

// ------------------------------------------------------------------ 1. KODE
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const POTONG = 12;
/** potongan susunan tiap bagian (fungsi/komponen tingkat atas) dari satu file adegan */
export const sidikKode = (kode: string): Record<string, number[]> => {
  const ts = muatTs();
  const sf = ts.createSourceFile("a.tsx", kode, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: Record<string, number[]> = {};
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isExportDeclaration(st)) continue;
    const nama = ts.isVariableStatement(st) ? st.declarationList.declarations[0]?.name.getText(sf) : ts.isFunctionDeclaration(st) ? st.name?.text : undefined;
    const tok: string[] = [];
    const jalan = (n: TS.Node) => {
      if (n.getChildCount(sf) === 0) {
        const t = n.getText(sf);
        if (!t.trim()) return;
        if (ts.isNumericLiteral(n)) tok.push("0");
        else if (ts.isStringLiteralLike(n) || n.kind === ts.SyntaxKind.JsxText || n.kind >= ts.SyntaxKind.FirstTemplateToken && n.kind <= ts.SyntaxKind.LastTemplateToken) tok.push("s");
        else if (ts.isIdentifier(n)) {
          const p = n.parent;
          const makna = (ts.isPropertyAccessExpression(p) && p.name === n) || ts.isJsxAttribute(p) || ts.isJsxOpeningLikeElement(p) || ts.isJsxClosingElement(p) || (ts.isPropertyAssignment(p) && p.name === n) || (ts.isCallExpression(p) && p.expression === n);
          tok.push(makna ? t : "i");
        } else if (!/^[;,]$/.test(t)) tok.push(t);
        return;
      }
      n.getChildren(sf).forEach(jalan);
    };
    jalan(st);
    if (tok.length < 90) continue;
    const s = new Set<number>();
    for (let i = 0; i + POTONG <= tok.length; i++) s.add(hash(tok.slice(i, i + POTONG).join(" ")));
    out[nama ?? `bagian-${Object.keys(out).length + 1}`] = [...s];
  }
  return out;
};
let contohCache: Entri[] | null = null;
const sidikContoh = (): Entri[] => {
  if (contohCache) return contohCache;
  const G = join(ENGINE, "src", "geografi");
  const fs = [...readdirSync(join(G, "contoh")).map((f) => join(G, "contoh", f)), ...readdirSync(join(G, "langit")).map((f) => join(G, "langit", f))].filter((f) => f.endsWith(".tsx"));
  contohCache = fs.map((f) => ({ slug: `contoh ${f.split(/[\\/]/).pop()}`, tanggal: "", kode: sidikKode(readFileSync(f, "utf8")) }));
  return contohCache;
};
export const cekKodeAdegan = (slug: string, kode: string, r = bacaSidik()): { errors: string[]; info: string[] } => {
  const errors: string[] = [];
  const baru = sidikKode(kode);
  // komponen templat siap pakai dilarang diimpor ke adegan kustom (menempel templat lewat pintu belakang)
  const reg = join(ENGINE, "src", "cinematic", "registry.tsx");
  const templat = new Set([...readFileSync(reg, "utf8").matchAll(/import \{([^}]+)\} from "\.\.\/geografi\//g)].flatMap((m) => m[1].split(",").map((x) => x.trim())));
  const impor = [...kode.matchAll(/import \{([^}]+)\} from "[^"]*geografi\/([^"]+)"/g)];
  const tempel = impor.flatMap((m) => m[1].split(",").map((x) => x.trim().split(" ")[0]).filter((x) => templat.has(x) || m[2].startsWith("contoh/")));
  if (tempel.length) errors.push(`pribadi/${slug}.tsx mengimpor adegan contoh (${tempel.join(", ")}) — contoh hanya dipelajari; rakit adegannya baru dari alat (bahan, objek, alam, bumi, negara, langit)`);
  const semua = [...sidikContoh(), ...pembanding(slug, r)];
  const milik = new Map<number, string>();
  for (const e of semua) for (const [n, xs] of Object.entries(e.kode ?? {})) for (const x of xs) if (!milik.has(x)) milik.set(x, `${e.slug} › ${n}`);
  let [tot, sama] = [0, 0];
  for (const [n, xs] of Object.entries(baru)) {
    const asal = new Map<string, number>();
    let k = 0;
    for (const x of xs) {
      const m = milik.get(x);
      if (!m) continue;
      k++;
      asal.set(m, (asal.get(m) ?? 0) + 1);
    }
    tot += xs.length;
    sama += k;
    if (xs.length >= 150 && k / xs.length >= BATAS_KODE_BAGIAN) errors.push(`pribadi/${slug}.tsx › ${n}: ${Math.round((k / xs.length) * 100)} % susunannya sama dengan ${[...asal].sort((a, b) => b[1] - a[1])[0][0]} — rancang ulang bentuk, kamera, dan alurnya sesuai naskah ini (mengganti angka saja tidak cukup)`);
  }
  const porsi = tot ? sama / tot : 0;
  if (porsi >= BATAS_KODE_VIDEO) errors.push(`pribadi/${slug}.tsx: ${Math.round(porsi * 100)} % seluruh susunan adegan sama dengan contoh/video lama (maks. ${BATAS_KODE_VIDEO * 100} %)`);
  return { errors, info: [`sidik kode adegan: ${Math.round(porsi * 100)} % sama dengan contoh & ${pembanding(slug, r).length} video terakhir (maks. ${BATAS_KODE_VIDEO * 100} %)`] };
};

// ------------------------------------------------------------------ 2. GAMBAR
const [GX, GY] = [12, 16];
/** komposisi terang-gelap (dinormalkan) + warna rata-rata 3 pita; logo (atas) & subtitle (bawah) tidak ikut */
export const sidikGambar = async (file: string, id: string): Promise<SidikGambar> => {
  const sharp = (await import("sharp")).default;
  const meta = await sharp(file).metadata();
  const [W, H] = [meta.width!, meta.height!];
  const { data } = await sharp(file).extract({ left: 0, top: Math.round(H * 0.1), width: W, height: Math.round(H * 0.6) }).removeAlpha().resize(GX, GY, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const L: number[] = [];
  const w = new Array(9).fill(0);
  for (let i = 0; i < GX * GY; i++) {
    L.push(0.3 * data[i * 3] + 0.59 * data[i * 3 + 1] + 0.11 * data[i * 3 + 2]);
    const b = Math.min(2, Math.floor((Math.floor(i / GX) / GY) * 3));
    for (let c = 0; c < 3; c++) w[b * 3 + c] += data[i * 3 + c] / ((GX * GY) / 3);
  }
  const mu = L.reduce((a, b) => a + b, 0) / L.length;
  const sd = Math.sqrt(L.reduce((a, b) => a + (b - mu) ** 2, 0) / L.length) || 1;
  return { id, v: L.map((x) => Math.round(((x - mu) / sd) * 100) / 100), w: w.map(Math.round) };
};
/** 0..1: komposisi (korelasi) dikali kedekatan warna */
export const miripGambar = (a: SidikGambar, b: SidikGambar) => {
  const kor = a.v.reduce((s, x, i) => s + x * b.v[i], 0) / a.v.length;
  const jarak = Math.sqrt(a.w.reduce((s, x, i) => s + (x - b.w[i]) ** 2, 0) / 9);
  return Math.max(0, kor) * Math.max(0, 1 - Math.max(0, jarak - 12) / 110);
};
export const cekGambarAdegan = (slug: string, gambar: SidikGambar[], r = bacaSidik()): { errors: string[]; tertinggi: number } => {
  const errors: string[] = [];
  let tertinggi = 0;
  const per = new Map<string, SidikGambar[]>();
  for (const g of gambar) per.set(g.id, [...(per.get(g.id) ?? []), g]);
  for (const [id, gs] of per)
    for (const e of pembanding(slug, r)) {
      const cocok = gs.map((g) => (e.gambar ?? []).map((x) => ({ id: x.id, m: miripGambar(g, x) })).sort((a, b) => b.m - a.m)[0]).filter(Boolean);
      const top = Math.max(0, ...cocok.map((c) => c.m));
      tertinggi = Math.max(tertinggi, top);
      const kena = cocok.filter((c) => c.m >= BATAS_GAMBAR);
      if (kena.length >= Math.min(2, gs.length)) {
        errors.push(`adegan "${id}" terlihat ${Math.round(top * 100)} % sama dengan adegan "${kena[0].id}" di video ${e.slug} — ubah komposisi, sudut kamera, dan cahayanya`);
        break;
      }
    }
  return { errors, tertinggi };
};

// ------------------------------------------------------------------ 3. NASKAH
export type SidikNaskah = { kalimat: string[]; g5: number[]; buka: string[] };
const kataNaskah = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/).filter(Boolean);
export const sidikNaskah = (teks: string): SidikNaskah => {
  const kalimat = teks.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
  const k = kataNaskah(teks);
  const g = new Set<number>();
  for (let i = 0; i + 5 <= k.length; i++) g.add(hash(k.slice(i, i + 5).join(" ")));
  return { kalimat: [kalimat[0] ?? "", kalimat[kalimat.length - 1] ?? ""], g5: [...g], buka: kalimat.map((x) => kataNaskah(x)[0] ?? "") };
};
/** panjang urutan bersama terpanjang ÷ kalimat terbanyak: kerangka kata pembuka kalimat */
const lcs = (a: string[], b: string[]) => {
  const d = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]);
  return d[a.length][b.length] / Math.max(1, a.length, b.length);
};
const samaAwal = (a: string, b: string, n: number) => kataNaskah(a).slice(0, n).join(" ") === kataNaskah(b).slice(0, n).join(" ");
export const cekNaskahMirip = (slug: string, teks: string, r = bacaSidik()): { errors: string[]; warnings: string[] } => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const n = sidikNaskah(teks);
  const lain = pembanding(slug, r).filter((e) => e.naskah);
  lain.forEach((e, i) => {
    const l = e.naskah!;
    const S = new Set(l.g5);
    const p = n.g5.filter((x) => S.has(x)).length / Math.max(1, n.g5.length);
    if (p >= 0.08) errors.push(`${Math.round(p * 100)} % rangkaian kata naskah sama dengan video ${e.slug} (maks. 8 %) — tulis ulang dengan kalimat baru`);
    if (samaAwal(n.kalimat[0], l.kalimat[0], 4)) errors.push(`empat kata pembuka sama dengan video ${e.slug} — ganti cara membuka`);
    if (samaAwal(n.kalimat[1], l.kalimat[1], 4)) errors.push(`kalimat penutup dibuka sama dengan video ${e.slug} — ganti cara menutup`);
    const k = lcs(n.buka, l.buka);
    if (k >= 0.6) errors.push(`kerangka kalimat ${Math.round(k * 100)} % sama dengan video ${e.slug} — susun alur cerita yang berbeda`);
    else if (k >= 0.45) warnings.push(`kerangka kalimat ${Math.round(k * 100)} % mirip video ${e.slug}`);
    if (i >= lain.length - 1 && kataNaskah(n.kalimat[0])[0] === kataNaskah(l.kalimat[0])[0]) warnings.push(`kata pertama sama dengan video sebelumnya (${e.slug}) — sebaiknya pola pembuka diganti`);
  });
  return { errors, warnings };
};
/** urutan gerakan kamera video lain (untuk periksaKamera) */
export const kameraLama = (slug: string, r = bacaSidik()) => pembanding(slug, r).filter((e) => e.kamera?.length).map((e) => ({ slug: e.slug, kamera: e.kamera! }));
export const adaSidikFile = () => existsSync(FILE);
