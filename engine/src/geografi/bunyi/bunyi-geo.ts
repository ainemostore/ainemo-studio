/**
 * BUNYI STUDIO GEOGRAFI (pemilik 2026-12-22: "SFX tidak sesuai dengan bunyi dan penempatannya").
 * Dulu: 5 bunyi yang sama di detik tetap (0,3 dtk; tengah adegan). Sekarang tiga lapis, semuanya berasal dari isi adegan:
 *  1. SUASANA  : bunyi tempatnya sepanjang adegan (angin gunung, ombak, bawah laut, gemuruh bumi, angkasa, …). Adegan bersebelahan
 *                bersuasana sama disambung, jadi tidak terputus-putus.
 *  2. UCAPAN   : kejadian fisik yang diucapkan ("bergesekan", "meletus", "melesat", "menutupi") berbunyi tepat di katanya. Kalimat
 *                menyangkal ("tidak meletus") dilewati. Bunyi angka/penekanan TIDAK otomatis (aturan pemilik 2026-12-19).
 *  3. GAMBAR   : gerak yang terlihat (garis tepi negara digambar, rute ditarik, asteroid menghantam, magma sampai kawah) di detik animasinya.
 * Bunyi yang sama tidak diulang dalam 14 detik dan pilihannya berbeda antarvideo (benih = slug).
 * Adegan kustom bisa menentukan sendiri: params.suasana = "angin-gurun" | "tanpa"; params.bunyi = [{ kata: "gelap" | detik: 1.2, id, vol? }].
 */
import type { CaptionWord } from "../../scene/schema.ts";

export type AdeganBunyi = { id: string; cinematic: string; params: Record<string, unknown>; mulai: number; akhir: number };
export type BunyiGeo = { detik: number; ids: string[]; vol: number; asal: string };
export type SuasanaGeo = { id: string; mulai: number; akhir: number; bobot: number };

const str = (v: unknown) => (typeof v === "string" ? v.toLowerCase() : "");
const LANGIT = new Set(["planet-dekat", "deret-planet", "orbit-tatasurya", "zoom-kosmik", "gerhana-jalur", "siang-malam", "musim-sumbu", "fase-bulan", "jejak-iss", "terbang-planet", "kawah-tumbukan", "lintasan-komet", "lintasan-wahana", "gerhana-peta", "globe"]);
export const NAMA_SUASANA = ["angin-gunung", "angin-gurun", "angin-es", "ombak", "bawah-air", "sungai", "hutan", "hujan", "gemuruh-bumi", "lava", "angkasa"];

