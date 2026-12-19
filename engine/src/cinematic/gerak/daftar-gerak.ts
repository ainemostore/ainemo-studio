/** Daftar gerak dasar (data murni, dibaca engine & validator) — Pabrik Adegan tahap 1, 2026-12-19. Lihat rakit.ts. */
export const GERAK_TANGAN = ["raih", "ambil", "letakkan", "lepas", "suap", "minum", "tuang", "tekan", "putar", "lempar", "lambai", "tunjuk", "turun"] as const;
export const GERAK_KEPALA = ["kunyah", "angguk", "lihat"] as const;
export const GERAK_DASAR = ["berdiri", "duduk", ...GERAK_TANGAN, ...GERAK_KEPALA] as const;
export type GerakTangan = (typeof GERAK_TANGAN)[number];
export type GerakKepala = (typeof GERAK_KEPALA)[number];

/** lama bawaan tiap gerak (dtk) */
export const LAMA_GERAK: Record<GerakTangan | GerakKepala, number> = {
  raih: 0.8,
  ambil: 0.95,
  letakkan: 0.95,
  lepas: 0.35,
  suap: 1.7,
  minum: 2.2,
  tuang: 2.2,
  tekan: 1.2,
  putar: 1.6,
  lempar: 1.1,
  lambai: 1.8,
  tunjuk: 1.8,
  turun: 0.7,
  kunyah: 2.0,
  angguk: 1.0,
  lihat: 1.2,
};
/** gerak yang membutuhkan benda di tangan */
export const BUTUH_BENDA: GerakTangan[] = ["minum", "tuang", "lempar"];


/**
 * KUNCI PULANG KE ISTIRAHAT (pemilik 2026-12-19, permanen — CLAUDE.md no. 12f, STYLE.md Sinematik):
 * setelah sebuah aksi tangan SELESAI, tangan WAJIB kembali ke posisi istirahat pose dasar (paha saat duduk, tergantung saat
 * berdiri) — tidak boleh tertinggal di piring/gelas/tombol. Aturan dipasang otomatis oleh engine, bukan diserahkan ke AI:
 *  1. Akhir rantai: setelah gerak tangan TERAKHIR tiap tangan, bila belum `turun`/`lambai`/`tunjuk`/`lempar` (yang sudah
 *     berakhir di istirahat): benda yang masih dipegang DILETAKKAN kembali ke tempat asalnya, lalu `turun`.
 *  2. Jeda kosong: tangan kosong yang diam di luar istirahat lebih dari JEDA_MAKS_DTK sebelum gerak berikutnya → `turun` dulu.
 *  3. Validator & still menolak adegan yang terlalu pendek untuk pulang (tangan belum di istirahat saat adegan berakhir).
 */
export const JEDA_MAKS_DTK = 1.0;
const BERAKHIR_ISTIRAHAT = ["turun", "lambai", "tunjuk", "lempar"];
type LangkahP = { gerak: GerakTangan | GerakKepala; mulai: number; lama?: number; tangan?: "l" | "r"; benda?: string; sasaran?: [number, number, number]; ke?: string };
type RencanaP<L extends LangkahP> = { langkah: L[]; benda?: { id: string; pos: [number, number, number]; pegang?: number }[] };
export type HasilPulang<L extends LangkahP = LangkahP> = { langkah: L[]; selesaiDtk: number; ditambah: L[] };
export const lengkapiPulang = <L extends LangkahP>(r: RencanaP<L>): HasilPulang<L> => {
  const urut = [...r.langkah].sort((a, b) => a.mulai - b.mulai);
  const lamaL = (l: LangkahP) => l.lama ?? LAMA_GERAK[l.gerak];
  const ditambah: L[] = [];
  for (const s of ["l", "r"] as const) {
    const milik = urut.filter((l) => (l.tangan ?? "r") === s && (GERAK_TANGAN as readonly string[]).includes(l.gerak));
    let pegang: string | null = null;
    milik.forEach((l, i) => {
      if (l.gerak === "ambil" && l.benda) pegang = l.benda;
      if (l.gerak === "letakkan" || l.gerak === "lepas" || l.gerak === "lempar") pegang = null;
      const akhir = l.mulai + lamaL(l);
      const berikut = milik[i + 1];
      if (BERAKHIR_ISTIRAHAT.includes(l.gerak)) return;
      if (berikut) {
        // jeda kosong terlalu lama → turun dulu (hanya tangan kosong; benda yang dipegang tetap dipegang ke gerak berikut)
        if (!pegang && berikut.mulai - akhir > JEDA_MAKS_DTK && berikut.gerak !== "turun") ditambah.push({ gerak: "turun", mulai: akhir, tangan: s } as L);
        return;
      }
      // akhir rantai: kembalikan benda ke tempat asal, lalu tangan turun ke istirahat
      let t0 = akhir;
      if (pegang) {
        const b = (r.benda ?? []).find((x) => x.id === pegang);
        if (b) {
          ditambah.push({ gerak: "letakkan", mulai: t0, tangan: s, sasaran: [b.pos[0], b.pos[1] + (b.pegang ?? 0.03), b.pos[2]] } as L);
          t0 += LAMA_GERAK.letakkan;
        }
      }
      ditambah.push({ gerak: "turun", mulai: t0, tangan: s } as L);
    });
  }
  const langkah = [...urut, ...ditambah].sort((a, b) => a.mulai - b.mulai);
  const selesaiDtk = langkah.reduce((m, l) => Math.max(m, l.mulai + lamaL(l)), 0);
  return { langkah, selesaiDtk, ditambah };
};
