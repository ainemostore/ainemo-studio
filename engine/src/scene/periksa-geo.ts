/**
 * PEMERIKSA WAJIB studio Geografi 3D Maps (keputusan pemilik 2026-12-17; diperbarui v7 Hibrida Kustom 2026-12-21).
 * Dipanggil validator (validate, storyboard, render): setiap temuan di sini = ERROR → render ditolak. Murni (tanpa React/three/fs).
 *  1. Arsitektur Hibrida v7: setiap adegan WAJIB memakai andalan kategori Buku Visual / dimensi lintas-kategori, ATAU
 *     adegan 3D kustom unik per topik (`params.andalan: "kustom"` di `src/cinematic/pribadi/<slug>.tsx`, otomatis terhapus saat `clean`).
 *  2a. Negara yang tampil (sorot, fokus, negara, data, tujuan, bendera titik) WAJIB disebut di narasi adegan itu
 *      (nama negaranya atau nama benuanya untuk data satu benua).
 *  2b. Globe besar: negara/rute di adegan globe harus muat di belahan depan bola (perkiraan sudut) — bila tidak, pakai
 *      andalan peta. (Ukuran globe ≥ 80 % tinggi layar dan negara terpotong diperiksa lagi per frame saat still/render.)
 *  2d. Templat sama maks. 2× berturut-turut; templat dimensi sama maks. 2× per video (`MAKS_DIMENSI_PER_VIDEO = 2`); globe maks. 25 % durasi video.
 *  2e. Angka HUD WAJIB diucapkan narasi di adegannya; mesin membuat hitungannya penuh tepat saat angka diucapkan.
 */
import { BENDA_LANGIT, cariBenda, FITUR, KAWAH, KOMET, kunciLangit, narasiAntariksa, WAHANA } from "./antariksa-data.ts";
import { ANDALAN_ANTARIKSA, ANDALAN_DIMENSI, bukuKategori, cariAndalan, kotakUmumLL, paramsAndalan } from "./buku-visual.ts";
import { angkaHud, waktuUcapAngka } from "./angka-ucap.ts";
import type { CaptionWord, ProjectSpec } from "./schema.ts";
import type { ResolvedScene } from "./timing.ts";
import { ALIAS, cariNegara, intiNegara, pusatNegara, type Negara } from "../cinematic/geo-core.ts";
import { STUDIOS } from "./studios.ts";

export type KotaRingkas = { n: string; a3: string; lat: number; lon: number };
export type HasilPeriksa = { errors: string[]; warnings: string[]; info: string[] };

/**
 * POLISI LOGIKA DIMENSI SPASIAL (Geografi v5, disetujui pemilik 2026-12-20):
 * Mencocokkan besaran/fenomena yang dibahas narasi dengan perspektif 3D yang logis sehingga AI tidak bisa lagi
 * asal menempelkan peta datar (`peta-dunia`/`globe`/`peta-negara`) saat narasi membahas kedalaman, jurang,
 * ketinggian gunung, lempeng, lebar, jarak, perbandingan luas, arus/aliran, suhu ekstrem, atau perubahan waktu.
 */
export type DimensiGeo =
  | "KEDALAMAN"
  | "JURANG"
  | "KETINGGIAN"
  | "LAPISAN_LEMPENG"
  | "LEBAR"
  | "JARAK_PETA"
  | "JARAK"
  | "LUAS"
  | "ARUS_ALIRAN"
  | "IKLIM_SUHU"
  | "PERUBAHAN_WAKTU";

type AturanDimensi = {
  dimensi: DimensiGeo;
  pola: RegExp;
  andalanWajib: string;
  saran: string;
  cocok: (cinematic: string, params: Record<string, unknown>) => boolean;
};

export const POLA_GARIS_RUTE =
  /\b(jarak\w*|rute\w*|batas|perbatasan|garis batas|jalur\w*|terusan|kanal|jalan|tol|lintasan|koridor|selat|pelayaran|penerbangan|ekspedisi|rel kereta|pipa|kabel bawah laut|sungai|sepanjang|menghubungkan|melintasi|menyeberangi)\b/i;

/**
 * DETEKTOR NASKAH GARIS PANJANG / RUTE (keputusan pemilik 2026-12-21):
 * Garis cahaya panjang (`RuteMenyala` di `terbang-bumi`) HANYA boleh muncul jika kalimat narasi adegan
 * benar-benar membahas jarak, rute, batas, jalur, terusan, jalan, lintasan, koridor, selat, sungai, atau pelayaran/penerbangan.
 */
export const narasiButuhGarisRute = (teks: string | null | undefined): boolean =>
  typeof teks === "string" && teks.trim().length > 0 && POLA_GARIS_RUTE.test(teks);