/** suasana dari kata (nama tempat & kalimat) — dipakai bila templatnya sendiri tidak menentukan */
const DARI_KATA: [RegExp, string][] = [
  [/\b(palung|dasar laut|bawah laut|menyelam|kapal selam)\b/, "bawah-air"],
  [/\b(antarti\w*|kutub|es|gletser|salju|greenland|siberia|arktik|beku)\b/, "angin-es"],
  [/\b(lava|magma|gunung api|berapi|letusan|erupsi)\b/, "lava"],
  [/\b(lempeng|gempa|subduksi|sesar|megathrust)\b/, "gemuruh-bumi"],
  [/\b(hutan|rawa|amazon|kalimantan|kongo|papua|mangrove|bakau)\b/, "hutan"],
  [/\b(sungai|air terjun|terusan)\b/, "sungai"],
  [/\b(gurun|sahara|mesir|luxor|kairo|arab|namib|gobi|atacama|padang pasir)\b/, "angin-gurun"],
  [/\b(laut|samudra|selat|pulau|pantai|teluk|pesisir|ombak|tsunami)\b/, "ombak"],
  [/\b(badai|hujan|topan|monsun)\b/, "hujan"],
  [/\b(planet|galaksi|bintang|antariksa|pluto|mars|jupiter|orbit|satelit)\b/, "angkasa"],
];
export const suasanaAdegan = (a: AdeganBunyi, teks: string): { id: string; bobot: number } | null => {
  const p = a.params;
  const paksa = str(p.suasana);
  if (paksa === "tanpa") return null;
  if (NAMA_SUASANA.includes(paksa)) return { id: paksa, bobot: 1 };
  const bioma = str(p.bioma);
  const dariBioma = bioma === "es" ? "angin-es" : bioma === "gurun" ? "angin-gurun" : bioma === "vulkanik" ? "lava" : bioma === "tropis" ? "hutan" : bioma === "laut" ? "ombak" : "angin-gunung";
  const kata = `${str(p.lokasi)} ${teks.toLowerCase()}`;
  const temuan = DARI_KATA.find(([re]) => re.test(kata))?.[1] ?? null;
  const c = a.cinematic;
  const mode = str(p.mode);
  if (c === "potongan-vertikal") {
    if (mode === "kedalaman") return { id: "bawah-air", bobot: 1.3 };
    if (mode === "lempeng") return /es/.test(str(p.jenisLempeng) || "es") && !/geser|pisah/.test(str(p.jenisLempeng)) ? { id: "angin-es", bobot: 1 } : { id: "gemuruh-bumi", bobot: 1.4 };
    return { id: dariBioma === "hutan" || dariBioma === "ombak" ? "angin-gunung" : dariBioma, bobot: 1.1 };
  }
  if (c === "ukur-bentang") {
    const j = `${str(p.jenisBentang)} ${str(p.jenisJarak)}`;
    if (/gunung-api|retakan/.test(j)) return { id: "lava", bobot: 1.2 };
    if (/rawa|delta/.test(j)) return { id: "hutan", bobot: 1.1 };
    if (/selat|tanjung|pulau/.test(j)) return { id: "ombak", bobot: 1.2 };
    if (/sungai|terusan/.test(j)) return { id: "sungai", bobot: 0.9 };
    return { id: dariBioma, bobot: 1.1 };
  }
  if (c === "dinamika-peta") {
    if (mode === "arus") return str(p.jenisArus) === "angin" ? { id: "angin-gunung", bobot: 1.3 } : { id: "ombak", bobot: 1.3 };
    if (mode === "iklim") return { id: str(p.jenisIklim) === "subglasial" ? "bawah-air" : /hujan|badai/.test(str(p.jenisIklim)) ? "hujan" : Number(p.nilai) < 0 ? "angin-es" : "angin-gurun", bobot: 1.2 };
    return { id: str(p.jenisUbah) === "tenggelam" ? "ombak" : dariBioma, bobot: 1.1 };
  }
  if (c === "terbang-bumi") return { id: dariBioma, bobot: 1.2 };
  if (LANGIT.has(c)) return { id: "angkasa", bobot: 1 };
  if (temuan) return { id: temuan, bobot: 0.85 }; // peta datar & adegan kustom: dari kalimatnya
  return null; // netral: diputuskan rancangBunyiGeo (melanjutkan tempat yang sama, bukan berganti-ganti)
};

type Aturan = { pola: RegExp; ids: string[]; vol: number; /** hanya bila adegannya memang bisa menampilkannya */ bila?: (a: AdeganBunyi, suasana: string | null) => boolean };
/** kata kejadian fisik → pilihan bunyi (urut dari yang paling khas). Satu kata = satu kejadian. */
export const UCAPAN: Aturan[] = [
  { pola: /^(meletus\w*|letusan\w*|erupsi)$/, ids: ["g-letusan"], vol: 0.65 },
  { pola: /^(gempa|berguncang|diguncang|guncangan\w*|bergetar)$/, ids: ["g-gempa"], vol: 0.6 },
  { pola: /^(magma\w*|lava\w*)$/, ids: ["g-lava-letup"], vol: 0.5 },
  { pola: /^(bergesek\w*|gesekan\w*|menunjam|menyusup|retak\w*|patah\w*|bertabrakan|bertumbukan)$/, ids: ["g-gesek-batu"], vol: 0.55 },
  { pola: /^(menghantam|dihantam|menabrak|ditabrak|tumbukan\w*|jatuh|runtuh|ambruk)$/, ids: ["w-impact-deep-firm", "w-boom-hit-medium", "w-cinematic-slam-big"], vol: 0.6 },
  { pola: /^(meledak|ledakan\w*|bom)$/, ids: ["w-cinematic-slam-massive", "w-boom-hit-strong"], vol: 0.65 },
  { pola: /^(tsunami|ombak\w*|gelombang)$/, ids: ["g-ombak-pecah"], vol: 0.55 },
  { pola: /^(menyelam|tenggelam|tercebur|terendam)$/, ids: ["w-props-splash", "g-ombak-pecah"], vol: 0.45 },
  { pola: /^(membeku|gletser|mencair|bongkahan)$/, ids: ["g-es-retak"], vol: 0.45 },
  { pola: /^(petir|badai|topan|kilat)$/, ids: ["w-cinematic-thunder-big", "w-cinematic-thunder-massive"], vol: 0.5 },
  { pola: /^(gelap|menggelap|menutupi|tertutup|menghilang|hilang|lenyap|punah)$/, ids: ["g-menggelap", "w-faller-2s-soft"], vol: 0.5 },
  { pola: /^(terbit|terang|menyala|bersinar|muncul|lahir|merekah)$/, ids: ["g-merekah", "w-reverse-whoosh-medium-soft"], vol: 0.42 },
  { pola: /^(melesat|melintas\w*|menyapu|meluncur|menyeberang\w*|melewati|terbang|menembus)$/, ids: ["g-melintas-jauh", "w-whoosh-slow-medium", "w-whoosh-medium-medium"], vol: 0.45 },
  { pola: /^(mendarat|tiba|berhenti|mencapai)$/, ids: ["w-impact-deep-soft", "w-boom-drop-soft"], vol: 0.35 },
  { pola: /^(kereta)$/, ids: ["w-mechanical-latch-heavy"], vol: 0.35, bila: (a) => /kereta|siberia/.test(a.cinematic + a.id) },
  { pola: /^(menyusut|mengering|surut|mengecil)$/, ids: ["w-transform-shrink", "w-transform-deflate"], vol: 0.45 },
  { pola: /^(membesar|meluas|melebar|meregangkan|tumbuh|membengkak)$/, ids: ["w-transform-stretch", "w-transform-grow", "w-transform-inflate"], vol: 0.45 },
  { pola: /^(berputar|mengorbit|mengelilingi|mengitari)$/, ids: ["w-whoosh-slow-soft", "w-move-spin"], vol: 0.42 },
  { pola: /^(dimasukkan|ditaruh|digeser|dipindah\w*)$/, ids: ["w-foley-paper-slide", "w-foley-card-slide", "w-swipe-medium-soft"], vol: 0.45 },
];
const SANGKAL = /^(tidak|nggak|gak|ga|bukan|tanpa|belum|jangan)$/;
export const bersihKata = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, "");

