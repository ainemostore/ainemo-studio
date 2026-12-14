/**
 * Program G · Galeri katalog visual (docs/katalog-visual.html) dari still proyek `katalog`.
 * Cara memperbarui (setiap ada gerak/objek/templat baru yang di-ACC):
 *   1. tambah adegan di docs/katalog/scene.json + entri sejajar di docs/katalog/meta.json (grup, nama, kode, pakai?)
 *   2. salin keduanya ke projects/katalog/ lalu jalankan still proyek `katalog` (studio atau `npm run ainemo -- still katalog`)
 *   3. `node scripts/katalog.ts` → menulis docs/katalog-visual.html (gambar JPEG kecil tertanam), lalu hapus projects/katalog/
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "./lib/paths.ts";

type Meta = { grup: string; nama: string; kode: string; pakai?: string };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const stillDir = join(ROOT, "projects", "katalog", "build", "stills");
const meta = JSON.parse(readFileSync(join(ROOT, "docs", "katalog", "meta.json"), "utf8")) as Meta[];
const files = readdirSync(stillDir).filter((f) => f.endsWith(".png")).sort();
if (files.length !== meta.length) throw new Error(`jumlah still (${files.length}) ≠ entri meta (${meta.length}) — jalankan still proyek katalog dulu`);
const tmp = mkdtempSync(join(tmpdir(), "katalog-"));
const groups = new Map<string, string[]>();
files.forEach((f, i) => {
  const out = join(tmp, `${i}.jpg`);
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", join(stillDir, f), "-vf", "scale=360:-1", "-q:v", "4", out]);
  if (r.status !== 0) throw new Error(`ffmpeg gagal: ${r.stderr}`);
  const m = meta[i];
  const img = `data:image/jpeg;base64,${readFileSync(out).toString("base64")}`;
  const how = m.pakai ?? `scene.json: <code>${esc(m.kode)}</code>`;
  const card = `<figure><img src="${img}" alt="${esc(m.nama)}"><figcaption><b>${esc(m.nama)}</b><span>${how}</span></figcaption></figure>`;
  groups.set(m.grup, [...(groups.get(m.grup) ?? []), card]);
});
const judul: Record<string, string> = {
  Gerak: "Gerak manekin (di-ACC)",
  Komponen: "Objek & komponen adegan",
  "Templat baru": "Templat scene.json baru (program B/E)",
  "Templat lama": "Templat scene.json yang sudah ada",
};
const body = [...groups].map(([g, cards]) => `<h2>${esc(judul[g] ?? g)}</h2><div class="grid">${cards.join("")}</div>`).join("");
const tanggal = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const doc = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Katalog visual · sinematik-manekin</title><style>
:root{--bg:#070b14;--panel:#0e1524;--line:#1f2a40;--text:#e8eefc;--muted:#93a3c4;--accent:#2fe0c0}*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 Inter,system-ui,sans-serif}header{padding:32px 24px 8px;max-width:1280px;margin:auto}
h1{font:800 28px/1.2 "Plus Jakarta Sans",Inter,sans-serif;margin:0 0 6px}header p{color:var(--muted);margin:0 0 4px;max-width:900px}
main{max-width:1280px;margin:auto;padding:0 24px 48px}h2{font:700 19px/1.3 "Plus Jakarta Sans",Inter,sans-serif;margin:34px 0 14px;padding-bottom:8px;border-bottom:1px solid var(--line)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px}figure{margin:0;background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden}
img{display:block;width:100%;aspect-ratio:9/16;object-fit:cover;background:#000}figcaption{padding:10px 12px 12px;display:flex;flex-direction:column;gap:4px}
figcaption b{font-size:14px}figcaption span{color:var(--muted);font-size:12px}code{color:var(--accent);font:12px/1.4 ui-monospace,Consolas,monospace;word-break:break-word}
</style></head><body><header><h1>Katalog visual · sinematik-manekin</h1>
<p>Semua gerak, objek, dan templat yang sudah disetujui per ${tanggal}. Pilih dengan menyebut <b>nama</b> di baris Catatan
(mis. "pakai benar-salah: salah lari, benar jalan"). Rincian parameter: <code>.claude/skills/ainemo/references/sinematik.md</code>.</p>
<p>Gerak baru dibuat hanya bila topik membutuhkannya, lalu ditambahkan ke katalog ini.</p></header><main>${body}</main></body></html>`;
writeFileSync(join(ROOT, "docs", "katalog-visual.html"), doc, "utf8");
console.log(`✔ docs/katalog-visual.html (${files.length} gambar)`);
