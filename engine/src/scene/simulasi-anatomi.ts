/**
 * SIMULASI ANATOMI 3D (di-ACC pemilik 2026-12-17/18, permanen): setiap organ/jaringan yang dibahas WAJIB disimulasikan.
 * Data murni (tanpa import) — dipakai templat `xray-organ` (simulasi otomatis dari organ yang disorot) dan validator.
 */
export const SIMULASI = ["detak", "aliran", "impuls", "napas", "saring", "peristaltik", "urin", "rangka", "sinyal"] as const;
export type Simulasi = (typeof SIMULASI)[number];
export const isSimulasi = (x: unknown): x is Simulasi => typeof x === "string" && (SIMULASI as readonly string[]).includes(x);

/** organ yang disorot → simulasi wajibnya */
export const SIMULASI_ORGAN: Record<string, Simulasi> = {
  jantung: "detak",
  arteri: "aliran",
  vena: "aliran",
  saraf: "impuls",
  paru: "napas",
  hati: "saring",
  lambung: "peristaltik",
  usus: "peristaltik",
  kerongkongan: "peristaltik",
  ginjal: "urin",
  "kandung-kemih": "urin",
  tulang: "rangka",
  otak: "sinyal",
};
/** kunci lama templat (bahasa Inggris) */
const ALIAS: Record<string, string> = { heart: "jantung", lungs: "paru", lung: "paru", brain: "otak", liver: "hati", stomach: "lambung", kidney: "ginjal", kidneys: "ginjal" };
export const kunciOrganData = (k: string) => ALIAS[k] ?? k;

/** fokus scene → daftar kunci organ */
export const fokusDariParams = (params: Record<string, unknown> | undefined): string[] =>
  (Array.isArray(params?.fokus) ? (params.fokus as string[]) : [typeof params?.organ === "string" ? (params.organ as string) : "jantung"]).map(kunciOrganData);

/** simulasi yang dipakai: yang ditulis + yang WAJIB untuk organ yang disorot (tidak bisa dimatikan) */
export const simulasiDipakai = (params: Record<string, unknown> | undefined): Simulasi[] => {
  const tulis = (Array.isArray(params?.simulasi) ? params.simulasi : []).filter(isSimulasi);
  const wajib = fokusDariParams(params).map((k) => SIMULASI_ORGAN[k]).filter(Boolean) as Simulasi[];
  return [...new Set([...tulis, ...wajib])];
};

/** templat `sehat-vs-rusak` (tahap 3, 2026-12-19): jenis kerusakan & organ yang boleh (organ tunggal, bukan sistem seluruh tubuh) */
export const JENIS_RUSAK = ["tar", "lemak", "keras", "radang", "susut", "bengkak"] as const;
export type JenisRusak = (typeof JENIS_RUSAK)[number];
export const RUSAK_BAWAAN: Record<string, JenisRusak> = {
  paru: "tar",
  hati: "lemak",
  jantung: "bengkak",
  lambung: "radang",
  usus: "radang",
  ginjal: "keras",
  otak: "susut",
  pankreas: "radang",
  limpa: "bengkak",
  "kandung-kemih": "radang",
};
export const ORGAN_SEHAT_RUSAK = Object.keys(RUSAK_BAWAAN);