export const ATURAN_DIMENSI: AturanDimensi[] = [
  {
    dimensi: "JURANG",
    pola: /\b(jurang|ngarai|grand canyon|tebing curam|tebing sedalam|dasar jurang|dasar lembah|kawah sedalam|lembah curam|lembah sedalam)\b/i,
    andalanWajib: "dim-jurang",
    saran: 'pakai andalan "dim-jurang" (templat "potongan-vertikal") agar jurang/ngarai digambarkan lewat potongan tebing 3D + kamera menukik dari bibir ke dasar',
    cocok: (c, p) => (c === "potongan-vertikal" && p.mode === "jurang") || c === "terbang-bumi",
  },
  {
    dimensi: "KEDALAMAN",
    pola: /\b(kedalaman\w*|sedalam|palung|dasar laut|dasar samudra|dasar sungai|dasar danau|bawah permukaan laut|menyelam sejauh|menyelam sedalam|turun sedalam)\b/i,
    andalanWajib: "dim-kedalaman",
    saran: 'pakai andalan "dim-kedalaman" (templat "potongan-vertikal") agar kedalaman digambarkan lewat potongan penampang bawah air 3D + kamera menyelam turun',
    cocok: (c, p) => c === "potongan-vertikal" && p.mode === "kedalaman",
  },
  {
    dimensi: "KETINGGIAN",
    pola: /\b(ketinggian\w*|setinggi|menjulang|puncak tertinggi|mdpl|di atas permukaan laut|air terjun setinggi|gunung setinggi)\b/i,
    andalanWajib: "dim-ketinggian",
    saran: 'pakai andalan "dim-ketinggian" (templat "potongan-vertikal") agar ketinggian digambarkan lewat potongan gunung 3D + kamera merayap naik menengadah',
    cocok: (c, p) => (c === "potongan-vertikal" && p.mode === "ketinggian") || c === "terbang-bumi",
  },
  {
    dimensi: "LAPISAN_LEMPENG",
    pola: /\b(lempeng tektonik|subduksi|kerak bumi|patahan|megathrust|magma|cincin api|tumbukan lempeng|lempeng samudra|lempeng benua|ketebalan es|lapisan es setebal)\b/i,
    andalanWajib: "dim-lempeng",
    saran: 'pakai andalan "dim-lempeng" (templat "potongan-vertikal") agar tumbukan/lapisan kerak bumi 3D terlihat nyata',
    cocok: (c, p) => c === "potongan-vertikal" && p.mode === "lempeng",
  },
  {
    dimensi: "LEBAR",
    pola: /\b(lebarnya|selebar|lebar sungai|lebar selat|lebar terusan|lebar kawah|berdiameter|diameter sekitar|jarak antar tepi|dua tepi)\b/i,
    andalanWajib: "dim-lebar",
    saran: 'pakai andalan "dim-lebar" (templat "ukur-bentang") agar lebar digambarkan lewat garis pengukur 3D dua arah melintang antar tepi',
    cocok: (c, p) => (c === "ukur-bentang" && p.mode === "lebar") || c === "terbang-bumi",
  },
  {
    dimensi: "JARAK",
    pola: /\b(jarak\s+(?:dari\s+)?[a-z\u00C0-\u017F]+(?:\s+[a-z\u00C0-\u017F]+)?\s+(?:ke|sampai|hingga|menuju)|jaraknya|sejauh|panjangnya|sepanjang|membentang sepanjang|terbentang sejauh|jarak tempuh|panjang sungai|panjang terusan|panjang batas)\b/i,
    andalanWajib: "dim-jarak-peta",
    saran: 'pakai andalan "dim-jarak-peta" (templat "rute", peta satelit nyata) untuk jarak antar kota/negara/benua, atau "dim-jarak" (templat "ukur-bentang") khusus panjang pegunungan/sungai/retakan fisik',
    cocok: (c, p) => (c === "ukur-bentang" && p.mode === "jarak") || c === "rute" || c === "terbang-bumi",
  },
  {
    dimensi: "LUAS",
    pola: /\b(kali lebih luas|kali lipat luas|seluas|setara(?: .{1,24})? luas|luasnya mencapai|perbandingan luas)\b/i,
    andalanWajib: "dim-luas",
    saran: 'pakai andalan "dim-luas" (templat "banding-luas"), "ukuran-asli", "peta-data", "manekin-skala", atau antariksa dengan `tempel` negara ("ant-deret-ukuran"/"ant-planet-dekat") agar perbandingan luas terlihat nyata',
    // Mesin Langit (2026-12-22): luas negara vs benda langit = siluet negara ASLI ditempel di planet (params.tempel)
    cocok: (c, p) => c === "banding-luas" || c === "ukuran-asli" || c === "peta-data" || c === "manekin-skala" || c === "globe" || ((c === "deret-planet" || c === "planet-dekat") && !!p.tempel),
  },
  {
    dimensi: "ARUS_ALIRAN",
    pola: /\b(arus laut|arus teluk|arus hangat|arus dingin|angin monsun|angin pasat|aliran sungai|mengalir dari|jalur pelayaran tersibuk|ribuan kapal melintas)\b/i,
    andalanWajib: "dim-arus",
    saran: 'pakai andalan "dim-arus" (templat "dinamika-peta") agar arus/aliran digambarkan dengan pita aliran bergerak nyata',
    cocok: (c, p) => (c === "dinamika-peta" && p.mode === "arus") || c === "rute" || c === "terbang-bumi",
  },
  {
    dimensi: "IKLIM_SUHU",
    pola: /\b(suhu ekstrem|suhunya mencapai|minus \d+|derajat cel[cs]ius|membeku di suhu|terpanas di bumi|terdingin di bumi|curah hujan tertinggi)\b/i,
    andalanWajib: "dim-iklim",
    saran: 'pakai andalan "dim-iklim" (templat "dinamika-peta") agar suhu/iklim ekstrem digambarkan lewat peta termal 3D & skala suhu',
    cocok: (c, p) => c === "dinamika-peta" && p.mode === "iklim",
  },
  {
    dimensi: "PERUBAHAN_WAKTU",
    pola: /\b(menyusut|mengering|berkurang drastis|luasnya hilang|perlahan tenggelam|dulu dan sekarang|dulu vs sekarang|dalam \d+ tahun terakhir|berubah dari tahun|pangea terbelah)\b/i,
    andalanWajib: "dim-waktu",
    saran: 'pakai andalan "dim-waktu" (templat "dinamika-peta") agar perubahan wilayah dari waktu ke waktu terlihat morphing langsung di 1 adegan',
    cocok: (c, p) => c === "dinamika-peta" && p.mode === "waktu",
  },
];

/** deteksi semua dimensi spasial yang secara eksplisit dibahas kalimat narasi */
export const deteksiDimensiNarasi = (teks: string): DimensiGeo[] => {
  const out = ATURAN_DIMENSI.filter((a) => a.pola.test(teks)).map((a) => a.dimensi);
  // "jurang sedalam ..." tanpa kata air/laut/palung/sungai/danau = JURANG murni, bukan kedalaman air
  if (out.includes("JURANG") && out.includes("KEDALAMAN") && !/\b(laut|samudra|palung|sungai|danau|air|menyelam)\b/i.test(teks)) {
    return out.filter((d) => d !== "KEDALAMAN");
  }
  return out;
};

/** batas: globe maks. 25 % video; templat sama maks. 2× berturut-turut */
export const BATAS_GLOBE = 0.25;
export const MAKS_BERUNTUN = 2;
/**
 * globe besar: bola mengisi 84–90 % tinggi layar sehingga lebih lebar dari layar 9:16. Titik negara/rute diproyeksikan dengan
 * kamera globe terbesar (isi 90 %, fov 32°, perspektif) setelah ditambah putaran globe & ayunan kamera ±4°:
 * harus berada di x 2–98 % dan y 3–97 % layar (sama dengan pengawas per frame).
 */
