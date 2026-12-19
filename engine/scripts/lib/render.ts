/** Bundle sekali → still/preview & render MP4 lewat Node API Remotion (mode GPU dari engine/.mesin.json, bawaan angle). */
import { bundle } from "@remotion/bundler";
import { openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { ENGINE, PUBLIC } from "./paths.ts";
import { glMode } from "./mesin.ts";

export const BUNDLE_DIR = join(ENGINE, ".bundle");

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

export const renderStills = async (opts: {
  serveUrl: string;
  compId: string;
  inputProps: Record<string, unknown>;
  frames: number[] | "auto";
  outDir: string;
  prefix: string;
  scale?: number;
  log: (s: string) => void;
}) => {
  mkdirSync(opts.outDir, { recursive: true });
  const qa = qaCollector();
  const browser = await openBrowser("chrome", { chromiumOptions });
  try {
    const comp = await selectComposition({ serveUrl: opts.serveUrl, id: opts.compId, inputProps: opts.inputProps, puppeteerInstance: browser, chromiumOptions });
    const frames =
      opts.frames === "auto"
        ? [0.04, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.97].map((f) => Math.round(f * (comp.durationInFrames - 1)))
        : opts.frames;
    const out: string[] = [];
    for (const frame of frames) {
      const file = join(opts.outDir, `${opts.prefix}-f${String(frame).padStart(5, "0")}.png`);
      await renderStill({
        composition: comp,
        serveUrl: opts.serveUrl,
        output: file,
        frame: Math.min(frame, comp.durationInFrames - 1),
        inputProps: comp.props,
        puppeteerInstance: browser,
        chromiumOptions,
        imageFormat: "png",
        scale: opts.scale ?? 0.5,
        timeoutInMilliseconds: 120000,
        onBrowserLog: qa.onBrowserLog,
      });
      out.push(file);
      opts.log(`  still frame ${frame} → ${file}`);
    }
    return { files: out, durationInFrames: comp.durationInFrames, qa: [...qa.items] };
  } finally {
    await browser.close({ silent: true });
  }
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
  const comp = await selectComposition({ serveUrl: opts.serveUrl, id: opts.compId, inputProps: opts.inputProps, chromiumOptions });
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
    concurrency: opts.concurrency,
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
};