/** gerak yang terlihat, dari waktu animasi yang sama dengan kode adegannya */
const gambar = (a: AdeganBunyi, sudahNegara: Set<string>): BunyiGeo[] => {
  const p = a.params;
  const dur = a.akhir - a.mulai;
  const c = a.cinematic;
  const out: BunyiGeo[] = [];
  const di = (detik: number, ids: string[], vol: number, asal: string) => { if (detik < dur - 0.2) out.push({ detik: a.mulai + detik, ids, vol, asal }); };
  // garis tepi negara digambar 0,5 dtk sesudah benderanya mengisi (useKemajuan) — hanya saat negara itu pertama kali tampil
  const neg = [p.sorot, p.negara, p.fokus].flat().filter((x): x is string => typeof x === "string");
  const baru = neg.filter((n) => !sudahNegara.has(n.toLowerCase()));
  baru.forEach((n) => sudahNegara.add(n.toLowerCase()));
  if (baru.length && ["peta-dunia", "globe", "peta-negara", "zoom-angkasa", "peta-data"].includes(c)) di(c === "peta-data" ? 1.0 : 0.85, ["w-writing-marker-draw", "w-writing-pen-draw", "w-writing-chalk-draw"], 0.38, "garis tepi negara");
  if (c === "rute") di(p.bingkaiPenuh || str(p.andalan) === "dim-jarak-peta" ? 0.55 : 0.6, ["w-writing-pencil-draw", "w-writing-marker-draw"], 0.4, "garis rute ditarik");
  if (c === "ukur-bentang") di(0.3, ["w-writing-pen-draw", "w-writing-marker-draw"], 0.36, "garis ukur ditarik");
  if (c === "peta-data" && p.bentuk === "batang") di(0.5, ["w-data-bar-grow"], 0.45, "batang tumbuh");
  if (c === "ukuran-asli") di(dur * 0.3, ["w-foley-paper-slide", "w-swipe-slow-soft"], 0.45, "siluet digeser");
  if (c === "kawah-tumbukan" && str(p.momen) !== "bekas") {
    di(Math.max(0, dur * 0.34 - 1.1), ["w-whoosh-slow-hard", "w-faller-1s-strong"], 0.45, "asteroid datang");
    di(dur * 0.34, ["w-cinematic-slam-massive", "w-impact-deep-hard"], 0.75, "asteroid menghantam");
  }
  if (c === "zoom-angkasa") di(0.15, ["w-whoosh-slow-medium", "w-whoosh-slow-soft"], 0.45, "kamera menukik");
  if (c === "potongan-vertikal" && str(p.mode) === "kedalaman") di(Math.max(0.2, dur * 0.12), ["w-props-splash"], 0.4, "kamera menembus air");
  if (c === "potongan-vertikal" && str(p.jenisLempeng) === "subduksi") {
    const sampai = 0.25 + (Math.max(2, dur * 0.78) - 0.25) * 0.55; // kemajuan 0,62 (eased) = magma tiba di kawah
    if (p.gempa === true) di(0.6, ["g-gempa"], 0.6, "gempa");
    di(sampai, ["g-letusan"], 0.5, "magma tiba di kawah");
  }
  // gl-luxor & adegan kustom: params.bunyi (kata / detik)
  return out;
};

