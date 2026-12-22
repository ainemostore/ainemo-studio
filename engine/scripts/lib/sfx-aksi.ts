/**
 * SFX MENGIKUTI ISI NASKAH (ide di-ACC pemilik 2026-12-19, semua studio, sama untuk ketiga mesin AI pembeli).
 * Berlaku di KELIMA studio: kejadian tiap templat (src/audio/kejadian-bunyi.ts) + gerak tokoh mode rakit (di bawah).
 * Bunyi AKSI yang terlihat di layar dipasang OTOMATIS oleh mesin — bukan ditebak AI: setiap gerak dasar tokoh
 * (templat manekin-aksi mode rakit) + jenis benda yang dipegang → satu SFX pustaka, tepat di detik sentuhannya
 * (sendok menyentuh piring, gelas diletakkan, tombol ditekan, microwave menyala, mengunyah, meneguk, …).
 * Langkah pulang otomatis (kunci pulang) ikut berbunyi. Hasil ditulis `prepare` ke manifest.sfxAksi.
 * Penekanan narasi (ding saat angka penting) TIDAK otomatis: hanya bila AI menulis params `sfx` adegan, sesekali.
 */
import { lengkapiPulang, LAMA_GERAK, type GerakKepala, type GerakTangan } from "../../src/cinematic/gerak/daftar-gerak.ts";
import type { ProjectSpec } from "../../src/scene/schema.ts";
import type { ResolvedProject } from "../../src/scene/timing.ts";
import { bacaPustaka } from "./pustaka.ts";
import { KEJADIAN_BUNYI } from "../../src/audio/kejadian-bunyi.ts";

import { random } from "remotion";
import { join } from "node:path";
import type { CaptionWord } from "../../src/scene/schema.ts";
import { rancangBunyiGeo } from "../../src/geografi/bunyi/bunyi-geo.ts";
import { campurSfx, campurSuasana, ukurKeras, type Keras } from "./keras.ts";
import { PUBLIC } from "./paths.ts";

/** `volume` = volume akhir (sudah diukur terhadap kerasnya suara, 2026-12-22); tidak dikalikan sfxVolume lagi kecuali pemilik mengubahnya */
export type SfxAksi = { frame: number; file: string; volume: number; id: string; asal?: string };
export type Suasana = { from: number; durasi: number; file: string; volume: number; id: string };
const keras = (file: string) => ukurKeras(join(PUBLIC, file));
/** tanpa rekaman suara (pratinjau) dianggap −20 dB */
const acuan = (suara: Keras | null) => suara?.isi ?? -20;

/** STUDIO GEOGRAFI: suasana tempat + bunyi dari ucapan & gambar (src/geografi/bunyi/bunyi-geo.ts) */
export const hitungBunyiGeo = (slug: string, res: ResolvedProject, captions: CaptionWord[], fps: number, suara: Keras | null, log: (s: string) => void = () => {}) => {
  const kat = new Map(bacaPustaka().sfx.suara.map((s) => [s.id, s]));
  const adegan = res.scenes.map((s) => ({ id: s.spec.id, cinematic: s.spec.cinematic ?? "", params: (s.spec.params ?? {}) as Record<string, unknown>, mulai: s.from / fps, akhir: (s.from + s.durationInFrames) / fps }));
  const r = rancangBunyiGeo(adegan, captions, (k) => random(`${slug}|${k}`));
  const aksi: SfxAksi[] = [];
  const pasang = (id: string, detik: number, bobot: number, asal: string) => {
    const s = kat.get(id);
    if (!s) return log(`! bunyi "${id}" tidak ada di pustaka (${asal})`);
    aksi.push({ id, file: s.file, volume: Math.round(campurSfx(acuan(suara), keras(s.file), bobot) * 1000) / 1000, frame: Math.max(0, Math.round((detik - (s.sinkron ?? 0)) * fps)), asal });
  };
  for (const b of r.bunyi) pasang(b.id, b.detik, b.vol, b.asal);
  // pergantian adegan: desis halus yang berganti-ganti, hanya bila belum ada bunyi lain di dekatnya
  const halus = ["w-swish-soft", "w-whoosh-medium-soft", "w-swipe-medium-soft", "w-reverse-whoosh-short-soft", "w-whoosh-fast-soft", "w-swipe-slow-soft", "w-whoosh-slow-soft"];
  let lalu = -1;
  for (const a of adegan.slice(1)) {
    if (r.bunyi.some((b) => Math.abs(b.detik - a.mulai) < 1.6) || random(`${slug}|perlu${a.id}`) < 0.5) continue; // ±separuh pergantian dibiarkan hening: tidak berpola
    let i = Math.floor(random(`${slug}|pindah${a.id}`) * halus.length);
    if (i === lalu) i = (i + 1) % halus.length;
    lalu = i;
    pasang(halus[i], a.mulai, 0.26, "pindah adegan");
  }
  aksi.sort((x, y) => x.frame - y.frame);
  const suasana: Suasana[] = r.suasana.flatMap((x) => {
    const s = kat.get(`g-${x.id}`);
    return s ? [{ id: s.id, file: s.file, from: Math.max(0, Math.round((x.mulai - 0.4) * fps)), durasi: Math.round((x.akhir - x.mulai + 0.8) * fps), volume: Math.round(campurSuasana(acuan(suara), keras(s.file), x.bobot) * 1000) / 1000 }] : [];
  });
  return { aksi, suasana };
};
type L = { gerak: GerakTangan | GerakKepala; mulai: number; lama?: number; tangan?: "l" | "r"; benda?: string; ke?: string; sasaran?: [number, number, number] };
type B = { id: string; jenis: string; pos: [number, number, number]; nyala?: number };

