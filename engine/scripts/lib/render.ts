/**
 * Bundle sekali → still/preview & render MP4 lewat Node API Remotion (mode GPU dari engine/.mesin.json, bawaan angle).
 * Self-Healing Lapis 1 (keputusan pemilik 2026-12-20):
 *  - `selectComposition` diberi timeout 120 dtk (tidak lagi 30 dtk bawaan yang rentan gagal di PC sibuk).
 *  - `renderStills`: auto-retry bila 1 frame WebGL gagal atau terpotret kosong sesaat (glitch WebGL ≥ 40 sel kosong),
 *    sehingga 1 frame drop tidak menggagalkan seluruh 54 frame storyboard.
 *  - `renderVideo`: bila render paralel gagal (VRAM penuh / tab Chrome tertutup / timeout), otomatis turun ke angka
 *    paralel lebih aman (`concurrency → 4 → 2`) dan mencoba ulang tanpa lempar error ke pemilik.
 */
import { bundle } from "@remotion/bundler";
import { openBrowser, renderFrames, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ENGINE, PUBLIC } from "./paths.ts";
import { glMode } from "./mesin.ts";
import { analyzeCoverage, MAX_BLANK_CELLS_ANGKASA } from "./coverage.ts";

export const BUNDLE_DIR = join(ENGINE, ".bundle");

const tidur = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** program D: pengumpul pesan "[QA] …" dari konsol browser (manekin tembus, kepala/leher, teks bertabrakan) */
export const qaCollector = () => {
  const items = new Set<string>();
  return {
    items,
    onBrowserLog: (l: { text: string }) => {
      const m = /\[QA\][^\n]*/.exec(l.text);
      if (m) items.add(m[0]);
    },
  };
};
const chromiumOptions = { gl: glMode() };

export const makeBundle = async (log: (s: string) => void) => {
  let last = -20;
  return bundle({
    entryPoint: join(ENGINE, "src", "index.ts"),
    publicDir: PUBLIC,
    outDir: BUNDLE_DIR,
    rspack: true,
    enableCaching: true,
    onProgress: (p) => {
      if (p >= last + 20) {
        last = p;
        log(`  bundle ${p}%`);
      }
    },
  });
};

/** apakah pesan error render termasuk gangguan sementara GPU/Chrome/timeout yang bisa sembuh dengan menurunkan paralel? */
const bisaSembuhTurunParalel = (e: unknown): boolean => {
  const m = e instanceof Error ? `${e.message}\n${e.stack ?? ""}` : String(e ?? "");
  return /Timeout|Target closed|Session closed|Protocol error|Page crashed|Out of Memory|OOM|WebGL|context lost|ENOMEM|ECONNRESET|browser has disconnected|Execution context was destroyed/i.test(m);
};

export const renderStills = async (opts: {
  serveUrl: string;
  compId: string;
  inputProps: Record<string, unknown>;
  frames: number[] | "auto";
  outDir: string;
  prefix: string;
  scale?: number;
  /** potret ulang otomatis (maks. 2×) bila 1 frame terdeteksi kosong ekstrem (WebGL frame drop) */
  autoPulihKosong?: boolean;
  /** kalibrasi khusus Studio Geografi (laut/peta/langit berwarna valid tidak memicu retry palsu) */
  geo?: boolean;
  /** frame milik templat Mesin Langit (langit hitam berbintang wajar) → tidak dipotret ulang karena "kosong" */
  angkasa?: (frame: number) => boolean;
  log: (s: string) => void;
}) => {
  mkdirSync(opts.outDir, { recursive: true });
  const qa = qaCollector();
  let browser = await openBrowser("chrome", { chromiumOptions });
  const tutupBrowser = async () => {
    try {
      await browser.close({ silent: true });
    } catch {
      /* abaikan */
    }
  };
  try {
    let comp = await selectComposition({
      serveUrl: opts.serveUrl,
      id: opts.compId,
      inputProps: opts.inputProps,
      puppeteerInstance: browser,
      chromiumOptions,
      timeoutInMilliseconds: 120000,
    });
    const frames =
      opts.frames === "auto"
        ? [0.04, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.97].map((f) => Math.round(f * (comp.durationInFrames - 1)))
        : opts.frames;
    const out: string[] = [];
    const pulihKosong = opts.autoPulihKosong !== false;
    for (const frame of frames) {
      const file = join(opts.outDir, `${opts.prefix}-f${String(frame).padStart(5, "0")}.png`);
      const targetFrame = Math.min(frame, comp.durationInFrames - 1);
      for (let coba = 1; coba <= 3; coba++) {
        try {
          await renderStill({
            composition: comp,
            serveUrl: opts.serveUrl,
            output: file,
            frame: targetFrame,
            inputProps: comp.props,
            puppeteerInstance: browser,
            chromiumOptions,
            imageFormat: "png",
            scale: opts.scale ?? 0.5,
            timeoutInMilliseconds: 120000,
            onBrowserLog: qa.onBrowserLog,
          });
          // Deteksi WebGL frame drop sesaat (mis. ≥ 40/144 sel kosong mendadak): potret ulang hanya frame ini saja
          if (pulihKosong && coba < 3) {
            try {
              const cv = analyzeCoverage(file, { geo: !!opts.geo });
              if (cv.blankCells >= (opts.angkasa?.(frame) ? MAX_BLANK_CELLS_ANGKASA + 1 : 40)) {
                opts.log(`  ↻ [Self-Healing] frame ${frame} terpotret kosong sesaat (${cv.blankCells}/144 sel) — memotret ulang otomatis (${coba + 1}/3)…`);
                await tidur(450);
                continue;
              }
            } catch {
              /* abaikan bila ffmpeg tidak sempat baca */
            }
          }
          break;
        } catch (err) {
          if (coba >= 3) throw err;
          opts.log(`  ↻ [Self-Healing] potret frame ${frame} terganggu (${(err as Error).message.slice(0, 90)}) — memuat ulang browser & mencoba lagi (${coba + 1}/3)…`);
          await tutupBrowser();
          await tidur(700);
          browser = await openBrowser("chrome", { chromiumOptions });
          comp = await selectComposition({
            serveUrl: opts.serveUrl,
            id: opts.compId,
            inputProps: opts.inputProps,
            puppeteerInstance: browser,
            chromiumOptions,
            timeoutInMilliseconds: 120000,
          });
        }
      }
      out.push(file);
      opts.log(`  still frame ${frame} → ${file}`);
    }
    return { files: out, durationInFrames: comp.durationInFrames, qa: [...qa.items] };
  } finally {
    await tutupBrowser();
  }
};