export const BATAS_X_GLOBE = 0.54; // setengah lebar layar (dalam satuan setengah tinggi) × 0,96
export const BATAS_Y_GLOBE = 0.94;
const TAN16 = Math.tan((16 * Math.PI) / 180);
const D_GLOBE = 1 / Math.sin(Math.atan(0.9 * TAN16)); // jarak kamera dalam jari-jari bola
/** proyeksi titik (lon/lat) di globe yang diputar ke `pusat` → koordinat layar (satuan setengah tinggi), null = di belakang */
export const layarGlobe = (pusat: { lon: number; lat: number }, q: { lon: number; lat: number }) => {
  const r = Math.PI / 180;
  const dl = (((q.lon - pusat.lon + 540) % 360) - 180) * r;
  const x = Math.cos(q.lat * r) * Math.sin(dl);
  const y = Math.cos(pusat.lat * r) * Math.sin(q.lat * r) - Math.sin(pusat.lat * r) * Math.cos(q.lat * r) * Math.cos(dl);
  const z = Math.sin(pusat.lat * r) * Math.sin(q.lat * r) + Math.cos(pusat.lat * r) * Math.cos(q.lat * r) * Math.cos(dl);
  if (z <= 0.05) return null;
  const k = 1 / (D_GLOBE - z) / TAN16;
  return { x: x * k, y: y * k };
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");

/** nama benua (Natural Earth `c`) → nama Indonesia yang dianggap menyebut benua itu */
const BENUA_ID: Record<string, string[]> = {
  Africa: ["afrika"],
  Europe: ["eropa"],
  Asia: ["asia"],
  "North America": ["amerikautara", "amerika"],
  "South America": ["amerikaselatan", "amerikalatin", "amerika"],
  Oceania: ["oseania", "pasifik"],
  Antarctica: ["antartika", "antarktika"],
};
const NAMA_BENUA = new Set(Object.values(BENUA_ID).flat());

const POLA_BENTANG_ALAM_FISIK =
  /\b(pegunungan|gunung|punggung tengah samudra|mid-ocean ridge|retakan|patahan|sungai|gletser|ngarai|jurang|palung|terusan|kanal|selat|kaldera|kawah|lembah|tebing|delta)\b/i;

const KOTA_POPULER_JARAK = new Set([
  "sabang", "merauke", "jakarta", "surabaya", "bandung", "medan", "makassar", "denpasar", "bali", "aceh", "papua",
  "kalimantan", "sumatra", "sumatera", "jawa", "sulawesi", "maluku",
  "london", "istanbul", "lisbon", "moskow", "moscow", "paris", "berlin", "roma", "rome", "madrid", "athena", "athens",
  "amsterdam", "wina", "vienna", "praha", "warsawa", "dublin", "stockholm", "oslo", "helsinki",
  "tokyo", "seoul", "beijing", "shanghai", "hongkong", "singapura", "bangkok", "manila", "hanoi", "kualalumpur",
  "newyork", "losangeles", "chicago", "miami", "sanfrancisco", "toronto", "vancouver",
  "sydney", "melbourne", "perth", "auckland", "kairo", "cairo", "lagos", "nairobi", "capetown", "dubai", "riyadh", "delhi", "mumbai",
]);

/**
 * DETEKTOR JARAK ANTAR KOTA / NEGARA / BENUA (keputusan pemilik 2026-12-21):
 * Membedakan jarak geografis antar kota/negara/pulau (WAJIB peta satelit `dim-jarak-peta` / `rute`)
 * dari panjang bentang alam fisik seperti pegunungan/sungai/retakan (`dim-jarak` / `ukur-bentang`).
 */
export const isJarakKotaNegara = (
  teks: string,
  params: Record<string, unknown>,
  negara?: Negara[] | null,
  kota?: KotaRingkas[] | null,
): boolean => {
  const semua = [
    teks,
    typeof params.dari === "string" ? params.dari : "",
    typeof params.ke === "string" ? params.ke : "",
    typeof params.lokasi === "string" ? params.lokasi : "",
  ].join(" ");
  if (POLA_BENTANG_ALAM_FISIK.test(semua)) return false;
  const adaUjung = (q: unknown): boolean => {
    if (typeof q !== "string" || !q.trim()) return false;
    const k = norm(q);
    if (!k) return false;
    if (NAMA_BENUA.has(k) || KOTA_POPULER_JARAK.has(k)) return true;
    if (negara?.some((x) => namaNegara(x).includes(k))) return true;
    if (kota?.some((c) => norm(c.n) === k)) return true;
    return false;
  };
  if (adaUjung(params.dari) || adaUjung(params.ke)) return true;
  const kata = teks.split(/\s+/).filter(Boolean);
  const tok = tokenNarasi(kata);
  for (const k of KOTA_POPULER_JARAK) if (muncul(k, tok)) return true;
  for (const b of NAMA_BENUA) if (muncul(b, tok)) return true;
  if (negara?.some((x) => namaNegara(x).some((v) => muncul(v, tok)))) return true;
  if (kota?.some((c) => c.n.length >= 4 && muncul(norm(c.n), tok))) return true;
  return false;
};

/** kalimat narasi (dari caption per kata) dengan waktunya */
export const kalimatCaption = (captions: CaptionWord[]) => {
  const out: { mulai: number; akhir: number; kata: string[]; teks: string }[] = [];
  let cur: CaptionWord[] = [];
  const tutup = () => {
    if (!cur.length) return;
    out.push({ mulai: cur[0].startMs / 1000, akhir: cur[cur.length - 1].endMs / 1000, kata: cur.map((c) => c.text), teks: cur.map((c) => c.text.trim()).join(" ") });
    cur = [];
  };
  for (const c of captions) {
    cur.push(c);
    if (/[.?!]["”']?\s*$/.test(c.text.trim())) tutup();
  }
  tutup();
  return out;
};

/** token narasi ter-normalisasi (+ versi tanpa akhiran -nya/-lah/-pun) */
const tokenNarasi = (kata: string[]) => {
  const t = kata.map((k) => norm(k)).filter(Boolean);
  return [t, t.map((x) => (x.length > 5 ? x.replace(/(nya|lah|pun)$/, "") : x))];
};
/** apakah `kunci` (nama ter-normalisasi tanpa spasi) muncul sebagai 1–5 kata berurutan */
const muncul = (kunci: string, daftar: string[][]) => {
  if (!kunci) return false;
  for (const t of daftar)
    for (let i = 0; i < t.length; i++) {
      let s = "";
      for (let k = i; k < Math.min(t.length, i + 5); k++) {
        s += t[k];
        if (s === kunci) return true;
        if (s.length >= kunci.length) break;
      }
    }
  return false;
};
const namaNegara = (x: Negara) => {
  const v = new Set([x.id, x.n, x.en].filter(Boolean).map(norm));
  for (const [k, a3] of Object.entries(ALIAS)) if (a3 === x.a3 && k.length >= 3) v.add(k);
  return [...v];
};

/** nama tampil (label) benda/kota/kawah → bentuk pendek yang wajar diucapkan: "Kawah Gale (Curiosity)" → gale */
const namaPendek = (nama: string) => nama.replace(/\(.*?\)/g, "").replace(/^\s*(kawah|cekungan|komet|asteroid|wahana)\s+/i, "").trim();
const TEMPLAT_LANGIT = new Set(ANDALAN_ANTARIKSA.map((a) => a.templat));
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : "")).filter(Boolean) : typeof v === "string" && v ? [v] : []);

const titikNegara = (x: Negara) => intiNegara(x).flatMap((p) => p[0]).map(([lon, lat]) => ({ lon, lat }));
const pusatBola = (pts: { lon: number; lat: number }[]) => {
  const r = Math.PI / 180;
  let X = 0;
  let Y = 0;
  let Z = 0;
  for (const p of pts) {
    X += Math.cos(p.lat * r) * Math.cos(p.lon * r);
    Y += Math.cos(p.lat * r) * Math.sin(p.lon * r);
    Z += Math.sin(p.lat * r);
  }
  return { lon: Math.atan2(Y, X) / r, lat: Math.atan2(Z, Math.hypot(X, Y)) / r };
};

const mercY = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (Math.max(-88, Math.min(88, lat)) * Math.PI) / 360)) * 180) / Math.PI;
/**
 * apakah wilayah (lon/lat) muat di peta datar 9:16 tanpa melihat lewat kutub (kamera tegak dari atas, isi 95 % area aman). `y` = fungsi lintang → koordinat peta (ekuirektangular / Mercator), `batasY` = tepi peta.
 */
