/**
 * PANDUAN GEOGRAFI PER KATEGORI (Gelombang 0B, 2026-12-22). Dulu AI membaca ±112 KB panduan Geografi di setiap proyek, dan tabelnya
 * ditulis tangan sehingga sering ketinggalan. Sekarang: STYLE.md (inti pendek) + SATU file kategori + dimensi.md. Tabel di antara
 * penanda `<!-- otomatis -->` dibuat dari buku-visual.ts: `npm run ainemo -- panduan-geo`. `uji-pemeriksa` gagal bila tidak sinkron.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { ANDALAN_ANTARIKSA, ANDALAN_DIMENSI, BUKU_VISUAL, KEJUJURAN, PANDUAN_KATEGORI, type Andalan } from "../aturan/buku-visual.ts";
import { CATEGORIES } from "../../scene/catalog.ts";
import { KERAJAAN, labelMasa } from "../data/kerajaan.ts";
import { ROOT } from "../../../scripts/lib/paths.ts";

const DIR = join(ROOT, "styles", "geografi-3d");
const A = "<!-- otomatis: dibuat oleh `ainemo panduan-geo`, jangan diedit -->";
const Z = "<!-- /otomatis -->";
const sel = (s: string) => s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
const tabel = (xs: Andalan[]) =>
  [
    "| andalan | templat | dikunci | wajib diisi | gambar | kapan dipakai |",
    "|---|---|---|---|---|---|",
    ...xs.map((a) => `| \`${a.id}\` ${sel(a.nama)} | \`${a.templat}\` | \`${sel(JSON.stringify(a.wajib))}\` | ${a.perlu.map((p) => `\`${p}\``).join(", ") || "—"} | ${KEJUJURAN[a.id] ?? "?"} | ${sel(a.untuk)} |`),
  ].join("\n");
const contoh = (xs: Andalan[]) =>
  ["Contoh `params` (isi ganti sesuai narasi):", "```json", ...xs.map((a) => JSON.stringify({ cinematic: a.templat, params: { andalan: a.id, ...Object.fromEntries(Object.entries(a.contoh).filter(([k]) => !/^hud/.test(k))) } })), "```"].join("\n");

/** nama file (relatif styles/geografi-3d) → isi bagian otomatis */
export const bagianOtomatis = (): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [kat, file] of Object.entries(PANDUAN_KATEGORI)) {
    const b = BUKU_VISUAL[kat];
    const isi = [`Tema: **${b.tema.nama}** · mood musik: ${(CATEGORIES as Record<string, { mood?: string }>)[kat]?.mood ?? "ikut katalog"}`, "", tabel(b.andalan), "", contoh(b.andalan)];
    if (kat === "Sejarah di Peta") isi.push("", "Kerajaan yang dikenal pemeriksa (nama · masa · negara modern di wilayahnya):", ...KERAJAAN.map((k) => `- ${k.nama} · ${labelMasa({ tahun: k.masa[0] })}–${labelMasa({ tahun: k.masa[1] })} · ${k.wilayah.join(" ")}`));
    out[`kategori/${file}.md`] = isi.join("\n");
  }
  out["dimensi.md"] = [tabel(ANDALAN_DIMENSI), "", contoh(ANDALAN_DIMENSI), "", `Lintas-kategori lain: ${ANDALAN_ANTARIKSA.length} andalan \`ant-*\` (rincian: kategori/${PANDUAN_KATEGORI["Antariksa & Tata Surya"]}.md).`].join("\n");
  return out;
};

const pasang = (lama: string, isi: string, judul: string) => {
  const blok = `${A}\n${isi}\n${Z}`;
  const i = lama.indexOf("<!-- otomatis");
  const j = lama.indexOf(Z);
  return i >= 0 && j > i ? lama.slice(0, i) + blok + lama.slice(j + Z.length) : `# ${judul}\n\n${blok}\n${lama ? `\n${lama}` : ""}`;
};
/** file yang bagian otomatisnya tidak sama dengan buku-visual.ts */
export const panduanTertinggal = (root = ROOT): string[] =>
  Object.entries(bagianOtomatis())
    .filter(([f, isi]) => {
      const p = join(root, "styles", "geografi-3d", f);
      return !existsSync(p) || !readFileSync(p, "utf8").replace(/\r\n/g, "\n").includes(`${A}\n${isi}\n${Z}`);
    })
    .map(([f]) => f);
export const tulisPanduanGeo = (): string[] => {
  mkdirSync(join(DIR, "kategori"), { recursive: true });
  const ubah: string[] = [];
  for (const [f, isi] of Object.entries(bagianOtomatis())) {
    const p = join(DIR, f);
    const lama = existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : "";
    const judul = f === "dimensi.md" ? "Andalan dimensi (lintas-kategori)" : (Object.entries(PANDUAN_KATEGORI).find(([, x]) => `kategori/${x}.md` === f)?.[0] ?? f);
    const baru = pasang(lama, isi, judul);
    if (baru !== lama) {
      writeFileSync(p, baru, "utf8");
      ubah.push(f);
    }
  }
  return ubah;
};
