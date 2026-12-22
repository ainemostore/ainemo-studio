/**
 * Skema scene.json. Hanya bergantung pada zod + catalog agar bisa di-import
 * langsung oleh skrip Node (type stripping) maupun bundel Remotion.
 */
import { z } from "zod";
import {
  ANIMS,
  CATEGORY_NAMES,
  HAIR_STYLES,
  LOOK_PRESETS,
  MOODS,
  PARTICLES,
  POSES,
  PROP_NAMES,
  SFX,
  SETS,
  SHOTS,
  STYLES,
  TRANSITIONS,
} from "./catalog.ts";

const keys = <T extends Record<string, unknown>>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const vec3 = z.tuple([z.number(), z.number(), z.number()]);
export type Vec3 = z.infer<typeof vec3>;
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "warna harus #rrggbb");

export const animSchema = z.object({
  type: z.enum(keys(ANIMS)),
  /** detik relatif awal adegan (pop/rise/out/move) */
  at: z.number().min(0).optional(),
  dur: z.number().positive().optional(),
  amount: z.number().optional(),
  speed: z.number().optional(),
  to: vec3.optional(),
});
export type AnimSpec = z.infer<typeof animSchema>;

export const lookSchema = z.union([
  z.enum(keys(LOOK_PRESETS)),
  z.object({
    skin: hex,
    hair: hex,
    shirt: hex,
    pants: hex,
    shoe: hex,
    hairStyle: z.enum(HAIR_STYLES).default("short"),
  }),
]);

export const objectSchema = z
  .object({
    type: z.enum(PROP_NAMES),
    id: z.string().optional(),
    at: vec3.default([0, 0, 0]),
    /** rotasi Y dalam derajat */
    rotY: z.number().default(0),
    /** rotasi penuh [x,y,z] derajat (menimpa rotY) */
    rot: vec3.optional(),
    scale: z.number().positive().default(1),
    color: hex.optional(),
    colors: z.array(hex).optional(),
    variant: z.string().optional(),
    value: z.number().optional(),
    data: z.array(z.number()).optional(),
    /** grafik data 3D: detik (relatif awal adegan) munculnya tiap elemen grafik — selaraskan dengan kata di narasi */
    times: z.array(z.number().min(0)).optional(),
    anim: z.array(animSchema).default([]),
    // karakter
    pose: z.enum(keys(POSES)).optional(),
    look: lookSchema.optional(),
    seat: z.number().optional(),
    lookAt: vec3.optional(),
  })
  .superRefine((o, ctx) => {
    if (o.type === "character" && !o.pose) {
      ctx.addIssue({ code: "custom", message: "character wajib punya `pose`" });
    }
  });
export type ObjectSpec = z.infer<typeof objectSchema>;

export const shotSchema = z.object({
  type: z.enum(keys(SHOTS)),
  /** bobot durasi (detik kira-kira); dinormalisasi ke panjang adegan */
  dur: z.number().positive().default(2),
  amount: z.number().optional(),
  target: vec3.optional(),
  targetId: z.string().optional(),
  az: z.number().optional(),
  el: z.number().optional(),
  dist: z.number().positive().optional(),
  ease: z.enum(["inOut", "out", "in", "linear"]).default("inOut"),
  cut: z.boolean().default(false),
});
export type ShotSpec = z.infer<typeof shotSchema>;

export const atmosphereSchema = z
  .object({
    fog: z
      .union([z.boolean(), z.object({ color: hex.optional(), near: z.number(), far: z.number() })])
      .optional(),
    particles: z
      .object({
        type: z.enum(keys(PARTICLES)),
        count: z.number().int().min(4).max(160).default(40),
        color: hex.optional(),
        area: vec3.optional(),
      })
      .optional(),
    clouds: z.number().int().min(0).max(8).optional(),
    rays: z.boolean().optional(),
    vignette: z.number().min(0).max(1).optional(),
  })
  .refine((a) => a.fog || a.particles || (a.clouds ?? 0) > 0 || a.rays, {
    message: "atmosphere wajib berisi minimal satu: fog, particles, clouds, rays",
  });

