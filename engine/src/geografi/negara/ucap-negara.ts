/**
 * NEGARA DISEBUT → BENDERA + GARIS BATAS (aturan pemilik 2026-12-22, ditegaskan ulang: "jika ada penyebutan nama negara, WAJIB animasi batas
 * negara dan bendera ditempel di negaranya"). Satu sumber untuk mesin gambar dan pemeriksa. Murni (tanpa React/three/fs).
 *  - setUcapan(captions)      : dipasang sekali oleh AinemoVideo
 *  - detikDisebut(x, a, b)    : detik (video) saat nama negara x diucapkan di antara a..b, atau null
 *  - negaraDiucapkan(...)     : semua negara yang diucapkan di sebuah adegan (dipakai pemeriksa)
 */
import { cariNegara, type Negara } from "../bumi/geo-core.ts";
import { namaNegara, norm } from "../aturan/periksa/narasi.ts";
import type { CaptionWord } from "../../scene/schema.ts";

let kata: CaptionWord[] = [];
export const setUcapan = (c: CaptionWord[]) => {
  kata = c;
};
/** kata sebelum nama yang mengubah artinya: "Laut Cina", "Teluk Meksiko", "lempeng India", "bahasa Spanyol", "kucing Persia" */
const BUKAN_NEGARA = new Set(["laut", "lautan", "teluk", "selat", "samudra", "samudera", "arus", "lempeng", "bahasa", "orang", "warga", "suku", "kota", "sungai", "pegunungan", "gunung", "benua"]);
const SESUDAH: Record<string, string[]> = { guinea: ["bissau", "khatulistiwa"], kongo: ["demokratik"], korea: ["utara", "selatan"], sudan: ["selatan"], amerika: ["selatan", "utara", "tengah", "latin"], afrika: [] };
type Kena = { x: Negara; detik: number; kata: string };
const cocokDi = (ks: string[], i: number, nama: string) => {
  let s = "";
  for (let n = i; n < Math.min(ks.length, i + 5); n++) {
    const k = ks[n];
    s += k;
    if (s === nama || (k.length > 5 && s.replace(/(nya|lah|pun)$/, "") === nama)) return n - i + 1;
    if (s.length > nama.length + 3) return 0;
  }
  return 0;
};
const cacheNama = new WeakMap<Negara, string[]>();
const nama = (x: Negara) => {
  let v = cacheNama.get(x);
  if (!v) cacheNama.set(x, (v = namaNegara(x).filter((n) => n.length >= 4)));
  return v;
};
export const negaraDiucapkan = (negara: Negara[], captions: CaptionWord[], dari: number, sampai: number): Kena[] => {
  const ks = captions.map((c) => norm(c.text));
  const out: Kena[] = [];
  for (let i = 0; i < ks.length; i++) {
    const t = captions[i].startMs / 1000;
    if (t < dari - 0.05 || t >= sampai - 0.05 || BUKAN_NEGARA.has(ks[i - 1] ?? "")) continue;
    let baik: { x: Negara; n: number } | null = null;
    for (const x of negara) for (const v of nama(x)) {
      const n = cocokDi(ks, i, v);
      if (n && (!baik || n > baik.n)) baik = { x, n };
    }
    if (!baik) continue;
    // "Antartika" benua, bukan negara; nama yang lebih panjang ("Sudan Selatan") sudah menang lewat n terbesar
    if (baik.x.a3 !== "ATA" && !(baik.n === 1 && SESUDAH[ks[i]]?.includes(ks[i + 1] ?? "")) && !out.some((q) => q.x.a3 === baik!.x.a3)) out.push({ x: baik.x, detik: t, kata: captions.slice(i, i + baik.n).map((c) => c.text.trim()).join(" ") });
    i += baik.n - 1;
  }
  return out;
};
export const detikDisebut = (x: Negara, dari: number, sampai: number): number | null => {
  if (!kata.length) return null;
  return negaraDiucapkan([x], kata, dari, sampai)[0]?.detik ?? null;
};
/** nama negara di params adegan (sorot/negara/ke/titik/data) yang benar-benar dipasangi bendera oleh mesin */
export const a3DiParams = (negara: Negara[], p: Record<string, unknown>): Set<string> => {
  const out = new Set<string>();
  const tambah = (v: unknown) => {
    if (typeof v === "string") {
      const x = cariNegara(negara, v);
      if (x) out.add(x.a3);
    } else if (Array.isArray(v)) v.forEach(tambah);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if ("negara" in o) tambah(o.negara);
      else Object.keys(o).forEach(tambah);
    }
  };
  for (const k of ["sorot", "negara", "bandingNegara", "ke", "data"]) tambah(p[k]);
  if (p.tempel && typeof p.tempel === "object") Object.values(p.tempel).forEach(tambah);
  return out;
};
