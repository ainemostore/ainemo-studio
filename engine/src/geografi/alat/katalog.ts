/**
 * KATALOG PUSTAKA GEOGRAFI (pemilik 2026-12-22): satu tempat untuk melihat semua yang sudah kita punya.
 *   engine/src/geografi/KATALOG.md        daftar ringkas untuk AI & pemilik (dihitung dari data, bukan ditulis tangan)
 *   docs/katalog-geografi/index.html      versi bergambar (buka dua kali klik)
 * Perintah: npm run ainemo -- katalog-geo   (gambar diambil dari docs/katalog-geografi/gambar/<id>.jpg bila ada)
 */
import { GERAK_KAMERA, ID_GERAK } from "../aturan/gerak-kamera.ts";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ENGINE, PUBLIC, ROOT } from "../../../scripts/lib/paths.ts";
import { KAMUS_VISUAL_NYATA } from "../aturan/kamus-visual-nyata.ts";
import { KEJUJURAN, SEMUA_ANDALAN } from "../aturan/buku-visual.ts";
import { NAMA_SUASANA, UCAPAN } from "../bunyi/bunyi-geo.ts";
import { BENDA_LANGIT, KAWAH, KOMET, WAHANA } from "../data/antariksa-data.ts";
import { ZONA_LEMPENG } from "../data/data-lempeng.ts";
import { KERAJAAN } from "../data/kerajaan.ts";

const RUMAH = join(ENGINE, "src", "geografi");
const DOK = join(ROOT, "docs", "katalog-geografi");
const isi = (f: string): number => (JSON.parse(readFileSync(join(PUBLIC, "geo", f), "utf8")) as { f: unknown[] }).f.length;
const nama = (o: Record<string, { nama?: string }>) => Object.values(o).map((x) => x.nama ?? "").filter(Boolean).join(", ");

type Kartu = { id: string; judul: string; ket: string };
type Bagian = { judul: string; folder: string; jumlah: string; isi: string; kartu: Kartu[] };
const ALAM: Kartu[] = [
  { id: "al-gunung-tropis", judul: "Gunung tropis", ket: "medan 3D, hutan sampai tebing" },
  { id: "al-gunung-salju", judul: "Gunung bersalju", ket: "salju di tempat tinggi & landai" },
  { id: "dim-jarak", judul: "Pegunungan", ket: "rantai panjang, benih dari nama lokasi" },
  { id: "al-lembah-jurang", judul: "Lembah & jurang", ket: "tebing kiri-kanan, air di dasar" },
  { id: "al-jurang-es", judul: "Jurang es", ket: "palung gletser" },
  { id: "dim-kedalaman", judul: "Laut dalam & palung", ket: "menyelam sampai dasar" },
  { id: "dim-lebar", judul: "Sungai & selat", ket: "pepohonan di tepi, air beriak" },
  { id: "al-rawa", judul: "Rawa bakau", ket: "petak lumpur, akar tunjang" },
  { id: "al-tanjung", judul: "Tanjung", ket: "daratan meruncing ke laut" },
  { id: "al-kawah", judul: "Kawah", ket: "bibir tinggi, dasar cekung" },
  { id: "al-gunung-api", judul: "Gunung api & retakan lava", ket: "deretan kerucut, lava membara" },
  { id: "dim-arus", judul: "Pesisir & arus", ket: "laut dengan arah arus" },
  { id: "al-gurun", judul: "Gurun", ket: "bukit pasir & tebing" },
  { id: "dim-iklim", judul: "Daratan beku", ket: "gunung es & kutub" },
  { id: "al-lapisan-es", judul: "Lapisan es", ket: "penampang es di atas batu" },
  { id: "dim-waktu", judul: "Danau/laut surut", ket: "muka air turun" },
  { id: "al-tenggelam", judul: "Pulau tenggelam", ket: "muka air naik" },
];
/** bentuk dari data ketinggian asli (<MedanAsli>, 2026-12-22) — contoh lokasi; tempat mana pun di Bumi bisa dipakai */
const ASLI: Kartu[] = [
  { id: "asli-merapi", judul: "Merapi & Merbabu", ket: "-7,54 · 110,45" },
  { id: "asli-krakatau", judul: "Kepulauan Krakatau", ket: "-6,10 · 105,42, senja" },
  { id: "asli-semeru", judul: "Semeru & Tengger", ket: "-8,11 · 112,92, pagi" },
  { id: "asli-danau", judul: "Danau kaldera", ket: "air mengikuti tepi aslinya" },
  { id: "asli-palung", judul: "Palung Mariana", ket: "dasar laut asli" },
];
const LEMPENG: Kartu[] = [
  { id: "dim-lempeng", judul: "Subduksi", ket: "lempeng laut turun, magma naik" },
  { id: "al-gempa", judul: "Gempa", ket: "gelombang dari titik patah" },
  { id: "al-tumbukan", judul: "Tumbukan benua", ket: "tanah terlipat jadi gunung" },
  { id: "al-pisah", judul: "Lempeng menjauh", ket: "magma mengisi celah" },
  { id: "al-geser", judul: "Sesar geser", ket: "dua blok bergeser ke samping" },
];
const andalan = (f: (id: string) => boolean): Kartu[] => SEMUA_ANDALAN.filter((x) => f(x.andalan.id)).map(({ andalan: a }) => ({ id: a.id, judul: a.nama, ket: `${KEJUJURAN[a.id]} · ${a.templat}` }));