export const muatPetaDatar = (pts: { lon: number; lat: number }[], hud: boolean, y: (lat: number) => number = (l) => l, batasY = 90) => {
  if (!pts.length) return { muat: true, perlu: 0 };
  const lons = pts.map((p) => p.lon).sort((a, b) => a - b);
  // rentang bujur terkecil (perhitungkan lewat antimeridian)
  let celah = 360 - (lons[lons.length - 1] - lons[0]);
  for (let i = 1; i < lons.length; i++) celah = Math.max(celah, lons[i] - lons[i - 1]);
  const lebar = 360 - celah;
  const ys = pts.map((p) => y(p.lat));
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const ah = hud ? 0.49 : 0.545;
  const atasAman = hud ? 0.255 : 0.2;
  const S = Math.max((y1 - y0) / (ah * 0.95), lebar / (0.86 * 0.95 * 0.5625));
  const ok = y1 + atasAman * S <= batasY - 1 && y0 - 0.255 * S >= -batasY + 1 && S <= 2 * batasY - 2;
  return { muat: ok, perlu: S };
};

/** titik tujuan benua (sama dengan templat ukuran-asli) */
const BENUA_KOTA: Record<string, { lon: number; lat: number }> = {
  afrika: { lat: 2, lon: 20 },
  eropa: { lat: 50, lon: 15 },
  asia: { lat: 40, lon: 90 },
  amerikaselatan: { lat: -15, lon: -60 },
  amerikautara: { lat: 45, lon: -100 },
  australia: { lat: -25, lon: 134 },
  antartika: { lat: -80, lon: 0 },
};
/** putar titik-titik di bola dari `dari` ke `ke` (sama dengan siluet yang diseret di templat ukuran-asli) */
const putarKe = (pts: { lon: number; lat: number }[], dari: { lon: number; lat: number }, ke: { lon: number; lat: number }) => {
  const r = Math.PI / 180;
  const v = (p: { lon: number; lat: number }) => [Math.cos(p.lat * r) * Math.cos(p.lon * r), Math.sin(p.lat * r), Math.cos(p.lat * r) * Math.sin(p.lon * r)];
  const a = v(dari);
  const b = v(ke);
  const k = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sn = Math.hypot(k[0], k[1], k[2]);
  const cs = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (sn < 1e-9) return pts;
  const u = k.map((x) => x / sn);
  return pts.map((p) => {
    const x = v(p);
    const d = u[0] * x[0] + u[1] * x[1] + u[2] * x[2];
    const c = [u[1] * x[2] - u[2] * x[1], u[2] * x[0] - u[0] * x[2], u[0] * x[1] - u[1] * x[0]];
    const y = [0, 1, 2].map((i) => x[i] * cs + c[i] * sn + u[i] * d * (1 - cs));
    return { lon: Math.atan2(y[2], y[0]) / r, lat: Math.asin(Math.max(-1, Math.min(1, y[1]))) / r };
  });
};

/** detik globe di sebuah adegan (andalan globe = seluruh adegan; menukik/terbang = fase globe pembukanya) */
export const detikGlobe = (cinematic: string, jenis: string | null, params: Record<string, unknown>, dur: number) => {
  if (jenis === "globe") return dur;
  if (cinematic === "zoom-angkasa") return Math.min(dur - 0.8, Math.max(0.8, Number(params.lamaGlobe ?? Math.min(dur * 0.5, 2.6))));
  if (cinematic === "terbang-bumi") return Math.min(dur * 0.35, Number.isFinite(Number(params.potong)) ? Number(params.potong) : Math.min(3.0, dur * 0.22));
  return 0;
};

