/**
 * KERAJAAN & KEKUASAAN BERSEJARAH (Gelombang 0B, bug 3, 2026-12-22) — sumber resmi nama, masa, dan wilayah kasar.
 * Dipakai pemeriksa (periksa/sejarah.ts) dan templat peta-dunia / globe / peta-negara (params.kerajaan, params.tahun, params.abad).
 *
 * JUJUR: `wilayah` = daftar negara MODERN (ISO-3) yang seluruhnya/sebagian pernah masuk pengaruhnya di masa puncak. Itu PERKIRAAN,
 * bukan garis batas asli; batas asli per tahun baru ada di Gelombang 2 (Wilayah Waktu). `masa` = rentang tahun umum (negatif = SM).
 * Murni (tanpa React/three/fs).
 */
import { angkaDiucapkan } from "../../scene/angka-ucap.ts";

export type Kerajaan = { id: string; nama: string; alias: string[]; masa: [number, number]; wilayah: string[] };

/** alias ditulis huruf kecil tanpa spasi; nama yang juga berarti hal lain (Aceh, Banten, Maya, Persia) wajib berawalan jelas */
const K = (id: string, nama: string, alias: string, dari: number, sampai: number, wilayah: string): Kerajaan => ({ id, nama, alias: alias.split(" "), masa: [dari, sampai], wilayah: wilayah.split(" ") });
export const KERAJAAN: Kerajaan[] = [
  // Nusantara
  K("tarumanagara", "Tarumanagara", "tarumanagara tarumanegara", 358, 669, "IDN"),
  K("sriwijaya", "Sriwijaya", "sriwijaya", 650, 1377, "IDN MYS SGP THA"),
  K("mataram", "Mataram", "kerajaanmataram mataramkuno kesultananmataram mataramislam", 716, 1755, "IDN"),
  K("pajajaran", "Pajajaran", "pajajaran padjadjaran kerajaansunda", 669, 1579, "IDN"),
  K("singasari", "Singasari", "singasari singhasari", 1222, 1292, "IDN"),
  K("majapahit", "Majapahit", "majapahit", 1293, 1527, "IDN MYS SGP BRN TLS"),
  K("malaka", "Kesultanan Malaka", "kesultananmalaka kesultananmelaka kerajaanmalaka", 1400, 1511, "MYS IDN SGP"),
  K("demak", "Kesultanan Demak", "kesultanandemak kerajaandemak", 1475, 1568, "IDN"),
  K("aceh", "Kesultanan Aceh", "kesultananaceh kerajaanaceh", 1496, 1903, "IDN MYS"),
  K("banten", "Kesultanan Banten", "kesultananbanten kerajaanbanten", 1526, 1813, "IDN"),
  K("ternate", "Kesultanan Ternate", "kesultananternate kerajaanternate", 1257, 1914, "IDN"),
  K("gowa", "Kesultanan Gowa", "kesultanangowa kerajaangowa gowatallo", 1300, 1957, "IDN"),
  K("hindia-belanda", "Hindia Belanda", "hindiabelanda", 1800, 1949, "IDN"),
  // Asia
  K("mongol", "Kekaisaran Mongol", "mongol", 1206, 1368, "MNG CHN RUS KAZ UZB TKM KGZ TJK AFG IRN IRQ AZE ARM GEO TUR UKR KOR PRK PAK"),
  K("han", "Dinasti Han", "dinastihan", -202, 220, "CHN PRK VNM"),
  K("tang", "Dinasti Tang", "dinastitang", 618, 907, "CHN VNM MNG KGZ"),
  K("ming", "Dinasti Ming", "dinastiming", 1368, 1644, "CHN VNM"),
  K("qing", "Dinasti Qing", "dinastiqing", 1644, 1912, "CHN MNG TWN"),
  K("jepang", "Kekaisaran Jepang", "kekaisaranjepang restorasimeiji", 1868, 1947, "JPN KOR TWN"),
  K("khmer", "Kekaisaran Khmer", "khmer", 802, 1431, "KHM THA LAO VNM"),
  K("ayutthaya", "Ayutthaya", "ayutthaya ayuthaya", 1351, 1767, "THA"),
  K("mughal", "Kesultanan Mughal", "mughal mogul", 1526, 1857, "IND PAK BGD AFG"),
  K("maurya", "Kekaisaran Maurya", "maurya", -322, -185, "IND PAK BGD NPL AFG"),
  K("persia", "Kekaisaran Persia", "kekaisaranpersia persiakuno akhemeniyah", -550, -330, "IRN IRQ TUR SYR EGY AFG PAK LBN ISR JOR ARM TKM UZB"),
  K("umayyah", "Kekhalifahan Umayyah", "umayyah", 661, 750, "SAU SYR IRQ IRN EGY LBY TUN DZA MAR ESP PRT JOR LBN ISR YEM OMN AFG PAK"),
  K("abbasiyah", "Kekhalifahan Abbasiyah", "abbasiyah", 750, 1258, "IRQ IRN SYR SAU EGY JOR LBN ISR YEM OMN AFG TKM UZB"),
  K("utsmaniyah", "Kekaisaran Utsmaniyah", "utsmaniyah ottoman turkiutsmani", 1299, 1922, "TUR GRC BGR SRB ALB MKD BIH ROU HUN SYR LBN ISR JOR IRQ EGY LBY TUN DZA SAU YEM"),
  // Eropa & Laut Tengah
  K("romawi", "Kekaisaran Romawi", "kekaisaranromawi romawi", -27, 476, "ITA ESP PRT FRA GBR BEL NLD LUX CHE AUT SVN HRV BIH MNE SRB ALB MKD GRC BGR ROU HUN TUR SYR LBN ISR JOR EGY LBY TUN DZA MAR CYP MLT"),
  K("bizantium", "Bizantium", "bizantium byzantium romawitimur", 330, 1453, "TUR GRC BGR ALB MKD SRB ITA SYR LBN ISR EGY CYP"),
  K("yunani-kuno", "Yunani Kuno", "yunanikuno", -800, -146, "GRC TUR CYP ITA"),
  K("makedonia", "Kekaisaran Aleksander Agung", "aleksanderagung alexanderagung iskandaragung", -336, -323, "GRC MKD TUR SYR LBN ISR EGY IRQ IRN AFG PAK"),
  K("napoleon", "Kekaisaran Napoleon", "kekaisarannapoleon", 1804, 1815, "FRA BEL NLD ITA HRV"),
  K("austria-hungaria", "Austria-Hungaria", "austriahungaria", 1867, 1918, "AUT HUN CZE SVK SVN HRV BIH ROU POL UKR"),
  K("jerman-nazi", "Jerman Nazi", "jermannazi nazi", 1933, 1945, "DEU AUT CZE POL"),
  K("uni-soviet", "Uni Soviet", "unisoviet", 1922, 1991, "RUS UKR BLR KAZ UZB TKM KGZ TJK GEO ARM AZE MDA EST LVA LTU"),
  K("kekaisaran-rusia", "Kekaisaran Rusia", "kekaisaranrusia", 1721, 1917, "RUS UKR BLR FIN POL KAZ GEO ARM AZE EST LVA LTU UZB TKM KGZ TJK"),
  K("britania", "Imperium Britania", "imperiumbritania imperiuminggris kekaisaraninggris kekaisaranbritania", 1583, 1997, "GBR IRL IND PAK BGD LKA MMR AUS NZL CAN ZAF EGY SDN KEN UGA NGA GHA MYS SGP"),
  // Afrika & Amerika
  K("mesir-kuno", "Mesir Kuno", "mesirkuno firaun", -3100, -30, "EGY SDN"),
  K("kartago", "Kartago", "kartago", -814, -146, "TUN DZA MAR LBY ESP ITA MLT"),
  K("aksum", "Kerajaan Aksum", "aksum axum", 100, 940, "ETH ERI YEM"),
  K("mali", "Kekaisaran Mali", "kekaisaranmali", 1235, 1670, "MLI SEN GMB GIN MRT NER BFA"),
  K("inka", "Kekaisaran Inka", "inka", 1438, 1533, "PER BOL ECU CHL ARG COL"),
  K("aztek", "Kekaisaran Aztek", "aztek aztec", 1428, 1521, "MEX"),
  K("maya", "Peradaban Maya", "peradabanmaya bangsamaya sukumaya", -2000, 1697, "MEX GTM BLZ HND SLV"),
];

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");

