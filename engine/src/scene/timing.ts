/**
 * Resolusi waktu adegan: cue teks → detik (dari caption per kata) → frame.
 * Murni (tanpa React/Remotion) agar validator Node memakai logika yang sama.
 */
import { CATEGORIES, type SetName, type StyleName } from "./catalog.ts";
import { buildSet, resolveSet, type Dressing } from "./sets.ts";
import type { CaptionWord, ProjectSpec, SceneSpec } from "./schema.ts";
import { studioDariKategori } from "./studios.ts";
import { rencanaVisualGeo, type RencanaAdegan } from "../geografi/aturan/rencana-geo.ts";
import { terapkanAndalan } from "../geografi/aturan/buku-visual.ts";
import { angkaHud, waktuUcapAngka } from "./angka-ucap.ts";
import { DURASI_TRANSISI, isModern, MODERN_AKTIF, pilihTransisi, type RencanaTransisi } from "./sutradara-transisi.ts";

export type ResolvedScene = {
  spec: SceneSpec;
  index: number;
  style: StyleName;
  startSec: number;
  endSec: number;
  from: number;
  durationInFrames: number;
  whipIn: boolean;
  whipOut: boolean;
  fadeIn: boolean;
  fadeOut: boolean;
  /** adegan sebelumnya berakhir dengan match-cut (bentuk/komposisi menyambung) → masuk tanpa blur/kilat */
  matchIn: boolean;
  /**
   * LARUT-SILANG (studio Geografi, pemilik 2026-12-17 "transisi mulus, tanpa patah/glitch"): adegan ini muncul pelan di atas
   * adegan sebelumnya selama LARUT_DTK; adegan sebelumnya tetap berjalan `ekor` frame lebih lama di bawahnya.
   */
  larutIn: boolean;
  ekor: number;
  /** transisi MODERN masuk/keluar (dorong, tembus, fokus, …; pemilik 2026-12-18) — dirender LapisTransisi di AinemoVideo */
  modernIn: (RencanaTransisi & { T: number }) | null;
  modernOut: (RencanaTransisi & { T: number }) | null;
  /** studio Geografi (pemilik 2026-12-17): gerak kamera + transisi masuk/keluar adegan ini (scene/rencana-geo.ts) */
  visual: RencanaAdegan | null;
  /** set lingkungan pengisi layar penuh + objek-objeknya */
  set: SetName;
  dressing: Dressing;
};

export type ResolvedProject = {
  scenes: ResolvedScene[];
  durationInFrames: number;
  totalSec: number;
  problems: string[];
};

export const normWord = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "");

/** Pecah caption menjadi kata ter-normalisasi + waktu mulai. */
export const captionWords = (captions: CaptionWord[]) =>
  captions
    .flatMap((c) =>
      c.text
        .trim()
        .split(/\s+/)
        .map((w) => ({ w: normWord(w), startMs: c.startMs })),
    )
    .filter((x) => x.w.length > 0);

/** Cari cue (kalimat pendek) di caption mulai dari indeks kata `fromIdx`. */
export const findCue = (
  words: { w: string; startMs: number }[],
  cue: string,
  fromIdx: number,
): { idx: number; startMs: number } | null => {
  const cw = cue.split(/\s+/).map(normWord).filter(Boolean);
  if (cw.length === 0) return null;
  for (const k of [Math.min(4, cw.length), Math.min(2, cw.length)]) {
    for (let i = fromIdx; i <= words.length - k; i++) {
      let ok = true;
      for (let j = 0; j < k; j++) {
        const a = words[i + j].w;
        const b = cw[j];
        // toleransi salah dengar kecil: prefiks 4 huruf sama
        if (a !== b && !(a.length >= 4 && b.length >= 4 && a.slice(0, 4) === b.slice(0, 4))) {
          ok = false;
          break;
        }
      }
      if (ok) return { idx: i, startMs: words[i].startMs };
    }
  }
  return null;
};

export const resolveStyle = (
  project: ProjectSpec,
  scene: SceneSpec | null,
  override: string | undefined,
): StyleName => {
  if (override && override !== "auto") return override as StyleName;
  return scene?.style ?? project.style ?? CATEGORIES[project.category].style;
};

/** lama larut-silang antar-adegan (detik) */
export const LARUT_DTK = 0.5;

/** Adegan dimulai sedikit sebelum kata cue agar transisi mendarat tepat di kata. */
const LEAD_SEC = 0.12;