export const periksaGeo = (o: { project: ProjectSpec; scenes: ResolvedScene[]; captions: CaptionWord[]; negara: Negara[] | null; kota: KotaRingkas[] | null; pribadiKeys?: Set<string> }): HasilPeriksa => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const info: string[] = [];
  const kat = o.project.category;
  const buku = bukuKategori(kat);
  const templatGeo = STUDIOS["geografi-3d"].templat;
  if (!buku) {
    errors.push(`kategori "${kat}" belum punya Buku Visual Geografi`);
    return { errors, warnings, info };
  }
  const daftarAndalan = `${buku.andalan.map((a) => `${a.id} (${a.templat})`).join(", ")} + dimensi lintas-kategori (${ANDALAN_DIMENSI.map((a) => a.id).join(", ")}) + antariksa lintas-kategori (${ANDALAN_ANTARIKSA.map((a) => a.id).join(", ")}) + "kustom" (adegan 3D unik di pribadi/<slug>.tsx)`;
  info.push(`Buku Visual ${kat}: tema ${buku.tema.nama}`);
  const isKustomSah = (cinematic: string | undefined, params: Record<string, unknown>) =>
    Boolean(
      cinematic &&
        !templatGeo.includes(cinematic) &&
        params.andalan === "kustom" &&
        (!o.pribadiKeys || o.pribadiKeys.has(cinematic)),
    );

  // ---------- 1 & 3: Arsitektur Hibrida Kustom per Topik (v7, pemilik 2026-12-21)
  // Adegan kustom unik per topik (`pribadi/<slug>.tsx` dengan `params.andalan: "kustom"`) DIIZINKAN & DIANJURKAN
  // agar setiap video 100% unik (tidak berulang seperti cetakan templat), dan otomatis dihapus saat `clean` final!
  let jmlKustom = 0;
  for (const sc of o.scenes) {
    const s = sc.spec;
    const id = `adegan "${s.id}"`;
    if (!s.cinematic) {
      errors.push(`${id}: studio Geografi wajib memakai adegan andalan Buku Visual atau adegan 3D kustom ("andalan": "kustom" di pribadi/<slug>.tsx). Andalan ${kat}: ${daftarAndalan}`);
      continue;
    }
    if (!templatGeo.includes(s.cinematic)) {
      if (isKustomSah(s.cinematic, s.params)) {
        jmlKustom++;
        continue;
      }
      if (s.params.andalan === "kustom" && o.pribadiKeys && !o.pribadiKeys.has(s.cinematic)) {
        errors.push(`${id}: adegan kustom "${s.cinematic}" belum didaftarkan di src/cinematic/pribadi/index.tsx`);
        continue;
      }
      errors.push(`${id}: "${s.cinematic}" adalah kode adegan khusus tanpa penanda "andalan": "kustom" — pakai andalan Buku Visual (${daftarAndalan}) atau bangun adegan kustom sah di pribadi/<slug>.tsx dengan "andalan": "kustom"`);
      continue;
    }
    const a = cariAndalan(kat, s.params.andalan);
    if (!a) {
      errors.push(`${id}: params.andalan ${s.params.andalan === undefined ? "belum diisi" : `"${String(s.params.andalan)}" tidak ada di Buku Visual ${kat}`} — pilih salah satu: ${daftarAndalan}`);
      continue;
    }
    if (a.templat !== s.cinematic) errors.push(`${id}: andalan "${a.id}" memakai templat "${a.templat}", bukan "${s.cinematic}"`);
    for (const k of a.perlu) if (s.params[k] === undefined || s.params[k] === null || s.params[k] === "") errors.push(`${id}: andalan "${a.id}" wajib mengisi params.${k}`);
    if (s.params.bentuk === "batang" && s.params.data && typeof s.params.data === "object" && Object.keys(s.params.data).length > 8)
      errors.push(`${id}: batang 3D maks. 8 negara (label & bingkai) — pakai andalan peta warna untuk data banyak negara`);
  }
  if (jmlKustom > 0) info.push(`adegan 3D kustom unik topik ini: ${jmlKustom} adegan (pribadi/<slug>.tsx)`);

  // ---------- 2d: templat beruntun, batas anti-monoton templat dimensi (maks. 2×/video), & kuota globe
  const MAKS_DIMENSI_PER_VIDEO = 2;
  const hitDimensi = new Map<string, string[]>();
  const TEMPLAT_DIM = new Set(["potongan-vertikal", "ukur-bentang", "dinamika-peta"]);
  for (const sc of o.scenes) {
    const c = sc.spec.cinematic ?? "";
    if (!TEMPLAT_DIM.has(c)) continue;
    const pFinal = paramsAndalan(kat, sc.spec.params);
    const mode = String(pFinal.mode ?? "umum");
    const kunci = `${c}:${mode}`;
    const arr = hitDimensi.get(kunci) ?? [];
    arr.push(sc.spec.id);
    hitDimensi.set(kunci, arr);
  }
  for (const [kunci, ids] of hitDimensi) {
    if (ids.length > MAKS_DIMENSI_PER_VIDEO) {
      errors.push(
        `templat dimensi "${kunci}" dipakai ${ids.length}× dalam 1 video (${ids.join(", ")}) — MAKSIMAL ${MAKS_DIMENSI_PER_VIDEO}× per video agar tidak membosankan/terlihat seperti cetakan sama! Variasikan sebagian dengan adegan 3D kustom unik ("andalan": "kustom" di pribadi/<slug>.tsx), flyover DEM asli (terbang-bumi), atau sudut perspektif lain`,
      );
    }
  }
  let run = 1;
  for (let i = 1; i < o.scenes.length; i++) {
    const a = o.scenes[i - 1].spec.cinematic;
    const b = o.scenes[i].spec.cinematic;
    run = a && a === b ? run + 1 : 1;
    if (run === MAKS_BERUNTUN + 1) errors.push(`templat "${b}" dipakai lebih dari ${MAKS_BERUNTUN}× berturut-turut (mulai adegan "${o.scenes[i - MAKS_BERUNTUN].spec.id}") — selingi dengan andalan lain`);
    const aa = o.scenes[i - 1].spec.params.andalan;
    if (aa && (aa !== "kustom" || a === b) && aa === o.scenes[i].spec.params.andalan)
      warnings.push(`adegan "${o.scenes[i].spec.id}": andalan "${String(aa)}" sama dengan adegan sebelumnya — variasikan bila bisa`);
  }
  const total = o.scenes.reduce((m, s) => Math.max(m, s.endSec), 0) || o.project.durationSec;
  let gl = 0;
  for (const sc of o.scenes) {
    const a = cariAndalan(kat, sc.spec.params.andalan);
    gl += detikGlobe(sc.spec.cinematic ?? "", a?.jenis ?? null, sc.spec.params, sc.endSec - sc.startSec);
  }
  const porsi = total > 0 ? gl / total : 0;
  if (porsi > BATAS_GLOBE) errors.push(`globe tampil ${gl.toFixed(1)} dtk = ${Math.round(porsi * 100)} % video (maks. ${BATAS_GLOBE * 100} %) — ganti sebagian adegan globe dengan andalan peta`);
  else info.push(`globe ${gl.toFixed(1)} dtk = ${Math.round(porsi * 100)} % video (maks. ${BATAS_GLOBE * 100} %)`);

  // ---------- 2a, 2b, 2e: per adegan (butuh data peta & caption)
  const kalimat = kalimatCaption(o.captions);
  if (!o.captions.length) warnings.push("belum ada caption: negara-disebut & angka HUD belum bisa diperiksa (diperiksa lagi saat render)");
  if (!o.negara) warnings.push("data peta (public/geo/negara-50m.json) tidak ada: pemeriksaan negara dilewati");
  for (const sc of o.scenes) {
    const s = sc.spec;
    const p = s.params;
    const id = `adegan "${s.id}"`;
    // adegan 3D kustom: isi kodenya bebas, tetapi negara yang ditulis di params baku tetap wajib disebut (aturan 2a, Gelombang 0A)
    if (isKustomSah(s.cinematic, p) && o.negara && o.captions.length) {
      const kk = kalimat.filter((k) => k.mulai < sc.endSec - 0.05 && k.akhir > sc.startSec + 0.05);
      const tk = tokenNarasi(kk.flatMap((k) => k.kata));
      const lupa = [...new Set([...list(p.sorot), ...list(p.negara), ...list(p.bandingNegara)])]
        .map((q) => cariNegara(o.negara!, q))
        .filter((x): x is Negara => !!x)
        .filter((x) => ![...namaNegara(x), ...(BENUA_ID[x.c] ?? [])].some((v) => muncul(v, tk)));
      if (lupa.length) errors.push(`${id}: ${lupa.map((x) => x.id ?? x.n).join(", ")} tampil di layar (adegan kustom) tetapi tidak disebut di narasi adegan ini («${kk.map((k) => k.teks).join(" ").slice(0, 120)}…») — tampilkan hanya negara/wilayah yang disebut`);
    }
    if (!s.cinematic || !templatGeo.includes(s.cinematic)) continue;
    const kal = kalimat.filter((k) => k.mulai < sc.endSec - 0.05 && k.akhir > sc.startSec + 0.05);
    const teksKal = kal.map((k) => k.teks).join(" ");
    const tok = tokenNarasi(kal.flatMap((k) => k.kata));
    const cek = o.captions.length > 0;

    // Mesin Langit (2026-12-22; diperluas ke KE-15 templat 2026-12-22, Gelombang 0A): semua yang diberi label/pin di layar WAJIB
    // disebut di narasi (aturan no. 12a). Pokok cerita (komet, wahana, kawah) cukup sudah diperkenalkan di judul / kalimat
    // sebelumnya karena wajar dirujuk "komet itu"; benda, kota, fitur, dan negara tempel wajib di kalimat adegannya sendiri.
    if (TEMPLAT_LANGIT.has(s.cinematic)) {
      const tampil = (nama: string, jenis: string) =>
        errors.push(`${id}: ${jenis} ${nama} tampil di layar tetapi tidak disebut di narasi adegan ini («${teksKal.slice(0, 120)}…») — tampilkan hanya yang disebut`);
      const pakaiBenda = ["planet-dekat", "deret-planet", "orbit-tatasurya", "terbang-planet"].includes(s.cinematic);
      const daftar = [...(pakaiBenda ? (Array.isArray(p.benda) ? p.benda : p.benda ? [p.benda] : []) : []), ...(pakaiBenda && Array.isArray(p.sorot) ? p.sorot : [])];
      for (const x of daftar) if (!cariBenda(x)) errors.push(`${id}: benda langit "${String(x)}" tidak dikenal Mesin Langit (pakai: ${Object.values(BENDA_LANGIT).map((b) => b.nama).join(", ")})`);
      if (cek) {
        const teksK = teksKal.toLowerCase();
        const hilang = daftar
          .map((x) => cariBenda(x))
          .filter((b): b is NonNullable<ReturnType<typeof cariBenda>> => !!b)
          .filter((b) => ![b.nama, ...b.alias].some((n) => new RegExp(`\\b${n.toLowerCase()}(nya)?\\b`).test(teksK)));
        if (hilang.length) errors.push(`${id}: ${hilang.map((b) => b.nama).join(", ")} tampil di layar tetapi tidak disebut di narasi adegan ini («${teksKal.slice(0, 120)}…») — tampilkan hanya benda langit yang disebut`);
      }
      // pokok cerita: preset harus dikenal + sudah diperkenalkan
      const pokok = (nilai: unknown, tabel: Record<string, { nama: string }>, jenis: string) => {
        const nama = nilai && typeof nilai === "object" ? String((nilai as { nama?: unknown }).nama ?? "") : tabel[kunciLangit(nilai)]?.nama;
        if (!nama) {
          errors.push(`${id}: ${jenis} "${typeof nilai === "object" ? JSON.stringify(nilai) : String(nilai)}" tidak dikenal (pakai: ${Object.keys(tabel).join(", ")}, atau objek dengan "nama")`);
          return;
        }
        if (!cek) return;
        const sampaiSini = kalimat.filter((k) => k.mulai < sc.endSec - 0.05).flatMap((k) => k.kata);
        const tokS = tokenNarasi([...(o.project.title ?? "").split(/\s+/), ...sampaiSini]);
        if (!muncul(norm(namaPendek(nama)), tokS)) tampil(nama, jenis);
      };
      if (s.cinematic === "lintasan-komet" && p.benda !== undefined) pokok(p.benda, KOMET, "komet/asteroid");
      if (s.cinematic === "kawah-tumbukan" && p.kawah !== undefined) pokok(p.kawah, KAWAH, "kawah");
      if (s.cinematic === "lintasan-wahana" && (p.nama ?? p.wahana) !== undefined) pokok(typeof p.nama === "string" ? { nama: p.nama } : p.wahana, WAHANA, "wahana");
      // fitur permukaan: pin + label
      if (s.cinematic === "terbang-planet") {
        const tabel = FITUR[cariBenda(p.benda)?.id ?? ""] ?? {};
        for (const x of [p.dari, p.ke, ...(Array.isArray(p.fitur) ? p.fitur : p.fitur ? [p.fitur] : [])])
          if (typeof x === "string" && !tabel[kunciLangit(x)]) errors.push(`${id}: fitur "${x}" tidak dikenal di ${String(p.benda)} (pakai: ${Object.keys(tabel).join(", ") || "{lat, lon}"})`);
        if (cek)
          for (const x of list(p.fitur)) {
            const f = tabel[kunciLangit(x)];
            if (f && !muncul(norm(namaPendek(f.nama)), tok)) tampil(f.nama, "fitur");
          }
      }
      // pin kota
      if (cek) for (const k of Array.isArray(p.kota) ? p.kota : []) {
        const nama = String((k as { nama?: unknown } | null)?.nama ?? "");
        if (nama && !muncul(norm(nama), tok)) tampil(nama, "kota");
      }
      // siluet negara yang ditempel di benda langit
      if (p.tempel && typeof p.tempel === "object")
        for (const [bd, ng] of Object.entries(p.tempel as Record<string, unknown>)) {
          if (!cariBenda(bd)) errors.push(`${id}: params.tempel "${bd}" bukan benda langit yang dikenal`);
          if (!o.negara) continue;
          const x = cariNegara(o.negara, String(ng));
          if (!x) errors.push(`${id}: params.tempel negara "${String(ng)}" tidak ditemukan di data peta (periksa ejaannya)`);
          else if (cek && !namaNegara(x).some((v) => muncul(v, tok))) tampil(x.id ?? x.n, "negara tempel");
        }
    }

    // 2e: angka HUD diucapkan di adegan ini
    const ah = angkaHud(p);
    if (ah !== null && cek) {
      const w = waktuUcapAngka(o.captions, ah, sc.startSec * 1000, sc.endSec * 1000);
      if (!w.hit)
        errors.push(
          `${id}: angka HUD ${ah} tidak diucapkan narasi di adegan ini${w.semua.length ? ` (yang diucapkan: ${w.semua.map((x) => x.teks).join(", ")})` : ""} — angka HUD harus sama dengan angka yang diucapkan (atau pakai HUD "teks")`,
        );
    }

    // 2f: POLISI LOGIKA DIMENSI SPASIAL (Geografi v5/v6/v7) — cegah AI asal pakai peta datar untuk kalimat pengukuran/fenomena
    // Adegan kustom unik ("andalan": "kustom") dirancang khusus untuk narasinya → otomatis sah
    if (cek && teksKal && !isKustomSah(s.cinematic, p)) {
      const dims = deteksiDimensiNarasi(teksKal);
      if (dims.length) {
        const pFinal = paramsAndalan(kat, p);
        // Mesin Langit (Gelombang 0A, 2026-12-22): jarak/diameter/suhu/ketinggian DI ANTARIKSA dijawab andalan ant-* sendiri
        // (`menjawab` di buku-visual.ts), bukan templat bentang alam Bumi. LUAS yang menyebut negara tetap wajib `tempel`.
        const andalanIni = cariAndalan(kat, p.andalan);
        const adaNegara = dims.includes("LUAS") && !!o.negara?.some((x) => namaNegara(x).some((v) => v.length >= 4 && muncul(v, tok)));
        const dijawabLangit =
          TEMPLAT_LANGIT.has(s.cinematic) &&
          narasiAntariksa(teksKal) &&
          dims.some((d) => (andalanIni?.menjawab ?? []).includes(d) && (d !== "LUAS" || !adaNegara));
        const adaCocok = dijawabLangit || dims.some((d) => ATURAN_DIMENSI.find((x) => x.dimensi === d)?.cocok(s.cinematic!, pFinal));
        if (!adaCocok) {
          const utama = ATURAN_DIMENSI.find((x) => x.dimensi === dims[0])!;
          errors.push(
            `${id}: narasi membahas dimensi ${utama.dimensi} («${teksKal.slice(0, 120)}${teksKal.length > 120 ? "…" : ""}») tetapi memakai templat "${s.cinematic}" (andalan "${String(p.andalan ?? "")}") — ${utama.saran}`,
          );
        }
      }
      // 2g: LARANGAN PEMBANDING ASING TANPA DISEBUT NASKAH (Geografi v6, pemilik 2026-12-20)
      if (typeof p.pembanding === "string" && p.pembanding.trim()) {
        const pb = p.pembanding.trim().toLowerCase();
        const polaPb: Record<string, RegExp> = {
          burj: /\b(burj|khalifa)\b/i,
          eiffel: /\beiffel\b/i,
          monas: /\bmonas\b/i,
          kapal: /\b(titanic|kapal)\b/i,
          titanic: /\b(titanic|kapal)\b/i,
          everest: /\beverest\b/i,
          pesawat: /\b(pesawat|jet)\b/i,
          gedung: /\b(gedung|tingkat|lantai|pencakar langit)\b/i,
        };
        const cocokPb = polaPb[pb] ? polaPb[pb].test(teksKal) : teksKal.toLowerCase().includes(pb);
        if (!cocokPb) {
          errors.push(
            `${id}: pembanding "${p.pembanding}" tidak disebut di narasi adegan ini («${teksKal.slice(0, 120)}${teksKal.length > 120 ? "…" : ""}») — hapus params.pembanding (Geografi v6: haram memunculkan Burj Khalifa/Eiffel/Monas/pesawat tanpa disebut naskah)`,
          );
        }
      }
    }

    // 2h: DETEKSI NASKAH GARIS PANJANG / RUTE DI `terbang-bumi` (keputusan pemilik 2026-12-21):
    // Bekerja dari caption Whisper MAUPUN `scene.say` (saat validate pra-suara): jika narasi TIDAK membahas
    // jarak/rute/batas/jalur/terusan/jalan/lintasan/selat/sungai, garis panjang menyala DILARANG diaktifkan!
    const teksRute = teksKal || (typeof s.say === "string" ? s.say : "");
    if (s.cinematic === "terbang-bumi" && teksRute) {
      const pFinal = paramsAndalan(kat, p);
      const andalanTerbang = String(pFinal.andalan ?? "");
      const inginGaris = typeof pFinal.tampilRute === "boolean" ? pFinal.tampilRute : andalanTerbang === "rt-terbang-rendah";
      if (inginGaris && !narasiButuhGarisRute(teksRute)) {
        errors.push(
          `${id}: garis panjang rute di "terbang-bumi" (andalan "${andalanTerbang || "-"}") tidak nyambung dengan narasi («${teksRute.slice(0, 120)}${teksRute.length > 120 ? "…" : ""}») — narasi tidak membahas jarak, rute, batas, jalur, terusan, atau jalan; matikan dengan "tampilRute": false atau pakai andalan "ek-flyover"`,
        );
      }
    }

    // 2i: ANTI GUNUNG PALSU UNTUK JARAK ANTAR KOTA / NEGARA / BENUA (keputusan pemilik 2026-12-21):
    // `dim-jarak` (`ukur-bentang` mode `jarak`) HANYA untuk panjang bentang alam fisik (pegunungan/sungai/retakan/terusan).
    // Untuk jarak antar kota/negara/ujung wilayah (mis. Sabang–Merauke, London–Istanbul), WAJIB pakai `dim-jarak-peta` (`rute`) di peta satelit nyata!
    if (s.cinematic === "ukur-bentang") {
      const pFinal = paramsAndalan(kat, p);
      if (pFinal.mode === "jarak" && isJarakKotaNegara(teksRute, pFinal, o.negara, o.kota)) {
        errors.push(
          `${id}: DILARANG memakai "dim-jarak" (gunung prosedural ukur-bentang) untuk jarak antar kota/negara/benua («${teksRute.slice(0, 120)}${teksRute.length > 120 ? "…" : ""}») — gunakan andalan "dim-jarak-peta" (templat "rute", peta satelit nyata + busur geodesik + pelat jarak) atau adegan kustom peta nyata`,
        );
      }
    }

    if (!o.negara || !cek) continue;
    // 2a: semua negara/wilayah yang tampil wajib disebut
    const negaraTampil: Negara[] = [];
    const labelTampil: string[] = [];
    const tokJudul = tokenNarasi((o.project.title ?? "").split(/\s+/).filter(Boolean));
    const tambah = (q: string) => {
      const k = norm(q);
      if (NAMA_BENUA.has(k)) {
        labelTampil.push(q);
        return;
      }
      const x = cariNegara(o.negara!, q);
      if (x) negaraTampil.push(x);
      else labelTampil.push(q);
    };
    // di Mesin Langit `fokus`/`ke` hanya arah kamera (tidak berlabel di layar) → bukan "negara yang tampil"
    const langit = TEMPLAT_LANGIT.has(s.cinematic);
    for (const k of ["negara", "fokus", "bandingNegara"]) if (typeof p[k] === "string" && s.cinematic !== "terbang-bumi" && !langit) {
      if (k === "bandingNegara" && !cariNegara(o.negara, String(p[k]))) continue;
      // di banding-luas: negara/benua utama yang menjadi topik judul (mis. kalimat "benua seluas 14 juta km² ini") diizinkan bila disebut di judul proyek
      if (s.cinematic === "banding-luas" && k === "negara") {
        const q = String(p[k]);
        const x = cariNegara(o.negara, q);
        const adaDiJudul = muncul(norm(q), tokJudul) || (x ? namaNegara(x).some((v) => muncul(v, tokJudul)) : false);
        if (adaDiJudul) continue;
      }
      tambah(String(p[k]));
    }
    for (const q of list(p.sorot)) tambah(q);
    const anggota: Negara[] = [];
    if (p.kelompok && typeof p.kelompok === "object") {
      for (const [q, xs] of Object.entries(p.kelompok as Record<string, unknown>)) {
        labelTampil.push(q);
        for (const m of list(xs)) {
          const x = cariNegara(o.negara, m);
          if (x) anggota.push(x);
        }
      }
    }
    else if (p.data && typeof p.data === "object") for (const q of Object.keys(p.data as object)) tambah(q);
    if (typeof p.ke === "string" && !langit) tambah(p.ke);
    if (typeof p.namaKe === "string" && p.namaKe) labelTampil.push(p.namaKe);
    if (s.cinematic === "rute" && Array.isArray(p.titik))
      for (const q of p.titik) {
        if (q && typeof q === "object" && typeof (q as { negara?: unknown }).negara === "string") tambah(String((q as { negara: string }).negara));
        else if (typeof q === "string") {
          const kota = o.kota?.some((c) => norm(c.n) === norm(q));
          if (!kota) tambah(q);
        }
      }
    const belum = new Set<string>();
    for (const x of negaraTampil) {
      if (namaNegara(x).some((v) => muncul(v, tok))) continue;
      if ((BENUA_ID[x.c] ?? []).some((v) => muncul(v, tok))) continue;
      belum.add(x.id ?? x.n);
    }
    for (const l of labelTampil) if (!muncul(norm(l), tok)) belum.add(l);
    if (belum.size)
      errors.push(
        `${id}: ${[...belum].slice(0, 6).join(", ")}${belum.size > 6 ? ` (+${belum.size - 6} lagi)` : ""} tampil di layar tetapi tidak disebut di narasi adegan ini («${teksKal.slice(0, 140)}${teksKal.length > 140 ? "…" : ""}») — tampilkan hanya negara/wilayah yang disebut`,
      );

    const a = cariAndalan(kat, p.andalan);
    // citra satelit 10 m terlalu buram untuk tokoh skala di wilayah sangat kecil (galeri uji 2026-12-17)
    if (s.cinematic === "manekin-skala" && typeof p.negara === "string") {
      const x = cariNegara(o.negara, p.negara);
      if (x) {
        const b = intiNegara(x).flatMap((q) => q[0]);
        const lebar = Math.max(Math.max(...b.map((v) => v[0])) - Math.min(...b.map((v) => v[0])), Math.max(...b.map((v) => v[1])) - Math.min(...b.map((v) => v[1])));
        if (lebar < 0.15) errors.push(`${id}: ${x.id ?? x.n} terlalu kecil untuk tokoh skala (citra satelit buram di bawah ±15 km) — pakai andalan relief/peta negara`);
      }
    }
    // 2c: subjek peta datar harus muat di layar 9:16 tanpa melihat lewat kutub (tepi peta)
    const titikLL = (q: unknown): { lon: number; lat: number } | null => {
      if (q && typeof q === "object" && Number.isFinite((q as { lat?: number }).lat)) return { lon: Number((q as { lon: number }).lon), lat: Number((q as { lat: number }).lat) };
      if (typeof q !== "string") return null;
      const k = norm(q);
      const c = o.kota?.filter((x) => norm(x.n) === k)[0];
      if (c) return { lon: c.lon, lat: c.lat };
      const x = cariNegara(o.negara!, q);
      return x ? pusatNegara(x) : null;
    };
    const hud = !!(p.hud && typeof p.hud === "object");
    if (a?.jenis === "peta") {
      let ptsPeta: { lon: number; lat: number }[] = [];
      if (s.cinematic === "peta-dunia") ptsPeta = negaraTampil.flatMap(titikNegara);
      else if (s.cinematic === "peta-data") {
        const fk = typeof p.fokus === "string" ? cariNegara(o.negara, p.fokus) : null;
        const semua = [...negaraTampil, ...anggota];
        ptsPeta = (semua.length > 8 && fk ? [fk] : semua).flatMap(titikNegara);
      } else if (s.cinematic === "rute") ptsPeta = (Array.isArray(p.titik) ? p.titik : []).map(titikLL).filter((v): v is { lon: number; lat: number } => !!v);
      // tanpa subjek = peta umum 60° × 60° (sama dengan templat)
      if (!ptsPeta.length && s.cinematic !== "ukuran-asli") ptsPeta = kotakUmumLL(sc.visual?.seed ?? 0);
      const m = muatPetaDatar(ptsPeta, hud);
      if (!m.muat) errors.push(`${id}: wilayah terlalu lebar/terlalu dekat kutub untuk peta datar 9:16 (perlu ±${Math.round(m.perlu)}° lintang terlihat) — tepi peta akan terlihat; pecah per wilayah atau pakai andalan globe`);
      if (s.cinematic === "ukuran-asli") {
        const A = typeof p.negara === "string" ? cariNegara(o.negara, p.negara) : null;
        const tujuan = typeof p.ke === "string" && BENUA_KOTA[norm(p.ke)] ? BENUA_KOTA[norm(p.ke)] : titikLL(p.ke);
        if (A && tujuan) {
          const asal = titikNegara(A);
          const m1 = muatPetaDatar(asal, hud, mercY, 231.9);
          const geser = putarKe(asal, { lon: A.lx, lat: A.ly }, tujuan);
          const B = typeof p.ke === "string" && !BENUA_KOTA[norm(p.ke)] ? cariNegara(o.negara, p.ke) : null;
          const m2 = muatPetaDatar([...geser, ...(B ? titikNegara(B) : [tujuan])], hud, mercY, 231.9);
          if (!m1.muat || !m2.muat) errors.push(`${id}: ${!m1.muat ? `${A.id ?? A.n} di tempat asalnya` : "siluet di tujuan + negara tujuan"} tidak muat di peta Mercator 9:16 tanpa melihat tepi peta — pilih tujuan lain atau andalan lain`);
        }
      }
    }
    // 2b: negara/rute adegan globe harus muat di belahan depan globe besar
    if (a?.jenis === "globe" && negaraTampil.length + anggota.length + (Array.isArray(p.titik) ? p.titik.length : 0) > 0) {
      let pts: { lon: number; lat: number }[] = [];
      let pusat: { lon: number; lat: number };
      if (s.cinematic === "rute") {
        pts = (Array.isArray(p.titik) ? p.titik : [])
          .map((q) => {
            if (q && typeof q === "object" && Number.isFinite((q as { lat?: number }).lat)) return { lon: Number((q as { lon: number }).lon), lat: Number((q as { lat: number }).lat) };
            const c = typeof q === "string" ? o.kota?.find((k) => norm(k.n) === norm(q)) : null;
            if (c) return { lon: c.lon, lat: c.lat };
            const x = typeof q === "string" && o.negara ? cariNegara(o.negara, q) : null;
            return x ? { lon: x.lx, lat: x.ly } : null;
          })
          .filter((v): v is { lon: number; lat: number } => !!v);
        pusat = pusatBola(pts);
      } else {
        const semua = [...negaraTampil, ...anggota];
        pts = semua.flatMap(titikNegara);
        const fk = typeof p.fokus === "string" ? cariNegara(o.negara, p.fokus) : null;
        pusat = fk ? pusatNegara(fk) : pusatBola(semua.map((x) => pusatNegara(x)));
      }
      // laju putar globe (derajat/dtk) sama dengan templat: globe = params.putar, peta-data & rute ±1,15; angkat = kemiringan bidik
      const laju = s.cinematic === "globe" ? Math.abs(Number(p.putar ?? 4)) : 1.15;
      const geser = laju * ((sc.endSec - sc.startSec) / 2) + 4;
      const angkat = s.cinematic === "globe" ? 6.9 : s.cinematic === "peta-data" ? 5.7 : 0;
      const tengah = { lon: pusat.lon, lat: pusat.lat - angkat };
      let lewat = 0;
      for (const q of pts)
        for (const g of [-geser, 0, geser]) {
          const v = layarGlobe({ lon: tengah.lon + g, lat: tengah.lat }, q);
          if (!v) lewat = Math.max(lewat, 9);
          else lewat = Math.max(lewat, Math.abs(v.x) / BATAS_X_GLOBE, Math.abs(v.y) / BATAS_Y_GLOBE);
        }
      if (lewat > 1)
        errors.push(`${id}: wilayah terlalu lebar untuk globe besar (${lewat >= 9 ? "sebagian di sisi belakang bola" : `±${Math.round(lewat * 100)} % dari batas layar`}) — sebagian akan terpotong tepi layar; pecah per negara, pakai andalan peta${s.cinematic === "globe" || s.cinematic === "peta-data" ? ", atau isi params.fokus di tengah wilayah" : ""}`);
    }
  }
  return { errors, warnings, info };
};