const DITULIS = (v: unknown) => (Array.isArray(v) ? (v as { kata?: string; detik?: number; id: string; vol?: number }[]) : []);
export const JEDA_BUNYI = 1.7;
export const JEDA_SAMA = 14;

export const rancangBunyiGeo = (adegan: AdeganBunyi[], captions: CaptionWord[], acak: (kunci: string) => number): { suasana: SuasanaGeo[]; bunyi: { detik: number; id: string; vol: number; asal: string }[] } => {
  const suasana: SuasanaGeo[] = [];
  const calon: (BunyiGeo & { utama: number })[] = [];
  const sudah = new Set<string>();
  const tempat = new Map<string, { id: string; bobot: number }>(); // adegan kustom yang sama = tempat yang sama
  let lalu = null as { id: string; bobot: number } | null;
  for (const a of adegan) {
    const kata = captions.filter((k) => k.startMs / 1000 >= a.mulai - 0.05 && k.startMs / 1000 < a.akhir - 0.05);
    const s: { id: string; bobot: number } | null =
      a.params.suasana === "tanpa" ? null : (tempat.get(a.cinematic) ?? suasanaAdegan(a, kata.map((k) => k.text).join("")) ?? (lalu && !["bawah-air", "angkasa", "lava"].includes(lalu.id) ? { ...lalu, bobot: 0.7 } : { id: "angin-gunung", bobot: 0.6 }));
    if (s && a.params.andalan === "kustom" && !a.params.suasana) tempat.set(a.cinematic, s);
    lalu = s;
    if (s) {
      const akhir = suasana[suasana.length - 1];
      if (akhir && akhir.id === s.id && Math.abs(akhir.akhir - a.mulai) < 0.2) (akhir.akhir = a.akhir), (akhir.bobot = Math.max(akhir.bobot, s.bobot));
      else suasana.push({ id: s.id, mulai: a.mulai, akhir: a.akhir, bobot: s.bobot });
    }
    const bersih = kata.map((k) => bersihKata(k.text));
    for (const t of DITULIS(a.params.bunyi)) {
      const i = t.kata ? bersih.indexOf(bersihKata(t.kata)) : -1;
      const detik = i >= 0 ? kata[i].startMs / 1000 : typeof t.detik === "number" ? a.mulai + t.detik : null;
      if (detik !== null) calon.push({ detik, ids: [t.id], vol: t.vol ?? 0.5, asal: `ditulis AI${t.kata ? ` "${t.kata}"` : ""}`, utama: 3 });
    }
    if (a.params.bunyiOtomatis === false) continue;
    for (const g of gambar(a, sudah)) calon.push({ ...g, utama: 2 });
    bersih.forEach((w, i) => {
      const u = UCAPAN.find((x) => x.pola.test(w));
      if (!u || (u.bila && !u.bila(a, s?.id ?? null)) || bersih.slice(Math.max(0, i - 2), i).some((x) => SANGKAL.test(x))) return;
      calon.push({ detik: kata[i].startMs / 1000, ids: u.ids, vol: u.vol, asal: `ucapan "${w}"`, utama: 1 });
    });
  }
  // yang ditulis AI & yang terlihat didahulukan; jarak minimal antarbunyi; bunyi sama tidak berulang berdekatan
  const pakai: { detik: number; id: string; vol: number; asal: string }[] = [];
  for (const c of [...calon].sort((x, y) => y.utama - x.utama || x.detik - y.detik)) {
    if (pakai.some((x) => Math.abs(x.detik - c.detik) < JEDA_BUNYI)) continue;
    const boleh = c.ids.filter((id) => !pakai.some((x) => x.id === id && Math.abs(x.detik - c.detik) < JEDA_SAMA));
    if (!boleh.length) continue;
    pakai.push({ detik: c.detik, id: boleh[Math.floor(acak(`${c.asal}${c.detik.toFixed(1)}`) * boleh.length)], vol: c.vol, asal: c.asal });
  }
  return { suasana, bunyi: pakai.sort((x, y) => x.detik - y.detik) };
};
export const ID_BUNYI_GEO = [...new Set([...UCAPAN.flatMap((u) => u.ids), ...NAMA_SUASANA.map((n) => `g-${n}`), "w-writing-marker-draw", "w-writing-pen-draw", "w-writing-chalk-draw", "w-writing-pencil-draw", "w-data-bar-grow", "w-foley-paper-slide", "w-swipe-slow-soft", "w-whoosh-slow-hard", "w-faller-1s-strong", "w-cinematic-slam-massive", "w-impact-deep-hard", "w-whoosh-slow-medium", "w-whoosh-slow-soft", "w-props-splash", "g-gempa", "g-letusan"])];