/** gerak (+ jenis benda yang dipegang / disentuh) → [id SFX pustaka, titik sentuh (porsi lama gerak), volume] */
const PETA: Record<string, Record<string, [string, number, number]>> = {
  ambil: { sendok: ["a-sendok-letak", 0.85, 0.45], gelas: ["w-foley-glass-touch", 0.85, 0.6], botol: ["w-foley-glass-touch", 0.85, 0.55], wadah: ["w-foley-plastic-touch", 0.85, 0.7] },
  letakkan: { sendok: ["a-sendok-letak", 0.85, 0.7], gelas: ["w-foley-glass-touch", 0.85, 0.75], botol: ["w-foley-glass-touch", 0.85, 0.7], wadah: ["a-wadah-letak", 0.85, 0.8] },
  "raih-piring": { sendok: ["a-sendok-piring", 0.88, 0.8] },
  kunyah: { "*": ["a-kunyah", 0.0, 0.55] },
  minum: { "*": ["a-teguk", 0.42, 0.7] },
  tuang: { "*": ["a-liquid", 0.32, 0.6] },
  tekan: { "*": ["w-click-button-soft", 0.45, 0.8] },
  putar: { "*": ["w-click-latch-soft", 0.32, 0.7] },
  lempar: { "*": ["w-swish-medium", 0.55, 0.7] },
};

export const hitungSfxAksi = (project: ProjectSpec, res: ResolvedProject, fps: number, suara: Keras | null = null): SfxAksi[] => {
  const kat = new Map(bacaPustaka().sfx.suara.map((s) => [s.id, s]));
  const out: SfxAksi[] = [];
  const pasang = (id: string, detik: number, vol: number) => {
    const s = kat.get(id);
    if (!s) return;
    out.push({ id, file: s.file, volume: Math.round(campurSfx(acuan(suara), keras(s.file), vol) * 1000) / 1000, frame: Math.max(0, Math.round((detik - (s.sinkron ?? 0)) * fps)) });
  };
  for (const sc of res.scenes) {
    const pr = (sc.spec.params ?? {}) as Record<string, unknown>;
    const t0 = sc.from / fps;
    const dur = sc.durationInFrames / fps;
    // kejadian templat (kelima studio, src/audio/kejadian-bunyi.ts) + fallback sinematik otomatis untuk adegan kustom per topik
    const aturan = sc.spec.cinematic ? KEJADIAN_BUNYI[sc.spec.cinematic] : undefined;
    if (typeof aturan === "function") {
      const hud = (sc.visual as { hudPenuh?: number | null } | null)?.hudPenuh;
      for (const x of aturan({ dur, beats: (sc.spec.beats ?? {}) as Record<string, number>, params: pr, fps, hudDtk: typeof hud === "number" ? hud : null }))
        if (x.detik >= 0 && x.detik <= dur + 0.3) pasang(x.id, t0 + x.detik, x.vol);
    } else if (sc.spec.cinematic && aturan === undefined) {
      pasang("w-whoosh-slow-medium", t0 + 0.15, 0.34);
      if (dur >= 3.2) pasang("w-shimmer-short-soft", t0 + dur * 0.48, 0.32);
    }
    if (sc.spec.cinematic !== "manekin-aksi" || !Array.isArray(pr.langkah)) continue;
    const benda = (Array.isArray(pr.benda) ? pr.benda : []) as B[];
    const jenis = new Map(benda.map((b) => [b.id, b.jenis]));
    const piring = benda.find((b) => b.jenis === "piring");
    const { langkah } = lengkapiPulang<L>({ langkah: (pr.langkah as L[]).filter((l) => typeof l.mulai === "number"), benda: benda.map((b) => ({ id: b.id, pos: b.pos })) });
    const pegang: Record<"l" | "r", string | null> = { l: null, r: null };
    for (const l of langkah) {
      if (l.mulai > dur) break;
      const tg = l.tangan ?? "r";
      const lama = l.lama ?? LAMA_GERAK[l.gerak];
      const dipegang = pegang[tg] ? (jenis.get(pegang[tg]!) ?? "") : "";
      let kunci: string = l.gerak;
      let j = "*";
      if (l.gerak === "ambil") j = jenis.get(l.benda ?? l.ke ?? "") ?? "";
      else if (l.gerak === "letakkan") j = dipegang;
      else if (l.gerak === "raih") {
        const kePiring = piring && (l.ke === piring.id || (l.sasaran && Math.hypot(l.sasaran[0] - piring.pos[0], l.sasaran[2] - piring.pos[2]) < 0.12));
        if (kePiring) (kunci = "raih-piring"), (j = dipegang);
      }
      const e = PETA[kunci]?.[j] ?? PETA[kunci]?.["*"];
      if (e) pasang(e[0], t0 + l.mulai + lama * e[1], e[2]);
      if (l.gerak === "ambil" && l.benda) pegang[tg] = l.benda;
      if (l.gerak === "letakkan" || l.gerak === "lepas" || l.gerak === "lempar") pegang[tg] = null;
    }
    // benda yang menyala sendiri (microwave: params benda "nyala": detik)
    for (const b of benda) if (b.jenis === "microwave" && typeof b.nyala === "number" && b.nyala < dur) pasang("a-microwave-nyala", t0 + b.nyala - 0.05, 0.75);
  }
  // bunyi sama berdekatan (< 0,12 dtk) dilebur
  out.sort((a, b) => a.frame - b.frame);
  return out.filter((e, i) => !out.slice(0, i).some((x) => x.id === e.id && Math.abs(x.frame - e.frame) < fps * 0.12));
};
