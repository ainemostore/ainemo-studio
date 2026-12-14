/**
 * `npm run ainemo -- cek-mesin [--tanpa-whisper] [--tanpa-uji]`
 *
 * Memeriksa komputer ini dan menyiapkannya untuk render:
 *  1. alat wajib (Node, FFmpeg, Git, Claude Code) + GPU, CPU, RAM, ruang disk;
 *  2. memilih mode GPU Chrome yang benar-benar jalan (angle → vulkan → swangle) dengan still uji;
 *  3. render uji 3 detik (adegan sinematik khas) → kecepatan & perkiraan lama render per durasi video;
 *  4. mengunduh model Whisper (transkripsi suara) di depan, supaya proyek pertama tidak menunggu unduhan.
 * Hasil disimpan di engine/.mesin.json dan dipakai otomatis oleh semua render.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, statfsSync } from "node:fs";
import { cpus, platform, tmpdir, totalmem } from "node:os";
import { join } from "node:path";
import {
  openBrowser,
  renderMedia,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import { ENGINE } from "./paths.ts";
import { makeBundle } from "./render.ts";
import {
  GL_CANDIDATES,
  GL_LABEL,
  readMesin,
  writeMesin,
  type CekItem,
  type GlMode,
  type MesinProfile,
} from "./mesin.ts";

const WHISPER_MODEL = "large-v3-turbo";
const DURASI = [60, 80, 100, 120];
const isWin = platform() === "win32";

const run = (cmd: string, args: string[]) => {
  const r = spawnSync(cmd, args, {
    encoding: "utf8",
    shell: isWin,
    timeout: 30000,
    windowsHide: true,
  });
  return r.status === 0 ? `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() : null;
};
const firstLine = (s: string | null) => (s ?? "").split(/\r?\n/)[0].trim();

const gpuName = (): string | null => {
  const nv = run("nvidia-smi", [
    "--query-gpu=name,memory.total",
    "--format=csv,noheader",
  ]);
  if (nv) return firstLine(nv);
  if (isWin) {
    const ps = run("powershell", [
      "-NoProfile",
      "-Command",
      "(Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name) -join ' / '",
    ]);
    if (ps) return firstLine(ps);
  }
  return null;
};

export const cekMesin = async (opts: {
  log: (s: string) => void;
  whisper: boolean;
  uji: boolean;
}) => {
  const { log } = opts;
  const items: CekItem[] = [];
  const add = (nama: string, ok: boolean, info: string) => {
    items.push({ nama, ok, info });
    log(`  ${ok ? "✔" : "✖"} ${nama}: ${info}`);
  };

  // ------------------------------------------------------------------ 1. alat & perangkat keras
  log("• 1/4 Memeriksa alat & perangkat keras…");
  const [maj, min] = process.versions.node.split(".").map(Number);
  add(
    "Node.js",
    maj > 22 || (maj === 22 && min >= 18),
    `v${process.versions.node}${maj < 22 ? " (butuh 22.18+)" : ""}`,
  );
  const ff = firstLine(run("ffmpeg", ["-version"]));
  add(
    "FFmpeg",
    !!ff,
    ff
      ? ff.replace(/^ffmpeg version\s*/, "").split(" ")[0]
      : "tidak ditemukan — jalankan Install.cmd lagi",
  );
  const git = firstLine(run("git", ["--version"]));
  add("Git", !!git, git || "tidak ditemukan — jalankan Install.cmd lagi");
  const claude = firstLine(run("claude", ["--version"]));
  add(
    "Claude Code",
    !!claude,
    claude || "tidak ditemukan — jalankan Install.cmd lagi",
  );
  const gpu = gpuName();
  add(
    "GPU",
    !!gpu,
    gpu ?? "tidak terdeteksi (render tetap bisa, tetapi jauh lebih lambat)",
  );
  const cpu = cpus()[0]?.model?.trim() ?? "?";
  const threads = cpus().length;
  const ramGb = Math.round(totalmem() / 1024 ** 3);
  add("CPU", true, `${cpu} · ${threads} thread`);
  add(
    "RAM",
    ramGb >= 12,
    `${ramGb} GB${ramGb < 12 ? " (disarankan 16 GB+; render dibuat lebih hemat)" : ""}`,
  );
  try {
    const st = statfsSync(ENGINE);
    const freeGb = Math.round((st.bavail * st.bsize) / 1024 ** 3);
    add(
      "Ruang disk",
      freeGb >= 10,
      `${freeGb} GB kosong${freeGb < 10 ? " (disarankan 10 GB+)" : ""}`,
    );
  } catch {
    /* statfs tidak tersedia: lewati */
  }
  let concurrency = Math.min(6, Math.max(2, Math.floor(threads / 2)));
  if (ramGb < 12) concurrency = Math.min(concurrency, 3);

  const prev = readMesin();
  let gl: GlMode = prev?.gl ?? "angle";
  let secPerFrame: number | null = prev?.secPerFrame ?? null;

  if (opts.uji) {
    // ---------------------------------------------------------------- 2. mode GPU
    log("• 2/4 Menyiapkan engine (bundle, 1–3 menit pertama kali)…");
    let serveUrl: string | null = null;
    try {
      serveUrl = await makeBundle(log);
      add("Engine", true, "siap");
    } catch (e) {
      add(
        "Engine",
        false,
        `gagal disiapkan: ${String((e as Error).message)
          .split("\n")[0]
          .slice(0, 160)} — jalankan Install.cmd lagi`,
      );
      add(
        "Mode render",
        false,
        "tidak bisa diuji karena engine gagal disiapkan",
      );
    }
    if (serveUrl) {
      log("• Memilih mode GPU yang jalan di komputer ini…");
      const out = join(tmpdir(), "ainemo-cek-mesin");
      mkdirSync(out, { recursive: true });
      let found: GlMode | null = null;
      for (const cand of GL_CANDIDATES) {
        const t0 = Date.now();
        try {
          const browser = await openBrowser("chrome", {
            chromiumOptions: { gl: cand },
          });
          try {
            const comp = await selectComposition({
              serveUrl,
              id: "UjiMesin",
              inputProps: {},
              puppeteerInstance: browser,
              chromiumOptions: { gl: cand },
            });
            await renderStill({
              composition: comp,
              serveUrl,
              output: join(out, `gl-${cand}.png`),
              frame: 45,
              puppeteerInstance: browser,
              chromiumOptions: { gl: cand },
              scale: 0.25,
              timeoutInMilliseconds: 90000,
            });
          } finally {
            await browser.close({ silent: true });
          }
          log(
            `  ✔ ${GL_LABEL[cand]} jalan (${((Date.now() - t0) / 1000).toFixed(0)} dtk)`,
          );
          found = cand;
          break;
        } catch (e) {
          log(
            `  ✖ ${GL_LABEL[cand]} gagal: ${String((e as Error).message)
              .split("\n")[0]
              .slice(0, 160)}`,
          );
        }
      }
      add(
        "Mode render",
        !!found,
        found
          ? GL_LABEL[found]
          : "tidak ada mode yang berhasil — perbarui driver kartu grafis, lalu cek ulang",
      );
      if (found) {
        gl = found;
        if (gl === "swangle") concurrency = Math.min(concurrency, 4);

        // -------------------------------------------------------------- 3. render uji 3 detik
        log(`• 3/4 Render uji 3 detik (${concurrency} render paralel)…`);
        const comp = await selectComposition({
          serveUrl,
          id: "UjiMesin",
          inputProps: {},
          chromiumOptions: { gl },
        });
        let tFirst = 0;
        let firstN = 0;
        let tEnd = 0;
        const t0 = Date.now();
        try {
          await renderMedia({
            composition: comp,
            serveUrl,
            codec: "h264",
            outputLocation: join(out, "uji-3dtk.mp4"),
            crf: 18,
            pixelFormat: "yuv420p",
            imageFormat: "jpeg",
            jpegQuality: 95,
            chromiumOptions: { gl },
            concurrency,
            timeoutInMilliseconds: 120000,
            overwrite: true,
            onProgress: ({ renderedFrames }) => {
              if (!tFirst && renderedFrames > 0) {
                tFirst = Date.now();
                firstN = renderedFrames;
              }
              if (renderedFrames >= comp.durationInFrames && !tEnd)
                tEnd = Date.now();
            },
          });
          const end = tEnd || Date.now();
          const frames = comp.durationInFrames - firstN;
          secPerFrame =
            frames > 10 && tFirst
              ? (end - tFirst) / 1000 / frames
              : (end - t0) / 1000 / comp.durationInFrames;
          add(
            "Render uji",
            true,
            `${((Date.now() - t0) / 1000).toFixed(0)} dtk untuk 3 detik video · ${(1 / secPerFrame).toFixed(1)} frame/dtk`,
          );
        } catch (e) {
          add(
            "Render uji",
            false,
            String((e as Error).message)
              .split("\n")[0]
              .slice(0, 200),
          );
          secPerFrame = null;
        }
      }
      try {
        rmSync(out, { recursive: true, force: true });
      } catch {
        /* file uji di folder sementara: boleh tertinggal */
      }
    }
  } else log("• 2–3/4 Uji render dilewati (--tanpa-uji)");

  // perkiraan: adegan video asli rata-rata lebih berat dari adegan uji (×1,3) + bundle/cek still/encode audio (±1,5 menit)
  const estimasiMenit: Record<string, number> = {};
  if (secPerFrame)
    for (const d of DURASI)
      estimasiMenit[d] =
        Math.round(((secPerFrame * 30 * d * 1.3 + 90) / 60) * 10) / 10;

  // ------------------------------------------------------------------ 4. Whisper
  let whisper = prev?.whisper ?? { ok: false, info: "belum dicek" };
  if (opts.whisper) {
    log(`• 4/4 Model transkripsi suara (Whisper ${WHISPER_MODEL})…`);
    try {
      const wg = await import("@remotion/whisper-webgpu");
      const support = await wg.canUseWhisperWebGpu();
      if (!support.supported)
        whisper = {
          ok: false,
          info: `WebGPU tidak tersedia: ${support.detailedReason}`,
        };
      else if (await wg.isWhisperModelCached({ model: WHISPER_MODEL }))
        whisper = { ok: true, info: "model sudah ada" };
      else {
        log("  mengunduh model (±1–2 GB, sekali saja)…");
        let last = -10;
        await wg.downloadWhisperModel({
          model: WHISPER_MODEL,
          onProgress: (p) => {
            const pct = Math.floor((p.progress ?? 0) * 100);
            if (pct >= last + 10) {
              last = pct;
              log(`  unduh ${pct}%`);
            }
          },
        });
        whisper = { ok: true, info: "model terunduh" };
      }
    } catch (e) {
      whisper = {
        ok: false,
        info: String((e as Error).message)
          .split("\n")[0]
          .slice(0, 200),
      };
    }
    add("Whisper", whisper.ok, whisper.info);
  } else log("• 4/4 Whisper dilewati (--tanpa-whisper)");

  const profile: MesinProfile = {
    gl,
    concurrency,
    testedAt: new Date().toISOString(),
    gpu,
    cpu,
    ramGb,
    secPerFrame,
    estimasiMenit,
    whisper,
    items,
  };
  writeMesin(profile);

  log("");
  log("— Ringkasan —");
  log(`  Mode render   : ${GL_LABEL[gl]} · ${concurrency} render paralel`);
  if (secPerFrame)
    log(
      `  Perkiraan lama render (kasar): ${DURASI.map((d) => `${d} dtk ≈ ${estimasiMenit[d]} mnt`).join(" · ")}`,
    );
  const bad = items.filter((i) => !i.ok);
  if (bad.length)
    log(`  Perlu perhatian: ${bad.map((b) => b.nama).join(", ")}`);
  else log("  Semua beres — komputer siap membuat video.");
  return profile;
};