export const isiKatalog = (): Bagian[] => {
  const sudah = new Set([...ALAM, ...LEMPENG].map((k) => k.id));
  return [
    { judul: "Medan asli per lokasi", folder: "alam/medan-asli.tsx", jumlah: "seluruh Bumi (±82° lintang)", isi: "gunung, lembah, danau, pantai, dan dasar laut dari data ketinggian + citra satelit nyata; 8 suasana cahaya yang bisa diubah; cek satu tempat: npm run ainemo -- medan-cek <lat> <lon> <lebarKm>", kartu: ASLI },
    { judul: "Bentang alam", folder: "alam/ · contoh/", jumlah: String(ALAM.length), isi: "medan 3D penuh sampai cakrawala, 8 jenis permukaan (gunung, es, tropis, gurun, vulkanik, pantai, dasar laut, rawa)", kartu: ALAM },
    { judul: "Lempeng & gempa", folder: "lempeng/ · data/data-lempeng.ts", jumlah: `${LEMPENG.length} kejadian, ${Object.keys(ZONA_LEMPENG).length} wilayah asli`, isi: Object.keys(ZONA_LEMPENG).join(", "), kartu: LEMPENG },
    { judul: "Bahan, tumbuhan & bangunan", folder: "bahan/ · objek/", jumlah: "13 bahan, 7 objek, 1 bangunan", isi: "batu pasir, granit, tanah, pasir, kayu, kulit kayu, keramik, kaca, logam, es, batang kurma, daun, air · hutan rimbun, cemara, bakau, kurma, rumput, batu, gunung api · kuil Mesir + perakit bangunan (kotak, putaran, menara)", kartu: [{ id: "pus-bahan", judul: "Bahan", ket: "tekstur dihitung kode" }, { id: "pus-objek", judul: "Tumbuhan & batu", ket: "ribuan batang tetap ringan" }, { id: "pus-kuil", judul: "Kuil Mesir", ket: "bangunan pertama di pustaka" }] },
    { judul: "Antariksa", folder: "langit/ · data/antariksa-data.ts", jumlah: `${Object.keys(BENDA_LANGIT).length} benda langit, ${Object.keys(KOMET).length} komet/asteroid, ${Object.keys(KAWAH).length} kawah tumbukan, ${Object.keys(WAHANA).length} wahana, 1 galaksi`, isi: `${nama(BENDA_LANGIT)} · ${nama(KOMET)} · ${nama(KAWAH)} · ${nama(WAHANA)}`, kartu: andalan((id) => id.startsWith("ant-")) },
    { judul: "Negara, peta & rute", folder: "bumi/ · negara/ · contoh/", jumlah: `${isi("negara-50m.json")} negara, ${readdirSync(join(PUBLIC, "geo", "bendera")).length} bendera, ${isi("kota.json")} kota, ${isi("sungai-50m.json")} sungai, ${isi("danau-50m.json")} danau, ${KERAJAAN.length} kerajaan`, isi: KERAJAAN.map((k) => k.nama).join(", "), kartu: andalan((id) => !id.startsWith("ant-") && !sudah.has(id)) },
    { judul: "Buku Gerak Kamera", folder: "aturan/gerak-kamera.ts · panggung/gerak-kamera.ts", jumlah: `${ID_GERAK.length} gerakan`, isi: "lensa 18–135 mm, goyangan tangan operator, pindah fokus; dipilih menurut rasa kalimat, tidak boleh berulang", kartu: ID_GERAK.map((g) => ({ id: `kam-${g}`, judul: GERAK_KAMERA[g].nama, ket: `${GERAK_KAMERA[g].rasa} · ${GERAK_KAMERA[g].cocok}` })) },
    { judul: "Bunyi", folder: "bunyi/", jumlah: `${NAMA_SUASANA.length} suasana, ${UCAPAN.length} kelompok kejadian`, isi: NAMA_SUASANA.join(", "), kartu: [] },
    { judul: "Aturan", folder: "aturan/", jumlah: `${KAMUS_VISUAL_NYATA.length} pola kata → wujud 3D, ${SEMUA_ANDALAN.length} contoh adegan`, isi: "pemeriksa peta, ukuran, dimensi, langit, kerajaan, label, kamera", kartu: [] },
  ];
};
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
export const tulisKatalog = () => {
  const b = isiKatalog();
  const md = [
    "# Katalog pustaka Geografi",
    "<!-- otomatis: npm run ainemo -- katalog-geo, jangan diedit -->",
    "",
    "**Semua isi folder ini adalah ALAT dan CONTOH, bukan adegan siap tempel** (pemilik 2026-12-22). Alat (bahan, air, bola Bumi, bendera, data) dipakai bebas;",
    "`contoh/` hanya dipelajari caranya, lalu adegannya dirakit baru sesuai naskah. Versi bergambar: `docs/katalog-geografi/index.html`.",
    "",
    "| Folder | Isi |",
    "|---|---|",
    "| `bahan/` | tekstur & air realistis |", "| `objek/` | pohon, batu, gunung api, bangunan + perakitnya |", "| `alam/` | **medan asli per lokasi**, bioma, panggung alam, mistar, label 3D |", "| `lempeng/` | penampang bumi |",
    "| `bumi/` | bola Bumi, peta satelit, medan ketinggian asli |", "| `negara/` | bendera, garis tepi, label, rute |", "| `langit/` | planet, orbit, gerhana, komet, wahana |", "| `panggung/` | kamera, cahaya, tampilan Look A |",
    "| `data/` | lempeng, kerajaan, benda langit |", "| `bunyi/` | suasana & SFX yang mengikuti ucapan |", "| `aturan/` | buku visual, kamus visual, pemeriksa |", "| `contoh/` | adegan contoh (bukan untuk ditempel) |", "| `alat/` | unduh data, uji, katalog |", "| `uji/` | galeri & lembar contoh |",
    "",
    "Di luar folder ini hanya: gambar peta `engine/public/geo/`, tekstur planet `engine/public/antariksa/`, suara `engine/public/pustaka/`, panduan `styles/geografi-3d/`, adegan video `engine/src/cinematic/pribadi/`.",
    "",
    ...b.flatMap((x) => [`## ${x.judul} — ${x.jumlah}`, `Folder: \`${x.folder}\`. ${x.isi}`, ...(x.kartu.length ? ["", ...x.kartu.map((k) => `- \`${k.id}\` ${k.judul}: ${k.ket}`)] : []), ""]),
  ].join("\n");
  writeFileSync(join(RUMAH, "KATALOG.md"), md);
  mkdirSync(DOK, { recursive: true });
  const gbr = (id: string) => { const f = join(DOK, "gambar", `${id}.jpg`); return existsSync(f) ? `<img alt="" src="data:image/jpeg;base64,${readFileSync(f).toString("base64")}">` : `<div class="kosong">belum ada gambar</div>`; };
  const n = b.reduce((a, x) => a + x.kartu.length, 0);
  writeFileSync(join(DOK, "index.html"), `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Katalog Geografi 3D</title><style>
body{margin:0;background:#0f1720;color:#e8eef3;font:16px/1.5 "Plus Jakarta Sans",system-ui,sans-serif}main{max-width:1180px;margin:0 auto;padding:32px 20px 80px}h1{font-size:30px;margin:0 0 4px}h2{font-size:21px;margin:44px 0 2px}p{margin:4px 0;color:#a9bac7}b.j{color:#ffcf7a}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:16px;margin-top:14px}.k img,.kosong{width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:8px;background:#1b2733;display:block}.kosong{display:grid;place-items:center;color:#7d8f9d;font-size:13px}.k strong{display:block;margin-top:7px;font-size:14px;line-height:1.3}.k span{font-size:12.5px;color:#93a6b5}code{color:#8fd3e6;font-size:13px}</style><main>
<h1>Katalog Geografi 3D</h1><p>${n} gambar contoh. Semuanya bahan rujukan: adegan video dirakit baru, bukan ditempel dari sini.</p>
${b.map((x) => `<h2>${esc(x.judul)}</h2><p><b class="j">${esc(x.jumlah)}</b> · <code>${esc(x.folder)}</code></p><p>${esc(x.isi)}</p>${x.kartu.length ? `<div class="g">${x.kartu.map((k) => `<div class="k">${gbr(k.id)}<strong>${esc(k.judul)}</strong><span>${esc(k.ket)}</span></div>`).join("")}</div>` : ""}`).join("\n")}
</main></html>`);
  return { bagian: b.map((x) => `${x.judul}: ${x.jumlah}`), tanpaGambar: b.flatMap((x) => x.kartu).filter((k) => !existsSync(join(DOK, "gambar", `${k.id}.jpg`))).map((k) => k.id) };
};
