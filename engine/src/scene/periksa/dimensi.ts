/**
 * PEMERIKSA GEOGRAFI · bagian DIMENSI (dipecah Gelombang 0B, 2026-12-22): Polisi Logika Dimensi, deteksi garis rute, dan pemisah
 * jarak kota/negara vs bentang alam. Dimensi baru untuk mesin baru ditambahkan di sini. Murni (tanpa React/three/fs).
 */
import type { Negara } from "../../cinematic/geo-core.ts";
import { muncul, NAMA_BENUA, namaNegara, norm, tokenNarasi, type KotaRingkas } from "./narasi.ts";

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

export type AturanDimensi = {
  dimensi: DimensiGeo;
  pola: RegExp;
  andalanWajib: string;
  saran: string;
  cocok: (cinematic: string, params: Record<string, unknown>) => boolean;
};

export const POLA_GARIS_RUTE =
  /\b(jarak\w*|rute\w*|batas|perbatasan|garis batas|jalur\w*|terusan|kanal|jalan|tol|lintasan|koridor|selat|pelayaran|penerbangan|ekspedisi|rel kereta|pipa|kabel bawah laut|sungai|sepanjang(?! (?:tahun|hari|malam|siang|musim|waktu|masa|hidup))|panjangnya|menghubungkan|melintasi|menyeberangi)\b/i;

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

export const POLA_BENTANG_ALAM_FISIK =
  /\b(pegunungan|gunung|punggung tengah samudra|mid-ocean ridge|retakan|patahan|sungai|gletser|ngarai|jurang|palung|terusan|kanal|selat|kaldera|kawah|lembah|tebing|delta)\b/i;

export const KOTA_POPULER_JARAK = new Set([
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

export const JENIS_LEMPENG = ["subduksi", "tumbukan", "pisah", "geser", "es", "beban-es", "danau-es"];
/** jenis gerak lempeng di layar harus sama dengan yang diucapkan (pemilik 2026-12-22); null = sesuai */
export const salahLempeng = (p: Record<string, unknown>, teks: string): string | null => {
  const j = String(p.jenisLempeng ?? "es");
  if (!JENIS_LEMPENG.includes(j)) return `jenisLempeng "${j}" tidak dikenal — pilih: ${JENIS_LEMPENG.join(", ")}`;
  const kata: [string, RegExp][] = [
    ["subduksi", /\b(subduksi|menunjam|megathrust|lempeng (samudra|laut).{0,40}(menyusup|menukik|masuk|turun|ke bawah))/i],
    ["pisah", /\b(lempeng\w*.{0,30}(saling menjauh|menjauh|memisah|terpisah|merenggang)|punggung tengah samudra)/i],
    ["geser", /\b(sesar|lempeng\w*.{0,30}(bergeser ke samping|bergesekan ke samping|berpapasan))/i],
    ["tumbukan", /\b(dua benua (bertabrakan|bertumbukan)|india (menabrak|menumbuk)|himalaya (terbentuk|terangkat|terlipat))/i],
  ];
  const cocok = kata.filter(([, re]) => re.test(teks)).map(([k]) => k);
  return cocok.length && !cocok.includes(j) ? `narasi membahas lempeng "${cocok.join("/")}" tetapi layar menampilkan "${j}" — samakan params.jenisLempeng` : null;
};