export const cariKerajaan = (q: unknown): Kerajaan | null => {
  if (typeof q !== "string") return null;
  const k = norm(q);
  if (!k) return null;
  return KERAJAAN.find((x) => norm(x.id) === k || norm(x.nama) === k || x.alias.includes(k)) ?? null;
};

/** kerajaan yang disebut sebuah teks (1–4 kata berurutan; akhiran -nya diabaikan) */
export const kerajaanDisebut = (teks: string): Kerajaan[] => {
  const t = teks.split(/\s+/).map(norm).filter(Boolean).map((x) => (x.length > 6 ? x.replace(/nya$/, "") : x));
  const ada = new Set<string>();
  for (let i = 0; i < t.length; i++) for (let n = 1, s = ""; n <= 4 && i + n <= t.length; n++) ada.add((s += t[i + n - 1]));
  return KERAJAAN.filter((k) => k.alias.some((a) => ada.has(a)));
};

/** label masa di layar: -27 → "27 SM", 1350 → "1350", abad 14 → "Abad ke-14" */
export const labelMasa = (p: { tahun?: unknown; abad?: unknown }): string => {
  const th = Number(p.tahun);
  if (p.tahun !== undefined && p.tahun !== null && Number.isFinite(th) && th !== 0) return th < 0 ? `${-th} SM` : th < 1000 ? `${th} M` : String(th);
  const ab = Number(p.abad);
  if (p.abad !== undefined && p.abad !== null && Number.isFinite(ab) && ab !== 0) return `Abad ke-${Math.abs(ab)}${ab < 0 ? " SM" : ""}`;
  return "";
};