export const sceneSchema = z
  .object({
  id: z.string(),
  /**
   * adegan sinematik buatan khusus (src/cinematic): komponen sendiri dengan kamera, latar, organ/partikel,
   * dan label data 2D. Lapisan/shot/set otomatis tidak dipakai.
   */
  cinematic: z.string().optional(),
  /** detik kata kunci (relatif awal adegan) untuk adegan sinematik, mis. {"nikotin": 2.8} */
  beats: z.record(z.string(), z.number()).default({}),
  /** parameter templat sinematik (lihat src/cinematic/templates.tsx), mis. {"hero":"heart","value":70,"suffix":" juta"} */
  params: z.record(z.string(), z.unknown()).default({}),
  /** potongan kalimat narasi tempat adegan dimulai (dicocokkan ke caption) */
  cue: z.string().optional(),
  /** detik mulai (alternatif cue). Adegan pertama selalu 0. */
  start: z.number().min(0).optional(),
  /** catatan isi narasi adegan ini (untuk manusia) */
  say: z.string().optional(),
  style: z.enum(STYLES).optional(),
  /** set lingkungan pengisi layar penuh; kosong = dipilih otomatis */
  set: z.enum(keys(SETS)).optional(),
  sky: z.object({ top: hex, bottom: hex }).optional(),
  camera: z
    .object({
      target: vec3.optional(),
      az: z.number().optional(),
      el: z.number().optional(),
      dist: z.number().positive().optional(),
    })
    .default({}),
  shots: z.array(shotSchema).default([]),
  // eslint-disable-next-line @remotion/non-pure-animation -- field skema (jenis transisi adegan), bukan CSS transition
  transition: z.enum(TRANSITIONS).default("otomatis"),
  background: z.array(objectSchema).default([]),
  midground: z.array(objectSchema).default([]),
  foreground: z.array(objectSchema).default([]),
  atmosphere: atmosphereSchema.default({ fog: true }),
  sfx: z.array(z.object({ at: z.number().min(0), name: z.enum(SFX), volume: z.number().optional() })).default([]),
})
  .superRefine((s, ctx) => {
    if (s.cinematic) return;
    if (s.shots.length === 0) ctx.addIssue({ code: "custom", path: ["shots"], message: "adegan wajib punya minimal 1 shot kamera" });
    for (const k of ["background", "midground", "foreground"] as const)
      if (s[k].length === 0) ctx.addIssue({ code: "custom", path: [k], message: `lapisan ${k} wajib diisi` });
  });
export type SceneSpec = z.infer<typeof sceneSchema>;

export const projectSchema = z.object({
  title: z.string().min(3),
  /** UJI COBA look Geografi (pemilik 2026-12-21, belum di-ACC): "sinematik-gelap" = look A; kosong = tampilan sekarang */
  lookGeo: z.enum(["standar", "sinematik-gelap"]).optional(),
  slug: z.string().regex(/^[a-z0-9-]+$/, "slug huruf kecil, angka, tanda minus"),
  category: z.enum(CATEGORY_NAMES),
  style: z.enum(STYLES).optional(),
  /** set lingkungan default untuk semua adegan */
  set: z.enum(keys(SETS)).optional(),
  mood: z.enum(MOODS).optional(),
  durationSec: z.union([z.literal(60), z.literal(80), z.literal(100), z.literal(120)]),
  audio: z
    .object({
      /** volume musik saat tidak ada narasi */
      musicVolume: z.number().min(0).max(1).default(0.42),
      /** volume musik saat narasi (ducking) */
      duckTo: z.number().min(0).max(1).default(0.12),
      voiceVolume: z.number().min(0).max(2).default(1),
      sfxVolume: z.number().min(0).max(1).default(0.5),
    })
    .default({ musicVolume: 0.42, duckTo: 0.12, voiceVolume: 1, sfxVolume: 0.5 }),
  /**
   * video berulang mulus (loop): ekor setelah kata terakhir hanya 0,4 dtk dan musik tidak fade-in/out panjang,
   * sehingga saat platform memutar ulang, akhir menyambung ke detik 0 (naskah & gambar akhir harus menyambung ke awal).
   */
  loop: z.boolean().default(false),
  scenes: z.array(sceneSchema).min(3, "minimal 3 adegan"),
});
/** detik setelah suara berakhir sampai video selesai */
export const tailSec = (p: { loop?: boolean }) => (p.loop ? 0.4 : 1.2);
export type ProjectSpec = z.infer<typeof projectSchema>;
export type ProjectInput = z.input<typeof projectSchema>;

/** Caption kompatibel @remotion/captions (didefinisikan ulang agar skema tetap bebas dependensi). */
export type CaptionWord = {
  text: string;
  startMs: number;
  endMs: number;
  timestampMs: number | null;
  confidence: number | null;
};

/** Manifest yang ditulis `prepare` ke public/projects/<slug>/manifest.json */
export type Manifest = {
  slug: string;
  hasVoice: boolean;
  voiceFile: string | null;
  voiceDurationSec: number | null;
  musicFile: string | null;
  musicIsUser: boolean;
  preparedAt: string;
  /** garam rencana visual studio Geografi (sidik visual beda dari video sebelumnya, pemilik 2026-12-17) */
  visualSalt?: number;
  /** pilihan transisi pemilik (👍/👎 Pratinjau transisi, 2026-12-19) — dibaca sutradara transisi */
  transisi?: { tolak?: string[]; suka?: string[] };
  /** SFX aksi otomatis (gerak tokoh + benda → bunyi pustaka di detik sentuhan; scripts/lib/sfx-aksi.ts, 2026-12-19) */
  sfxAksi?: { frame: number; file: string; volume: number; id: string; asal?: string }[];
  /** suasana tempat sepanjang adegan (studio Geografi, 2026-12-22): file berulang mulus + pudar di kedua ujung */
  suasana?: { from: number; durasi: number; file: string; volume: number; id: string }[];
  /** campuran otomatis (scripts/lib/keras.ts): volume musik terukur terhadap suara; null = pakai angka scene.json */
  campuran?: { musikBicara: number; musikPenuh: number; /** volume utama semua lapisan (ruang supaya puncaknya tidak pecah) */ utama: number } | null;
  /** studio yang bunyi pergantian adegannya sudah diatur di sfxAksi (Geografi) */
  tanpaTransit?: boolean;
  /** Self-Healing Lapis 2 (2026-12-20): daftar id adegan yang dirender dengan Mode Render Aman (tanpa blur/grain/ao berlebih) */
  renderAman?: string[];
};
