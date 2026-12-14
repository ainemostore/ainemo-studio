/**
 * Proyek demo bawaan (tanpa audio) — satu adegan per gaya, meniru style frame di
 * docs/gaya-visual-referensi.html. Dipakai untuk menguji engine & melihat gaya di Studio.
 */
import { projectSchema, type CaptionWord, type ProjectInput } from "../scene/schema.ts";

const raw: ProjectInput = {
  title: "Demo empat gaya",
  slug: "demo",
  category: "Sains & Alam",
  durationSec: 80,
  scenes: [
    {
      id: "lowpoly-mercusuar",
      start: 0,
      style: "lowpoly",
      background: [
        { type: "mountains", at: [0, -0.4, -16], scale: 1.2 },
        { type: "sun", at: [-3, 10, -17], scale: 1.1 },
      ],
      midground: [
        { type: "ocean" },
        { type: "islandRound", id: "pulau", anim: [{ type: "spin", speed: 0.05 }] },
        { type: "lighthouse", id: "mercusuar", at: [-0.1, 0.82, 0.2] },
        { type: "tree", at: [-1.4, 0.82, 0.6], scale: 1 },
        { type: "tree", at: [-0.9, 0.82, -1.2], scale: 0.85 },
        { type: "tree", at: [1.5, 0.82, -0.7], scale: 0.9 },
        { type: "tree", at: [1.7, 0.82, 0.9], scale: 0.75 },
      ],
      foreground: [
        { type: "boat", at: [3.4, -0.25, 1.5], anim: [{ type: "move", to: [-3.2, -0.25, 2.4], at: 0, dur: 6 }, { type: "bob", amount: 0.05 }] },
        { type: "rocks", at: [2.2, -0.3, 2.6], scale: 0.8 },
      ],
      atmosphere: { fog: true, clouds: 3 },
      shots: [
        { type: "establish", dur: 2 },
        { type: "push-in", dur: 1.6, targetId: "mercusuar", amount: 0.55 },
        { type: "orbit", dur: 1.4, amount: 35 },
      ],
    },
    {
      id: "isometrik-belajar",
      start: 5,
      style: "isometric",
      midground: [
        { type: "room" },
        { type: "rug", at: [0.4, 0, 0.5] },
        { type: "desk", at: [0.5, 0, -2.1] },
        { type: "bookshelf", at: [-2.7, 0, -1.3], rotY: 90 },
        { type: "chair", at: [0.6, 0, -0.6] },
        { type: "character", id: "pelajar", pose: "book", seat: 0.55, look: "sari", at: [0.6, 0, -0.62] },
      ],
      background: [{ type: "wallClock", at: [-1.2, 3, -2.98] }],
      foreground: [
        { type: "pottedPlant", at: [2.3, 0, 1.8] },
        { type: "clockIcon", at: [1.9, 4.6, 0.6], scale: 0.9, anim: [{ type: "pop", at: 0.8 }, { type: "float" }] },
        { type: "bulb", at: [-1.2, 4.9, 1.2], scale: 0.9, anim: [{ type: "pop", at: 1.6 }, { type: "float" }] },
      ],
      atmosphere: { particles: { type: "dust", count: 40 } },
      shots: [
        { type: "establish", dur: 1.8 },
        { type: "close-up", dur: 1.8, targetId: "pelajar", amount: 0.5 },
        { type: "pull-out", dur: 1.4, amount: 0.6 },
      ],
    },
    {
      id: "flat3d-dopamin",
      start: 10,
      style: "flat3d",
      background: [{ type: "backdrop", at: [0, 0, 0] }],
      midground: [
        { type: "stageDisk", at: [0, 0, 0.3] },
        { type: "sofa", at: [0, 0, -0.1] },
        { type: "character", id: "dinda", pose: "phone", seat: 0.58, look: "dinda", at: [0, 0, 0.05] },
      ],
      foreground: [
        { type: "speech", at: [1.45, 3.15, 0.3], anim: [{ type: "pop", at: 0.5 }, { type: "float" }] },
        { type: "pieChart", at: [-1.5, 2.95, 0.2], anim: [{ type: "pop", at: 1.2 }, { type: "float" }, { type: "spin", speed: 0.4 }] },
        { type: "bulb", at: [0, 3.75, 0], anim: [{ type: "pop", at: 1.9 }, { type: "float" }] },
        { type: "pottedPlant", at: [-2.05, 0, 0.55], colors: ["#3fae6a", "#ffffff", "#52c27c"] },
        { type: "bookOpen", at: [2.05, 0.3, 0.7], scale: 0.7 },
      ],
      atmosphere: { particles: { type: "sparkles", count: 30 } },
      shots: [
        { type: "establish", dur: 1.6 },
        { type: "close-up", dur: 2, targetId: "dinda", amount: 0.32 },
        { type: "crane", dur: 1.4, amount: 14 },
      ],
    },
    {
      id: "combo-haus",
      start: 15,
      style: "combo",
      background: [
        { type: "cloud", at: [-2.6, 4.6, -2.4], scale: 0.7, anim: [{ type: "float", amount: 0.2 }] },
        { type: "cloud", at: [2.2, 5.4, -2.8], scale: 0.7, anim: [{ type: "float", amount: 0.2 }] },
      ],
      midground: [
        { type: "island", id: "pulau", anim: [{ type: "float", amount: 0.1, speed: 0.8 }] },
        { type: "tree", at: [-1.6, 0.17, -1.5] },
        { type: "tree", at: [-1.75, 0.17, 0.9], scale: 0.8 },
        { type: "tree", at: [1.5, 0.17, -1.65], scale: 0.9 },
        { type: "character", id: "raka", pose: "bottle", look: "raka", at: [0.35, 0.17, 0.35], rotY: 45 },
      ],
      foreground: [
        { type: "drop", at: [-1.7, 3.3, 1.2], anim: [{ type: "pop", at: 0.4 }, { type: "float" }, { type: "spin", speed: 0.8 }] },
        { type: "heart", at: [1.9, 3.1, -1.4], scale: 0.95, rotY: 45, anim: [{ type: "pop", at: 1 }, { type: "float" }] },
        { type: "apple", at: [-2.3, 1.8, 1.6], anim: [{ type: "pop", at: 1.6 }, { type: "float" }, { type: "spin", speed: 1 }] },
      ],
      atmosphere: { clouds: 2, particles: { type: "sparkles", count: 20 } },
      shots: [
        { type: "establish", dur: 1.6 },
        { type: "push-in", dur: 2, targetId: "raka", amount: 0.6 },
        { type: "orbit", dur: 1.4, amount: -30 },
      ],
    },
  ],
};

export const DEMO_PROJECT = projectSchema.parse(raw);
export const DEMO_SECONDS = 20;

/** caption sintetis: tiap kata 0.3 dtk, dimulai 0.4 dtk setelah adegan */
const lines: [number, string][] = [
  [0.4, "Mercusuar tertua di dunia sudah berdiri hampir dua ribu tahun."],
  [5.4, "Teknik Pomodoro membantu otak tetap fokus lebih lama."],
  [10.4, "Setiap like memicu sedikit dopamin di otak kita."],
  [15.4, "Haus adalah tanda tubuh mulai kekurangan cairan."],
];
export const DEMO_CAPTIONS: CaptionWord[] = lines.flatMap(([t0, text], li) =>
  text.split(" ").map((w, i) => {
    const startMs = Math.round((t0 + i * 0.32) * 1000);
    // format Whisper: setiap kata kecuali yang paling awal diawali spasi
    return { text: li === 0 && i === 0 ? w : ` ${w}`, startMs, endMs: startMs + 300, timestampMs: startMs + 150, confidence: 1 };
  }),
);