/**
 * STORYBOARD CEPAT (pemilik 2026-12-22): tiap titik dipotret 3 frame berurutan (f, f+1, f+2) dalam SATU halaman yang sudah
 * termuat, dan beberapa titik dikerjakan bersamaan (tiap pekerja punya browser sendiri). Frame ke-1 = gambar storyboard,
 * ketiganya = bahan cek kedip. Gagal/terpotret kosong → diulang, terakhir lewat `renderStills` cara lama.
 */
export const renderTigaan = async (opts: {
  serveUrl: string;
  compId: string;
  inputProps: Record<string, unknown>;
  frames: number[];
  outDir: string;
  prefix: string;
  scale: number;
  paralel: number;
  geo?: boolean;
  angkasa?: (frame: number) => boolean;
  log: (s: string) => void;
}) => {
  mkdirSync(opts.outDir, { recursive: true });
  const nama = (f: number, ke: number) => join(opts.outDir, `${ke ? "ks" : opts.prefix}-f${String(f).padStart(5, "0")}${ke ? `-${ke}` : ""}.png`);
  const hasil = new Map<number, { file: string; tiga: [string, string, string]; qa: string[] }>();
  const antre = [...opts.frames];
  const pekerja = async () => {
    let browser: Awaited<ReturnType<typeof openBrowser>> | null = null;
    let comp: Awaited<ReturnType<typeof selectComposition>> | null = null;
    const tutup = async () => {
      await browser?.close({ silent: true }).catch(() => {});
      browser = null;
    };
    try {
      for (let f = antre.shift(); f !== undefined; f = antre.shift()) {
        const frame = f;
        const tiga: [string, string, string] = [nama(frame, 0), nama(frame, 1), nama(frame, 2)];
        let qa: string[] = [];
        for (let coba = 1; ; coba++) {
          try {
            if (!browser) {
              browser = await openBrowser("chrome", { chromiumOptions });
              comp = await selectComposition({ serveUrl: opts.serveUrl, id: opts.compId, inputProps: opts.inputProps, puppeteerInstance: browser, chromiumOptions, timeoutInMilliseconds: 120000 });
            }
            // f, f+1, f+2 digeser mundur bila melewati ujung video
            const awal = Math.max(0, Math.min(frame, comp!.durationInFrames - 3));
            const kumpul = qaCollector();
            await renderFrames({
              composition: comp!,
              serveUrl: opts.serveUrl,
              inputProps: comp!.props,
              frameRange: [awal, awal + 2],
              outputDir: null,
              onFrameBuffer: (buf, n) => writeFileSync(tiga[n - awal], buf),
              onStart: () => {},
              onFrameUpdate: () => {},
              onBrowserLog: kumpul.onBrowserLog,
              puppeteerInstance: browser,
              chromiumOptions,
              imageFormat: "png",
              scale: opts.scale,
              concurrency: 1,
              muted: true,
              timeoutInMilliseconds: 120000,
            });
            qa = [...kumpul.items];
            const batas = opts.angkasa?.(frame) ? MAX_BLANK_CELLS_ANGKASA + 1 : 40;
            if (coba < 3 && tiga.some((x) => analyzeCoverage(x, { geo: !!opts.geo }).blankCells >= batas)) {
              opts.log(`  ↻ [Self-Healing] frame ${frame} terpotret kosong sesaat — memotret ulang otomatis (${coba + 1}/3)…`);
              await tidur(450);
              continue;
            }
            break;
          } catch (e) {
            opts.log(`  ↻ [Self-Healing] potret frame ${frame} terganggu (${(e as Error).message.slice(0, 90)}) — mencoba lagi…`);
            await tutup();
            await tidur(700);
            if (coba >= 2) {
              const r = await renderStills({ serveUrl: opts.serveUrl, compId: opts.compId, inputProps: opts.inputProps, frames: [frame, frame + 1, frame + 2], outDir: join(opts.outDir, "cadangan"), prefix: "c", scale: opts.scale, geo: opts.geo, angkasa: opts.angkasa, log: () => {} });
              r.files.forEach((x, i) => writeFileSync(tiga[i], readFileSync(x)));
              qa = r.qa;
              break;
            }
          }
        }
        hasil.set(frame, { file: tiga[0], tiga, qa });
        opts.log(`  still frame ${frame} → ${tiga[0]}`);
      }
    } finally {
      await tidur(250); // beri waktu halaman terakhir menutup sendiri (tanpa pesan galat palsu)
      await tutup();
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(opts.paralel, opts.frames.length)) }, pekerja));
  return hasil;
};

