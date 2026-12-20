/**
 * FONT LOKAL OFFLINE (keputusan pemilik 2026-12-20): semua 6 keluarga font render disimpan lokal di
 * `engine/public/fonts/*.woff2` (variable fonts, total ±250 KB, 100 % lisensi bebas komersial SIL OFL 1.1 / Apache 2.0).
 * Menghilangkan total ketergantungan internet ke Google Fonts saat Remotion membuka Chromium (sebelumnya 16 request online
 * di setiap render yang memicu `Timeout 30000ms exceeded Fetching ... font`).
 * Ikut langsung di paket jual inti; bila hilang di komputer pengguna, otomatis diunduh sekali dengan `fetchTahanBanting`.
 */
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLIC } from "./paths.ts";
import { fetchTahanBanting, tulisAtomik } from "./net.ts";

export const FONTS_DIR = join(PUBLIC, "fonts");

export type FontAsset = {
  file: string;
  family: string;
  style: "normal" | "italic";
  weight: string;
  license: string;
  url: string;
};

export const FONT_ASSETS: FontAsset[] = [
  {
    file: "plus-jakarta-sans-latin.woff2",
    family: "Plus Jakarta Sans",
    style: "normal",
    weight: "200 800",
    license: "SIL Open Font License 1.1 (Tokotype)",
    url: "https://fonts.gstatic.com/s/plusjakartasans/v12/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko20yw.woff2",
  },
  {
    file: "inter-latin.woff2",
    family: "Inter",
    style: "normal",
    weight: "100 900",
    license: "SIL Open Font License 1.1 (Rasmus Andersson)",
    url: "https://fonts.gstatic.com/s/inter/v20/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2",
  },
  {
    file: "jetbrains-mono-latin.woff2",
    family: "JetBrains Mono",
    style: "normal",
    weight: "100 800",
    license: "SIL Open Font License 1.1 (JetBrains)",
    url: "https://fonts.gstatic.com/s/jetbrainsmono/v24/tDbV2o-flEEny0FZhsfKu5WU4xD7OwE.woff2",
  },
  {
    file: "playfair-display-italic-latin.woff2",
    family: "Playfair Display",
    style: "italic",
    weight: "400 900",
    license: "SIL Open Font License 1.1 (Claus Eggers Sørensen)",
    url: "https://fonts.gstatic.com/s/playfairdisplay/v40/nuFkD-vYSZviVYUb_rj3ij__anPXDTnogkk7.woff2",
  },
  {
    file: "caveat-latin.woff2",
    family: "Caveat",
    style: "normal",
    weight: "400 700",
    license: "SIL Open Font License 1.1 (Pablo Impallari)",
    url: "https://fonts.gstatic.com/s/caveat/v23/Wnz6HAc5bAfYB2Q7ZjYY.woff2",
  },
  {
    file: "special-elite-latin.woff2",
    family: "Special Elite",
    style: "normal",
    weight: "400",
    license: "Apache License 2.0 (Astigmatic)",
    url: "https://fonts.gstatic.com/s/specialelite/v20/XLYgIZbkc4JPUL5CVArUVL0ntnAOSA.woff2",
  },
];

export const fontsLokalSiap = () => FONT_ASSETS.every((f) => existsSync(join(FONTS_DIR, f.file)) && statSync(join(FONTS_DIR, f.file)).size > 1000);

export const ensureFontsLokal = async (log: (s: string) => void) => {
  const kurang = FONT_ASSETS.filter((f) => !existsSync(join(FONTS_DIR, f.file)) || statSync(join(FONTS_DIR, f.file)).size <= 1000);
  if (!kurang.length) return;
  mkdirSync(FONTS_DIR, { recursive: true });
  log(`• menyiapkan ${kurang.length} font lokal offline (sekali saja, bebas internet saat render)…`);
  for (const f of kurang) {
    const r = await fetchTahanBanting(f.url, { label: `font ${f.family}`, log });
    if (!r.ok) throw new Error(`gagal mengunduh font ${f.family}: HTTP ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 1000) throw new Error(`berkas font ${f.family} terlalu kecil (${buf.length} byte)`);
    tulisAtomik(join(FONTS_DIR, f.file), buf);
    log(`  ✔ ${f.file} (${(buf.length / 1024).toFixed(1)} KB)`);
  }
  writeFileSync(
    join(FONTS_DIR, "LISENSI.md"),
    [
      "# Lisensi Font Lokal (Offline, Bebas Komersial)",
      "",
      "Seluruh font di folder ini dibundel lokal agar render 100 % bebas ketergantungan internet Google Fonts:",
      "",
      ...FONT_ASSETS.map((f) => `- **${f.family}** (\`${f.file}\`): ${f.license}`),
      "",
    ].join("\n"),
    "utf8",
  );
};
