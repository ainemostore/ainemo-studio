/**
 * Pemuat FONT LOKAL OFFLINE untuk seluruh komposisi Remotion (keputusan pemilik 2026-12-20).
 * Menggantikan pengunduh Google Fonts online: semua 6 keluarga font dimuat langsung dari `public/fonts/*.woff2`
 * (localhost bundle, 0 request internet, selesai < 5 ms, bebas timeout 30 dtk meski offline).
 * Setiap keluarga hanya dimuat sekali (cached) dan bila gagal tidak menjatuhkan render (fallback ke font sistem).
 */
import { continueRender, delayRender, staticFile } from "remotion";

type DefFont = {
  family: string;
  file: string;
  style: "normal" | "italic";
  weight: string;
  fallback: string;
};

const DEFS = {
  jakarta: { family: "Plus Jakarta Sans", file: "fonts/plus-jakarta-sans-latin.woff2", style: "normal", weight: "200 800", fallback: '"Plus Jakarta Sans", system-ui, sans-serif' },
  inter: { family: "Inter", file: "fonts/inter-latin.woff2", style: "normal", weight: "100 900", fallback: 'Inter, system-ui, sans-serif' },
  mono: { family: "JetBrains Mono", file: "fonts/jetbrains-mono-latin.woff2", style: "normal", weight: "100 800", fallback: '"JetBrains Mono", ui-monospace, monospace' },
  playfair: { family: "Playfair Display", file: "fonts/playfair-display-italic-latin.woff2", style: "italic", weight: "400 900", fallback: '"Playfair Display", Georgia, serif' },
  caveat: { family: "Caveat", file: "fonts/caveat-latin.woff2", style: "normal", weight: "400 700", fallback: 'Caveat, cursive' },
  elite: { family: "Special Elite", file: "fonts/special-elite-latin.woff2", style: "normal", weight: "400", fallback: '"Special Elite", ui-monospace, monospace' },
} as const satisfies Record<string, DefFont>;

export type FontKey = keyof typeof DEFS;
const loaded = new Set<FontKey>();

const muatLokal = (key: FontKey): string => {
  const def = DEFS[key];
  if (typeof window === "undefined" || typeof FontFace === "undefined" || typeof document === "undefined") return def.fallback;
  if (loaded.has(key)) return def.fallback;
  loaded.add(key);
  let handle: number | null = null;
  try {
    handle = delayRender(`memuat font lokal ${def.family}`, { timeoutInMilliseconds: 15000 });
  } catch {
    handle = null;
  }
  const selesai = () => {
    if (handle !== null) {
      const h = handle;
      handle = null;
      continueRender(h);
    }
  };
  try {
    const face = new FontFace(def.family, `url(${staticFile(def.file)}) format("woff2")`, {
      style: def.style,
      weight: def.weight,
      display: "block",
    });
    face
      .load()
      .then((f) => {
        (document.fonts as unknown as { add?: (x: FontFace) => void }).add?.(f);
        selesai();
      })
      .catch(() => {
        // fallback ke font sistem agar render tidak pernah gagal hanya karena 1 file font
        selesai();
      });
  } catch {
    selesai();
  }
  return def.fallback;
};

export const FONT_JAKARTA = () => muatLokal("jakarta");
export const FONT_INTER = () => muatLokal("inter");
export const FONT_MONO = () => muatLokal("mono");
export const FONT_PLAYFAIR = () => muatLokal("playfair");
export const FONT_CAVEAT = () => muatLokal("caveat");
export const FONT_ELITE = () => muatLokal("elite");