export const resolveProject = (
  project: ProjectSpec,
  captions: CaptionWord[],
  totalSec: number,
  fps: number,
  styleOverride?: string,
  /** slug + garam rencana visual Geografi (manifest.visualSalt) */
  vis?: { slug: string; salt?: number },
): ResolvedProject => {
  const problems: string[] = [];
  const words = captionWords(captions);
  let cursor = 0;
  const starts: number[] = project.scenes.map((s, i) => {
    if (i === 0) return 0;
    if (s.start !== undefined) return s.start;
    if (s.cue) {
      if (words.length === 0) {
        // belum ada caption (preview tanpa suara): bagi rata
        return (totalSec / project.scenes.length) * i;
      }
      const hit = findCue(words, s.cue, cursor);
      if (!hit) {
        problems.push(`adegan "${s.id}": cue "${s.cue}" tidak ditemukan di caption`);
        return (totalSec / project.scenes.length) * i;
      }
      cursor = hit.idx + 1;
      return Math.max(0, hit.startMs / 1000 - LEAD_SEC);
    }
    problems.push(`adegan "${s.id}": wajib punya \`cue\` atau \`start\``);
    return (totalSec / project.scenes.length) * i;
  });

  for (let i = 1; i < starts.length; i++) {
    if (starts[i] <= starts[i - 1] + 1) {
      problems.push(
        `adegan "${project.scenes[i].id}" mulai ${starts[i].toFixed(2)}s — terlalu dekat/sebelum adegan sebelumnya (${starts[i - 1].toFixed(2)}s)`,
      );
    }
  }
  if (starts[starts.length - 1] >= totalSec - 1) {
    problems.push(`adegan terakhir mulai setelah video hampir selesai (${totalSec.toFixed(1)}s)`);
  }

  const durationInFrames = Math.round(totalSec * fps);
  const frames = starts.map((s) => Math.round(s * fps));
  // studio Geografi: semua pergantian adegan = larut-silang (kecuali "cut" yang ditulis eksplisit)
  const geo = studioDariKategori(project.category) === "geografi-3d";
  // "otomatis" (default): sutradara transisi memilih jenis modern sesuai palet studio; Geografi tetap larut-silang
  const studioP = studioDariKategori(project.category) ?? "sinematik-manekin";
  const rencanaT = pilihTransisi(Math.max(0, project.scenes.length - 1), `${vis?.slug ?? project.slug}-t${vis?.salt ?? 0}`, studioP);
  const trans = (sp: SceneSpec, i: number): string => {
    if (geo) return sp.transition !== "cut" ? "larut" : "cut";
    if (sp.transition === "otomatis") return MODERN_AKTIF.includes(studioP) ? (rencanaT[i]?.jenis ?? "cut") : "whip-pan";
    return sp.transition;
  };
  const arahT = (i: number) => rencanaT[i]?.arah ?? "atas";
  const modern = (i: number) => {
    if (i < 0 || i + 1 >= project.scenes.length) return null;
    const j = trans(project.scenes[i], i);
    return isModern(j) ? { jenis: j, arah: arahT(i), T: DURASI_TRANSISI[j] } : null;
  };
  const ekorF = Math.round(LARUT_DTK * fps);
  // BUKU VISUAL (pemilik 2026-12-17): params tampilan andalan dikunci — templat menerima params yang sudah digabung
  const specs = geo ? terapkanAndalan(project.scenes, project.category) : project.scenes;
  const rencana = geo ? rencanaVisualGeo(specs, vis?.slug ?? project.slug, vis?.salt ?? 0, project.category) : null;
  const scenes: ResolvedScene[] = specs.map((spec, i) => {
    const from = frames[i];
    const end = i + 1 < frames.length ? frames[i + 1] : durationInFrames;
    const prev = i > 0 ? specs[i - 1] : null;
    const style = resolveStyle(project, spec, styleOverride);
    const set = resolveSet(project, spec, style);
    return {
      spec,
      index: i,
      style,
      set,
      dressing: spec.cinematic ? { background: [], midground: [], foreground: [] } : buildSet(set, spec, style),
      startSec: from / fps,
      endSec: end / fps,
      from,
      durationInFrames: Math.max(1, end - from),
      whipIn: !!prev && trans(prev, i - 1) === "whip-pan",
      whipOut: i + 1 < frames.length && trans(spec, i) === "whip-pan",
      fadeIn: !!prev && trans(prev, i - 1) === "fade",
      fadeOut: i + 1 < frames.length && trans(spec, i) === "fade",
      matchIn: !!prev && trans(prev, i - 1) === "match",
      larutIn: !!prev && trans(prev, i - 1) === "larut",
      ekor: i + 1 < frames.length && trans(spec, i) === "larut" ? Math.min(ekorF, durationInFrames - end) : modern(i) ? Math.min(modern(i)!.T, durationInFrames - end) : 0,
      modernIn: modern(i - 1),
      modernOut: modern(i),
      visual: rencana ? rencana[i] : null,
    };
  });
  // angka HUD: hitungan penuh TEPAT saat angkanya diucapkan narasi (pemeriksa nomor 2, pemilik 2026-12-17)
  if (rencana && captions.length)
    for (const sc of scenes) {
      const a = angkaHud(sc.spec.params);
      if (a === null || !sc.visual) continue;
      const w = waktuUcapAngka(captions, a, sc.startSec * 1000, sc.endSec * 1000);
      sc.visual = { ...sc.visual, hudPenuh: w.hit ? Math.max(0, w.hit.mulaiMs / 1000 - sc.startSec) : null };
    }
  return { scenes, durationInFrames, totalSec, problems };
};