export const renderVideo = async (opts: {
  serveUrl: string;
  compId: string;
  inputProps: Record<string, unknown>;
  output: string;
  concurrency: number;
  frameRange?: [number, number];
  /** skala keluaran (0,5 = versi cek setengah ukuran 540×960) */
  scale?: number;
  crf?: number;
  log: (s: string) => void;
}) => {
  // tangga fallback concurrency otomatis bila GPU/VRAM/Chrome mengalami crash saat render paralel
  const awal = Math.max(1, Math.round(opts.concurrency));
  const tangga: number[] = [awal];
  for (const c of [4, 2, 1]) if (c < tangga[tangga.length - 1]) tangga.push(c);

  let lastErr: unknown = null;
  for (let idx = 0; idx < tangga.length; idx++) {
    const conc = tangga[idx];
    try {
      const comp = await selectComposition({
        serveUrl: opts.serveUrl,
        id: opts.compId,
        inputProps: opts.inputProps,
        chromiumOptions,
        timeoutInMilliseconds: 120000,
      });
      const t0 = Date.now();
      let last = -5;
      const qa = qaCollector();
      await renderMedia({
        composition: comp,
        serveUrl: opts.serveUrl,
        codec: "h264",
        outputLocation: opts.output,
        inputProps: comp.props,
        crf: opts.crf ?? 18,
        scale: opts.scale ?? 1,
        pixelFormat: "yuv420p",
        // BT.709 limited range (tv): standar video web/HP; tanpa ini keluaran JPEG menjadi yuvj420p (full range)
        colorSpace: "bt709",
        imageFormat: "jpeg",
        jpegQuality: 95,
        audioCodec: "aac",
        audioBitrate: "320k",
        chromiumOptions,
        concurrency: conc,
        frameRange: opts.frameRange ?? null,
        timeoutInMilliseconds: 120000,
        overwrite: true,
        onBrowserLog: qa.onBrowserLog,
        onProgress: ({ progress, renderedFrames, encodedFrames }) => {
          const pct = Math.floor(progress * 100);
          if (pct >= last + 5) {
            last = pct;
            const el = (Date.now() - t0) / 1000;
            opts.log(`  render ${pct}% (frame ${renderedFrames}/${comp.durationInFrames}, encode ${encodedFrames}) ${el.toFixed(0)} dtk`);
          }
        },
      });
      return { durationInFrames: comp.durationInFrames, seconds: (Date.now() - t0) / 1000, qa: [...qa.items] };
    } catch (e) {
      lastErr = e;
      const berikut = tangga[idx + 1];
      if (!berikut || !bisaSembuhTurunParalel(e)) throw e;
      opts.log(`  ↻ [Self-Healing] render paralel ${conc} terganggu (${(e as Error).message.slice(0, 110)}) — otomatis menurunkan paralel ke ${berikut} & melanjutkan…`);
      await tidur(2000);
    }
  }
  throw lastErr;
};