const kataWaktu = (teks: string) => teks.split(/\s+/).filter(Boolean).map((text, i) => ({ text, startMs: i }));
const adaSM = (teks: string) => /\bsebelum masehi\b|\bSM\b/.test(teks);
const ROMAWI: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15, XVI: 16, XVII: 17, XVIII: 18, XIX: 19, XX: 20, XXI: 21 };
/** abad yang diucapkan: "abad ke-14", "abad keempat belas", "abad XIV" */
export const abadDiucapkan = (teks: string): number[] => {
  const out: number[] = [];
  for (const m of teks.matchAll(/\babad\s+([^\s,.]+(?:\s+[^\s,.]+){0,2})/gi)) {
    const kata = m[1].split(/\s+/);
    const r = ROMAWI[kata[0]];
    if (r) {
      out.push(r);
      continue;
    }
    kata[0] = kata[0].toLowerCase() === "pertama" ? "satu" : kata[0].replace(/^ke-?/i, "");
    const a = angkaDiucapkan(kataWaktu(kata.join(" ")))[0];
    if (a) out.push(a.nilai);
  }
  return out;
};
/** apakah tahun/abad di params benar-benar diucapkan di teks */
export const masaDiucapkan = (teks: string, p: { tahun?: unknown; abad?: unknown }): boolean => {
  const sm = adaSM(teks);
  if (p.tahun !== undefined && p.tahun !== null) {
    const th = Number(p.tahun);
    return th < 0 === sm && angkaDiucapkan(kataWaktu(teks)).some((a) => a.nilai === Math.abs(th));
  }
  const ab = Number(p.abad);
  return ab < 0 === sm && abadDiucapkan(teks).includes(Math.abs(ab));
};
/** rentang tahun dari params (abad 14 = 1301–1400) */
export const rentangMasa = (p: { tahun?: unknown; abad?: unknown }): [number, number] | null => {
  if (p.tahun !== undefined && p.tahun !== null && Number.isFinite(Number(p.tahun))) return [Number(p.tahun), Number(p.tahun)];
  const ab = Number(p.abad);
  if (p.abad === undefined || p.abad === null || !Number.isFinite(ab) || ab === 0) return null;
  return ab > 0 ? [(ab - 1) * 100 + 1, ab * 100] : [ab * 100, (ab + 1) * 100 - 1];
};
