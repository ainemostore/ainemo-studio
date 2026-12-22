/**
 * ainemo studio — UI localhost untuk memantau & menjalankan pipeline video.
 *   npm run ui            → http://127.0.0.1:4800
 *   npm run ui -- --open  → sekaligus membuka browser
 *
 * Server ini tidak punya logika pipeline sendiri: setiap tombol menjalankan perintah `ainemo` yang sama
 * dengan terminal. Proses yang dijalankan dari terminal (mis. oleh Claude) ikut terlihat karena
 * `ainemo.ts` menulis setiap baris log ke projects/<slug>/build/activity.log, yang di-stream ke browser.
 * Langkah yang butuh kecerdasan (naskah, adegan 3D, revisi) dijalankan lewat Claude Code di komputer ini
 * (`claude -p`, akun Claude milik pengguna yang sudah login), jadi semua bisa dikerjakan dari browser tanpa chat.
 * Hanya mendengar di 127.0.0.1.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { appendFileSync, copyFileSync, createReadStream, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, createWriteStream } from "node:fs";
import { tmpdir, totalmem } from "node:os";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { basename, extname, join, resolve, sep } from "node:path";
import { CATEGORIES, CATEGORY_NAMES, SET_NAMES, STYLES, VIDEO } from "../src/scene/catalog.ts";
import { projectSchema, tailSec, type CaptionWord } from "../src/scene/schema.ts";
import { ringkasanGerak } from "../src/geografi/aturan/gerak-kamera.ts";
import { wajibRakitBaru } from "../src/geografi/alat/sidik-adegan.ts";
import { ANDALAN_DIMENSI, PANDUAN_KATEGORI } from "../src/geografi/aturan/buku-visual.ts";
import { isStudio, STUDIOS, nilaiStudioJudul, studioDariNaskah, type StudioId } from "../src/scene/studios.ts";
import { FORMAT_IDS, FORMATS, formatDariNaskah, isFormat, tebakFormatJudul, type FormatId } from "../src/scene/format.ts";
import { resolveProject } from "../src/scene/timing.ts";
import { narrationText, readNarration } from "./lib/captions.ts";
import { POLA_HOOK, ringkasRiwayatHook } from "./lib/gaya-bahasa.ts";
import { ainemoKey, anthropicKey, saveSecret, sketchfabToken } from "./lib/assets.ts";
import { readMesin } from "./lib/mesin.ts";
import { paketDir } from "./lib/paket.ts";
import { BRAND, ENGINE, OUTPUT, PROJECTS, ROOT, findStrayVoice, findUserMusic, listOutput, proj } from "./lib/paths.ts";
import { bacaPilihanTransisi, bacaPustaka, bacaSaya, DIR_SAYA, fileAman, pasangMusik, simpanPilihanTransisi, simpanSaya } from "./lib/pustaka.ts";
import { aturPilihanTransisi, TRANSISI_DILARANG, TRANSISI_MODERN } from "../src/scene/sutradara-transisi.ts";
import { MAKS_PUTARAN } from "./lib/storyboard-hemat.ts";
import { BATAS_LAMA_DTK, catatWaktu, hitungProgres, paralelAman, perkiraanWaktu } from "./lib/waktu.ts";
import { bacaKandidat, bacaRilis, kandidatJsonPath, kandidatMp4, rilisJsonPath, sudahTerbit } from "./lib/rilis-video.ts";
import { ambilBerikutnya, antreanJeda, bacaAntrean, geserAntrean, hapusAntrean, hapusAntreanProyek, kosongkanAntrean, setAntreanJeda, tambahAntrean, type ItemAntrean } from "./lib/antrean.ts";
import { bersihkanJudulAi, judulCadanganDariNarasi, pindahProyekSuara, slugTerkini, TANDA_PINDAH } from "./lib/pindah-suara.ts";
import { edition, isKit, readConfig, writeConfig } from "./lib/edition.ts";
import { hapusSampah, pindaiSampah, UMUR_JAM } from "./lib/bersih.ts";
import { activateLicense, licenseStatus, studioBerlisensi } from "./lib/license.ts";
import { paketGaya } from "./lib/paket-gaya.ts";
import { pembaruan, sidik } from "./lib/pembaruan.ts";
import { bacaStoryboard, bunyiBerubah, buatTokenPemilik, cocokStoryboard, storyboardSudahDisetujui } from "./lib/pemilik.ts";
import { jalankanPreflight } from "./lib/penyembuh.ts";
import { ensureFontsLokal } from "./lib/fonts-lokal.ts";
import { GALERI_DIR, TITIK_GALERI, bacaGaleri, gerbangGaleri, sidikMesin } from "./lib/galeri.ts";
import { SEMUA_ANDALAN } from "../src/geografi/aturan/buku-visual.ts";
import { ringkasanKamusUntukPrompt } from "../src/geografi/aturan/kamus-visual-nyata.ts";
aturPilihanTransisi(bacaPilihanTransisi());

/** token persetujuan pemilik (storyboard & galeri): baru tiap studio menyala, hanya diberikan ke proses tombol pemilik */
const TOKEN_PEMILIK = buatTokenPemilik();

/** deteksi server studio lawas (pemilik 2026-12-20): bila kode server/engine diperbarui di disk sesudah studio menyala */
const SERVER_WATCH_FILES = ["scripts/ui.ts", "scripts/ainemo.ts", "scripts/lib/pemilik.ts", "scripts/lib/penyembuh.ts", "scripts/lib/render.ts"].map((f) => join(ENGINE, f));
const maxMtime = (files: string[]) => files.reduce((m, f) => (existsSync(f) ? Math.max(m, statSync(f).mtimeMs) : m), 0);
const SERVER_BOOT_MTIME = maxMtime(SERVER_WATCH_FILES);
const serverStale = () => maxMtime(SERVER_WATCH_FILES) > SERVER_BOOT_MTIME + 500;

const args = process.argv.slice(2);
const PORT = Number(args[args.indexOf("--port") + 1]) || 4800;
const UI_DIR = join(ENGINE, "ui");

// ---------------------------------------------------------------- util
const send = (res: ServerResponse, code: number, body: unknown, type = "application/json; charset=utf-8") => {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const fail = (res: ServerResponse, code: number, msg: string) => send(res, code, { error: msg });

const readBody = (req: IncomingMessage, limit = 2 * 1024 * 1024) =>
  new Promise<string>((ok, no) => {
    let n = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      n += c.length;
      if (n > limit) {
        no(new Error("body terlalu besar"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")));
    req.on("error", no);
  });

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".m4a": "audio/mp4",
  ".srt": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

/** kirim file dengan dukungan Range (scrub video/audio) */
const sendFile = (req: IncomingMessage, res: ServerResponse, file: string, download?: string) => {
  if (!existsSync(file)) return fail(res, 404, "file tidak ada");
  const size = statSync(file).size;
  const type = MIME[extname(file).toLowerCase()] ?? "application/octet-stream";
  const head: Record<string, string | number> = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };
  if (download) head["Content-Disposition"] = `attachment; filename="${download}"`;
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
  if (m) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) {
      res.writeHead(416, { "Content-Range": `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, { ...head, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
    pipeWithIdleClose(createReadStream(file, { start, end }), res);
    return;
  }
  res.writeHead(200, { ...head, "Content-Length": size });
  pipeWithIdleClose(createReadStream(file), res);
};

/**
 * Video yang dijeda membuat browser menahan koneksi; aliran baca ikut menggantung dan file tetap terbuka.
 * Di Windows file terbuka tidak bisa ditimpa, jadi render berikutnya gagal (EPERM) saat mengganti MP4.
 * Tutup aliran yang diam > 15 dtk; browser otomatis meminta ulang (Range) saat video diputar lagi.
 */
const pipeWithIdleClose = (rs: ReturnType<typeof createReadStream>, res: ServerResponse) => {
  let last = Date.now();
  rs.on("data", () => (last = Date.now()));
  const iv = setInterval(() => {
    if (Date.now() - last > 15000) {
      rs.destroy();
      res.destroy();
    }
  }, 3000);
  const done = () => clearInterval(iv);
  rs.on("close", done);
  res.on("close", () => {
    done();
    rs.destroy();
  });
  rs.pipe(res);
};

const durCache = new Map<string, { mtime: number; sec: number | null }>();
const mediaDuration = (file: string): number | null => {
  if (!existsSync(file)) return null;
  const mtime = statSync(file).mtimeMs;
  const hit = durCache.get(file);
  if (hit && hit.mtime === mtime) return hit.sec;
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
  const sec = r.status === 0 ? parseFloat(r.stdout.trim()) : NaN;
  const v = Number.isFinite(sec) ? sec : null;
  durCache.set(file, { mtime, sec: v });
  return v;
};

const fileInfo = (f: string) => (existsSync(f) ? { size: statSync(f).size, mtime: statSync(f).mtime.toISOString() } : null);
const safeJson = <T>(f: string): T | null => {
  try {
    return JSON.parse(readFileSync(f, "utf8")) as T;
  } catch {
    return null;
  }
};

// ---------------------------------------------------------------- data proyek
/** meta dari kepala script.md (dibuat oleh `ainemo new`) */
const scriptMeta = (md: string) => {
  const pick = (k: string) => new RegExp(`^- ${k}:\\s*(.+)$`, "m").exec(md)?.[1]?.trim() ?? null;
  return {
    title: /^#\s+(.+)$/m.exec(md)?.[1]?.trim() ?? null,
    category: pick("Kategori"),
    style: pick("Gaya"),
    mood: pick("Mood musik"),
    duration: Number(/(\d+)/.exec(pick("Durasi") ?? "")?.[1] ?? NaN) || null,
    bahasa: pick("Gaya bahasa"),
    alur: /absurd/i.test(pick("Alur cerita") ?? "") ? "absurd" : "beneran",
    format: formatDariNaskah(md),
  };
};

type StepState = "done" | "active" | "locked" | "wait";
/** proyek dari alur "Sudah punya MP3" (script.md: "- Sumber naskah: suara pemilik") */
const dariSuara = (md: string) => /^-\s*Sumber naskah:\s*suara pemilik/im.test(md);
/** proyek MP3 yang belum diberi judul & nama folder dari isi suara */
const proyekSuaraBelumBernama = (slug: string) => {
  const p = proj(slug);
  const md = existsSync(p.script) ? readFileSync(p.script, "utf8") : "";
  return dariSuara(md) && (/^suara-\d{8}-\d{4}/.test(slug) || /sedang ditranskripsi/i.test(scriptMeta(md).title ?? ""));
};

/** status produksi/revisi proyek (Dapur Tertutup → Atomic Publish, pemilik 2026-12-19) */
const statusProduksi = (slug: string) => {
  const rilis = bacaRilis(slug);
  const kandidat = bacaKandidat(slug);
  const published = sudahTerbit(slug);
  const busy = job && job.endedAt === null && job.slug === slug ? job.cmd : null;
  const activeTask = busy === "claude:lanjut" ? (job?.baseTask ?? pendingOf(slug)?.task ?? "video") : busy?.replace(/^claude:/, "") ?? null;
  const produksiJalan = Boolean(
    busy &&
    (activeTask === "video" ||
      activeTask === "audio" ||
      (!published && ["render", "still", "storyboard", "setujui-storyboard", "validate", "music", "terbitkan", "ask"].includes(activeTask ?? ""))),
  );
  const revisiJalan = Boolean(
    published && !produksiJalan && busy && ["ask", "render", "still", "storyboard", "setujui-storyboard", "terbitkan"].includes(activeTask ?? ""),
  );
  return { rilis, kandidat, published, busy, activeTask, produksiJalan, revisiJalan };
};

const projectSummary = (slug: string) => {
  const p = proj(slug);
  const md = existsSync(p.script) ? readFileSync(p.script, "utf8") : "";
  const meta = scriptMeta(md);
  const scene = existsSync(p.scene) ? safeJson<{ title?: string; category?: string; durationSec?: number }>(p.scene) : null;
  const words = md ? readNarration(md).length : 0;
  const sp = statusProduksi(slug);
  const has = {
    script: words > 0,
    narasi: existsSync(p.narasiTxt),
    voice: existsSync(p.voice),
    captions: existsSync(p.captions),
    scene: existsSync(p.scene),
    stills: existsSync(join(p.stills, "report.json")),
    output: sp.published,
  };
  // alur 5 langkah yang dilihat pemilik channel (detail teknis tetap ada di dalam langkah 3)
  // langkah 4 selesai saat pemilik menekan "Sudah final" (penanda lebih baru dari MP4; render ulang = tinjau lagi)
  const okFile = join(p.build, "tinjau-ok.json");
  const reviewed = sp.published && !sp.produksiJalan && !sp.revisiJalan && existsSync(okFile) && statSync(okFile).mtimeMs >= statSync(p.outMp4).mtimeMs;
  const suara = dariSuara(md);
  const daftarAntre = bacaAntrean();
  const idxAntre = daftarAntre.findIndex((x) => x.slug === slug);
  const qItem = idxAntre >= 0 ? daftarAntre[idxAntre] : null;
  const hasPaket = existsSync(join(paketDir(slug), "cover.jpg"));
  const paketJalan = Boolean(sp.busy && (sp.activeTask === "paket" || sp.activeTask === "clean"));
  const paketAntre = Boolean(qItem && (qItem.task === "paket" || qItem.cmd === "paket"));
  // langkah 3 baru SELESAI setelah video resmi terbit (Atomic Publish) DAN proses produksi/QA AI tidak sedang berjalan;
  // langkah 5 SELESAI begitu paket unggah sudah dibuat (pembersihan folder kerja bersifat opsional)
  const done = {
    script: has.script && has.narasi,
    voice: has.voice,
    transkrip: has.captions && has.script,
    video: sp.published && !sp.produksiJalan,
    review: reviewed,
    final: Boolean(reviewed && hasPaket && !sp.produksiJalan && !sp.revisiJalan && !paketJalan && !paketAntre),
  };
  // alur "Sudah punya MP3" (pemilik 2026-12-16): Suara (kamu) → Transkripsi (otomatis, tanpa AI) → Animasi & render → …
  const order: [keyof typeof done, string, string][] = suara
    ? [
        ["voice", "Suara", "Kamu"],
        ["transkrip", "Transkripsi", "Otomatis"],
        ["video", "Animasi & render", "Claude"],
        ["review", "Tinjau & revisi", "Kamu + Claude"],
        ["final", "Final", "Kamu"],
      ]
    : [
        ["script", "Naskah", "Claude"],
        ["voice", "Suara", "Kamu"],
        ["video", "Animasi & render", "Claude"],
        ["review", "Tinjau & revisi", "Kamu + Claude"],
        ["final", "Final", "Kamu"],
      ];
  let firstOpen = order.findIndex(([k]) => !done[k]);
  if (firstOpen < 0) firstOpen = order.length;
  const steps = order.map(([k, label, who], i) => ({
    key: k,
    n: i + 1,
    who,
    label,
    state: (done[k] ? "done" : i === firstOpen ? "active" : k === "final" && sp.published && !sp.produksiJalan && !sp.revisiJalan ? "active" : "locked") as StepState,
  }));
  // langkah yang sedang dikerjakan / mengantre ditandai "menunggu" (bukan "giliran kamu")
  for (const st of steps) {
    if (
      st.state === "active" &&
      sp.busy &&
      ((st.key === "script" && sp.busy.startsWith("claude")) ||
        (st.key === "transkrip" && sp.busy === "transcribe") ||
        (st.key === "video" && sp.busy !== "clean") ||
        (st.key === "review" && sp.revisiJalan) ||
        (st.key === "final" && (sp.activeTask === "paket" || sp.activeTask === "clean")))
    )
      st.state = "wait";
    if (
      st.state === "active" &&
      qItem &&
      ((st.key === "script" && qItem.jenis === "claude" && qItem.task === "naskah") ||
        (st.key === "transkrip" && qItem.jenis === "dari-suara") ||
        (st.key === "video" && (qItem.jenis === "dari-suara" || qItem.jenis === "storyboard-setujui" || qItem.task === "video" || qItem.task === "lanjut" || ["render", "still", "storyboard", "transcribe", "terbitkan"].includes(qItem.cmd ?? ""))) ||
        (st.key === "review" && (qItem.task === "ask" || qItem.cmd === "render" || qItem.cmd === "terbitkan")) ||
        (st.key === "final" && (qItem.task === "paket" || qItem.cmd === "paket")))
    )
      st.state = "wait";
  }
  return {
    slug,
    title: scene?.title ?? meta.title ?? slug,
    category: scene?.category ?? meta.category,
    studio: studioDariNaskah(md),
    duration: scene?.durationSec ?? meta.duration,
    bahasa: meta.bahasa,
    alur: meta.alur,
    format: meta.format,
    sumberSuara: suara,
    words,
    steps,
    antrePos: idxAntre >= 0 ? idxAntre + 1 : null,
    antreItem: qItem ? { ...qItem, posisi: idxAntre + 1 } : null,
    updated: Math.max(...[p.script, p.voice, p.captions, p.scene, p.outMp4, rilisJsonPath(slug), kandidatJsonPath(slug), join(p.build, "activity.log")].filter(existsSync).map((f) => statSync(f).mtimeMs), 0),
    kredit: existsSync(join(p.build, "kredit.json")) ? kreditProyek(slug).total : null,
  };
};

/** cap waktu berkas hasil kerja (bukan log) — perubahannya memicu muat ulang halaman proyek */
const stateStamp = (slug: string) => {
  const p = proj(slug);
  return [p.script, p.narasiTxt, p.voice, p.captions, p.scene, join(p.stills, "report.json"), join(p.build, "coverage", "report.json"), join(p.build, "cek.mp4"), kandidatJsonPath(slug), rilisJsonPath(slug), p.outMp4, p.outSrt, join(paketDir(slug), "cover.jpg")]
    .map((f) => (existsSync(f) ? statSync(f).mtimeMs : 0))
    .join(",");
};

/** paket unggah (satu folder dengan MP4 + SRT: output/<tanggal>/<slug>/): sampul + teks per platform */
const paketInfo = (slug: string) => {
  const dir = paketDir(slug);
  if (!existsSync(join(dir, "cover.jpg"))) return null;
  const v = statSync(join(dir, "cover.jpg")).mtimeMs | 0;
  const txt = (k: string) => (existsSync(join(dir, `${k}.txt`)) ? readFileSync(join(dir, `${k}.txt`), "utf8") : "");
  return { cover: `/media/${slug}/paket/cover.jpg?v=${v}`, dir, texts: { youtube: txt("youtube"), tiktok: txt("tiktok"), instagram: txt("instagram"), facebook: txt("facebook") } };
};

const listProjects = () => {
  const live = existsSync(PROJECTS)
    ? readdirSync(PROJECTS).filter((d) => /^[a-z0-9-]+$/.test(d) && statSync(join(PROJECTS, d)).isDirectory() && !existsSync(join(PROJECTS, d, TANDA_PINDAH)))
    : [];
  const projects = live.map(projectSummary).sort((a, b) => b.updated - a.updated);
  // video final yang folder proyeknya sudah dibersihkan
  const archived = listOutput()
    .filter((o) => !live.includes(o.slug) && existsSync(join(o.dir, `${o.slug}.mp4`)))
    .map((o) => ({ slug: o.slug, date: o.date, ...fileInfo(join(o.dir, `${o.slug}.mp4`)), srt: existsSync(join(o.dir, `${o.slug}.srt`)), paket: paketInfo(o.slug) }));
  return { projects, archived, antrean: publicAntrean(), antreanJeda: antreanJeda() };
};

const projectDetail = (slug: string) => {
  const p = proj(slug);
  if (!existsSync(p.dir)) return null;
  const summary = projectSummary(slug);
  const md = existsSync(p.script) ? readFileSync(p.script, "utf8") : "";
  const meta = scriptMeta(md);
  const target = VIDEO.words[summary.duration ?? 80] ?? 180;
  const voiceSec = mediaDuration(p.voice);
  const caps = existsSync(p.captions) ? safeJson<CaptionWord[]>(p.captions) : null;

  // storyboard: adegan + waktu nyata dari caption (logika timing yang sama dengan render)
  let storyboard: unknown = null;
  if (existsSync(p.scene)) {
    const raw = safeJson<unknown>(p.scene);
    const parsed = raw ? projectSchema.safeParse(raw) : null;
    if (!parsed || !parsed.success) {
      storyboard = {
        error: parsed ? parsed.error.issues.slice(0, 6).map((i) => `${i.path.join(".")}: ${i.message}`) : ["scene.json bukan JSON yang valid"],
        scenes: [],
      };
    } else {
      const spec = parsed.data;
      try {
        const total = voiceSec ? voiceSec + tailSec(spec) : spec.durationSec;
        const r = resolveProject(spec, caps ?? [], total, VIDEO.fps);
        storyboard = {
          error: r.problems,
          totalSec: r.totalSec,
          scenes: r.scenes.map((s) => ({
            id: s.spec.id,
            cue: s.spec.cue ?? null,
            say: (s.spec as { say?: string }).say ?? null,
            style: s.style,
            set: s.set,
            start: s.startSec,
            end: s.endSec,
            // eslint-disable-next-line @remotion/non-pure-animation -- jenis transisi adegan (data), bukan CSS transition
            transition: s.spec.transition,
            shots: s.spec.shots.map((x) => x.type),
            objects: [...s.spec.foreground, ...s.spec.midground].map((o) => o.type),
          })),
        };
      } catch (e) {
        storyboard = { error: [(e as Error).message], scenes: [] };
      }
    }
  }

  const stillReport = safeJson<{ at: string; max: number; entries: { file: string; frame: number | null; id: string | null; ok: boolean; problem: string | null; style: string | null; set: string | null }[] }>(join(p.stills, "report.json"));
  const stillFiles = existsSync(p.stills) ? readdirSync(p.stills).filter((f) => f.endsWith(".png")) : [];
  const stills = stillFiles
    .map((f) => {
      const e = stillReport?.entries.find((x) => x.file === f);
      const st = statSync(join(p.stills, f));
      return { file: f, url: `/media/${slug}/stills/${encodeURIComponent(f)}?v=${st.mtimeMs | 0}`, frame: e?.frame ?? Number(/f(\d+)/.exec(f)?.[1] ?? 0), id: e?.id ?? null, ok: e ? e.ok : null, problem: e?.problem ?? null, style: e?.style ?? null, set: e?.set ?? null };
    })
    .sort((a, b) => (a.frame ?? 0) - (b.frame ?? 0));
  const gate = safeJson<{ at: string; entries: { ok: boolean; id: string | null; frame: number | null; problem: string | null }[] }>(join(p.build, "coverage", "report.json"));

  const userMusic = findUserMusic(p.audioDir);
  const sp = statusProduksi(slug);
  return {
    ...summary,
    meta: { ...meta, target, defaultStyle: summary.category ? CATEGORIES[summary.category as keyof typeof CATEGORIES]?.style ?? null : null },
    script: { md, words: summary.words, target, narasi: existsSync(p.narasiTxt) ? readFileSync(p.narasiTxt, "utf8") : null, narasiText: md ? narrationText(md) : "" },
    // ⏱ perkiraan waktu per tahap dari riwayat PC ini (pemilik 2026-12-19)
    perkiraan: (() => {
      const pk = perkiraanWaktu(studioDariNaskah(md), voiceSec ?? Number(summary.duration ?? 80));
      const ramGb = Math.round(totalmem() / 1024 ** 3);
      return { ...pk, lama: pk.render > BATAS_LAMA_DTK, ramGb, paralelAman: paralelAman(ramGb) };
    })(),
    // progres nyata 5 tahap selama tugas produksi/revisi berjalan (pemilik 2026-12-19)
    progres:
      job && job.slug === slug && job.endedAt === null && (sp.produksiJalan || sp.revisiJalan)
        ? (() => {
            let log = "";
            try {
              log = readFileSync(activityPath(slug), "utf8").slice(-400000);
            } catch {
              /* belum ada log */
            }
            let nAdegan = 8;
            try {
              nAdegan = (JSON.parse(readFileSync(p.scene, "utf8")) as { scenes?: unknown[] }).scenes?.length || 8;
            } catch {
              /* scene.json belum ada */
            }
            return hitungProgres(log, { mulaiMs: job.startedAt, captions: existsSync(p.captions), nAdegan, pk: perkiraanWaktu(studioDariNaskah(md), voiceSec ?? Number(summary.duration ?? 80)) });
          })()
        : null,
    produksiJalan: sp.produksiJalan,
    revisiJalan: sp.revisiJalan,
    rilis: sp.rilis,
    kandidat: sp.kandidat
      ? { ...sp.kandidat, url: `/media/${slug}/kandidat.mp4?v=${statSync(kandidatMp4(slug)).mtimeMs | 0}` }
      : null,
    cek: existsSync(join(p.build, "cek.mp4")) ? { url: `/media/${slug}/cek.mp4?v=${statSync(join(p.build, "cek.mp4")).mtimeMs | 0}`, lebihBaru: !sp.published || statSync(join(p.build, "cek.mp4")).mtimeMs > statSync(p.outMp4).mtimeMs } : null,
    voice: {
      exists: existsSync(p.voice),
      seconds: voiceSec,
      url: existsSync(p.voice) ? `/media/${slug}/voice?v=${statSync(p.voice).mtimeMs | 0}` : null,
      stray: existsSync(p.voice) ? [] : findStrayVoice(p.audioDir).map((f) => basename(f)),
      path: p.voice,
    },
    music: userMusic ? { kind: "user", file: basename(userMusic) } : existsSync(p.music) ? { kind: "generator", ...(safeJson<object>(join(p.build, "music.json")) ?? {}) } : null,
    captions: caps
      ? {
          words: caps.length,
          seconds: caps.length ? caps[caps.length - 1].endMs / 1000 : 0,
          list: caps.map((c) => [c.text.trim(), Math.round(c.startMs)] as const),
        }
      : null,
    storyboard,
    sbPreview: (() => {
      // Storyboard 3 gambar/adegan wajib disetujui pemilik sebelum render penuh — seragam di SEMUA 5 studio (pemilik 2026-12-20)
      const studioId = studioDariNaskah(md);
      const sb = bacaStoryboard(slug);
      const jpg = join(p.build, "storyboard.jpg");
      const kini = !!sb && cocokStoryboard(slug, sb.garam, sb.hash);
      return {
        studio: studioId,
        ada: !!sb && existsSync(jpg),
        url: existsSync(jpg) ? `/media/${slug}/storyboard.jpg?v=${statSync(jpg).mtimeMs | 0}` : null,
        at: sb?.at ?? null,
        adegan: sb?.adegan ?? 0,
        masalah: sb?.masalah ?? [],
        bersih: !!sb?.ok,
        basi: !!sb && !kini,
        disetujui: !!sb && storyboardSudahDisetujui(slug, sb.garam),
        // 5 putaran habis (2026-12-22): pemilik memutuskan — tetap render dengan catatan atau minta revisi
        batas: !!sb?.batas && !sb.ok,
        bunyiBaru: !!sb && bunyiBerubah(slug, sb.garam),
        // gerbang galeri uji dilepas dari alur render (keputusan pemilik 2026-12-20, Opsi 1)
        galeri: null,
      };
    })(),
    stills: { at: stillReport?.at ?? null, items: stills },
    gate: gate ? { at: gate.at, bad: gate.entries.filter((e) => !e.ok) } : null,
    output: {
      mp4: sp.published && fileInfo(p.outMp4) ? { ...fileInfo(p.outMp4), url: `/media/${slug}/output.mp4?v=${statSync(p.outMp4).mtimeMs | 0}`, seconds: mediaDuration(p.outMp4), versi: sp.rilis?.versi ?? 1 } : null,
      srt: sp.published && fileInfo(p.outSrt) ? { ...fileInfo(p.outSrt), url: `/media/${slug}/output.srt` } : null,
    },
    paths: { dir: p.dir, voice: p.voice, narasi: p.narasiTxt, mp4: p.outMp4, out: p.outDir },
    job: job && job.slug === slug ? publicJob() : null,
    claude: { available: aiAvailable(), ...claudeState(slug), pending: pendingOf(slug), watchLogin: Date.now() < loginWatch.until },
    paket: paketInfo(slug),
  };
};

// ---------------------------------------------------------------- job (satu per waktu)
type Job = { id: number; cmd: string; slug: string; args: string[]; startedAt: number; endedAt: number | null; code: number | null; proc: ChildProcess | null; tail: string[]; engine?: Engine; stopped?: boolean; baseTask?: string };
let job: Job | null = null;
let jobSeq = 0;
const publicJob = () => (job ? { id: job.id, cmd: job.cmd, slug: job.slug, args: job.args, startedAt: job.startedAt, endedAt: job.endedAt, code: job.code, running: job.endedAt === null, engine: job.engine ? AI_NAME[job.engine] : null, baseTask: job.baseTask ?? null } : null);
const sedangSibuk = () => !!(job && job.endedAt === null);
/** Masuk antrean bila ada tugas berjalan ATAU antrean sedang dijeda dengan item yang menunggu (agar tidak menyalip antrean). */
const harusAntre = () => sedangSibuk() || (antreanJeda() && bacaAntrean().length > 0);

// ---------------------------------------------------------------- sistem antrean otomatis (pemilik 2026-12-19)
const judulProyek = (slug: string, cadangan?: string) => {
  try {
    const p = proj(slug);
    if (existsSync(p.script)) return scriptMeta(readFileSync(p.script, "utf8")).title ?? cadangan ?? slug;
  } catch {
    /* abaikan */
  }
  return cadangan ?? slug;
};
const publicAntrean = () =>
  bacaAntrean().map((it, i) => ({
    ...it,
    judul: judulProyek(it.slug, it.judul),
    posisi: i + 1,
  }));
const labelTugasAntre = (jenis: ItemAntrean["jenis"], task?: string, cmd?: string, body?: Record<string, unknown>) => {
  if (jenis === "dari-suara") return "Transkripsi & animasi (MP3)";
  if (jenis === "storyboard-setujui") return "Setujui storyboard & render";
  if (jenis === "claude") {
    if (task === "naskah") return "Menulis naskah";
    if (task === "video") return "Animasi & render";
    if (task === "ask") return `Revisi: ${String(body?.message ?? "").trim().slice(0, 48) || "pesan pemilik"}`;
    if (task === "paket") return "Paket unggah";
    if (task === "lanjut") return "Melanjutkan pekerjaan terhenti";
    return `Tugas AI (${task ?? ""})`;
  }
  const namaCmd: Record<string, string> = {
    render: "Render video",
    "render-cek": "Render versi cek (½ ukuran)",
    terbitkan: "Terbitkan kandidat",
    still: "Buat preview still",
    transcribe: "Transkripsi suara",
    storyboard: "Buat storyboard",
    "setujui-storyboard": "Menyetujui storyboard",
    validate: "Validasi adegan",
    music: "Buat musik latar",
    paket: "Buat paket unggah",
    naskah: "Siapkan teks narasi",
  };
  return namaCmd[cmd ?? ""] ?? `Perintah ${cmd ?? ""}`;
};
const antrekan = (baru: Omit<ItemAntrean, "id" | "dibuatAt" | "judul" | "label"> & { judul?: string; label?: string }) => {
  const label = baru.label ?? labelTugasAntre(baru.jenis, baru.task, baru.cmd, baru.body);
  const judul = baru.judul ?? judulProyek(baru.slug);
  const r = tambahAntrean({ ...baru, judul, label });
  try {
    mkdirSync(proj(baru.slug).build, { recursive: true });
    const jam = new Date().toLocaleTimeString("id-ID", { hour12: false });
    appendFileSync(activityPath(baru.slug), `\n🕒 [${jam}] ${r.duplikat ? `Sudah ada di antrean #${r.posisi}` : `Masuk antrean #${r.posisi}`}: ${label} — akan dimulai otomatis setelah tugas aktif selesai.\n`, "utf8");
  } catch {
    /* abaikan */
  }
  return r;
};
let timerAntrean: NodeJS.Timeout | null = null;
const jadwalkanAntrean = (tundaMs = 450) => {
  if (timerAntrean) clearTimeout(timerAntrean);
  timerAntrean = setTimeout(() => {
    timerAntrean = null;
    void prosesAntreanBerikutnya();
  }, tundaMs);
};
const prosesAntreanBerikutnya = async () => {
  if (sedangSibuk() || antreanJeda()) return;
  if (edition().edition === "kit" && !licenseStatus().ok) return;
  while (!sedangSibuk()) {
    const daftar = bacaAntrean();
    if (!daftar.length) return;
    const depan = daftar[0];
    // Untuk tugas AI: bila mesin sedang kena limit/kredit habis, tunda di antrean (jangan hanguskan antrean!)
    if (depan.jenis === "claude" || depan.jenis === "dari-suara") {
      if (!pickEngine()) return;
      const kurang = await cekKreditSebelumMulai().catch(() => null);
      if (kurang) {
        try {
          appendFileSync(activityPath(depan.slug), `⚠ Antrean ditahan sementara: ${kurang}\n`, "utf8");
        } catch {
          /* abaikan */
        }
        return;
      }
    }
    const { item } = ambilBerikutnya();
    if (!item) return;
    const p = proj(item.slug);
    if (!existsSync(p.dir)) continue;
    const logItem = (msg: string) => {
      try {
        mkdirSync(p.build, { recursive: true });
        appendFileSync(activityPath(item.slug), `${msg}\n`, "utf8");
      } catch {
        /* abaikan */
      }
    };
    try {
      const jam = new Date().toLocaleTimeString("id-ID", { hour12: false });
      logItem(`\n▶ [${jam}] Giliran antrean dimulai: ${item.label}`);
      if (item.jenis === "dari-suara") {
        if (!existsSync(p.voice)) {
          logItem("✖ Dilewati dari antrean: audio/voice.mp3 tidak ada.");
          continue;
        }
        mulaiDariSuara(item.slug);
        return;
      }
      if (item.jenis === "storyboard-setujui") {
        if (!existsSync(p.voice)) {
          logItem("✖ Dilewati dari antrean: audio/voice.mp3 tidak ada.");
          continue;
        }
        mulaiSetujuiDanRender(item.slug, [], item.body?.catatan === true);
        return;
      }
      if (item.jenis === "claude" && item.task) {
        startClaude(item.task, item.slug, item.body ?? {});
        return;
      }
      if (item.jenis === "run" && item.cmd && JOBS[item.cmd]) {
        if (item.cmd === "render") mulaiRenderDenganAutoQa(item.slug, JOBS.render(item.body ?? {}));
        else startJob(item.cmd, item.slug, JOBS[item.cmd](item.body ?? {}));
        return;
      }
    } catch (e) {
      logItem(`✖ Gagal menjalankan antrean (${item.label}): ${(e as Error).message}`);
    }
  }
};

const JOBS: Record<string, (body: Record<string, unknown>) => string[]> = {
  naskah: () => [],
  transcribe: (b) => (b.realign ? ["--realign"] : []),
  validate: () => [],
  music: () => ["--force"],
  still: (b) => (typeof b.style === "string" && b.style !== "auto" ? ["--style", b.style] : []),
  storyboard: () => [],
  render: (b) => [
    // tombol "Render paksa" (khusus pemilik, dengan konfirmasi di studio): lewati cek layar penuh
    ...(b.force === true && b.ownerConfirm === "RENDER PAKSA" ? ["--force"] : []),
    ...(typeof b.style === "string" && b.style !== "auto" ? ["--style", b.style] : []),
    ...(Number(b.concurrency) > 0 ? ["--concurrency", String(Math.min(12, Math.round(Number(b.concurrency))))] : []),
  ],
  // versi cek ½ ukuran (pemilik 2026-12-19): cepat, untuk memastikan isi sebelum render penuh
  "render-cek": (b) => [
    ...(typeof b.style === "string" && b.style !== "auto" ? ["--style", b.style] : []),
    ...(Number(b.concurrency) > 0 ? ["--concurrency", String(Math.min(12, Math.round(Number(b.concurrency))))] : []),
  ],
  terbitkan: (b) => (typeof b.catatan === "string" && b.catatan.trim() ? ["--catatan", b.catatan.trim().slice(0, 300)] : []),
  clean: (b) => ["--yes", ...(b.discard ? ["--discard"] : [])],
  paket: () => [],
};

const startJob = (cmd: string, slug: string, extra: string[], script = "scripts/ainemo.ts", onClose?: (code: number) => void, envTambah: Record<string, string> = {}) => {
  const a = script === "scripts/ainemo.ts" ? [script, cmd, slug, ...extra] : [script, ...extra];
  const j: Job = { id: ++jobSeq, cmd, slug, args: extra, startedAt: Date.now(), endedAt: null, code: null, proc: null, tail: [] };
  const child = spawn(process.execPath, a, { cwd: ENGINE, env: { ...process.env, FORCE_COLOR: "0", ...envTambah } });
  j.proc = child;
  const keep = (buf: Buffer) => {
    for (const line of buf.toString("utf8").split(/\r?\n/)) if (line.trim()) j.tail.push(line);
    if (j.tail.length > 400) j.tail.splice(0, j.tail.length - 400);
  };
  child.stdout.on("data", keep);
  child.stderr.on("data", keep);
  child.on("close", (code) => {
    j.code = code ?? 1;
    j.endedAt = Date.now();
    j.proc = null;
    if (onClose && !j.stopped) onClose(j.code);
    jadwalkanAntrean();
  });
  job = j;
  return j;
};

/**
 * AUTO-REPAIR KEDIP OTOMATIS SAAT RENDER DITAHAN QA (keputusan pemilik 2026-12-20):
 * SEJAK 2026-12-22 batasnya 1 (`MAKS_PERBAIKAN_KEDIP`, pemilik: "tidak boleh 2 kali"): kandidat yang ditahan langsung menunggu keputusan pemilik.
 * Setiap `render` dari studio memeriksa `build/kandidat.json` begitu selesai; bila ditahan QA (kedip > 0) dan masih
 * di bawah batas perbaikan (percobaan < maksPercobaan) + mesin AI tersedia, studio OTOMATIS memanggil AI memperbaiki
 * adegan penyebab kedip → validasi + storyboard 0 kedip → otomatis merender ulang kandidat berikutnya!
 */
const mulaiRenderDenganAutoQa = (slug: string, extra: string[] = []) =>
  startJob("render", slug, extra, "scripts/ainemo.ts", (code) => {
    if (code !== 0) return;
    const kand = bacaKandidat(slug);
    if (!kand || !kand.kedip || kand.percobaan >= kand.maksPercobaan) return;
    if (!pickEngine()) return;
    const logQa = (m: string) => {
      try {
        mkdirSync(proj(slug).build, { recursive: true });
        appendFileSync(activityPath(slug), `${m}\n`, "utf8");
      } catch {
        /* abaikan */
      }
    };
    const ringkas = (kand.ringkas ?? []).join("; ") || `${kand.kedip} bagian berkedip`;
    logQa(`\n🛠 [QA Otomatis] Kandidat #${kand.percobaan}/${kand.maksPercobaan} ditahan (${kand.kedip} bagian berkedip: ${ringkas}) — memanggil AI otomatis untuk memperbaiki adegan & merender ulang…`);
    const pesan = [
      `[PERBAIKAN KEDIP OTOMATIS — percobaan ${kand.percobaan}/${kand.maksPercobaan}]`,
      `Render kandidat projects/${slug}/build/render-kandidat.mp4 ditahan pemeriksa kedip (${kand.kedip} bagian: ${ringkas}).`,
      `Baca projects/${slug}/build/kedip.json dan projects/${slug}/scene.json. Ekstrak strip 5 frame berurutan di detik bermasalah dengan ffmpeg lalu baca gambarnya dengan Read untuk menemukan penyebab kedip nyata (z-fighting permukaan sejajar, bayangan bergaris, kamera/blur ekstrem, atau tekstur sub-piksel).`,
      `Perbaiki penyebabnya di adegan/params/kode terkait, pastikan npx tsc --noEmit bersih, lalu jalankan \`npm run ainemo -- storyboard ${slug}\` sampai 0 masalah & 0 kedip. BERHENTI setelah storyboard bersih (studio otomatis menyetujui ulang & merender ulang kandidat #${kand.percobaan + 1}).`,
      `Hanya bila setelah diperiksa visual 100% yakin tidak ada kedip nyata (efek gerak wajar) tanpa perlu mengubah adegan, terbitkan dengan \`npm run ainemo -- terbitkan ${slug} --catatan "<alasan>"\`.`,
    ].join(" ");
    try {
      startClaude("ask", slug, { message: pesan, autoPerbaikiKedip: true, extraRender: extra, percobaanQa: kand.percobaan });
    } catch (e) {
      logQa(`✖ [QA Otomatis] Gagal memanggil AI perbaikan: ${(e as Error).message}`);
    }
  });

const mulaiSetujuiDanRender = (slug: string, extra: string[] = [], denganCatatan = false) => {
  const sb = bacaStoryboard(slug);
  // 1 tombol pintar (pemilik 2026-12-20): bila isi storyboard sudah disetujui untuk hash sekarang, langsung render!
  if (sb && storyboardSudahDisetujui(slug, sb.garam)) return mulaiRenderDenganAutoQa(slug, extra);
  return startJob(
    "setujui-storyboard",
    slug,
    denganCatatan ? ["--dengan-catatan"] : [],
    "scripts/ainemo.ts",
    (code) => {
      if (code === 0) mulaiRenderDenganAutoQa(slug, extra);
    },
    { AINEMO_PEMILIK: TOKEN_PEMILIK },
  );
};

const stopJob = () => {
  if (!job?.proc?.pid) return false;
  job.stopped = true;
  // render membuka banyak proses Chrome: matikan seluruh pohon proses
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(job.proc.pid), "/T", "/F"]);
  else job.proc.kill("SIGTERM");
  try {
    appendFileSync(activityPath(job.slug), `■ [${new Date().toLocaleTimeString("id-ID", { hour12: false })}] dihentikan dari UI\n`, "utf8");
  } catch {
    /* abaikan */
  }
  return true;
};

// ---------------------------------------------------------------- mesin AI: Claude Code (akun Claude) atau Antigravity CLI (akun Google)
const findBin = (name: string, fallbacks: string[]): string | null => {
  const r = spawnSync(process.platform === "win32" ? "where" : "which", [name], { encoding: "utf8" });
  const hits = r.status === 0 ? r.stdout.split(/\r?\n/).map((x) => x.trim()).filter(Boolean) : [];
  const hit = hits.find((x) => process.platform !== "win32" || /\.exe$/i.test(x)) ?? hits[0];
  if (hit) return hit;
  return fallbacks.find((f) => existsSync(f)) ?? null;
};
const HOME_DIR = process.env.USERPROFILE ?? process.env.HOME ?? "";
const EXE = process.platform === "win32" ? ".exe" : "";
const findClaude = () => findBin("claude", [join(HOME_DIR, ".local", "bin", `claude${EXE}`)]);
const findAgy = () =>
  findBin("agy", [join(process.env.LOCALAPPDATA ?? join(HOME_DIR, "AppData", "Local"), "agy", "bin", `agy${EXE}`), join(HOME_DIR, ".local", "bin", `agy${EXE}`)]);
let CLAUDE_BIN = findClaude();
let AGY_BIN = findAgy();
/** cari ulang Claude Code & Antigravity CLI (mis. setelah dipasang dari Pengaturan awal tanpa memulai ulang studio) */
const redetectBins = () => {
  CLAUDE_BIN = findClaude();
  AGY_BIN = findAgy();
  mesinCache = null;
};

type Engine = "claude" | "agy";
/** "api" = Claude Code memakai API KEY pribadi (ainemo.store atau Anthropic resmi), bukan login akun */
type AiMode = "auto" | Engine | "api";
type ApiPribadi = { penyedia: "ainemo" | "anthropic"; modelAnimasi: string; modelNaskah: string; lolos: string[] };
/** gateway ainemo.store: Claude Code menambahkan /v1/messages sendiri (dokumentasi ainemo.store/instalasi) */
// AINEMO_UJI_BASE: HANYA untuk uji tampilan sebelum rilis (kit/uji-tampilan.mjs) — server tiruan ainemo.store di komputer
// sendiri, supaya uji tidak bergantung internet/key asli. Hanya alamat 127.0.0.1 yang diterima.
const AINEMO_BASE = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.AINEMO_UJI_BASE ?? "") ? String(process.env.AINEMO_UJI_BASE) : "https://ainemo.store";
/** model yang LOLOS uji Claude Code sungguhan (tulis file + jalankan perintah) pada 2026-12-16 */
const AINEMO_LOLOS = ["ainemo/claude-sonnet-5.5", "ainemo/deepseek-v4-pro", "ainemo/gemini-4-neon", "ainemo/gpt-6.2-sol"];
const AI_NAME: Record<Engine, string> = { claude: "Claude", agy: "Antigravity" };
/** pilihan mesin (berlaku untuk semua proyek, bisa diganti kapan saja dari studio) + catatan kuota Claude + Auto-Pilot Langkah 3 */
type AiConf = { mode: AiMode; /** nama lengkap model Claude yang benar-benar menjawab di tugas terakhir */ modelNyata: string | null; claudeQuotaUntil: string | null; claudeQuotaMsg: string | null; models: Record<Engine, string>; efforts: Record<Engine, string>; api: ApiPribadi; autoPilot: boolean };
const aiFile = join(ROOT, ".studio", "mesin-ai.json");
/**
 * MODEL CLAUDE SELALU VERSI TERBARU (pemilik 2026-12-22: "Selalu gunakan versi opus dari claude terbaru"): studio menyimpan nama keluarga
 * ("opus"/"sonnet"/"haiku"), bukan nomor versi. Claude Code sendiri menerjemahkannya ke versi terbaru, jadi tidak perlu diubah lagi saat model
 * baru keluar. Pilihan lama yang terkunci versi (mis. claude-opus-5-5) otomatis dipindah. Bawaan edisi pribadi = Opus terbaru.
 */
const modelClaudeTerbaru = (v: string | undefined) => (v === undefined ? (edition().edition === "kit" ? "" : "opus") : (/^claude-(opus|sonnet|haiku)-/.exec(v)?.[1] ?? v));
/** Claude Code minimal untuk Opus/Sonnet 5.6 (code.claude.com/docs/en/model-config); lebih lama = nama "opus" mengarah ke versi lama */
const CLAUDE_CODE_MIN = [2, 1, 354];
let versiClaudeCache: { at: number; v: string | null } | null = null;
const versiClaude = () => {
  if (!CLAUDE_BIN) return null;
  if (!versiClaudeCache || Date.now() - versiClaudeCache.at > 600000) versiClaudeCache = { at: Date.now(), v: toolVersion(CLAUDE_BIN, ["--version"], /(\d+\.\d+\.\d+)/) };
  return versiClaudeCache.v;
};
const claudeKetinggalan = (v: string | null) => {
  const n = /^(\d+)\.(\d+)\.(\d+)/.exec(v ?? "")?.slice(1).map(Number);
  if (!n) return false;
  const i = n.findIndex((x, k) => x !== CLAUDE_CODE_MIN[k]);
  return i >= 0 && n[i] < CLAUDE_CODE_MIN[i];
};
const aiConf = (): AiConf => {
  const c = safeJson<Partial<AiConf>>(aiFile) ?? {};
  return {
    mode: c.mode === "claude" || c.mode === "agy" || c.mode === "api" ? c.mode : "auto",
    claudeQuotaUntil: c.claudeQuotaUntil ?? null,
    claudeQuotaMsg: c.claudeQuotaMsg ?? null,
    modelNyata: typeof c.modelNyata === "string" ? c.modelNyata : null,
    models: { claude: modelClaudeTerbaru(c.models?.claude), agy: c.models?.agy ?? "" },
    efforts: { claude: c.efforts?.claude ?? "", agy: c.efforts?.agy ?? "" },
    api: {
      penyedia: c.api?.penyedia === "anthropic" ? "anthropic" : "ainemo",
      modelAnimasi: c.api?.modelAnimasi || "ainemo/claude-sonnet-5.5",
      modelNaskah: c.api?.modelNaskah || "ainemo/deepseek-v4-pro",
      lolos: Array.isArray(c.api?.lolos) ? c.api.lolos : [],
    },
    // Auto-Pilot Langkah 3 (pemilik 2026-12-20): bawaan aktif — bila Storyboard 100 % bersih (0 masalah, 0 kedip), langsung render + QA otomatis sampai MP4 terbit!
    autoPilot: c.autoPilot !== false,
  };
};
/** key API pribadi untuk penyedia yang dipilih (null = belum diisi) */
const apiKeyPribadi = (p: ApiPribadi["penyedia"] = aiConf().api.penyedia) => (p === "ainemo" ? ainemoKey() : anthropicKey());
/** model per tugas saat memakai API KEY pribadi: naskah/suara/paket = model naskah; animasi, render, revisi = model animasi */
const modelApiUntuk = (task: string) => {
  const a = aiConf().api;
  if (a.penyedia !== "ainemo") return "";
  return ["naskah", "audio", "paket"].includes(task) ? a.modelNaskah : a.modelAnimasi;
};
/** saldo API KEY ainemo.store dalam KREDIT (1 USD gateway = 500.000 kredit, dicocokkan dengan Dasbor 2026-12-16) */
type SaldoKredit = { batasKredit: number; terpakaiKredit: number; sisaKredit: number; berlakuSampai: string | null };
const KREDIT_PER_USD = 500000;
const bacaSaldoAinemo = async (): Promise<SaldoKredit> => {
  const key = ainemoKey();
  if (!key) throw new Error("isi API KEY ainemo.store dulu");
  const get = async (p: string) => {
    const r = await fetch(`${AINEMO_BASE}${p}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (!r) throw new Error("tidak bisa menghubungi ainemo.store — periksa internet");
    if (r.status === 401 || r.status === 403) throw new Error("API KEY ditolak (salah atau masa aktif habis) — cek Dasbor ainemo.store");
    if (!r.ok) throw new Error(`ainemo.store menjawab HTTP ${r.status}`);
    return (await r.json()) as Record<string, unknown>;
  };
  // gateway gaya New API: hard_limit_usd = batas, total_usage = terpakai dalam sen USD
  const [sub, use] = await Promise.all([get("/v1/dashboard/billing/subscription"), get("/v1/dashboard/billing/usage")]);
  const batas = Number(sub.hard_limit_usd ?? NaN);
  const terpakai = Number(use.total_usage ?? NaN) / 100;
  if (!Number.isFinite(batas) || !Number.isFinite(terpakai)) throw new Error("format saldo dari ainemo.store tidak dikenal");
  const sampai = Number(sub.access_until ?? 0);
  const batasK = Math.round(batas * KREDIT_PER_USD);
  const terpakaiK = Math.round(terpakai * KREDIT_PER_USD);
  return { batasKredit: batasK, terpakaiKredit: terpakaiK, sisaKredit: Math.max(0, batasK - terpakaiK), berlakuSampai: sampai > 0 ? new Date(sampai * 1000).toISOString() : null };
};
const pakaiKreditAinemo = () => {
  const c = aiConf();
  return c.mode === "api" && c.api.penyedia === "ainemo" && !!ainemoKey();
};
/** cek kredit SEBELUM tugas AI dimulai (keputusan pemilik 2026-12-16): null = boleh mulai; teks = alasan ditolak.
 *  Gangguan jaringan tidak memblokir (Claude Code akan melaporkan galatnya sendiri). */
const cekKreditSebelumMulai = async (): Promise<string | null> => {
  if (!pakaiKreditAinemo()) return null;
  try {
    const s = await bacaSaldoAinemo();
    if (s.berlakuSampai && Date.parse(s.berlakuSampai) < Date.now()) return "Masa aktif API KEY pribadi (ainemo.store) sudah habis — perpanjang di Dasbor ainemo.store, lalu coba lagi.";
    if (s.sisaKredit <= 0) return "Kredit API KEY pribadi (ainemo.store) habis — isi ulang di Dasbor ainemo.store, lalu coba lagi.";
    return null;
  } catch (e) {
    const m = (e as Error).message;
    return /ditolak/.test(m) ? `API KEY pribadi: ${m}` : null;
  }
};
/** catatan kredit per proyek (build/kredit.json): total & per tugas */
type CatatanKredit = { total: number; tugas: { at: string; task: string; kredit: number }[] };
const kreditFile = (slug: string) => join(proj(slug).build, "kredit.json");
const kreditProyek = (slug: string): CatatanKredit => safeJson<CatatanKredit>(kreditFile(slug)) ?? { total: 0, tugas: [] };

/** Batas panjang satu jawaban Claude Code saat memakai ainemo.store (pemilik 2026-12-16). Gateway menahan "jaminan"
 * kredit sebelum menjawab sebesar (prompt + batas jawaban) × harga model; batas bawaan Claude Code sangat besar sehingga
 * model mahal (Sonnet) bisa ditolak walau saldo cukup untuk pemakaian sebenarnya. 16.000 token tetap cukup untuk
 * menulis satu file adegan. */
const BATAS_JAWABAN_API = "16000";
/** pesan jelas untuk penolakan jaminan gateway ("token quota is not enough … remain quota … need quota …") */
const pesanJaminan = (teks: string): string | null => {
  const m = /quota is not enough[^\d]*?remain quota:\s*Token\s*([\d.]+)[^\d]*?need quota:\s*Token\s*([\d.]+)/i.exec(teks);
  if (!m) return /quota is not enough|insufficient (user )?quota|余额不足/i.test(teks) ? "Kredit tidak cukup untuk jaminan model ini. Beli isi ulang kredit di ainemo.store, atau pilih model yang lebih murah." : null;
  const fmt = (x: string) => Math.round(Number(x)).toLocaleString("id-ID");
  return `Kredit tidak cukup untuk jaminan model ini: ainemo.store menahan ±${fmt(m[2])} kredit sebelum AI menjawab, tersedia ±${fmt(m[1])} kredit. Beli isi ulang kredit di ainemo.store, atau pilih model yang lebih murah.`;
};
/** lingkungan Claude Code untuk API KEY pribadi (folder konfigurasi terpisah: login akun Claude tidak ikut terpakai) */
const envApiPribadi = (task: string): Record<string, string> | null => {
  const a = aiConf().api;
  const key = apiKeyPribadi(a.penyedia);
  if (!key) return null;
  const conf = join(ROOT, ".studio", "claude-api");
  mkdirSync(conf, { recursive: true });
  if (a.penyedia === "anthropic") return { CLAUDE_CONFIG_DIR: conf, ANTHROPIC_API_KEY: key };
  const model = modelApiUntuk(task) || a.modelAnimasi;
  return {
    CLAUDE_CONFIG_DIR: conf,
    ANTHROPIC_BASE_URL: AINEMO_BASE,
    ANTHROPIC_AUTH_TOKEN: key,
    ANTHROPIC_MODEL: model,
    ANTHROPIC_DEFAULT_SONNET_MODEL: model,
    ANTHROPIC_DEFAULT_OPUS_MODEL: model,
    ANTHROPIC_DEFAULT_HAIKU_MODEL: model,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    CLAUDE_CODE_MAX_OUTPUT_TOKENS: BATAS_JAWABAN_API,
  };
};
const saveAiConf = (patch: Partial<AiConf>) => {
  mkdirSync(join(ROOT, ".studio"), { recursive: true });
  writeFileSync(aiFile, JSON.stringify({ ...aiConf(), ...patch }, null, 2), "utf8");
};
const claudeQuotaActive = () => {
  const u = aiConf().claudeQuotaUntil;
  return !!u && Date.parse(u) > Date.now();
};
const aiAvailable = () => !!(CLAUDE_BIN || AGY_BIN);
/** style video (multi-style): styles/styles.json + styles/<id>/STYLE.md */
type StyleDef = { id: string; name: string; icon?: string; desc?: string; status?: string };
const stylesInfo = () => {
  const j = safeJson<{ default?: string; styles?: StyleDef[] }>(join(ROOT, "styles", "styles.json")) ?? {};
  // edisi jual: studio di luar lisensi ditandai "terkunci" (tampil, tetapi tidak bisa dipakai);
  // paket gaya (2026-12-17): studio berlisensi yang paketnya belum dipasang ditandai "belum-dipasang"
  const boleh = studioBerlisensi() as string[];
  const pg = paketGaya(ROOT);
  const list = (j.styles ?? [])
    .filter((x) => /^[a-z0-9-]{2,40}$/.test(x.id) && (existsSync(join(ROOT, "styles", x.id, "STYLE.md")) || (pg.aktif() && isStudio(x.id))))
    // studio "segera" (sedang dibangun, mis. Anatomi 3D 2026-12-17): di edisi jual tampil "Segera hadir"; pemilik tetap bisa memakainya
    .map((x) => (x.status === "segera" && !isKit() ? { ...x, status: undefined } : x))
    .map((x) =>
      x.status || !isStudio(x.id) ? x : !boleh.includes(x.id) ? { ...x, status: "terkunci" } : !pg.terpasang(x.id) ? { ...x, status: "belum-dipasang" } : x,
    );
  const ready = list.filter((x) => !x.status);
  return { default: ready.find((x) => x.id === j.default)?.id ?? ready[0]?.id ?? "sinematik-manekin", styles: list };
};
/** kemampuan CLI dibaca dari `--help` (sekali per sesi studio): opsi model & tingkat berpikir hanya dikirim bila CLI-nya punya */
const cliHelp: Partial<Record<Engine, string>> = {};
const helpOf = (eng: Engine) => {
  if (cliHelp[eng] !== undefined) return cliHelp[eng] as string;
  const bin = eng === "claude" ? CLAUDE_BIN : AGY_BIN;
  if (!bin) return (cliHelp[eng] = "");
  const r = spawnSync(bin, ["--help"], { encoding: "utf8", shell: /\.cmd$/i.test(bin), timeout: 15000 });
  return (cliHelp[eng] = `${r.stdout ?? ""}\n${r.stderr ?? ""}`);
};
const flagIn = (eng: Engine, names: string[]) => names.find((n) => new RegExp(`(^|[\\s,])${n}([\\s,=<\\[]|$)`, "m").test(helpOf(eng))) ?? null;
const cliCaps = (eng: Engine) => ({ model: flagIn(eng, ["--model"]), effort: flagIn(eng, ["--effort", "--thinking-effort", "--reasoning-effort", "--thinking"]) });
const aiInfo = () => {
  const c = aiConf();
  return {
    mode: c.mode,
    claude: !!CLAUDE_BIN,
    agy: !!AGY_BIN,
    apiKey: anthropicKey() ? anthropicKey()!.slice(-4) : null,
    api: { ...c.api, ainemo: ainemoKey() ? ainemoKey()!.slice(-4) : null, anthropic: anthropicKey() ? anthropicKey()!.slice(-4) : null, rekomendasi: AINEMO_LOLOS },
    claudeQuotaUntil: claudeQuotaActive() ? c.claudeQuotaUntil : null,
    claudeQuotaMsg: claudeQuotaActive() ? c.claudeQuotaMsg : null,
    next: pickEngine(),
    models: c.models,
    modelNyata: c.modelNyata,
    versiClaude: versiClaude(),
    claudeKetinggalan: claudeKetinggalan(versiClaude()),
    efforts: c.efforts,
    caps: { claude: CLAUDE_BIN ? cliCaps("claude") : null, agy: AGY_BIN ? cliCaps("agy") : null },
    autoPilot: c.autoPilot,
  };
};
/** mesin untuk percobaan pertama. Otomatis = Claude, kecuali kuotanya sedang habis → Antigravity. */
function pickEngine(): Engine | null {
  const m = aiConf().mode;
  if (m === "api") return CLAUDE_BIN && apiKeyPribadi() ? "claude" : null;
  if (m === "agy") return AGY_BIN ? "agy" : null;
  if (m === "claude") return CLAUDE_BIN ? "claude" : null;
  if (CLAUDE_BIN && !(claudeQuotaActive() && AGY_BIN)) return "claude";
  return AGY_BIN ? "agy" : null;
}
const noEngineMsg = () => {
  const m = aiConf().mode;
  if (m === "agy") return "Antigravity CLI (agy) tidak ditemukan di komputer ini. Pasang & login dulu, atau pilih mesin Claude.";
  if (m === "claude") return "Claude Code tidak ditemukan di komputer ini (perintah `claude`). Pasang & login dulu (atau simpan API key Anthropic), atau pilih mesin Antigravity.";
  if (m === "api") return CLAUDE_BIN ? "API KEY pribadi belum diisi — buka ⚙ Pengaturan → Mesin AI → API KEY pribadi." : "API KEY pribadi butuh Claude Code: jalankan Install.cmd lagi.";
  return "Tidak ada mesin AI di komputer ini: pasang & login Claude Code (`claude`) atau Antigravity CLI (`agy`).";
};
/** "You've hit your weekly limit · resets Dec 15, 4am (Asia/Jakarta)" → waktu pulih (jam lokal komputer ini) */
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const quotaResetAt = (msg: string): Date => {
  const hr = (h: string, ap: string) => (Number(h) % 12) + (/pm/i.test(ap) ? 12 : 0);
  const now = new Date();
  let m = /resets\s+([A-Za-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(msg);
  if (m && MONTHS.includes(m[1].toLowerCase())) {
    const d = new Date(now.getFullYear(), MONTHS.indexOf(m[1].toLowerCase()), Number(m[2]), hr(m[3], m[5]), Number(m[4] ?? 0));
    if (d.getTime() < now.getTime() - 86400000) d.setFullYear(d.getFullYear() + 1);
    return d;
  }
  m = /resets\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(msg);
  if (m) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hr(m[1], m[3]), Number(m[2] ?? 0));
    if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
    return d;
  }
  return new Date(now.getTime() + 3600000); // tidak terbaca: coba Claude lagi 1 jam kemudian
};
const QUOTA_RE = /hit your [\w -]{0,24}limit|usage limit reached|limit reached.*resets/i;

/** alat yang boleh dipakai Claude tanpa ditanya (selain ini otomatis ditolak; tidak ada rm / mode bypass) */
const CLAUDE_TOOLS = [
  "Skill",
  "Read",
  "Write",
  "Edit",
  "Glob",
  "Grep",
  "WebSearch",
  "WebFetch",
  "TodoWrite",
  ...["npm run", "npx tsc", "npx eslint", "node", "ffmpeg", "ffprobe", "python", "ls", "cat", "head", "tail", "grep", "sed", "wc", "sort", "find", "mkdir", "cp", "mv", "cd", "echo", "pwd", "test", "diff"].map((c) => `Bash(${c}:*)`),
];
/** jumlah kategori & andalan dimensi Geografi dibaca dari sumber resmi — jangan ditulis manual (Gelombang 0A, 2026-12-22) */
const JML_KAT_GEO = STUDIOS["geografi-3d"].kategori.length;
const JML_DIMENSI = ANDALAN_DIMENSI.length;
const MODE_TEMPLAT = "MODE TEMPLAT HIBRIDA (edisi pembeli, 2026-12-15; per studio sejak 2026-12-16; Geografi v7 sejak 2026-12-21): susun adegan dari templat siap pakai MILIK STUDIO PROYEK di scene.json lebih dulu — studio Sinematik: `manekin-aksi` (params latar rumah|dapur|lorong|studio × aksi berdiri|tunjuk|jalan|lari|duduk|bangun|angkat|dorong|tarik|merangkak|jongkok, kamera lebar|dekat|samping|depan, mulai, arah, palet, asap, api, kulkas) dan templat infografik (stat-hero, crowd-ratio, compare-bars, cycle, hero-headline, xray-organ, benar-salah, kurva-data, ikon-kaca); studio Bedah Mekanisme: cutaway-model, model-showcase, bongkar-mesin, aliran-dalam; studio Geografi 3D: padukan adegan andalan Buku Visual kategori proyek + " + JML_DIMENSI + " andalan dimensi spasial lintas-kategori dim-* (maks. 2× per mode dimensi dalam 1 video) + adegan 3D kustom sekali-pakai khusus topik (`engine/src/cinematic/pribadi/<slug>.tsx`, `params.andalan: \"kustom\"`, otomatis terhapus saat `clean`) agar setiap video unik. Templat studio lain ditolak validator. Untuk studio non-Geografi, kode adegan baru (engine/src/cinematic/pribadi/<slug>.tsx) dipakai untuk bagian cerita yang tidak bisa diwakili templat dan wajib lolos storyboard (layar penuh + QA + 0 kedip). Sebutkan di ringkasan adegan mana yang memakai kode kustom beserta alasannya.";
const ATURAN_STORYBOARD =
  "ALUR SERAGAM SEMUA 5 STUDIO — GERBANG STORYBOARD (keputusan pemilik 2026-12-20, WAJIB di seluruh studio & ketiga mesin AI): setelah validate & still bersih, WAJIB jalankan `npm run ainemo -- storyboard <slug>` (3 gambar per adegan: awal · tengah · akhir) sampai bersih lalu BERHENTI — JANGAN menjalankan `render` penuh, `setujui-storyboard`, atau `galeri-setujui` sendiri. Pemilik meninjau storyboard di kartu Storyboard (Langkah 3) lalu menekan tombol 'Setujui storyboard & render' agar studio menjalankan render kandidat + QA otomatis (pengecualian tunggal: perintah `terbitkan <slug> --catatan \"...\"` bila pemilik khusus meminta menerbitkan kandidat QA tanpa mengubah adegan). Tulis di ringkasan bahwa storyboard siap dan menunggu persetujuan pemilik di Langkah 3. " +
  `HEMAT PUTARAN (pemilik 2026-12-22, WAJIB, video lama jadi karena storyboard diulang-ulang): (a) selesaikan semua adegan, script.md, bunyi, dan npx tsc DULU, baru jalankan storyboard; (b) storyboard hanya menggambar ulang adegan yang berubah dan mengecek kedip di 3 titik per adegan; (c) maksimal ${MAKS_PUTARAN} putaran per tugas: setiap putaran perbaiki SEMUA adegan bermasalah sekaligus (lihat storyboard/kedip.json & report.json) dan pastikan dengan still --frames sebelum putaran berikutnya; (d) begitu tertulis "storyboard bersih", SELESAI: jangan jalankan storyboard lagi, termasuk setelah mengubah bunyi atau catatan; (e) bila muncul "BATAS ${MAKS_PUTARAN} PUTARAN", berhenti dan laporkan adegan yang masih bermasalah; (f) hindari penyebab kedip sejak awal: helai/garis lebih tipis dari 3 piksel layar yang kontras (daun, padi, pagar, kabel), garis sejajar rapat, dan dua permukaan berimpit; (g) isi latar sampai tepi layar sejak awal supaya tidak ditolak "latar kosong".`;
const ATURAN_GEO = [
  "STUDIO GEOGRAFI 3D MAPS (v7 Perspektif Dunia Nyata 3D, Gimbal Pro, & Arsitektur Hibrida Kustom per Topik untuk SEMUA " + JML_KAT_GEO + " kategori, keputusan pemilik 2026-12-21, WAJIB bila script.md berisi '- Style video: geografi-3d'):",
  "(M) MESIN LANGIT (kategori ke-7 Antariksa & Tata Surya, pemilik 2026-12-22): untuk planet/orbit/Bulan/Matahari/galaksi pakai andalan ant-planet-dekat (benda), ant-deret-ukuran (benda 2–5, ukuran asli), ant-orbit (sorot, sampai, tanggal), ant-zoom-kosmik (sampai: galaksi|tatasurya) — juga boleh lintas kategori Geografi. Benda: Matahari, Merkurius, Venus, Bumi, Bulan, Mars, Jupiter, Saturnus, Uranus, Neptunus, Pluto, Charon; tiap benda di benda/sorot WAJIB disebut di kalimat adegan itu. Luas negara vs benda langit: params.tempel {\"Pluto\":\"Rusia\"} (siluet negara asli ukuran sebenarnya). Jarak orbit dipadatkan — jangan dipakai membandingkan jarak tanpa narasi menyebutnya. Gerhana matahari (tahap 2): WAJIB jalankan `npm run ainemo -- gerhana-data <YYYY-MM-DD>` dulu, lalu ant-gerhana-jalur (globe, dari/sampai HH:MM UT, zoom, sorot, kota), ant-gerhana-peta (jalur utuh), ant-gerhana-langit (momen lengkap|total|masuk|sebagian). Bumi–Bulan–Matahari: ant-siang-malam (waktu UT, jam, fokus, kota), ant-musim (dari/sampai, tandai, dekat), ant-fase-bulan (fase, belahan: Indonesia = khatulistiwa), ant-iss (orbit, mulai; ilustratif). Menjelajah (tahap 3): ant-terbang-planet (benda, dari/ke fitur Mars: olympus-mons/valles-marineris/hellas/gale/jezero/tharsis, fitur), ant-kawah (kawah chicxulub/vredefort/sudbury/popigai/manicouagan/barringer, momen tumbukan|sekarang), ant-komet (benda halley/hale-bopp/encke/ceres/vesta, dari/sampai), ant-wahana (wahana voyager-1/voyager-2/new-horizons atau singgah). Detail: styles/geografi-3d/STYLE.md bagian MESIN LANGIT.",
  "(N) NAMA NEGARA DISEBUT = BENDERA + GARIS BATAS (pemilik 2026-12-22, tanpa pengecualian): setiap nama negara yang diucapkan di sebuah adegan WAJIB ada di params.sorot adegan itu dan tampil sebagai bendera yang mengisi bentuk negaranya + garis batas kuning yang tergambar tepat saat namanya diucapkan (<BenderaBolaUcap> di globe, <BenderaBidangUcap> di peta datar). Ikon bendera kecil bukan pengganti.",
  "(0) WAJIB baca `styles/geografi-3d/STYLE.md` (inti), file kategori proyek, dan `.claude/skills/geografi-3d-nyata/SKILL.md` sebelum menyusun Catatan visual / scene.json. HARAM mengisi `params.pembanding` (Burj Khalifa/Eiffel/Monas/Titanic/Pesawat) kecuali narasi adegan itu benar-benar menyebutnya secara eksplisit. Selalu isi `bioma` (`es`/`gunung`/`tropis`/`gurun`/`vulkanik`/`sejarah`/`laut`) sesuai lokasi asli (termasuk pada `terbang-bumi`), **HARAM menyalakan garis panjang rute (`tampilRute: true` / `rt-terbang-rendah`) bila narasi adegan tidak membahas jarak, rute, batas, jalur, terusan, atau jalan** (dijaga deteksi naskah otomatis `narasiButuhGarisRute` di validator & mesin render), **TANPA judul header overlay** (`HUD_HEADER = false` — di header atas layar HANYA logo brand; tampilkan angka/lokasi lewat label 3D mistar/pin/bendera di dalam adegan), jangan isi tahun di `dim-waktu` bila narasi tidak menyebut tahun, dan untuk `[LUAS]` wajib isi `negara` (poligon asli bumi di `banding-luas`, bukan balok angka).",
  "(1) ARSITEKTUR HIBRIDA KUSTOM PER TOPIK & ANTI-MONOTON (v7): rakit scene.json dari paduan ADEGAN ANDALAN Buku Visual kategori proyek + 11 ANDALAN DIMENSI SPASIAL lintas-kategori (dim-jarak-peta untuk jarak antar kota/negara/benua di peta satelit nyata, dim-kedalaman, dim-jurang, dim-ketinggian, dim-lempeng, dim-lebar, dim-jarak KHUSUS bentang alam fisik pegunungan/sungai/retakan, dim-luas, dim-arus, dim-iklim, dim-waktu di src/geografi/aturan/buku-visual.ts; panduan .claude/skills/geografi-3d-nyata/SKILL.md, styles/geografi-3d/STYLE.md & .claude/skills/ainemo/references/geografi-3d.md) + **ADEGAN 3D KUSTOM UNIK SEKALI-PAKAI** (`engine/src/cinematic/pribadi/<slug>.tsx`, daftarkan di `pribadi/index.tsx` `PRIVATE_SCENES`, tandai `\"params\": {\"andalan\": \"kustom\"}`). **BATAS KERAS ANTI-MONOTON:** satu mode templat dimensi (`potongan-vertikal:kedalaman`, `potongan-vertikal:jurang`, `ukur-bentang:jarak`, `dinamika-peta:waktu`, dll.) **MAKSIMAL 2× dalam 1 video** (`MAKS_DIMENSI_PER_VIDEO = 2`, ditolak validator jika ≥ 3×) agar tidak pernah terasa seperti cetakan yang sama lintas topik! Seluruh kode di `pribadi/<slug>.tsx` otomatis dihapus bersih oleh `clean <slug> --yes` saat video final.",
  "(2) WAJIB LOGIKA DIMENSI SPASIAL (v7): di ## Catatan visual tiap kalimat diberi tag dimensi ([JARAK_PETA]/[KEDALAMAN]/[JURANG]/[KETINGGIAN]/[LAPISAN_LEMPENG]/[LEBAR]/[JARAK]/[LUAS]/[ARUS_ALIRAN]/[IKLIM_SUHU]/[PERUBAHAN_WAKTU]/[LETAK]/[DATA]). **ATURAN KERAS JARAK KOTA/NEGARA:** untuk jarak antar kota, antar negara, antar pulau, atau ujung-ke-ujung wilayah (mis. Sabang–Merauke, London–Istanbul), WAJIB pakai `dim-jarak-peta` (`rute` bingkai penuh 1 frame titik 0→akhir + garis MERAH putus-putus `#ff3b4e` + label `<LabelJarak3D>` menempel lengket di tengah busur + `nilai` & `satuan`) — HARAM memakai `dim-jarak` (gunung prosedural), HARAM memotong titik awal/akhir keluar frame, dan HARAM kamera patah-patah/snap! Di adegan peta kustom (`pribadi/<slug>.tsx`), jarak antar kota juga wajib bingkai penuh 1 frame, memakai `<LabelJarak3D>` dari `./gaya-geo.tsx` agar label tidak berpindah menjauh dari garisnya, dan kamera 100% kontinu mulus (dijaga otomatis oleh `periksaLonjakanKamera`). DILARANG juga menempelkan peta datar polos untuk kalimat kedalaman/jurang/ketinggian gunung/lempeng/lebar/perbandingan luas/arus/suhu ekstrem/perubahan waktu.",
  "(3) Pemeriksa wajib (validate/still/storyboard/render menolak): logika dimensi narasi ↔ templat cocok; larangan `dim-jarak` gunung prosedural untuk jarak antar kota/negara (`dim-jarak-peta` wajib); **0 garis putih pada negara 3D yang diwarnai (`GARIS_PUTIH_NEGARA = false`, di adegan kustom wajib pakai `bahanNegara3D(warnaHex)` dari `./geo.tsx` dan HARAM `<lineSegments>` outline putih!)**; anti-monoton templat dimensi ≤ 2×/video; kode khusus liar tanpa `\"andalan\": \"kustom\"` ditolak; larangan pembanding asing tanpa disebut narasi; larangan pipa/garis abstrak untuk narasi pegunungan nongol/muncul; negara/wilayah yang tampil wajib disebut di narasi adegan itu; globe mengisi ≥ 80 % tinggi layar dan maks. 25 % durasi; templat sama maks. 2× berturut-turut; tepi peta/kutub/langit tidak boleh terlihat; wilayah harus muat (globe besar / peta 9:16). Perbaiki scene.json sampai bersih; jangan diakali dan jangan memakai --force.",
  `(4) ANOTASI LAYAR-KUNCI 90° & KAMUS VISUAL REALITA 3D (keputusan pemilik 2026-12-21, permanen di semua topik): selalu gunakan komponen standar \`<Pelat3D>\` (otomatis ukuran konstan ramping, anti-potong tepi 9:16, selalu di atas subtitle, anti-tertutup tebing batu \`depthTest:false\`), \`<MistarVertikal3D>\` (selalu tegak lurus 90° sempurna sejajar bidang kamera di kanan aman, tidak pernah miring atau tertutup tebing), dan \`<PegununganBawahLaut3D>\` (deretan pegunungan batu 3D nyata yang nongol dari air surut, bukan pipa kuning) dari \`engine/src/geografi/alam/geo-skala.tsx\`. ${ringkasanKamusUntukPrompt()}`,
].join(" ");
/** edisi pribadi, video baru (pemilik 2026-12-22): mengalahkan bagian hibrida/andalan di ATURAN_GEO */
const ATURAN_RAKIT_BARU = [
  "ATURAN TERTINGGI — PUSTAKA HANYA RUJUKAN, DILARANG TEMPLAT TEMPEL (keputusan pemilik 2026-12-22; mengalahkan semua anjuran memakai andalan/templat di aturan Geografi lain):",
  "SETIAP adegan proyek ini adalah kode baru di engine/src/cinematic/pribadi/<slug>.tsx dengan \"andalan\": \"kustom\". Templat (terbang-bumi, globe, peta-*, potongan-vertikal, ukur-bentang, dinamika-peta, ant-*, gerhana-*, dst.) dan isi engine/src/geografi/contoh/ hanya dipelajari; validator menolak bila dipasang, diimpor, atau disalin.",
  "Yang boleh dipakai bebas = ALAT di engine/src/geografi (daftar: KATALOG.md): bahan-nyata, objek-nyata, medan-asli, lempeng-nyata, bola Bumi & citra, bendera-negara, gaya-geo (label/rute), panggung & sutradara, data.",
  "TEMPAT NYATA (gunung, lembah, danau, pantai, pulau, palung) WAJIB memakai <MedanAsli> dari alam/medan-asli.tsx: tulis params.medan { lat, lon, lebarKm } di scene.json agar data ketinggian & citra satelit aslinya terunduh; jangan mengarang bentuknya dengan noise.",
  "RANCANG DULU per kalimat di ## Catatan visual: tempat, benda, kejadian, sudut & jalur kamera, arah matahari/suasana, ukuran bidik. Dua adegan dalam satu video tidak boleh memakai jalur kamera dan suasana yang sama. Pilih cara bercerita visual yang lahir dari naskahnya.",
  `BUKU GERAK KAMERA (pemilik 2026-12-22): setiap adegan WAJIB mengisi params.kamera { gerak, lensa (mm), arah (0–360), opsional kuat, tangan, terbalik, fokus {dari, ke, buram} } dan memakainya lewat useGerakKamera(params.kamera, subjek) dari engine/src/geografi/panggung/gerak-kamera.ts (medan asli: subjekMedan(m, {lat, lon}, jariKm)). Pilih gerakan dari RASA kalimatnya: ${ringkasanGerak()}. Gerakan sama tidak boleh berturut-turut, maks. 2× per video (spiral-puncak & dolly-zoom 1×), pembuka berbeda dari 3 video terakhir, dan selang-seling ukuran bidik (lebar → dekat).`,
  "Pemeriksa otomatis: SIDIK KODE (susunan sama dengan contoh/10 video terakhir ditolak walau angkanya diganti), SIDIK GAMBAR saat storyboard, SIDIK NASKAH saat perintah naskah. Bila ditolak, rancang ulang; jangan menyamarkan. Isi params.suasana dan params.bunyi, lalu periksa dengan perintah dengar.",
].join(" ");
const SYSTEM_BASE = [
  "Kamu dijalankan otomatis dari ainemo studio (UI localhost) atas permintaan pemilik channel. Tidak ada chat langsung:",
  "jangan bertanya dan jangan menunggu jawaban; ambil keputusan terbaik sendiri sesuai CLAUDE.md, skill ainemo, dan",
  ".claude/skills/ainemo/references/sinematik.md (gaya 3D Cinematic Explainer, protokol realisme).",
  "ATURAN PEMILIK 2026-12-15: bila script.md berisi \"- Alur cerita: absurd\", setiap penulisan & revisi naskah WAJIB mengikuti .claude/skills/ainemo/references/alur-absurd.md;",
  "ATURAN PEMILIK 2026-12-14: di layar animasi HANYA logo + subtitle — jangan membuat keterangan teks apa pun (Stat/Headline/label mati otomatis);",
  "pakai templat & gerak yang sudah di-ACC (lihat docs/katalog-visual.html & sinematik.md); gerak karakter baru hanya bila topik membutuhkannya dan wajib lolos checkMotion;",
  "setiap still/render wajib bersih dari temuan [QA] (tembus, kepala/leher, teks di layar) — perbaiki, jangan dilewati.",
  "ATURAN PEMILIK 2026-12-16: TOKOH UTAMA = karakter kapsul <TokohUtama> dari engine/src/cinematic/kapsul.tsx (cowok ±24 th, rambut crop + fade hitam kecokelatan, kaos hitam, levis, sepatu hitam; tampilan terkunci) — manekin kayu TIDAK dipakai lagi.",
  "Karakter tambahan/lain (ibu-ibu, bapak-bapak, warga, penjual, pembeli, petugas, pejabat, presiden, kerumunan) wajib dipisahkan dan memakai <Kapsul jenis=bapak|ibu|cowok|cewek> sesuai gender & umur, tampil beda dari tokoh utama; gerak memakai pustaka gerak yang sudah di-ACC (rangka sama).",
  "Style video proyek tercatat di script.md ('- Style video: <id>', kosong = sinematik-manekin): sebelum menyusun storyboard/adegan, baca styles/<id>/STYLE.md dan ikuti; jangan mencampur style.",
  ATURAN_STORYBOARD,
  "Jangan pernah memakai --force, jangan menghapus file, jangan menjalankan perintah clean. Bila cek layar penuh menolak adegan yang memang sengaja gelap, berhenti dan sebutkan adegannya di ringkasan: pemilik punya tombol 'Render paksa' di studio.",
  "Balas pemilik dalam bahasa Indonesia.",
  "Pesan akhirmu tampil di studio: tulis ringkasan singkat (apa yang dikerjakan, hasilnya, dan apa yang perlu pemilik lakukan",
  "berikutnya). Bila benar-benar butuh keputusan pemilik, tulis pertanyaannya di akhir; dia menjawab lewat kotak pesan studio.",
  "Studio sudah menampilkan narasi, tombol salin, dan kotak unggah suara: setelah naskah selesai jangan menyalin ulang seluruh narasi",
  "dan jangan bertanya apakah voice sudah tersimpan; cukup katakan bahwa langkah berikutnya merekam di ElevenLabs lalu mengunggah di Langkah 2.",
  // audit langkah 3: hanya edisi jual — edisi pribadi pemilik tetap bebas menulis adegan bespoke
  ...(edition().edition === "kit" ? [MODE_TEMPLAT] : []),
];
const CLAUDE_SYSTEM = [...SYSTEM_BASE, "Pakai alat Bash untuk perintah shell (PowerShell tidak diizinkan di mode ini). Jangan pakai kotak Insight; ringkasan polos saja."].join(" ");
/** Antigravity tidak punya --append-system-prompt: teks ini ditaruh di depan prompt tugas */
const AGY_SYSTEM = [
  "[Instruksi studio — kamu dijalankan lewat Antigravity CLI]",
  ...SYSTEM_BASE,
  "Sebelum bekerja, baca seluruh CLAUDE.md (folder root) lalu .claude/skills/ainemo/SKILL.md beserta file references/ yang dirujuknya;",
  "\"pakai skill ainemo\" berarti membaca dan mengikuti file-file itu. Nama alat di instruksi tugas berasal dari Claude Code:",
  "Read = baca file (gambar still PNG juga dibuka dengan alat baca file untuk diperiksa), Write/Edit = tulis/ubah file,",
  "Bash = alat perintah terminal, WebSearch/WebFetch = cari di web / buka URL.",
  "Untuk perintah di folder engine, isi parameter direktori kerja alat perintah dengan folder engine; jangan merangkai perintah dengan cd, &&, atau ;.",
  "Perintah hapus (rm/del/Remove-Item), --force, clean, dan membaca engine/.secrets.json atau kit/keys diblokir — jangan dicoba.",
  "Bila sebuah aksi ditolak izinnya, cari cara lain dengan alat yang diizinkan dan sebutkan di ringkasan.",
].join(" ");

/**
 * Aturan khusus studio proyek (Gelombang 0B, 2026-12-22): aturan Geografi (±10 ribu karakter) hanya dikirim ke proyek Geografi, dulu ke
 * kelima studio. Ditambah nama SATU file panduan kategori proyek supaya AI tidak membaca semuanya.
 */
const aturanStudio = (slug: string): string => {
  try {
    const md = readFileSync(proj(slug).script, "utf8");
    if (studioDariNaskah(md) !== "geografi-3d") return "";
    const kat = /^- Kategori:\s*(.+?)\s*$/m.exec(md)?.[1] ?? "";
    const file = PANDUAN_KATEGORI[kat];
    return ` ${wajibRakitBaru(slug) ? `${ATURAN_RAKIT_BARU} ` : ""}${ATURAN_GEO} PANDUAN KATEGORI PROYEK INI: ${file ? `baca HANYA styles/geografi-3d/kategori/${file}.md (${kat})` : `pilih kategori dulu, lalu baca satu file di styles/geografi-3d/kategori/ (${Object.entries(PANDUAN_KATEGORI).map(([k, f]) => `${k} → ${f}.md`).join("; ")})`}; styles/geografi-3d/dimensi.md hanya bila memakai dim-*; RIWAYAT.md dan file kategori lain tidak perlu dibaca.`;
  } catch {
    return "";
  }
};

/* izin Antigravity: CLI ini hanya membaca ~/.gemini/antigravity-cli/settings.json (tidak ada file izin per proyek).
   Studio menambahkan aturan di bawah tanpa menghapus aturan milik pengguna (cadangan: settings.json.sebelum-ainemo).
   Urutan cek Antigravity: deny > ask > allow; aksi yang tidak diizinkan otomatis ditolak di mode headless. */
const AGY_SETTINGS = join(HOME_DIR, ".gemini", "antigravity-cli", "settings.json");
const ROOT_FWD = ROOT.replace(/\\/g, "/");
const AGY_CMDS = ["npm run", "npx tsc", "npx eslint", "node", "ffmpeg", "ffprobe", "python", "ls", "cat", "head", "tail", "grep", "sed", "wc", "sort", "find", "mkdir", "cp", "mv", "pwd", "diff", "Get-Content", "Get-ChildItem", "Select-String", "Get-Item", "dir", "type"];
const SECRET_REL = ["engine/.secrets.json", "kit/keys", "kit/lisensi-terbit.csv"];
const AGY_ALLOW = [...AGY_CMDS.map((c) => `command(${c})`), `read_file(${ROOT_FWD})`, `write_file(${ROOT_FWD})`, "read_url(*)"];
const AGY_DENY = [
  "command(regex:.*(^|[\\s;&|(])(rm|del|erase|rmdir|rd|ri|Remove-Item|Clear-Content|format)(\\s|$).*)",
  "command(regex:.*--force.*)",
  "command(regex:.*--dangerously.*)",
  "command(regex:.*ainemo.*\\sclean(\\s|$).*)",
  "command(regex:.*(setujui-storyboard|galeri-setujui|AINEMO_PEMILIK).*)",
  "command(regex:.*(\\.secrets\\.json|kit[\\\\/]keys|lisensi-terbit).*)",
  "command(sudo)",
  ...SECRET_REL.flatMap((s) => [`read_file(${ROOT_FWD}/${s})`, `write_file(${ROOT_FWD}/${s})`]),
];
const ensureAgyPermissions = (log: (l: string) => void) => {
  let cfg: Record<string, unknown> = {};
  if (existsSync(AGY_SETTINGS)) {
    try {
      cfg = JSON.parse(readFileSync(AGY_SETTINGS, "utf8").replace(/^﻿/, "")) as Record<string, unknown>;
    } catch {
      log(`⚠ ${AGY_SETTINGS} bukan JSON murni, izin alat tidak diubah: aksi yang butuh izin akan ditolak Antigravity.`);
      return;
    }
  }
  const perm = (cfg.permissions && typeof cfg.permissions === "object" ? cfg.permissions : (cfg.permissions = {})) as Record<string, unknown>;
  let added = 0;
  for (const [k, list] of [
    ["allow", AGY_ALLOW],
    ["deny", AGY_DENY],
  ] as const) {
    const cur = Array.isArray(perm[k]) ? (perm[k] as unknown[]).map(String) : [];
    for (const r of list)
      if (!cur.includes(r)) {
        cur.push(r);
        added++;
      }
    perm[k] = cur;
  }
  if (!added) return;
  mkdirSync(join(HOME_DIR, ".gemini", "antigravity-cli"), { recursive: true });
  const bak = `${AGY_SETTINGS}.sebelum-ainemo`;
  if (existsSync(AGY_SETTINGS) && !existsSync(bak)) copyFileSync(AGY_SETTINGS, bak);
  writeFileSync(AGY_SETTINGS, JSON.stringify(cfg, null, 2), "utf8");
  log(`  ↳ izin alat Antigravity diperbarui (${added} aturan ainemo ditambahkan)`);
};

type ClaudeRun = { at: string; task: string; ask: string | null; ok: boolean | null; result: string | null; sec: number | null; engine?: Engine };
/** sessionId = sesi Claude Code; agyConversation = percakapan Antigravity (keduanya terpisah, tidak bisa saling melanjutkan) */
/** tugas AI yang terhenti sebelum selesai (limit akun / galat / dihentikan) — dasar tombol "Lanjutkan" & lanjut otomatis (pemilik 2026-12-16) */
type Pending = { task: string; b: Record<string, unknown>; reason: "limit" | "gagal" | "berhenti"; at: string; engine: Engine; quotaUntil: string | null; account: string | null; auto: number };
type ClaudeState = { sessionId: string | null; agyConversation?: string | null; runs: ClaudeRun[]; pending?: Pending | null };
const claudeFile = (slug: string) => join(proj(slug).build, "claude.json");
const claudeState = (slug: string): ClaudeState => safeJson<ClaudeState>(claudeFile(slug)) ?? { sessionId: null, runs: [] };
const saveClaude = (slug: string, st: ClaudeState) => {
  mkdirSync(proj(slug).build, { recursive: true });
  writeFileSync(claudeFile(slug), JSON.stringify(st, null, 2), "utf8");
};

const TASK_LABEL: Record<string, string> = { audio: "menyiapkan naskah dari suaramu", naskah: "menulis naskah", video: "membuat animasi & render", ask: "mengerjakan pesanmu", paket: "menyiapkan paket unggah", lanjut: "melanjutkan pekerjaan yang terhenti" };
const RESUMABLE = ["audio", "naskah", "video", "ask", "paket"];
/** ekor log aktivitas proyek (untuk prompt lanjutan) */
const activityTail = (slug: string, n = 40) => {
  try {
    const lines = readFileSync(activityPath(slug), "utf8").split(/\r?\n/).filter((l) => l.trim());
    return lines.slice(-n).map((l) => (l.length > 240 ? `${l.slice(0, 240)}…` : l)).join("\n").slice(-5000);
  } catch {
    return "";
  }
};
/** akun Claude yang sedang login (email), untuk mendeteksi ganti akun */
const claudeAccount = (): string | null => {
  if (!CLAUDE_BIN) return null;
  try {
    const r = spawnSync(CLAUDE_BIN, ["auth", "status", "--text"], { encoding: "utf8", shell: /\.cmd$/i.test(CLAUDE_BIN), timeout: 30000, windowsHide: true });
    if (r.status !== 0) return null;
    return /[\w.+-]+@[\w-]+(\.[\w-]+)+/.exec(`${r.stdout ?? ""}`)?.[0]?.toLowerCase() ?? null;
  } catch {
    return null;
  }
};
/** tugas tertunda proyek: yang tercatat, atau (proyek lama) diturunkan dari run terakhir yang gagal */
const pendingOf = (slug: string): Pending | null => {
  const st = claudeState(slug);
  if (st.pending !== undefined) return st.pending;
  const last = st.runs[st.runs.length - 1];
  if (!last || last.ok !== false || !RESUMABLE.includes(last.task)) return null;
  const tail = activityTail(slug, 30);
  const q = tail.split("\n").reverse().find((l) => QUOTA_RE.test(l)) ?? (last.result && QUOTA_RE.test(last.result) ? last.result : null);
  return {
    task: last.task,
    b: last.ask ? { message: last.ask } : {},
    reason: q ? "limit" : "gagal",
    at: last.at,
    engine: last.engine ?? "claude",
    quotaUntil: q ? quotaResetAt(q).toISOString() : null,
    account: null,
    auto: 0,
  };
};
const REASON_TEXT: Record<Pending["reason"], string> = { limit: "limit pemakaian akun AI habis", gagal: "proses berhenti dengan galat", berhenti: "dihentikan pemilik dari studio" };
const lanjutPrompt = (slug: string, pend: Pending) =>
  [
    ownerSettings(slug, pend.b),
    ["video", "ask"].includes(pend.task)
      ? "PENTING (alur seragam semua 5 studio): jalankan `npm run ainemo -- storyboard <slug>` sampai bersih lalu BERHENTI (jangan menjalankan `render` penuh sendiri — studio yang menjalankan render + QA setelah pemilik menekan 'Setujui storyboard & render' di Langkah 3)."
      : "",
    `LANJUTAN TUGAS: "${TASK_LABEL[pend.task] ?? pend.task}" untuk proyek ${slug} terhenti sebelum selesai (${REASON_TEXT[pend.reason]}).`,
    "JANGAN mengulang dari awal dan jangan mengulang langkah yang hasilnya sudah ada di disk. Periksa dulu keadaan proyek (script.md, scene.json, adegan di engine/src/cinematic/pribadi, laporan still/storyboard/QA, output)",
    "lalu kerjakan HANYA sisa pekerjaannya sampai tugas asli tuntas, termasuk ringkasan akhir yang diminta tugas asli. Ikuti mode hemat token.",
    `Log aktivitas terakhir sebelum terhenti:\n${activityTail(slug) || "(kosong)"}`,
    `\nTugas asli (rujukan saja, jangan diulang dari awal): ${claudePrompt0(pend.task, slug, pend.b)}`,
  ].filter(Boolean).join("\n");
/** pengaturan pemilik dari kepala script.md — disertakan di SETIAP tugas AI (naskah, animasi, revisi, paket) */
const ownerSettings = (slug: string, b: Record<string, unknown>) => {
  const p = proj(slug);
  const md = existsSync(p.script) ? readFileSync(p.script, "utf8") : null;
  const m = md ? scriptMeta(md) : null;
  const alur = String(b.alur ?? m?.alur ?? "beneran") === "absurd" ? "absurd" : "beneran";
  const gaya = String(b.bahasa ?? m?.bahasa ?? "formal");
  const studio = isStudio(b.style) ? (b.style as StudioId) : studioDariNaskah(md);
  const fmt: FormatId = isFormat(b.format) ? b.format : (m?.format ?? "penjelasan");
  const fmtInfo = FORMATS[fmt];
  const fmtLine = b.formatAuto
    ? `format cerita otomatis (tebakan awal dari judul: "${fmt}" / ${fmtInfo.nama} — cek dan sesuaikan bila judul mengarah ke format lain);`
    : `format cerita "${fmt}" (${fmtInfo.nama}: ${fmtInfo.ringkas}${fmtInfo.mood ? `; mood musik format: ${fmtInfo.mood}` : ""}) — wajib ikuti bagian "Format cerita" di styles/${studio}/STYLE.md & CLAUDE.md (berlaku untuk naskah, visual adegan 3D, warna/suasana babak, maupun revisi);`;
  return [
    "PENGATURAN PEMILIK PROYEK INI (wajib diikuti di langkah ini):",
    `judul "${String(b.title ?? m?.title ?? slug)}";`,
    `durasi ${String(b.duration ?? m?.duration ?? 80)} detik;`,
    `kategori ${b.category && b.category !== "auto" ? `"${String(b.category)}"` : m?.category && !(b.category === "auto") ? `"${m.category}"` : "otomatis (dipilih AI sesuai judul)"};`,
    fmtLine,
    `gaya bahasa ${gaya}${gaya === "formal" ? " (hook kuat 6–16 kata tanpa koma, 100% nyambung topik, TANPA analogi)" : alur === "beneran" ? " (lo-gue lisan ASLI bebas kata baku sudah/jika/bila/lalu/tidak/hanya/saja/sehingga/namun/agar/supaya/ketika/akan/dll., WAJIB 1 paragraf utuh tanpa baris kosong, WAJIB ada tanda koma alami untuk jeda napas TTS dengan maks. 1 koma di hook & maks. 2 koma di kalimat isi, hook kuat campuran 6–16 kata sesuai topik, 100% nyambung dengan judul & TANPA analogi baku maupun lisan)" : " (lo-gue lisan ASLI bebas kata baku, hook 6–16 kata tanpa koma, TANPA analogi)"};`,
    studioLine(studio),
    alur === "absurd"
      ? `alur cerita ABSURD — naskah, revisi naskah, dan adegan/visualnya WAJIB mengikuti .claude/skills/ainemo/references/alur-absurd.md (TUTORIAL ABSURD BERANTAI: hook "Kalau…" + respons tenang, FULL ABSURD tanpa fakta/riset/sumber, rantai langkah absurd sebab-akibat yang boleh banyak kejutan & pindah lokasi, nada serius/datar, detail lokal spesifik, callback, tanpa gaya ceramah, ending balik ke masalah awal yang tuntas; kalimat sampai 18 kata tanpa koma; tidak memakai riset luas/bedah mekanisme milik cerita beneran).${catatanAbsurd(slug) ? ` Kerangka terkunci dari Catatan pemilik: «${catatanAbsurd(slug)}» — revisi tidak boleh menghapus urutan, kejutan, atau punchline-nya.` : ""}`
      : "alur cerita BENERAN — tanpa aturan alur tambahan.",
    "Semua pengaturan ini juga tercatat di kepala script.md; jangan diubah kecuali kategori/format otomatis.",
  ].join(" ");
};

/** aturan studio proyek (keputusan pemilik 2026-12-16): kategori & templat dikunci per studio */
const studioLine = (id: StudioId) => {
  const S = STUDIOS[id];
  const lain = (Object.values(STUDIOS) as (typeof S)[]).filter((x) => x.id !== id);
  return `STUDIO ${S.nama.toUpperCase()} (id ${id}) — baca styles/${id}/STYLE.md sebelum naskah/adegan; kategori HANYA dari: ${S.kategori.join(" | ")}; templat scene.json milik studio ini: ${S.templat.join(", ")}; templat studio lain (${lain.map((x) => `${x.nama}: ${x.templat.join(", ")}`).join("; ")}) DILARANG dan ditolak validator;${id === "bedah-mekanisme" ? " TANPA tokoh/karakter (fokus mesin), latar PanggungBengkel dari src/cinematic/latar-studio.tsx untuk adegan kode baru;" : id === "geografi-3d" ? " GAYA WAJIB VERSI 7 \"Perspektif Dunia Nyata 3D, Gimbal Pro, & Arsitektur Hibrida Kustom per Topik\" (disetujui pemilik 2026-12-21): baca kitab `.claude/skills/geografi-3d-nyata/SKILL.md` + `styles/geografi-3d/STYLE.md`; ANTI-MONOTON: templat dimensi mode sama MAKSIMAL 2× per video (`MAKS_DIMENSI_PER_VIDEO = 2`, ditolak validator bila ≥ 3×) — untuk momen hero atau fenomena spesifik narasi WAJIB & DIANJURKAN merancang adegan 3D kustom unik sekali-pakai di `engine/src/cinematic/pribadi/<slug>.tsx` (daftarkan di `pribadi/index.tsx` + `\"andalan\": \"kustom\"`, otomatis terhapus saat `clean <slug> --yes` sehingga tidak ada adegan lama didaur ulang!); `terbang-bumi` memakai bioma alam asli tanpa tepi kotak & deteksi naskah garis panjang (garis rute menyala HANYA bila narasi membahas jarak/rute/batas/jalur/terusan/jalan; otomatis mati & ditolak validator bila tidak nyambung); dimensi kedalaman/ketinggian/jurang/luas/jarak/iklim/waktu pakai andalan `dim-*` (KHUSUS jarak antar kota/negara/benua WAJIB `dim-jarak-peta` di peta satelit nyata bingkai penuh 1 frame titik 0→akhir + garis merah putus-putus `#ff3b4e` + `<LabelJarak3D>` lengket di tengah busur + kamera 100% mulus anti-patah, HARAM gunung prosedural `dim-jarak`!; poligon asli Bumi & lanskap penuh cakrawala, nol pembanding asing tanpa narasi, nol tahun paksa 1960→2024 di dim-waktu) atau adegan kustom unik; **0 GARIS PUTIH PADA NEGARA 3D BERWARNA** (`GARIS_PUTIH_NEGARA = false`: di adegan kustom pakai `bahanNegara3D(warnaHex)` dari `./geo.tsx`, HARAM `<lineSegments>` outline putih di pinggir negara!); TANPA judul header overlay di atas layar (`HUD_HEADER = false`, cukup logo brand di header; data tampil lewat `<Pelat3D>` layar-kunci anti-potong/anti-tutup & `<MistarVertikal3D>` tegak lurus 90°); WAJIB ikuti **Kamus Visual Realita 3D** (`src/geografi/aturan/kamus-visual-nyata.ts`, 26 aturan — setiap kata geografis seperti jarak antar kota/negara, perbandingan ukuran negara, pegunungan nongol/muncul, air surut, palung, lempeng, gunung api WAJIB digambarkan sebagai wujud 3D nyatanya, mis. `<PegununganBawahLaut3D>`, HARAM diwakili garis/pipa/gunung palsu abstrak!); tokoh utama HANYA lewat templat manekin-skala (perbandingan skala); UJI PETA: topik hanya milik studio ini bila sebagian besar adegannya bisa diceritakan di atas peta/globe/rute/perbandingan skala — kalau intinya mekanisme, kimia, mikroba, tubuh, atau rekonstruksi bangunan, itu milik studio lain; pilih kategori memakai tabel " + JML_KAT_GEO + " kategori di STYLE.md studio ini; ANTARIKSA (planet, Bulan, Matahari, gerhana, satelit, komet, wahana) memakai andalan `ant-*` — jarak/diameter/suhu benda langit dijawab `ant-*`, bukan `dim-*`; setiap benda/negara/kota/fitur yang tampil WAJIB disebut narasi; data gerhana dihitung dulu dengan `gerhana-data <YYYY-MM-DD>`;" : id === "explainer-dokumenter" ? " DOKUMENTER GAYA VOX di dunia 3D Meja Investigasi: TANPA tokoh kapsul; semua adegan HANYA templat dok-* (panduan styles/explainer-dokumenter/PANDUAN-ADEGAN.md); foto/klip NYATA dari projects/<slug>/aset/ (indeks: `aset <slug>`, siapkan: `foto`/`klip`, dirujuk \"aset/<nama>\"); kartu berita WAJIB judul ASLI + media + tanggal dari ## Sumber; angka WAJIB bersumber (`cek-hukum <slug>` wajib lolos); pelaku/terduga yang belum terbukti atau wajah belum jelas WAJIB siluet hitam (`foto --siluet`), wajah anak WAJIB diburamkan; teks di layar boleh hanya lewat templat dok-*; bila folder aset kosong, ingatkan pemilik mengisinya;" : ""} bila judul/isi suara jelas milik studio lain, jangan memaksakan: sebutkan di ringkasan studio yang cocok.`;
};

/** kerangka cerita dari "Catatan (opsional)" pemilik — KHUSUS alur absurd (disimpan saat proyek dibuat) */
const catatanAbsurd = (slug: string) => {
  const f = join(proj(slug).dir, "catatan-pemilik.txt");
  return existsSync(f) ? readFileSync(f, "utf8").trim() : "";
};

/**
 * Prompt naskah KHUSUS "2 · Cerita absurd" — berdiri sendiri (hard branch): TIDAK mewarisi riset luas / bedah mekanisme
 * milik "1 · Cerita beneran". Dua tahap dalam satu tugas: penulis cerita → editor anti-ceramah. Aturan lengkap:
 * .claude/skills/ainemo/references/alur-absurd.md (keputusan pemilik 2026-12-15).
 */
const naskahAbsurdPrompt = (slug: string, b: Record<string, unknown>) => {
  const p = proj(slug);
  const auto = !b.category || b.category === "auto";
  const dur = Number(b.duration ?? 80);
  const kata = ({ 60: "130–140", 80: "175–185", 100: "220–230", 120: "265–275" } as Record<number, string>)[dur] ?? "175–185";
  const notes = String(b.notes ?? "").trim() || catatanAbsurd(slug);
  return [
    `Pakai skill ainemo HANYA untuk format proyek (script.md, Catatan visual, perintah naskah). Video baru berjudul "${String(b.title)}", slug ${slug}, durasi ${dur} detik, folder ${p.dir} (sudah dibuat).`,
    "MODE NASKAH: 2 · CERITA ABSURD. Ini mode terpisah dari cerita beneran: JANGAN pakai aturan riset luas (≥ 6 pencarian), struktur bedah mekanisme / tamparan realita, maupun penjelasan cara kerja lengkap dari references/naskah.md & sinematik.md.",
    "Satu-satunya pedoman isi naskah: .claude/skills/ainemo/references/alur-absurd.md — baca seluruhnya dulu.",
    auto
      ? `Kategori belum dipilih: tentukan yang cocok dengan judul (pedoman "Kategori WAJIB cocok dengan judul" di CLAUDE.md) lalu perbarui "- Kategori:" dan "- Mood musik:" di script.md.`
      : `Kategori pilihan pemilik: ${String(b.category)} (cek kecocokan dengan judul; bila tidak cocok ganti dan sebutkan alasannya).`,
    `Gaya bahasa: ${String(b.bahasa ?? "formal")} — ikuti bagian "3 gaya bahasa & kata sambung" di alur-absurd.md (tanpa "Anda"; kata kasar hanya bego/tolol/idiot/bodoh, maks. 4).`,
    `Jumlah kata ## Narasi WAJIB ${kata} kata (durasi ${dur} dtk).`,
    "TANPA FAKTA: narasi full absurd — jangan riset, jangan pencarian web, jangan menyelipkan fakta/trik nyata/penjelasan. Durasi panjang = rantai langkah absurd yang lebih panjang, BUKAN fakta tambahan.",
    notes
      ? `KERANGKA TERKUNCI dari Catatan pemilik: «${notes}». Pertahankan urutan kejadian, kejutan absurd, dan punchline ending persis seperti catatan ini. Dilarang menghapus joke/ending-nya, dilarang menambah penjelasan teknis di luar yang tertulis; kamu hanya merangkai kalimat, menyesuaikan gaya bahasa, dan memenuhi jumlah kata.`
      : "Catatan pemilik kosong: susun cerita sendiri dengan struktur tutorial berantai di alur-absurd.md.",
    "TAHAP 1 · PENULIS CERITA: tulis draf ## Narasi sebagai TUTORIAL ABSURD BERANTAI (hook 'Kalau <masalah> <respons tenang>' singkat & nampol 6–16 kata tanpa koma → rantai langkah absurd sejak langkah pertama (tanpa fakta) yang tiap langkahnya dipicu langkah sebelumnya, makin gila, jumlah langkah sesuai durasi di alur-absurd.md → callback & ending 1–2 kalimat balik ke masalah awal yang tuntas). Nada narator serius dan datar seperti panduan resmi, kalimat perintah, detail lokal Indonesia yang spesifik.",
    `TAHAP 2 · EDITOR ANTI-CERAMAH: baca ulang draf, lalu BUANG/tulis ulang setiap kalimat gaya guru/ceramah ("sini gue kasih tahu", "bedanya dengan", "perlu kamu tahu", "secara ilmiah"), angka teknis (watt, derajat, suhu detail), istilah mesin/kimia rumit, perbandingan tambahan, lompatan tanpa sebab (pindah tempat/kejadian yang tidak dipicu langkah sebelumnya), efek bunyi tertulis, ajakan komentar, klise "teringat pesan guru/pelatih", warna/arahan visual di narasi, penutup template, dan kata sambung kaku di gaya informal/kasar. Pastikan bersih TTS (tanpa kutip, tanda seru, bintang, emoji, markdown) dan setiap kalimat sampai 18 kata tanpa koma (lebih dari 18 kata maksimal 1 koma). Ending harus tetap lucu, bukan datar.`,
    "Tulis script.md: ## Narasi (hasil Tahap 2), ## Catatan visual per kalimat (adegan sinematik literal & realistis sesuai STYLE.md — warna/efek cukup di sini, tidak di narasi). Tanpa ## Sumber (tidak ada fakta).",
    `Lalu jalankan \`npm run ainemo -- naskah ${slug}\` dari folder engine; perbaiki sampai lolos. Berhenti di situ (suara direkam pemilik di ElevenLabs).`,
    "Di ringkasan: sebutkan kategori final dan jumlah kata.",
  ].join(" ");
};

const claudePrompt = (task: string, slug: string, b: Record<string, unknown>) => {
  const p = proj(slug);
  const geo = existsSync(p.script) && studioDariNaskah(readFileSync(p.script, "utf8")) === "geografi-3d";
  // ALUR SERAGAM SEMUA 5 STUDIO (pemilik 2026-12-20): render penuh dijalankan studio setelah storyboard 100% bersih (Auto-Pilot langsung jalan, atau manual lewat tombol 'Setujui storyboard & render')
  const sbTugas = ["video", "ask", "lanjut"].includes(task)
    ? geo
      ? `PENTING (hemat Fase 1 Studio Geografi): setelah \`validate ${slug}\` lolos, langsung jalankan \`npm run ainemo -- storyboard ${slug}\` (sudah memotret 3 gambar/adegan + QA + cek layar penuh + cek kedip — tidak perlu menjalankan \`still\` terpisah dulu!) sampai 0 masalah & 0 kedip lalu BERHENTI — JANGAN menjalankan \`render\` penuh sendiri (studio otomatis melanjutkan render + QA bila Auto-Pilot aktif, atau menunggu pemilik menekan 'Setujui storyboard & render').`
      : `PENTING (alur seragam semua 5 studio): setelah validate & still bersih, jalankan \`npm run ainemo -- storyboard ${slug}\` sampai 0 masalah & 0 kedip lalu BERHENTI — JANGAN menjalankan \`render\` penuh sendiri (studio otomatis melanjutkan render + QA bila Auto-Pilot aktif, atau menunggu pemilik menekan tombol 'Setujui storyboard & render' di kartu Storyboard Langkah 3; pengecualian hanya \`terbitkan ${slug} --catatan "..."\` bila pemilik meminta menerbitkan kandidat QA tanpa perubahan adegan).`
    : "";
  // PENANDA PROGRES ADEGAN (pemilik 2026-12-19): persen tahap "Adegan 3D" di kartu progres mengikuti adegan nyata
  const penanda = ["video", "lanjut", "ask"].includes(task)
    ? `PROGRES (wajib, untuk kartu progres studio): setiap kali selesai membangun/memperbaiki SATU adegan di scene.json atau file adegan, jalankan \`npm run ainemo -- tandai ${slug} <nomor>/<jumlah adegan>\` (mis. \`tandai ${slug} 5/22\`); nomor berurutan, jumlah = total adegan proyek.`
    : "";
  // DAPUR TERTUTUP → ATOMIC PUBLISH (pemilik 2026-12-19): catatan perilaku render staging/QA setelah pemilik menyetujui storyboard
  const stagingAturan = ["video", "lanjut", "ask"].includes(task)
    ? `STAGING & QA: setelah pemilik menyetujui storyboard dan studio menjalankan \`render ${slug}\`, video ditulis dulu ke \`projects/${slug}/build/render-kandidat.mp4\` lalu dicek penjaga frame + pemeriksa kedip. Bila pemilik meminta memperbaiki kandidat yang ditahan QA (\`build/kedip.json\`), perbaiki penyebab kedipnya lalu jalankan \`storyboard ${slug}\` sampai bersih; jika setelah diperiksa visual ternyata efek gerak wajar tanpa perlu mengubah adegan, terbitkan dengan \`npm run ainemo -- terbitkan ${slug} --catatan "<penjelasan singkat>"\`.`
    : "";
  // BEBAS EFEK SALJU (pemilik 2026-12-20, permanen di seluruh studio): larang Bokeh, debu melayang, dan hujan titik manual lewat <Dots>
  const bebasSalju = ["video", "lanjut", "ask"].includes(task) && !geo
    ? "BEBAS EFEK SALJU (wajib, keputusan pemilik 2026-12-20): DILARANG memakai <Bokeh>, butiran debu melayang, partikel snow/dust, atau membuat hujan/taburan titik melayang dekoratif secara manual lewat <Dots> di seluruh studio (bintang luar angkasa hanya untuk studio Geografi 3D; <Dots> hanya boleh untuk aliran fisik nyata di dalam pipa/organ/air)."
    : "";
  return [ownerSettings(slug, b), sbTugas, penanda, stagingAturan, bebasSalju, claudePrompt0(task, slug, b)].filter(Boolean).join(" ");
};
const claudePrompt0 = (task: string, slug: string, b: Record<string, unknown>) => {
  const p = proj(slug);
  if (task === "naskah" && b.alur === "absurd") return naskahAbsurdPrompt(slug, b);
  if (task === "naskah") {
    const auto = !b.category || b.category === "auto";
    return [
      `Pakai skill ainemo. Video baru berjudul "${String(b.title)}", slug ${slug}, durasi ${String(b.duration ?? 80)} detik.`,
      `Folder proyek sudah dibuat (${p.dir}) dengan perintah new.`,
      auto
        ? `Kategori belum dipilih (sementara "${String(b.placeholder)}"): tentukan kategori yang cocok dengan judul memakai pedoman "Kategori WAJIB cocok dengan judul" di CLAUDE.md — HANYA dari kategori milik studio proyek (lihat baris STUDIO di atas) — lalu perbarui baris "- Kategori:" dan "- Mood musik:" di kepala script.md.`
        : `Kategori pilihan pemilik: ${String(b.category)}. WAJIB cek kecocokannya dengan judul memakai pedoman "Kategori WAJIB cocok dengan judul" di CLAUDE.md; bila tidak cocok, ganti baris "- Kategori:" dan "- Mood musik:" di script.md dengan yang benar dan sebutkan perubahan + alasannya di ringkasan.`,
      "Sebutkan kategori final (dan alasannya bila berubah) di awal ringkasan.",
      b.formatAuto
        ? `Format cerita belum dipilih pemilik (tebakan dari judul: "${String(b.format)}", baris "- Format:" di script.md): cek dengan pedoman "Format cerita" di CLAUDE.md (${FORMAT_IDS.join(" / ")}); bila kurang cocok, ganti baris "- Format:" (dan "- Mood musik:" bila format itu punya mood sendiri) lalu sebutkan di ringkasan.`
        : `Format cerita pilihan pemilik: "${String(b.format ?? "penjelasan")}" (${FORMATS[(isFormat(b.format) ? b.format : "penjelasan")].nama}, baris "- Format:" sudah ada di script.md) — susun naskah & Catatan visual dengan pola format ini (pedoman "Format cerita" di CLAUDE.md dan bagian format di STYLE.md studio).`,
      `Style video proyek: "${String(b.style ?? "sinematik-manekin")}" (baris "- Style video:" sudah ada di script.md) — baca styles/${String(b.style ?? "sinematik-manekin")}/STYLE.md; Catatan visual naskah wajib sesuai style ini.`,
      (() => {
        const bahasa = String(b.bahasa ?? "formal");
        const isLogueBeneran = bahasa !== "formal" && b.alur !== "absurd";
        const bankHook = POLA_HOOK.map((h) => `${h.label}`).join(" | ");
        const rotasi = isLogueBeneran ? ringkasRiwayatHook(slug) : "";
        return `Gaya bahasa pilihan pemilik: "${bahasa}" (baris "- Gaya bahasa:" sudah ada di script.md). WAJIB patuhi ATURAN MUTLAK "Gaya bahasa naskah" di CLAUDE.md & references/naskah.md (revisi 2026-12-20, berlaku di SEMUA studio): ${bahasa === "formal" ? 'bahasa Indonesia baku dengan sapaan "kamu" (bukan "Anda"), tanpa lo/gue; hook kuat 6–16 kata tanpa koma; kalimat ≤ 18 kata tanpa koma, > 18 kata maks. 1 koma' : `WAJIB bahasa lo-gue lisan ASLI — DILARANG menulis gaya buku/artikel lalu cuma ganti kamu→lo; DILARANG kata baku (sudah, telah, jika, bila, apabila, tidak, lalu, kemudian, hanya, saja, sangat, tetapi, namun, sehingga, melainkan, akibatnya, oleh karena itu, selain itu, pada saat, serta, tersebut, yakni, yaitu, merupakan, sebaiknya, seolah-olah, agar, supaya, mengapa, ketika, memiliki, menggunakan, membuat, menjadi, terjadi, menyebabkan, disebabkan, mengandung, menghasilkan, mengakibatkan, ingin, akan, dapat <kata kerja>, kamu/Anda/saya/aku) — ganti ke udah, nggak, kalau, terus/habis itu, cuma, aja, banget, biar, pas, bakal, bikin, jadi, kejadian, punya, pakai, berisi, bisa, soalnya, makanya, belum lagi; WAJIB 1 PARAGRAF UTUH (jangan dipecah banyak paragraf, tanpa baris kosong di ## Narasi); WAJIB ADA TANDA KOMA ALAMI untuk jeda napas ElevenLabs (mis. "Kalau lo…, …", "Pas…, …", sebelum "soalnya/biar/sementara/padahal"; hook maks. 1 koma, kalimat isi maks. 2 koma, tanpa koma setelah kata sambung pembuka pendek di awal kalimat); HOOK KUAT & CAMPURAN SESUAI TOPIK (6–16 kata) — pilih pola yang paling nampol dari Bank 6 Pola Hook: ${bankHook}${rotasi ? `. ${rotasi}` : ""}`}; DILARANG analogi/perumpamaan (baik kata baku: ibarat, bayangkan, bagaikan, laksana maupun lisan: kayak/mirip/seperti + kiasan seperti jalan tol/pompa/pabrik/polisi/tentara/komputer); seluruh kalimat WAJIB 100% nyambung langsung dengan topik judul secara runtut sebab-akibat tanpa fakta melebar atau tempelan brosur. Sunting ulang seluruh narasi sebelum menjalankan perintah naskah; perintah naskah menolak pelanggaran keras, jadi perbaiki sampai lolos.`;
      })(),
      b.alur === "absurd"
        ? `Alur cerita pilihan pemilik: ABSURD (baris "- Alur cerita: absurd" sudah ada di script.md). WAJIB baca & ikuti .claude/skills/ainemo/references/alur-absurd.md sepenuhnya (TUTORIAL ABSURD BERANTAI: hook 'Kalau…' + respons tenang, FULL ABSURD tanpa fakta, rantai langkah absurd sebab-akibat yang boleh banyak kejutan & pindah lokasi, nada serius/datar, callback, kata sambung khas per gaya bahasa, tanpa "Anda", jumlah kata wajib per durasi, ending balik ke masalah awal berupa kalimat utuh yang tuntas).`
        : `Alur cerita pilihan pemilik: cerita beneran (baris "- Alur cerita: beneran") — tulis seperti biasa, tanpa aturan alur tambahan.`,
      b.notes ? `Catatan pemilik (wajib diikuti selama faktanya benar): «${String(b.notes)}».` : "",
      "Kerjakan langkah naskah skill ainemo: riset luas sesuai bagian \"Riset sumber\" di sinematik.md (≥ 6 pencarian, baca sumbernya, angka dicek di ≥ 2 sumber), tulis naskah lengkap di script.md",
      "(## Narasi sesuai jumlah kata durasi, ## Catatan visual per kalimat berisi ide adegan sinematik yang literal & realistis, ## Sumber),",
      `lalu jalankan \`npm run ainemo -- naskah ${slug}\` dari folder engine. Berhenti di situ (suara direkam pemilik di ElevenLabs).`,
    ].join(" ");
  }
  if (task === "audio")
    return [
      `Pakai skill ainemo. Proyek ${slug} (folder ${p.dir}) dibuat dari alur studio "Sudah punya MP3" (aturan CLAUDE.md, Spesifikasi video → Alur "Sudah punya MP3"):`,
      "pemilik sudah mengunggah suara jadi di audio/voice.mp3 dan TIDAK ada naskah dari awal.",
      `1) Jalankan \`npm run ainemo -- transcribe ${slug}\` dari folder engine.`,
      "2) Tulis ulang script.md dari transkrip: judul (# …) pendek dan memancing rasa penasaran sesuai ISI suara; \"- Kategori:\" + \"- Mood musik:\" memakai pedoman \"Kategori WAJIB cocok dengan judul\";",
      "\"- Format:\" (penjelasan/mitos-fakta/what-if/how-to/kisah) sesuai cara bercerita di rekaman memakai pedoman \"Format cerita\" di CLAUDE.md; \"- Gaya bahasa:\" formal/informal/kasar sesuai cara bicara di rekaman; pertahankan baris \"- Durasi:\", \"- Style video:\" dan \"- Sumber naskah: suara pemilik\".",
      "## Narasi = transkrip apa adanya (rapikan tanda baca & paragraf saja, JANGAN mengubah, menambah, atau membuang kata — narasi harus sama dengan yang diucapkan);",
      "## Catatan visual per kalimat (ide adegan sinematik literal & realistis sesuai STYLE.md); ## Sumber: periksa fakta penting di rekaman dengan riset singkat dan tulis sumbernya. Bila ada fakta keliru, JANGAN ubah narasi — sebutkan di ringkasan.",
      `3) Tulis ${join(p.build, "judul.json")} berisi {"title": "<judul yang sama dengan # di script.md>"}.`,
      `4) Jalankan \`npm run ainemo -- naskah ${slug}\`. Berhenti di situ: studio akan memberi nama folder proyek dari judul itu lalu otomatis melanjutkan animasi & render.`,
      b.notes ? `Catatan pemilik (wajib diikuti selama tidak mengubah narasi): «${String(b.notes)}».` : "",
      "Sebutkan judul, kategori, dan gaya bahasa final di awal ringkasan.",
    ].join(" ");
  if (task === "video" && b.dariSuara) {
    const sudahPindah = Boolean(b.sudahPindah) || !slug.startsWith("suara-");
    return [
      `Pakai skill ainemo. Proyek ${slug} (folder ${p.dir}) dibuat dari alur studio "Sudah punya MP3" (CLAUDE.md, Spesifikasi video → Alur "Sudah punya MP3").`,
      sudahPindah
        ? `Studio SUDAH mentranskripsi audio/voice.mp3 dengan Whisper (captions.json), merumuskan judul otomatis, dan membuat folder proyek final projects/${slug} — JANGAN menjalankan \`pindah-suara\`. Kerjakan semuanya dalam satu tugas ini:`
        : "Studio SUDAH mentranskripsi audio/voice.mp3 dengan Whisper (captions.json) dan menulis ## Narasi di script.md = transkrip apa adanya. Kerjakan semuanya dalam satu tugas ini:",
      `TAHAP A · KEPALA NASKAH & RAPIKAN TYPO WHISPER: baca script.md dan captions.json. ${sudahPindah ? "Pertahankan atau poles judul (# …) di script.md agar menarik tanpa mengganti nama folder;" : "Tulis judul (# …) pendek yang memancing rasa penasaran sesuai ISI suara;"} isi \"- Kategori:\" + \"- Mood musik:\" memakai pedoman \"Kategori WAJIB cocok dengan judul\" HANYA dari kategori studio proyek; \"- Format:\" (penjelasan/mitos-fakta/what-if/how-to/kisah; khusus Geografi 3D cukup penjelasan) sesuai cara bercerita di rekaman; \"- Gaya bahasa:\" formal/informal/kasar sesuai cara bicara di rekaman; pertahankan \"- Durasi:\", \"- Style video:\", \"- Sumber naskah: suara pemilik\".`,
      "RAPIKAN TYPO EJAAN WHISPER (keputusan pemilik 2026-12-21, WAJIB untuk alur MP3): periksa typo salah dengar Whisper pada istilah ilmiah, nama tempat/tokoh, maupun kata bahasa Indonesia (mis. `nikir` → `mikir`, `badmap` → `BEDMAP`, `gambur tsev` → `Gamburtsev`, `antar tika` → `Antartika`). Perbaiki ejaan kata yang keliru di `captions.json` (UBAH field `text` saja, WAJIB pertahankan spasi awal, `startMs`, dan `endMs` tetap utuh agar sinkronisasi audio 100% akurat) dan selaraskan ejaannya di `## Narasi` script.md. DILARANG mengubah, menambah, atau menghapus kata/kalimat yang diucapkan pemilik.",
      "Tulis ## Catatan visual per kalimat sesuai STYLE.md studio dan ## Sumber dari riset singkat fakta penting di rekaman; fakta keliru JANGAN diperbaiki di narasi — sebutkan di ringkasan.",
      "Bila isi suara jelas milik studio lain (lihat \"Lima studio gaya\" di CLAUDE.md), BERHENTI di sini dan jelaskan studio yang cocok di ringkasan.",
      sudahPindah
        ? `Jalankan \`npm run ainemo -- naskah ${slug}\` (aturan gaya bahasa hanya peringatan untuk suara pemilik).`
        : `TAHAP B · NAMA FOLDER: jalankan \`npm run ainemo -- naskah ${slug}\` (aturan gaya bahasa hanya peringatan untuk suara pemilik), lalu \`npm run ainemo -- pindah-suara ${slug}\`. Perintah itu mengganti nama folder proyek dari judul dan mencetak \"SLUG BARU: <slug>\" — mulai saat itu WAJIB pakai slug & folder baru itu untuk semua perintah dan file.`,
      `TAHAP ${sudahPindah ? "B" : "C"} · ANIMASI & STORYBOARD (${sudahPindah ? `slug ${slug}` : "dengan slug baru"}): captions.json sudah ada (jangan transkripsi ulang kecuali rusak). Susun storyboard sinematik dari timing kata yang sebenarnya, bangun adegan 3D realistis di engine/src/cinematic`,
      `(adegan 3D kustom unik topik ini — termasuk untuk Studio Geografi v7 dengan params.andalan "kustom", kecuali Explainer Documentary yang memakai dok-* — ditulis di src/cinematic/pribadi/${sudahPindah ? slug : "<slug baru>"}.tsx dan didaftarkan di src/cinematic/pribadi/index.tsx — PRIVATE_SCENES, bukan registry.tsx; otomatis terhapus bersih saat \`clean\`), musik & SFX dipilih otomatis sesuai isi,`,
      "untuk benda yang rumit cari dulu model CC0/CC BY (npm run ainemo -- asset-search / asset), hook detik 0 harus tajam, ikuti STYLE.md studio proyek dan checklist sinematik.md,",
      `pastikan npx tsc --noEmit bersih, jalankan \`npm run ainemo -- validate ${sudahPindah ? slug : "<slug baru>"}\` lalu \`npm run ainemo -- storyboard ${sudahPindah ? slug : "<slug baru>"}\` sampai bersih (0 masalah & 0 kedip) dan BERHENTI di situ (jangan render penuh sendiri; pemilik/Auto-Pilot akan melanjutkan dari kartu Storyboard).`,
      b.notes ? `Catatan pemilik (wajib diikuti selama tidak mengubah narasi): «${String(b.notes)}».` : "",
      "Awali ringkasan dengan judul, kategori, gaya bahasa final, dan daftar typo Whisper yang dirapikan (bila ada).",
      "Akhiri ringkasan dengan pemberitahuan bahwa storyboard siap ditinjau di kartu Storyboard (Langkah 3) dan menunggu klik tombol 'Setujui storyboard & render'.",
    ].join(" ");
  }
  if (task === "video")
    return [
      b.renamedFrom ? `Catatan: proyek ini baru dipindah dari folder projects/${String(b.renamedFrom)} ke ${p.dir} (nama diambil dari judul); pakai slug ${slug} dan path baru mulai sekarang. Narasi berasal dari suara pemilik (alur "Sudah punya MP3"), jangan ubah naskahnya.` : "",
      `Pakai skill ainemo dan lanjutkan proyek ${slug}: audio/voice.mp3 sudah diunggah pemilik.`,
      existsSync(p.captions) ? "Transkripsi sudah ada (periksa kecocokannya)." : `Jalankan \`npm run ainemo -- transcribe ${slug}\` dulu.`,
      "Lalu susun storyboard sinematik dari timing kata yang sebenarnya, bangun adegan 3D realistis di engine/src/cinematic",
      `(adegan baru di src/cinematic/pribadi/${slug}.tsx dan daftarkan di src/cinematic/pribadi/index.tsx — PRIVATE_SCENES, bukan registry.tsx), musik & SFX dipilih otomatis sesuai isi,`,
      "untuk benda yang rumit cari dulu model CC0/CC BY (npm run ainemo -- asset-search / asset), hook detik 0 harus tajam, seri Membedah ditutup exploded view,",
      "ikuti aturan no. 12 CLAUDE.md (pembuka di dunia nyata topik dengan benda & aksi yang disebut naskah; X-ray/bongkar/peta HANYA saat narasi masuk ke dalam tubuh/mesin/peta), minimal 2 match-cut, akhir narasi tuntas (loop visual opsional, narasi tidak menggantung), dan foley benda nyata (lihat checklist sinematik.md),",
      `periksa still per adegan dengan Read dan perbaiki sampai lolos cek layar penuh dan tampak nyata, pastikan npx tsc --noEmit bersih, lalu jalankan \`npm run ainemo -- storyboard ${slug}\` sampai bersih dan BERHENTI di situ (jangan render penuh sendiri; pemilik akan meninjau storyboard 3 gambar/adegan di Langkah 3 lalu menekan tombol 'Setujui storyboard & render').`,
      "Akhiri ringkasan dengan pemberitahuan bahwa storyboard siap ditinjau di kartu Storyboard (Langkah 3) dan menunggu klik tombol 'Setujui storyboard & render'.",
    ].join(" ");
  if (task === "paket")
    return [
      `Proyek ainemo ${slug}: video sudah final. Buat paket unggah untuk YouTube Shorts, TikTok, Reels Instagram, dan Reels Facebook.`,
      `Tulis ${join(p.dir, "paket.json")} sesuai format di engine/scripts/lib/paket.ts, dalam bahasa Indonesia yang natural:`,
      "cover (series mis. \"Membedah\" bila seri itu, title ≤ 4 kata yang memancing rasa penasaran, accent = 1 kata kunci di title, kicker ≤ 5 kata,",
      "at = detik frame video yang paling menarik dan subjeknya jelas — cek dulu dengan ffmpeg + Read),",
      "youtube (title ≤ 70 karakter berisi kata kunci pencarian + #Shorts, description 2–4 kalimat + ajakan berlangganan, 3–6 hashtag),",
      "tiktok (caption pendek berupa hook/pertanyaan, 4–6 hashtag campuran luas & niche), instagram (caption 2–3 kalimat + ajakan simpan/bagikan, maks 5 hashtag),",
      "facebook (caption 2–3 kalimat + pertanyaan untuk komentar, 3–5 hashtag). Fakta hanya dari naskah & sumbernya.",
      `Lalu jalankan \`npm run ainemo -- paket ${slug}\` dari folder engine, periksa cover.jpg dengan Read, perbaiki bila teks menutupi subjek.`,
    ].join(" ");
  return [
    `Proyek ainemo: ${slug} (folder ${p.dir}). Pesan pemilik channel dari studio:`,
    `«${String(b.message ?? "").trim()}»`,
    `Kerjakan permintaan itu. Bila naskah berubah jalankan lagi perintah naskah; bila visual/adegan/audio berubah, pastikan npx tsc --noEmit bersih, periksa still lalu jalankan \`npm run ainemo -- storyboard ${slug}\` sampai bersih dan BERHENTI agar pemilik meninjau storyboard terbaru lalu menekan 'Setujui storyboard & render' di Langkah 3 (jangan render penuh sendiri; kecuali pemilik khusus meminta menerbitkan kandidat QA tanpa perubahan adegan lewat \`terbitkan ${slug} --catatan "..."\`).`,
    "Akhiri ringkasan dengan penjelasan singkat perubahan yang dibuat dan langkah berikutnya untuk pemilik.",
  ].join("\n");
};

const startClaude = (task: string, slug: string, b: Record<string, unknown>, forced?: Engine): Job => {
  const eng = forced ?? pickEngine();
  if (!eng) throw new Error(noEngineMsg());
  const name = AI_NAME[eng];
  const st = claudeState(slug);
  const prev = task === "lanjut" ? pendingOf(slug) : null;
  if (task === "lanjut" && !prev) throw new Error("tidak ada pekerjaan yang terhenti di proyek ini");
  const baseTask = prev ? prev.task : task;
  const baseB = prev ? prev.b : b;
  const prompt = prev ? lanjutPrompt(slug, prev) : claudePrompt(task, slug, b);
  let bin: string;
  let args: string[];
  if (eng === "claude") {
    bin = CLAUDE_BIN!;
    args = ["-p", "--output-format", "stream-json", "--verbose", "--settings", JSON.stringify({ outputStyle: "default" }), "--allowedTools", ...CLAUDE_TOOLS, "--append-system-prompt", CLAUDE_SYSTEM + aturanStudio(slug)];
    if (st.sessionId) args.push("--resume", st.sessionId);
  } else {
    bin = AGY_BIN!;
    // tanpa --dangerously-skip-permissions: izin diatur lewat settings.json (ensureAgyPermissions)
    args = ["-p", `${AGY_SYSTEM}${aturanStudio(slug)}\n\n[Tugas]\n${prompt}`, "--output-format", "stream-json"];
    if (st.agyConversation) args.push("--conversation", st.agyConversation);
  }
  // variabel sesi Claude lain (mis. bila studio dijalankan dari dalam Claude Code) jangan ikut diwariskan
  const env: NodeJS.ProcessEnv = { FORCE_COLOR: "0" };
  for (const [k, v] of Object.entries(process.env)) if (!/^CLAUDE/.test(k) || k === "CLAUDE_CONFIG_DIR") env[k] = v;
  // API KEY pribadi (ainemo.store / Anthropic): Claude Code memakai key & model pilihan pembeli dari awal sampai selesai
  const viaApi = eng === "claude" && aiConf().mode === "api";
  if (viaApi) {
    for (const k of Object.keys(env)) if (/^ANTHROPIC_/.test(k)) delete env[k];
    Object.assign(env, envApiPribadi(baseTask) ?? {});
  }
  const j: Job = { id: ++jobSeq, cmd: `claude:${task}`, slug, args: [], startedAt: Date.now(), endedAt: null, code: null, proc: null, tail: [], engine: eng, baseTask };
  job = j;
  // penanda tugas untuk batas 5 putaran storyboard (pemilik 2026-12-22): tugas baru dari pemilik = hitungan mulai lagi
  env.AINEMO_TUGAS = `${j.startedAt}-${j.id}`;
  let quotaMsg: string | null = null;
  let jaminanMsg: string | null = null;
  // alur "Sudah punya MP3": AI memindah folder proyek (ainemo pindah-suara) di tengah tugas → ikuti slug baru
  const ikutPindah = () => {
    if (existsSync(proj(slug).dir)) return;
    const to = slugTerkini(slug);
    if (to === slug) return;
    MOVED.set(slug, to);
    slug = to;
    j.slug = to;
  };
  const act = (line: string) => {
    ikutPindah();
    if (viaApi && !jaminanMsg) jaminanMsg = pesanJaminan(line);
    if (eng === "claude" && !quotaMsg && QUOTA_RE.test(line) && /resets|limit/i.test(line)) quotaMsg = line.replace(/^\S+\s/, "").trim();
    j.tail.push(line);
    if (j.tail.length > 400) j.tail.splice(0, j.tail.length - 400);
    try {
      mkdirSync(proj(slug).build, { recursive: true });
      appendFileSync(activityPath(slug), `${line}\n`, "utf8");
    } catch {
      /* abaikan */
    }
  };
  const stamp = () => new Date().toLocaleTimeString("id-ID", { hour12: false });
  act(`\n▶ [${stamp()}] ${name} ${TASK_LABEL[task] ?? task}`);
  if (eng === "agy") ensureAgyPermissions(act);
  // model & tingkat berpikir pilihan pemilik (hanya bila CLI mendukung opsinya)
  {
    const c = aiConf();
    const cap = cliCaps(eng);
    const mdl = !viaApi ? c.models[eng] : c.api.penyedia === "anthropic" ? c.models.claude : "";
    const eff = viaApi ? "" : c.efforts[eng];
    if (mdl && cap.model) args.push(cap.model, mdl);
    if (eff && cap.effort) args.push(cap.effort, eff);
    if (viaApi)
      act(`  ↳ API KEY pribadi · ${c.api.penyedia === "ainemo" ? `ainemo.store · model ${modelApiUntuk(baseTask) || c.api.modelAnimasi}` : "Anthropic resmi"}`);
    else
      act(`  ↳ model: ${mdl || "bawaan CLI"}${eff ? ` · tingkat berpikir ${eff}` : ""}${mdl && !cap.model ? " (CLI ini tidak punya --model; memakai model bawaan)" : ""}${eff && !cap.effort ? " (CLI ini tidak punya opsi tingkat berpikir)" : ""}`);
  }
  // pemakaian kredit per tugas (API KEY pribadi ainemo.store): saldo dicatat sebelum & sesudah tugas
  const kreditAwal: Promise<number | null> = viaApi && pakaiKreditAinemo() ? bacaSaldoAinemo().then((s) => s.terpakaiKredit).catch(() => null) : Promise.resolve(null);
  const child = spawn(bin, args, { cwd: ROOT, env, shell: /\.cmd$/i.test(bin) });
  j.proc = child;
  const run: ClaudeRun = { at: new Date().toISOString(), task, ask: task === "ask" ? String(b.message ?? "") : null, ok: null, result: null, sec: null, engine: eng };
  st.runs.push(run);
  st.runs = st.runs.slice(-30);
  saveClaude(slug, st);
  const short = (x: string, n = 160) => (x.length > n ? `${x.slice(0, n)}…` : x);
  const relPath = (x: string) => x.replace(ROOT, "").replace(ROOT_FWD, "").replace(/^[\\/]/, "");
  const toolLine = (name: string, input: Record<string, unknown>) => {
    if (name === "Bash") return `  ↳ menjalankan: ${short(String(input.description ?? input.command ?? ""))}`;
    if (name === "Write" || name === "Edit") return `  ↳ ${name === "Write" ? "menulis" : "mengubah"} ${relPath(String(input.file_path ?? ""))}`;
    if (name === "Read") return `  ↳ membaca ${basename(String(input.file_path ?? ""))}`;
    if (name === "WebSearch") return `  ↳ riset: ${short(String(input.query ?? ""))}`;
    if (name === "WebFetch") return `  ↳ membuka sumber: ${short(String(input.url ?? ""), 90)}`;
    if (name === "Skill") return `  ↳ memakai skill ${String(input.skill ?? input.command ?? "")}`;
    if (name === "TodoWrite") return null;
    return `  ↳ ${name}`;
  };
  // nama parameter alat Antigravity tidak seragam (CommandLine, AbsolutePath, TargetFile, Url, Query…): cari menurut pola
  const param = (p: Record<string, unknown>, re: RegExp) => {
    for (const [k, v] of Object.entries(p)) if (re.test(k) && typeof v === "string") return v;
    return "";
  };
  const agyToolLine = (name: string, p: Record<string, unknown>) => {
    const n = name.toLowerCase();
    if (/command|shell|terminal/.test(n)) return `  ↳ menjalankan: ${short(param(p, /command/i) || JSON.stringify(p))}`;
    if (/write|edit|replace|create_file/.test(n)) return `  ↳ ${/write|create/.test(n) ? "menulis" : "mengubah"} ${relPath(param(p, /path|file/i))}`;
    if (/read_file|view_file|view/.test(n)) return `  ↳ membaca ${basename(param(p, /path|file/i))}`;
    if (/search_web|web_search/.test(n)) return `  ↳ riset: ${short(param(p, /query/i))}`;
    if (/url/.test(n)) return `  ↳ membuka sumber: ${short(param(p, /url/i), 90)}`;
    if (/task|todo|plan/.test(n)) return null;
    return `  ↳ ${name}`;
  };
  let buf = "";
  let sessionId: string | null = null;
  const texts = new Map<number, string>();
  const flushText = (idx?: number) => {
    for (const k of idx === undefined ? [...texts.keys()] : [idx]) {
      const t = texts.get(k);
      if (t?.trim()) for (const x of t.trim().split(/\n+/)) act(`🤖 ${x}`);
      texts.delete(k);
    }
  };
  const onClaude = (m: Record<string, unknown>) => {
    if (typeof m.session_id === "string") sessionId = m.session_id;
    // bukti model yang sungguh dipakai (nama lengkap dari Claude Code, mis. claude-opus-5-6)
    if (m.type === "system" && m.subtype === "init" && typeof m.model === "string") {
      act(`  ↳ model yang menjawab: ${m.model}`);
      if (!viaApi && aiConf().modelNyata !== m.model) saveAiConf({ modelNyata: m.model });
    }
    if (m.type === "assistant") {
      const content = ((m.message as { content?: unknown[] } | undefined)?.content ?? []) as { type: string; text?: string; name?: string; input?: Record<string, unknown> }[];
      for (const part of content) {
        if (part.type === "text" && part.text?.trim()) for (const t of part.text.trim().split(/\n+/)) act(`🤖 ${t}`);
        if (part.type === "tool_use") {
          const tl = toolLine(part.name ?? "", part.input ?? {});
          if (tl) act(tl);
        }
      }
    }
    if (m.type === "result") {
      run.ok = m.subtype === "success" && !m.is_error;
      run.result = typeof m.result === "string" ? m.result : null;
      if (run.result && !quotaMsg && QUOTA_RE.test(run.result)) quotaMsg = run.result.trim();
      if (viaApi && run.result && !jaminanMsg) jaminanMsg = pesanJaminan(run.result);
    }
  };
  // Antigravity stream-json: {"event":"init"|"step_update"|"result", "conversation_id"?, "<event>": {...}} (isi juga bisa datar)
  const onAgy = (m: Record<string, unknown>) => {
    const ev = String(m.event ?? "");
    const s = (m[ev] && typeof m[ev] === "object" ? m[ev] : m) as Record<string, unknown>;
    const conv = m.conversation_id ?? s.conversation_id;
    if (typeof conv === "string") sessionId = conv;
    if (ev === "step_update") {
      const idx = Number(s.step_index ?? -1);
      const type = String(s.step_type ?? "");
      if (type === "agent_response") {
        const d = typeof s.text_delta === "string" ? s.text_delta : "";
        const cur = texts.get(idx) ?? "";
        if (s.state === "DONE") {
          // DONE bisa membawa teks lengkap: jangan digandakan
          texts.set(idx, d && d.startsWith(cur) ? d : cur + (cur && d.length >= cur.length ? "" : d));
          flushText(idx);
        } else if (d) texts.set(idx, cur + d);
      }
      if (type === "tool" && s.state === "DONE") {
        const ti = (s.tool_info ?? {}) as { name?: string; parameters?: Record<string, unknown>; error?: { message?: string } | string };
        const tname = String(ti.name ?? s.tool_name ?? "alat");
        const tl = agyToolLine(tname, ti.parameters ?? {});
        if (tl) act(tl);
        if (ti.error) act(`  ⚠ ${tname}: ${short(typeof ti.error === "string" ? ti.error : String(ti.error.message ?? JSON.stringify(ti.error)), 240)}`);
      }
    }
    if (ev === "result") {
      flushText();
      run.ok = s.status === "SUCCESS";
      const err = s.error as { message?: string } | string | undefined;
      const errMsg = err ? (typeof err === "string" ? err : String(err.message ?? JSON.stringify(err))) : null;
      run.result = typeof s.response === "string" && s.response.trim() ? s.response : errMsg;
      if (!run.ok) act(`⚠ Antigravity berhenti: ${String(s.status ?? "?")}${errMsg ? ` · ${errMsg}` : ""}`);
    }
  };
  child.stdout.on("data", (c: Buffer) => {
    buf += c.toString("utf8");
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() ?? "";
    for (const l of lines) {
      if (!l.trim()) continue;
      let m: Record<string, unknown>;
      try {
        m = JSON.parse(l) as Record<string, unknown>;
      } catch {
        act(l);
        continue;
      }
      if (eng === "claude") onClaude(m);
      else onAgy(m);
    }
  });
  child.stderr.on("data", (c: Buffer) => {
    for (const l of c.toString("utf8").split(/\r?\n/)) if (l.trim()) act(`⚠ ${l}`);
  });
  child.on("error", (e) => act(`✖ ${name} gagal dijalankan: ${e.message}`));
  if (eng === "claude") child.stdin.end(prompt);
  else child.stdin.end();
  child.on("close", (code) => {
    ikutPindah();
    flushText();
    if (run.ok === null) run.ok = code === 0;
    if (jaminanMsg) {
      run.ok = false;
      run.result = jaminanMsg;
      act(`✖ ${jaminanMsg}`);
    }
    if (quotaMsg) {
      run.ok = false;
      const until = quotaResetAt(quotaMsg);
      saveAiConf({ claudeQuotaUntil: until.toISOString(), claudeQuotaMsg: quotaMsg });
      run.result = `Kuota Claude habis (pulih ${until.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}). ${quotaMsg}`;
    }
    j.code = run.ok ? 0 : (code ?? 1) || 1;
    j.endedAt = Date.now();
    j.proc = null;
    run.sec = Math.round((j.endedAt - j.startedAt) / 1000);
    // pencatat waktu (pemilik 2026-12-19): lama tugas AI per studio → perkiraan di studio
    {
      const md0 = existsSync(proj(slug).script) ? readFileSync(proj(slug).script, "utf8") : null;
      const jenisTugas = task === "naskah" ? "naskah" : task === "video" || task === "lanjut" ? "animasi" : task === "ask" ? "revisi" : task;
      catatWaktu({ jenis: "ai", studio: studioDariNaskah(md0), slug, tugas: jenisTugas, mesin: eng, tahap: { ai: run.sec }, total: run.sec, ok: !!run.ok });
    }
    const now = claudeState(slug);
    if (eng === "claude") now.sessionId = sessionId ?? now.sessionId;
    else now.agyConversation = sessionId ?? now.agyConversation ?? null;
    now.runs[now.runs.length - 1] = run;
    if (run.ok) now.pending = null;
    else if (RESUMABLE.includes(baseTask))
      now.pending = {
        task: baseTask,
        b: baseB,
        reason: quotaMsg ? "limit" : j.stopped ? "berhenti" : "gagal",
        at: new Date().toISOString(),
        engine: eng,
        quotaUntil: quotaMsg ? quotaResetAt(quotaMsg).toISOString() : null,
        account: quotaMsg && eng === "claude" ? claudeAccount() : null,
        auto: prev?.auto ?? 0,
      };
    saveClaude(slug, now);
    act(`■ [${stamp()}] ${name} ${run.ok ? "selesai" : "gagal"} · ${Math.floor(run.sec / 60)} mnt ${run.sec % 60} dtk`);
    void kreditAwal.then(async (awal) => {
      if (awal === null) return;
      try {
        const s = await bacaSaldoAinemo();
        const pakai = Math.max(0, s.terpakaiKredit - awal);
        const ck = kreditProyek(slug);
        ck.total += pakai;
        ck.tugas.push({ at: new Date().toISOString(), task: baseTask, kredit: pakai });
        ck.tugas = ck.tugas.slice(-100);
        mkdirSync(proj(slug).build, { recursive: true });
        writeFileSync(kreditFile(slug), JSON.stringify(ck, null, 2), "utf8");
        act(`💰 Tugas ini memakai ±${pakai.toLocaleString("id-ID")} kredit · total proyek ±${ck.total.toLocaleString("id-ID")} kredit · sisa ${s.sisaKredit.toLocaleString("id-ID")} kredit`);
      } catch {
        /* saldo tidak terbaca: abaikan (tidak memengaruhi video) */
      }
    });
    // alur "Sudah punya MP3": naskah dari suara selesai → beri nama folder dari judul → langsung animasi & render
    if (baseTask === "audio" && run.ok && !quotaMsg) {
      try {
        const to = finishAudio(slug);
        act(`✔ Folder proyek diberi nama: projects/${to}`);
        startClaude("video", to, { renamedFrom: slug });
      } catch (e) {
        act(`✖ Gagal melanjutkan otomatis: ${(e as Error).message}`);
      }
    }
    // AUTO-REPAIR KEDIP OTOMATIS (pemilik 2026-12-20): bila AI baru selesai memperbaiki kandidat ditahan QA dan storyboard
    // terbaru bersih (0 QA, 0 layar kosong, 0 kedip) serta video belum diterbitkan manual, studio otomatis merender ulang!
    let lanjutRenderAuto = false;
    if (baseB.autoPerbaikiKedip === true && run.ok && !quotaMsg && !sudahTerbit(slug)) {
      const sb = bacaStoryboard(slug);
      const jpg = join(proj(slug).build, "storyboard.jpg");
      if (sb?.ok && existsSync(jpg)) {
        act(`✔ [QA Otomatis] Perbaikan selesai & storyboard bersih (0 kedip) — otomatis menjalankan render ulang kandidat…`);
        const ex = Array.isArray(baseB.extraRender) ? (baseB.extraRender as string[]) : [];
        mulaiSetujuiDanRender(slug, ex);
        lanjutRenderAuto = true;
      } else {
        act(`⚠ [QA Otomatis] Storyboard hasil perbaikan belum bersih — silakan periksa di kartu Storyboard Langkah 3.`);
      }
    }
    // AUTO-PILOT LANGKAH 3 (pemilik 2026-12-20): bila sakelar Auto-Pilot aktif dan AI selesai membangun/merevisi adegan
    // dengan storyboard 100 % bersih (0 masalah, 0 QA, 0 kedip) yang belum disetujui, langsung setujui & render penuh sampai terbit!
    if (!lanjutRenderAuto && aiConf().autoPilot && run.ok && !quotaMsg && ["video", "lanjut", "ask"].includes(baseTask) && existsSync(proj(slug).voice)) {
      const sb = bacaStoryboard(slug);
      const jpg = join(proj(slug).build, "storyboard.jpg");
      const cocok = !!sb && sb.ok && existsSync(jpg) && cocokStoryboard(slug, sb.garam, sb.hash);
      const sudahSetuju = !!sb && storyboardSudahDisetujui(slug, sb.garam);
      const perluRender = baseTask === "ask" ? cocok && (!sudahSetuju || bunyiBerubah(slug, sb!.garam)) : cocok && !sudahTerbit(slug);
      if (perluRender) {
        act(`⚡ [Auto-Pilot] Storyboard 100% bersih (0 masalah, 0 kedip) — otomatis menyetujui & melanjutkan render penuh ke Langkah 4…`);
        mulaiSetujuiDanRender(slug);
        lanjutRenderAuto = true;
      } else if (sb && !sb.ok && sb.batas) act(`⛔ Studio berhenti: 5 putaran storyboard sudah dipakai dan masih ada sisa (${sb.masalah.slice(0, 3).join(" · ")}). Lihat kartu Storyboard di Langkah 3, lalu pilih "Tetap render" atau tulis revisi.`);
    }
    // cadangan otomatis: kuota Claude habis → tugas yang sama langsung dikerjakan Antigravity
    if (quotaMsg && !forced && aiConf().mode === "auto" && AGY_BIN) {
      act(`↻ Kuota Claude habis: sisa tugas ini dilanjutkan otomatis oleh Antigravity.`);
      try {
        startClaude("lanjut", slug, {}, "agy");
      } catch (e) {
        act(`✖ Gagal mengalihkan ke Antigravity: ${(e as Error).message}`);
      }
    }
    // lanjutkan item berikutnya di Antrean Otomatis (bila tidak sedang ada tugas lanjutan yang menyala)
    jadwalkanAntrean();
  });
  return j;
};

const uniqueSlug = (title: string) => {
  const base =
    title
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48)
      .replace(/-+$/, "") || "video";
  let slug = base;
  for (let i = 2; existsSync(proj(slug).dir) || listOutput().some((o) => o.slug === slug); i++) slug = `${base}-${i}`;
  return slug;
};

/** proyek yang dipindah (alur MP3): slug lama → slug baru, agar halaman yang masih terbuka ikut pindah */
const MOVED = new Map<string, string>();
/**
 * Panggilan AI ringan 1× cepat (±2–5 dtk, berlaku di ketiga mesin AI: API KEY pribadi / Claude / Antigravity)
 * untuk merumuskan judul video pendek dari transkrip Whisper SEBELUM folder final dibuat & sebelum AI animasi mulai
 * (Pilihan A pemilik 2026-12-21 — menghilangkan 100% error EPERM `pindah-suara` di Windows).
 */
const jalankanCliRingan = (bin: string, args: string[], env: NodeJS.ProcessEnv, timeoutMs = 25000): Promise<string> =>
  new Promise((ok) => {
    let out = "";
    const ch = spawn(bin, args, { cwd: ROOT, env, shell: /\.cmd$/i.test(bin), stdio: ["ignore", "pipe", "ignore"] });
    const tm = setTimeout(() => {
      try {
        process.platform === "win32" ? spawnSync("taskkill", ["/pid", String(ch.pid), "/T", "/F"]) : ch.kill("SIGTERM");
      } catch {
        /* abaikan */
      }
      ok(out);
    }, timeoutMs);
    ch.stdout?.on("data", (d: Buffer) => {
      out += d.toString("utf8");
    });
    ch.on("close", () => {
      clearTimeout(tm);
      ok(out);
    });
    ch.on("error", () => {
      clearTimeout(tm);
      ok("");
    });
  });

const ekstrakTeksStreamJson = (raw: string) => {
  const parts: string[] = [];
  for (const l of raw.split("\n")) {
    const t = l.trim();
    if (!t.startsWith("{")) continue;
    try {
      const ev = JSON.parse(t) as { type?: string; result?: string; text?: string; message?: { content?: { type?: string; text?: string }[] } };
      if (typeof ev.result === "string" && ev.result.trim()) parts.push(ev.result);
      else if (typeof ev.text === "string" && ev.text.trim()) parts.push(ev.text);
      else if (Array.isArray(ev.message?.content)) {
        for (const c of ev.message.content) if (c.type === "text" && c.text) parts.push(c.text);
      }
    } catch {
      /* abaikan baris bukan JSON */
    }
  }
  return parts.length ? parts[parts.length - 1] : raw;
};

const rumuskanJudulDariTranskrip = async (narasi: string, style: StudioId, namaFile: string, log: (l: string) => void): Promise<string> => {
  const cadangan = judulCadanganDariNarasi(narasi, namaFile);
  if (!narasi.trim()) return cadangan;
  const eng = pickEngine();
  if (!eng) return cadangan;
  const prompt = [
    `Buat SATU judul video pendek bahasa Indonesia (4–8 kata, menarik, langsung merangkum topik utama) untuk Studio ${STUDIOS[style].nama} dari transkrip suara berikut.`,
    `Aturan keras: balas HANYA 1 baris teks judulnya saja tanpa tanda kutip, tanpa pagar (#), tanpa emoji, tanpa kata "Judul:", dan tanpa penjelasan tambahan.`,
    `Transkrip:\n${narasi.slice(0, 1400)}`,
  ].join("\n");
  try {
    let raw = "";
    if (eng === "claude" && aiConf().mode === "api") {
      const a = aiConf().api;
      const key = apiKeyPribadi(a.penyedia);
      if (key) {
        const endpoint = a.penyedia === "ainemo" ? `${AINEMO_BASE}/v1/messages` : "https://api.anthropic.com/v1/messages";
        const model = a.penyedia === "ainemo" ? modelApiUntuk("naskah") || a.modelNaskah || a.modelAnimasi : "claude-haiku-5-5";
        const r = await fetch(endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": key,
            Authorization: `Bearer ${key}`,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({ model, max_tokens: 64, messages: [{ role: "user", content: prompt }] }),
          signal: AbortSignal.timeout(20000),
        }).catch(() => null);
        if (r?.ok) {
          const j = (await r.json().catch(() => null)) as { content?: { text?: string }[]; choices?: { message?: { content?: string } }[] } | null;
          raw = j?.content?.map((c) => c.text ?? "").join(" ") || j?.choices?.[0]?.message?.content || "";
        }
      }
    } else if (eng === "claude" && CLAUDE_BIN) {
      const env: NodeJS.ProcessEnv = { FORCE_COLOR: "0" };
      for (const [k, v] of Object.entries(process.env)) if (!/^CLAUDE/.test(k) || k === "CLAUDE_CONFIG_DIR") env[k] = v;
      const mdl = aiConf().models.claude;
      raw = await jalankanCliRingan(CLAUDE_BIN, ["-p", prompt, "--output-format", "text", ...(mdl && cliCaps("claude").model ? ["--model", mdl] : [])], env, 25000);
    } else if (eng === "agy" && AGY_BIN) {
      const env: NodeJS.ProcessEnv = { ...process.env, FORCE_COLOR: "0" };
      const out = await jalankanCliRingan(AGY_BIN, ["-p", prompt, "--output-format", "stream-json"], env, 25000);
      raw = ekstrakTeksStreamJson(out);
    }
    const bersih = bersihkanJudulAi(raw);
    const mencurigakan = /\b(error|unauthorized|quota|rate limit|forbidden|invalid|tidak dapat|maaf)\b/i.test(bersih);
    if (bersih.length >= 4 && !mencurigakan) return bersih;
  } catch (e) {
    log(`  ℹ judul AI ringan melewati batas waktu (${(e as Error).message}) — memakai judul otomatis dari transkrip`);
  }
  return cadangan;
};

/** alur "Sudah punya MP3" (pemilik 2026-12-16; dirombak 2026-12-21 Pilihan A):
 *  transkripsi Whisper → 1× AI ringan rumuskan judul → langsung buat folder proyek final (0× pindah-suara oleh AI, 0× EPERM) → AI animasi & storyboard. */
const mulaiDariSuara = (slug: string) => {
  const p = proj(slug);
  const md = existsSync(p.script) ? readFileSync(p.script, "utf8") : "";
  const style = studioDariNaskah(md);
  const nf = join(p.dir, "catatan-pemilik.txt");
  const notes = existsSync(nf) ? readFileSync(nf, "utf8").trim().slice(0, 600) : "";
  const asalFile = existsSync(join(p.build, "asal-audio.txt")) ? readFileSync(join(p.build, "asal-audio.txt"), "utf8").trim() : "";
  return startJob("transcribe", slug, ["--narasi-dari-suara"], "scripts/ainemo.ts", (code) => {
    const logKe = (targetSlug: string, l: string) => {
      try {
        mkdirSync(proj(targetSlug).build, { recursive: true });
        appendFileSync(activityPath(targetSlug), `${l}\n`, "utf8");
      } catch {
        /* abaikan */
      }
    };
    if (code !== 0) return logKe(slug, "✖ Transkripsi gagal — lihat pesan di atas, lalu tekan Ulangi transkripsi di Langkah 2.");
    // kunci `job` selama langkah cepat perumusan judul & pemindahan folder agar antrean multi-MP3 tidak menyalip!
    const jJudul: Job = { id: ++jobSeq, cmd: "judul-suara", slug, args: [], startedAt: Date.now(), endedAt: null, code: null, proc: null, tail: ["• Merumuskan judul & folder proyek dari isi suara…"] };
    job = jJudul;
    void (async () => {
      let aktifSlug = slug;
      try {
        const curMd = existsSync(proj(slug).script) ? readFileSync(proj(slug).script, "utf8") : "";
        const narasi = (/^##\s*Narasi\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(curMd)?.[1] ?? "").trim();
        if (slug.startsWith("suara-")) {
          logKe(slug, "• Merumuskan judul & menyiapkan folder proyek final dari isi suara…");
          const judul = await rumuskanJudulDariTranskrip(narasi, style, asalFile, (l) => logKe(slug, l));
          const mdBaru = /^#\s+.+$/m.test(curMd) ? curMd.replace(/^#\s+.+$/m, `# ${judul}`) : `# ${judul}\n\n${curMd}`;
          writeFileSync(proj(slug).script, mdBaru, "utf8");
          writeFileSync(join(proj(slug).build, "judul.json"), JSON.stringify({ title: judul }, null, 2), "utf8");
          aktifSlug = finishAudio(slug);
          jJudul.slug = aktifSlug;
          logKe(aktifSlug, `✔ Judul otomatis: «${judul}» → folder proyek projects/${aktifSlug} (0× pindah-suara, bebas EPERM)`);
        }
        jJudul.code = 0;
        jJudul.endedAt = Date.now();
        startClaude("video", aktifSlug, { dariSuara: true, sudahPindah: !aktifSlug.startsWith("suara-"), style, notes });
      } catch (e) {
        jJudul.code = 1;
        jJudul.endedAt = Date.now();
        logKe(aktifSlug, `✖ Gagal memulai animasi & storyboard otomatis: ${(e as Error).message} — tekan Mulai animasi & storyboard di Langkah 3.`);
        jadwalkanAntrean();
      }
    })();
  });
};
const finishAudio = (slug: string) => {
  const to = pindahProyekSuara(slug);
  MOVED.set(slug, to);
  return to;
};
const DUR_BUCKET = (sec: number) => [...VIDEO.durations].reduce((a, d) => (Math.abs(d - sec) < Math.abs(a - sec) ? d : a), 80);

// ---------------------------------------------------------------- SSE: log aktivitas + status job
const activityPath = (slug: string) => join(proj(slug).build, "activity.log");
const sse = (req: IncomingMessage, res: ServerResponse, slug: string | null) => {
  res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive" });
  const emit = (ev: string, data: unknown) => res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`);
  let offset = 0;
  let lastJob = "";
  let lastStamp = "";
  let lastQueue = "";
  if (slug) {
    const f = activityPath(slug);
    if (existsSync(f)) {
      // kirim ±300 baris terakhir sebagai riwayat
      const txt = readFileSync(f, "utf8");
      offset = Buffer.byteLength(txt, "utf8");
      emit("log", { text: txt.split("\n").slice(-300).join("\n"), history: true, mtime: statSync(f).mtimeMs });
    }
  }
  const tick = () => {
    if (slug) {
      const f = activityPath(slug);
      if (existsSync(f)) {
        const size = statSync(f).size;
        if (size < offset) offset = 0;
        if (size > offset) {
          const fd = readFileSync(f);
          emit("log", { text: fd.subarray(offset, size).toString("utf8") });
          offset = size;
        }
      }
      const s = existsSync(proj(slug).dir) && !existsSync(join(proj(slug).dir, TANDA_PINDAH)) ? stateStamp(slug) : `moved:${MOVED.get(slug) ?? slugTerkini(slug)}`;
      if (s !== lastStamp) {
        if (lastStamp) emit("changed", { slug });
        lastStamp = s;
      }
    }
    const pj = JSON.stringify(publicJob());
    if (pj !== lastJob) {
      lastJob = pj;
      emit("job", publicJob());
    }
    const pqObj = { items: publicAntrean(), jeda: antreanJeda() };
    const pq = JSON.stringify(pqObj);
    if (pq !== lastQueue) {
      lastQueue = pq;
      emit("antrean", pqObj);
    }
  };
  tick();
  const iv = setInterval(tick, 600);
  const ka = setInterval(() => res.write(": ping\n\n"), 15000);
  req.on("close", () => {
    clearInterval(iv);
    clearInterval(ka);
  });
};

// ---------------------------------------------------------------- unggah suara
const AUDIO_EXT = /\.(mp3|wav|m4a|aac|ogg|flac|webm)$/i;
const saveVoice = (req: IncomingMessage, slug: string, name: string) =>
  new Promise<string>((ok, no) => {
    const p = proj(slug);
    if (!AUDIO_EXT.test(name)) return no(new Error("format audio tidak didukung (mp3, wav, m4a, aac, ogg, flac)"));
    mkdirSync(p.audioDir, { recursive: true });
    const tmp = join(p.audioDir, `.upload${extname(name).toLowerCase()}`);
    const ws = createWriteStream(tmp);
    req.pipe(ws);
    ws.on("error", no);
    ws.on("finish", () => {
      try {
        if (/\.mp3$/i.test(name)) renameSync(tmp, p.voice);
        else {
          const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", tmp, "-codec:a", "libmp3lame", "-q:a", "2", p.voice], { encoding: "utf8" });
          rmSync(tmp, { force: true });
          if (r.status !== 0) return no(new Error(`konversi ke mp3 gagal: ${r.stderr.trim().slice(0, 300)}`));
        }
        ok(p.voice);
      } catch (e) {
        no(e as Error);
      }
    });
  });

// ---------------------------------------------------------------- mesin AI di Pengaturan awal: akun Claude / API key Anthropic / Antigravity
/** status ketiga pilihan mesin (cache 30 dtk karena cek akun Claude menjalankan `claude auth status`) */
let mesinCache: { at: number; v: MesinSetup } | null = null;
type MesinSetup = {
  pilihan: "akun" | "api" | "agy" | null;
  claude: { terpasang: boolean; akun: string | null };
  api: { tersimpan: boolean; akhir: string | null; penyedia: "ainemo" | "anthropic"; modelAnimasi: string; modelNaskah: string };
  agy: { terpasang: boolean; login: boolean };
  siap: boolean;
};
const mesinSetup = (fresh = false): MesinSetup => {
  if (mesinCache && !fresh && Date.now() - mesinCache.at < 30000) return mesinCache.v;
  if (fresh) redetectBins();
  const c0 = aiConf();
  const key = apiKeyPribadi(c0.api.penyedia);
  const akun = CLAUDE_BIN ? claudeAccount() : null;
  const mode = c0.mode;
  // `agy login --status`: keluar 0 bila sudah masuk (dokumentasi resmi Antigravity CLI)
  let agyLogin = false;
  if (AGY_BIN) {
    try {
      agyLogin = spawnSync(AGY_BIN, ["login", "--status"], { encoding: "utf8", shell: /\.cmd$/i.test(AGY_BIN), timeout: 20000, windowsHide: true }).status === 0;
    } catch {
      agyLogin = false;
    }
  }
  const pilihan: MesinSetup["pilihan"] = mode === "agy" ? "agy" : mode === "api" ? "api" : mode === "claude" || akun ? "akun" : AGY_BIN && !CLAUDE_BIN ? "agy" : null;
  const v: MesinSetup = {
    pilihan,
    claude: { terpasang: !!CLAUDE_BIN, akun },
    api: { tersimpan: !!key, akhir: key ? key.slice(-4) : null, penyedia: c0.api.penyedia, modelAnimasi: c0.api.modelAnimasi, modelNaskah: c0.api.modelNaskah },
    agy: { terpasang: !!AGY_BIN, login: agyLogin },
    // siap = minimal satu mesin bisa dipakai: Claude (login akun atau API key) atau Antigravity yang sudah login
    siap: (!!CLAUDE_BIN && (!!key || !!akun)) || (!!AGY_BIN && agyLogin),
  };
  mesinCache = { at: Date.now(), v };
  return v;
};
/** periksa API key ke server Anthropic (daftar model). null = sah; teks = alasan ditolak; "offline" = tidak bisa dicek */
const cekAnthropicKey = async (key: string): Promise<string | null> => {
  try {
    const r = await fetch("https://api.anthropic.com/v1/models?limit=1", {
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
      signal: AbortSignal.timeout(15000),
    });
    if (r.ok) return null;
    if (r.status === 401 || r.status === 403) return "API key ditolak Anthropic (salah, dicabut, atau tidak punya akses). Periksa lagi di console.anthropic.com.";
    return null; // galat lain (mis. 429/5xx) bukan berarti key salah
  } catch {
    return "offline";
  }
};

// ---------------------------------------------------------------- edisi, lisensi & pengaturan awal (onboarding)
/** versi alat sistem; null bila tidak ada */
const toolVersion = (bin: string, a: string[], re: RegExp) => {
  const r = spawnSync(bin, a, { encoding: "utf8", shell: /\.cmd$/i.test(bin), timeout: 15000 });
  if (r.status !== 0 && !r.stdout) return null;
  const m = re.exec(`${r.stdout ?? ""}\n${r.stderr ?? ""}`);
  return m ? m[1] : (r.stdout ?? "").trim().split(/\r?\n/)[0] || null;
};
let sysCache: { at: number; v: Record<string, unknown> } | null = null;
const systemCheck = (fresh = false) => {
  if (sysCache && !fresh && Date.now() - sysCache.at < 60000) return sysCache.v;
  const nodeV = process.versions.node;
  const [maj, min] = nodeV.split(".").map(Number);
  const v = {
    os: process.platform,
    node: { version: nodeV, ok: maj > 22 || (maj === 22 && min >= 18) },
    ffmpeg: toolVersion("ffmpeg", ["-version"], /ffmpeg version (\S+)/),
    ffprobe: toolVersion("ffprobe", ["-version"], /ffprobe version (\S+)/),
    git: process.platform === "win32" ? toolVersion("git", ["--version"], /git version (\S+)/) : "n/a",
    claude: CLAUDE_BIN ? toolVersion(CLAUDE_BIN, ["--version"], /^(\S+)/) ?? "terpasang" : null,
    agy: AGY_BIN ? toolVersion(AGY_BIN, ["--version"], /(\d+\.\d+\.\d+)/) ?? "terpasang" : null,
    gpu: toolVersion("nvidia-smi", ["--query-gpu=name", "--format=csv,noheader"], /^(.+)$/m),
    deps: existsSync(join(ENGINE, "node_modules", "remotion")),
  };
  sysCache = { at: Date.now(), v };
  return v;
};
const logoFile = () => {
  if (!existsSync(BRAND)) return null;
  const imgs = readdirSync(BRAND).filter((f) => /\.(png|webp)$/i.test(f));
  const pick = imgs.find((f) => f.toLowerCase() === "logo.png") ?? (imgs.length === 1 ? imgs[0] : null);
  return pick ? join(BRAND, pick) : null;
};
const setupState = () => {
  const ed = edition();
  const lic = licenseStatus();
  const cfg = readConfig();
  return {
    edition: ed.edition,
    product: ed.product,
    version: ed.version,
    vendor: ed.vendor,
    support: ed.support,
    license: lic.ok
      ? lic.required
        ? { required: true, ok: true, name: lic.data.name, email: lic.data.email, tier: lic.data.tier, exp: lic.data.exp ?? null, id: lic.data.id, studio: studioBerlisensi().map((x) => STUDIOS[x].nama) }
        : { required: false, ok: true }
      : { required: true, ok: false, error: lic.error },
    brand: { channelName: cfg.channelName, handle: cfg.handle, logo: !!logoFile() },
    sketchfab: !!sketchfabToken(),
    mesin: mesinSetup(),
    done: cfg.setupDone,
    root: ROOT,
  };
};
/** di edisi jual, API produksi terkunci sampai lisensi aktif */
const OPEN_API = /^\/api\/(meta|setup(\/.*)?|settings|job|events|preflight|restart)$/;

// ---------------------------------------------------------------- router
const route = async (req: IncomingMessage, res: ServerResponse) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  const path = decodeURIComponent(url.pathname);
  const method = req.method ?? "GET";
  const seg = path.split("/").filter(Boolean);

  // --- halaman statis
  if (method === "GET" && (path === "/" || /^\/(app\.js|style\.css|favicon\.svg)$/.test(path))) {
    return sendFile(req, res, join(UI_DIR, path === "/" ? "index.html" : path.slice(1)));
  }
  if (method === "GET" && /^\/previews\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/.test(path)) {
    const f = resolve(UI_DIR, "previews", basename(path));
    if (!f.startsWith(join(UI_DIR, "previews") + sep)) return fail(res, 400, "path tidak valid");
    return sendFile(req, res, f);
  }

  // logo channel (salinan dari brand/ yang disiapkan engine)
  if (method === "GET" && path === "/logo.png") {
    const pub = join(ENGINE, "public", "brand", "logo.png");
    const f = existsSync(pub) ? pub : logoFile();
    return f ? sendFile(req, res, f) : fail(res, 404, "logo belum ada");
  }

  // --- galeri uji Geografi (gambar/klip kini & acuan yang disetujui)
  if (method === "GET" && seg[0] === "galeri-media" && (seg[1] === "kini" || seg[1] === "disetujui") && seg[2]) {
    const dir = join(GALERI_DIR, seg[1]);
    const f = resolve(dir, seg[2]);
    if (!f.startsWith(dir + sep) || !/\.(png|mp4)$/.test(f) || !existsSync(f)) return fail(res, 404, "tidak ada");
    return sendFile(req, res, f);
  }
  // --- media proyek
  if (method === "GET" && seg[0] === "media" && seg[1]) {
    const slug = seg[1];
    if (seg[2] === "archive" && seg[3]) {
      const f = resolve(OUTPUT, seg[3]);
      if (!f.startsWith(OUTPUT + sep) || !/\.(mp4|srt)$/.test(f)) return fail(res, 400, "path tidak valid");
      return sendFile(req, res, f, url.searchParams.has("dl") ? basename(f) : undefined);
    }
    const p = proj(slug);
    if (seg[2] === "stills" && seg[3]) {
      const f = resolve(p.stills, seg[3]);
      if (!f.startsWith(p.stills + sep)) return fail(res, 400, "path tidak valid");
      return sendFile(req, res, f);
    }
    if (seg[2] === "voice") return sendFile(req, res, p.voice);
    if (seg[2] === "storyboard.jpg") return sendFile(req, res, join(p.build, "storyboard.jpg"));
    if (seg[2] === "paket" && seg[3]) {
      const dir = paketDir(slug);
      const f = resolve(dir, seg[3]);
      if (!f.startsWith(dir + sep)) return fail(res, 400, "path tidak valid");
      return sendFile(req, res, f, url.searchParams.has("dl") ? basename(f) : undefined);
    }
    if (seg[2] === "output.mp4") return sendFile(req, res, p.outMp4, url.searchParams.has("dl") ? `${slug}.mp4` : undefined);
    if (seg[2] === "kandidat.mp4") return sendFile(req, res, kandidatMp4(slug));
    if (seg[2] === "cek.mp4") return sendFile(req, res, join(p.build, "cek.mp4"));
    if (seg[2] === "output.srt") return sendFile(req, res, p.outSrt, `${slug}.srt`);
    if (seg[2] === "narasi.txt") return sendFile(req, res, p.narasiTxt, url.searchParams.has("dl") ? "narasi.txt" : undefined);
    return fail(res, 404, "media tidak dikenal");
  }

  // file audio/video pustaka aset (SFX, musik, contoh transisi, aset-saya)
  if (method === "GET" && path === "/pustaka-file") {
    const f = fileAman(url.searchParams.get("f") ?? "");
    return f ? sendFile(req, res, f) : fail(res, 400, "path tidak diizinkan");
  }
  if (seg[0] !== "api") return fail(res, 404, "tidak ditemukan");

  // --- edisi jual: kunci API produksi sampai lisensi aktif
  if (!OPEN_API.test(path) && !licenseStatus().ok) return fail(res, 402, `${edition().product}: lisensi belum aktif — buka Pengaturan awal`);

  // --- pengaturan awal (onboarding)
  if (method === "GET" && path === "/api/setup") {
    const fresh = url.searchParams.has("fresh");
    return send(res, 200, { ...setupState(), mesin: mesinSetup(fresh), system: systemCheck(fresh) });
  }
  // --- mesin AI (Pengaturan awal langkah 2): pilih mesin, API key Anthropic, pasang & login Antigravity
  if (method === "POST" && path === "/api/setup/mesin") {
    const b = JSON.parse((await readBody(req)) || "{}") as { pilihan?: string };
    if (b.pilihan === "agy") saveAiConf({ mode: "agy" });
    else if (b.pilihan === "akun") saveAiConf({ mode: "claude" });
    else if (b.pilihan === "api") saveAiConf({ mode: "api" });
    else return fail(res, 400, "pilihan mesin tidak dikenal");
    mesinCache = null;
    return send(res, 200, { mesin: mesinSetup() });
  }
  if (method === "POST" && path === "/api/setup/anthropic-key") {
    const b = JSON.parse((await readBody(req)) || "{}") as { key?: string | null };
    if (b.key === null) {
      saveSecret("anthropic", null);
      mesinCache = null;
      return send(res, 200, { mesin: mesinSetup(), pesan: "API key dihapus dari komputer ini" });
    }
    const key = String(b.key ?? "").replace(/\s+/g, "");
    if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(key)) return fail(res, 400, "format API key tidak dikenal — salin utuh dari console.anthropic.com (diawali sk-ant-)");
    const cek = await cekAnthropicKey(key);
    if (cek && cek !== "offline") return fail(res, 400, cek);
    saveSecret("anthropic", key);
    saveAiConf({ mode: "api", api: { ...aiConf().api, penyedia: "anthropic" } });
    mesinCache = null;
    return send(res, 200, { mesin: mesinSetup(), pesan: cek === "offline" ? "API key disimpan (belum bisa dicek karena tidak tersambung ke internet)" : "API key sah dan disimpan" });
  }
  // --- API KEY pribadi (ainemo.store 99 model / Anthropic resmi): simpan & cek key, pilih model per tugas, uji model
  if (method === "POST" && path === "/api/setup/api-pribadi") {
    const b = JSON.parse((await readBody(req)) || "{}") as { penyedia?: string; key?: string | null; modelAnimasi?: string; modelNaskah?: string; aktifkan?: boolean };
    const c = aiConf();
    const penyedia: ApiPribadi["penyedia"] = b.penyedia === "anthropic" ? "anthropic" : b.penyedia === "ainemo" ? "ainemo" : c.api.penyedia;
    let pesan = "Pengaturan API KEY pribadi disimpan";
    if (b.key === null) {
      saveSecret(penyedia === "ainemo" ? "ainemo" : "anthropic", null);
      pesan = "API KEY dihapus dari komputer ini";
    } else if (typeof b.key === "string" && b.key.trim()) {
      const key = b.key.replace(/\s+/g, "");
      if (penyedia === "ainemo") {
        if (!/^sk-[A-Za-z0-9_-]{16,}$/.test(key)) return fail(res, 400, "format API KEY tidak dikenal — salin utuh dari Dasbor ainemo.store (diawali sk-)");
        const r = await fetch(`${AINEMO_BASE}/v1/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) }).catch(() => null);
        if (r && (r.status === 401 || r.status === 403)) return fail(res, 400, "API KEY ditolak ainemo.store (salah, belum aktif, atau masa aktif 28 hari sudah habis). Cek di Dasbor ainemo.store.");
        saveSecret("ainemo", key);
        pesan = r?.ok ? "API KEY ainemo.store sah dan disimpan" : "API KEY disimpan (belum bisa dicek karena tidak tersambung ke ainemo.store)";
      } else {
        if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(key)) return fail(res, 400, "format API key Anthropic tidak dikenal — salin utuh dari console.anthropic.com (diawali sk-ant-)");
        const cek = await cekAnthropicKey(key);
        if (cek && cek !== "offline") return fail(res, 400, cek);
        saveSecret("anthropic", key);
        pesan = cek === "offline" ? "API key disimpan (belum bisa dicek)" : "API key Anthropic sah dan disimpan";
      }
    }
    const okModel = (v: unknown) => typeof v === "string" && /^[\w./:-]{3,80}$/.test(v);
    saveAiConf({
      api: {
        ...c.api,
        penyedia,
        modelAnimasi: okModel(b.modelAnimasi) ? String(b.modelAnimasi) : c.api.modelAnimasi,
        modelNaskah: okModel(b.modelNaskah) ? String(b.modelNaskah) : c.api.modelNaskah,
      },
      ...(b.aktifkan !== false && apiKeyPribadi(penyedia) ? { mode: "api" as AiMode } : {}),
    });
    mesinCache = null;
    return send(res, 200, { mesin: mesinSetup(), ai: aiInfo(), pesan });
  }
  if (method === "GET" && path === "/api/setup/api-pribadi/models") {
    const key = ainemoKey();
    if (!key) return fail(res, 400, "isi API KEY ainemo.store dulu");
    const r = await fetch(`${AINEMO_BASE}/v1/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (!r) return fail(res, 502, "tidak bisa menghubungi ainemo.store — periksa internet");
    if (!r.ok) return fail(res, 400, `ainemo.store menolak (HTTP ${r.status}) — cek API KEY / masa aktif di Dasbor`);
    const j = (await r.json().catch(() => ({}))) as { data?: { id: string }[] };
    const lolos = new Set([...AINEMO_LOLOS, ...aiConf().api.lolos]);
    const ids = (j.data ?? []).map((x) => String(x.id)).filter(Boolean);
    return send(res, 200, { models: ids.map((id) => ({ id, lolos: lolos.has(id), rekomendasi: AINEMO_LOLOS.includes(id) })) });
  }
  // sisa saldo API KEY ainemo.store dalam KREDIT (yang dijual ainemo.store). Gateway gaya New API: hard_limit_usd = batas,
  // total_usage = terpakai dalam sen USD; 1 USD = 500.000 kredit (dicocokkan pemilik dengan Dasbor 2026-12-16: sisa 18.443.469)
  if (method === "GET" && path === "/api/setup/api-pribadi/saldo") {
    try {
      return send(res, 200, await bacaSaldoAinemo());
    } catch (e) {
      return fail(res, 502, (e as Error).message);
    }
  }
  if (method === "POST" && path === "/api/setup/api-pribadi/uji") {
    // uji kecocokan model: Claude Code sungguhan menulis file + menjalankan perintah (seperti saat membuat video)
    const b = JSON.parse((await readBody(req)) || "{}") as { model?: string };
    const model = String(b.model ?? "");
    if (!/^[\w./:-]{3,80}$/.test(model)) return fail(res, 400, "model tidak dikenal");
    const key = ainemoKey();
    if (!key) return fail(res, 400, "isi API KEY ainemo.store dulu");
    if (!CLAUDE_BIN) return fail(res, 400, "Claude Code belum terpasang — jalankan Install.cmd lagi");
    const kerja = mkdtempSync(join(tmpdir(), "ainemo-uji-"));
    const conf = mkdtempSync(join(tmpdir(), "ainemo-ujiconf-"));
    const env: NodeJS.ProcessEnv = {};
    for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC)/.test(k)) env[k] = v;
    Object.assign(env, { CLAUDE_CONFIG_DIR: conf, ANTHROPIC_BASE_URL: AINEMO_BASE, ANTHROPIC_AUTH_TOKEN: key, ANTHROPIC_MODEL: model, ANTHROPIC_DEFAULT_SONNET_MODEL: model, ANTHROPIC_DEFAULT_OPUS_MODEL: model, ANTHROPIC_DEFAULT_HAIKU_MODEL: model, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", CLAUDE_CODE_MAX_OUTPUT_TOKENS: BATAS_JAWABAN_API });
    const t0 = Date.now();
    const out = await new Promise<{ code: number | null; stdout: string }>((done) => {
      const ch = spawn(CLAUDE_BIN!, ["-p", 'Buat file hasil.txt berisi kata BERHASIL memakai tool Write. Lalu jalankan perintah: node -e "console.log(6*7)" dengan tool Bash. Akhiri dengan menyebut angka hasil perintah itu.', "--output-format", "json", "--allowedTools", "Write", "Bash(node:*)"], { cwd: kerja, env, windowsHide: true, shell: /\.cmd$/i.test(CLAUDE_BIN!) });
      let so = "";
      ch.stdout?.on("data", (d) => (so += String(d)));
      const timer = setTimeout(() => ch.kill(), 240000);
      ch.on("close", (code) => (clearTimeout(timer), done({ code, stdout: so })));
      ch.on("error", () => (clearTimeout(timer), done({ code: -1, stdout: so })));
    });
    let r: { result?: string; is_error?: boolean } = {};
    try {
      r = JSON.parse(out.stdout || "{}");
    } catch {
      r = {};
    }
    const fileOk = existsSync(join(kerja, "hasil.txt")) && /BERHASIL/.test(readFileSync(join(kerja, "hasil.txt"), "utf8"));
    const ok = fileOk && /42/.test(String(r.result ?? "")) && !r.is_error;
    try {
      rmSync(kerja, { recursive: true, force: true });
      rmSync(conf, { recursive: true, force: true });
    } catch {
      /* abaikan */
    }
    if (ok) saveAiConf({ api: { ...aiConf().api, lolos: [...new Set([...aiConf().api.lolos, model])] } });
    const detik = Math.round((Date.now() - t0) / 1000);
    return send(res, 200, {
      ok,
      detik,
      pesan: ok
        ? `✔ ${model} cocok untuk studio (menulis file & menjalankan perintah, ${detik} dtk)`
        : `✖ ${model} gagal uji${fileOk ? " (file tertulis, tetapi perintah tidak dijalankan dengan benar)" : ""}. ${pesanJaminan(`${r.result ?? ""} ${out.stdout}`) ?? (String(r.result ?? "").slice(0, 200) || "Tidak ada jawaban — model mungkin tidak mendukung tool calling, atau saldo/masa aktif key habis.")}`,
    });
  }
  if (method === "POST" && path === "/api/setup/agy-install") {
    if (process.platform !== "win32") return fail(res, 400, "buka terminal lalu jalankan: curl -fsSL https://antigravity.google/cli/install.sh | bash");
    // installer resmi Google (PowerShell) di jendela baru; setelah selesai pengguna menekan "Cek ulang"
    spawn(
      `start "Pasang Antigravity CLI" powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://antigravity.google/cli/install.ps1 | iex; Write-Host ''; Write-Host 'Selesai. Tutup jendela ini lalu tekan Cek ulang di studio.'; Read-Host 'Tekan Enter'"`,
      { shell: true, stdio: "ignore", detached: true },
    ).unref();
    return send(res, 200, { ok: true });
  }
  if (method === "POST" && path === "/api/setup/agy-login") {
    if (!AGY_BIN) redetectBins();
    if (!AGY_BIN) return fail(res, 400, "Antigravity CLI belum terpasang — tekan Pasang Antigravity dulu, lalu Cek ulang");
    const q = `"${AGY_BIN}"`;
    if (process.platform === "win32")
      spawn(`start "Login Antigravity" cmd /c "${q} login & echo. & echo Selesai. Jendela ini boleh ditutup. & pause"`, { shell: true, stdio: "ignore", detached: true }).unref();
    else spawn(`${q} login`, { shell: true, stdio: "ignore", detached: true }).unref();
    saveAiConf({ mode: "agy" });
    mesinCache = null;
    return send(res, 200, { ok: true });
  }
  if (method === "POST" && path === "/api/setup/license") {
    const b = JSON.parse((await readBody(req)) || "{}") as { key?: string };
    const st = activateLicense(String(b.key ?? ""));
    if (!st.ok) return fail(res, 400, st.error);
    return send(res, 200, setupState());
  }
  if (method === "POST" && path === "/api/setup/brand") {
    if (!licenseStatus().ok) return fail(res, 402, "aktifkan lisensi dulu");
    const b = JSON.parse((await readBody(req)) || "{}") as { channelName?: string; handle?: string };
    const channelName = String(b.channelName ?? "").trim().slice(0, 60);
    const handle = String(b.handle ?? "").trim().replace(/\s+/g, "").slice(0, 40);
    if (channelName.length < 2) return fail(res, 400, "nama channel minimal 2 huruf");
    writeConfig({ channelName, handle });
    return send(res, 200, setupState());
  }
  if (method === "POST" && path === "/api/setup/logo") {
    if (!licenseStatus().ok) return fail(res, 402, "aktifkan lisensi dulu");
    const chunks: Buffer[] = [];
    let n = 0;
    for await (const c of req as AsyncIterable<Buffer>) {
      n += c.length;
      if (n > 5 * 1024 * 1024) return fail(res, 400, "logo maksimal 5 MB");
      chunks.push(c);
    }
    const buf = Buffer.concat(chunks);
    if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) return fail(res, 400, "logo harus berkas PNG (sebaiknya latar transparan)");
    mkdirSync(BRAND, { recursive: true });
    for (const f of readdirSync(BRAND)) if (/\.(png|webp)$/i.test(f) && f.toLowerCase() !== "logo.png") renameSync(join(BRAND, f), join(BRAND, `${f}.lama`));
    writeFileSync(join(BRAND, "logo.png"), buf);
    mkdirSync(join(ENGINE, "public", "brand"), { recursive: true });
    copyFileSync(join(BRAND, "logo.png"), join(ENGINE, "public", "brand", "logo.png"));
    return send(res, 200, setupState());
  }
  if (method === "POST" && path === "/api/setup/claude-login") {
    if (!CLAUDE_BIN) return fail(res, 400, "Claude Code belum terpasang — jalankan Install.cmd lagi");
    if (process.platform !== "win32") return fail(res, 400, "buka terminal lalu jalankan: claude");
    // jendela terminal baru: pengguna login dengan akun Claude MILIKNYA sendiri lewat alur resmi Anthropic
    spawn("cmd.exe", ["/d", "/s", "/c", `start "" /D "${ROOT}" cmd /k "${CLAUDE_BIN}"`], { detached: true, stdio: "ignore", windowsVerbatimArguments: true }).unref();
    saveAiConf({ mode: "claude" });
    mesinCache = null;
    return send(res, 200, { ok: true });
  }
  if (method === "POST" && path === "/api/setup/done") {
    const st = setupState();
    if (!st.license.ok) return fail(res, 400, "aktifkan lisensi dulu");
    if (!st.brand.logo || !st.brand.channelName) return fail(res, 400, "isi nama channel dan unggah logo dulu");
    if (!mesinSetup(true).siap) return fail(res, 400, "siapkan satu mesin AI dulu (langkah 2): login akun Claude, simpan API key Anthropic, atau pasang & login Antigravity");
    writeConfig({ setupDone: true });
    return send(res, 200, setupState());
  }

  // --- API
  if (method === "GET" && path === "/api/meta") {
    return send(res, 200, {
      categories: CATEGORY_NAMES.map((c) => ({ name: c, ...CATEGORIES[c as keyof typeof CATEGORIES] })),
      studios: Object.values(STUDIOS),
      styles: STYLES,
      sets: SET_NAMES,
      durations: VIDEO.durations,
      words: VIDEO.words,
      formats: FORMAT_IDS.map((id) => ({ id, nama: FORMATS[id].nama, ringkas: FORMATS[id].ringkas, mood: FORMATS[id].mood })),
      root: PROJECTS,
      claude: aiAvailable(),
      ai: aiInfo(),
      edition: edition().edition,
      product: edition().product,
      version: edition().version,
      mesin: readMesin(),
      serverStale: serverStale(),
    });
  }
  if (method === "GET" && path === "/api/projects") return send(res, 200, listProjects());
  // --- galeri uji Buku Visual Geografi (pemilik 2026-12-17, nomor 4)
  // ------------------------------------------------ PUSTAKA ASET (SFX, musik, transisi; pemilik 2026-12-18)
  if (method === "GET" && path === "/api/pustaka") return send(res, 200, bacaPustaka());
  // PRATINJAU TRANSISI (pemilik 2026-12-19): 👍 suka / 👎 tidak suka per jenis → aset-saya/transisi-pilihan.json
  if (method === "GET" && path === "/api/transisi") return send(res, 200, { ...bacaPilihanTransisi(), jenis: TRANSISI_MODERN.filter((j) => !TRANSISI_DILARANG.includes(j)), dihapus: TRANSISI_DILARANG });
  if (method === "POST" && path === "/api/transisi") {
    const b = JSON.parse((await readBody(req)) || "{}") as { jenis?: string; nilai?: "suka" | "tolak" | null };
    if (!b.jenis || !(TRANSISI_MODERN as readonly string[]).includes(b.jenis)) return fail(res, 400, "jenis transisi tidak dikenal");
    const p = bacaPilihanTransisi();
    p.suka = p.suka.filter((x) => x !== b.jenis);
    p.tolak = p.tolak.filter((x) => x !== b.jenis);
    if (b.nilai === "suka") p.suka.push(b.jenis);
    if (b.nilai === "tolak") p.tolak.push(b.jenis);
    simpanPilihanTransisi(p);
    aturPilihanTransisi(p);
    return send(res, 200, { ok: true, ...p });
  }
  if (method === "POST" && path === "/api/pustaka/favorit") {
    const b = JSON.parse((await readBody(req)) || "{}") as { id?: string; on?: boolean };
    if (!b.id) return fail(res, 400, "id kosong");
    const sy = bacaSaya();
    sy.favorit = b.on ? [...new Set([...sy.favorit, b.id])] : sy.favorit.filter((x) => x !== b.id);
    simpanSaya(sy);
    return send(res, 200, { ok: true, favorit: sy.favorit });
  }
  if (method === "POST" && path === "/api/pustaka/mood") {
    const b = JSON.parse((await readBody(req)) || "{}") as { id?: string; mood?: string | null };
    if (!b.id) return fail(res, 400, "id kosong");
    const sy = bacaSaya();
    if (b.mood) sy.mood[b.id] = b.mood;
    else delete sy.mood[b.id];
    simpanSaya(sy);
    return send(res, 200, { ok: true });
  }
  if (method === "POST" && path === "/api/pustaka/unggah") {
    // aset milik pengguna: ?jenis=sfx|musik&nama=<file>
    const jenis = url.searchParams.get("jenis") === "musik" ? "musik" : "sfx";
    const nama = (url.searchParams.get("nama") ?? "").replace(/[^\w .()-]+/g, "_").slice(0, 120);
    if (!/\.(wav|mp3|ogg|m4a|flac)$/i.test(nama)) return fail(res, 400, "format harus wav/mp3/ogg/m4a/flac");
    const d = join(DIR_SAYA, jenis);
    mkdirSync(d, { recursive: true });
    const ws = createWriteStream(join(d, nama));
    let n = 0;
    for await (const c of req as AsyncIterable<Buffer>) {
      n += c.length;
      if (n > 300e6) return fail(res, 400, "berkas terlalu besar (maks. 300 MB)");
      if (!ws.write(c)) await new Promise((r) => ws.once("drain", r));
    }
    await new Promise<void>((ok) => ws.end(() => ok()));
    return send(res, 200, { ok: true });
  }
  if (method === "POST" && path === "/api/pustaka/pasang-musik") {
    const tmp = join(ROOT, `.musik-unggah-${Date.now()}.zip`);
    try {
      const ws = createWriteStream(tmp);
      for await (const c of req as AsyncIterable<Buffer>) if (!ws.write(c)) await new Promise((r) => ws.once("drain", r));
      await new Promise<void>((ok) => ws.end(() => ok()));
      const log: string[] = [];
      const m = pasangMusik(tmp, sidik, (x) => log.push(x));
      return send(res, 200, { ok: true, ...m, log });
    } catch (e) {
      return fail(res, 400, (e as Error).message);
    } finally {
      rmSync(tmp, { force: true });
    }
  }
  if (method === "GET" && path === "/api/galeri") {
    const g = bacaGaleri();
    const v = (f: string) => (existsSync(f) ? `?v=${statSync(f).mtimeMs | 0}` : null);
    const item = SEMUA_ANDALAN.map(({ kategori, andalan: a }) => {
      const it = g?.item[a.id] ?? null;
      const gambar = (d: "kini" | "disetujui") =>
        TITIK_GALERI.map((_, i) => {
          const q = v(join(GALERI_DIR, d, `${a.id}-${i + 1}.png`));
          return q ? `/galeri-media/${d}/${a.id}-${i + 1}.png${q}` : null;
        }).filter(Boolean);
      const klip = (d: "kini" | "disetujui") => {
        const q = v(join(GALERI_DIR, d, `${a.id}.mp4`));
        return q ? `/galeri-media/${d}/${a.id}.mp4${q}` : null;
      };
      return { id: a.id, nama: a.nama, kategori, templat: a.templat, untuk: a.untuk, status: it?.status ?? "belum", ssim: it?.ssim ?? [], qa: it?.qa ?? [], kini: gambar("kini"), acuan: gambar("disetujui"), klip: klip("kini"), klipAcuan: klip("disetujui"), disetujui: g?.disetujui[a.id]?.at ?? null };
    });
    return send(res, 200, { mesin: sidikMesin(), galeriMesin: g?.mesin ?? null, at: g?.at ?? null, gerbang: gerbangGaleri(), kit: edition().edition === "kit", item });
  }
  if (method === "POST" && path === "/api/galeri/render") {
    if (job && job.endedAt === null) return fail(res, 409, `tunggu dulu: ${job.cmd} ${job.slug} masih berjalan`);
    const b = JSON.parse((await readBody(req)) || "{}") as { video?: boolean; andalan?: string[] };
    const ids = (Array.isArray(b.andalan) ? b.andalan : []).filter((x) => /^[a-z0-9-]+$/.test(x));
    const j = startJob("galeri", "galeri", [...(b.video ? ["--video"] : []), ...(ids.length ? ["--andalan", ids.join(",")] : [])]);
    return send(res, 200, { job: { id: j.id, cmd: j.cmd } });
  }
  if (method === "POST" && path === "/api/galeri/setujui") {
    if (job && job.endedAt === null) return fail(res, 409, `tunggu dulu: ${job.cmd} ${job.slug} masih berjalan`);
    const b = JSON.parse((await readBody(req)) || "{}") as { andalan?: string[] | "semua" };
    const arg = b.andalan === "semua" ? "semua" : (Array.isArray(b.andalan) ? b.andalan : []).filter((x) => /^[a-z0-9-]+$/.test(x)).join(",");
    if (!arg) return fail(res, 400, "pilih andalan yang disetujui");
    const j = startJob("galeri-setujui", arg, [], "scripts/ainemo.ts", undefined, { AINEMO_PEMILIK: TOKEN_PEMILIK });
    return send(res, 200, { job: { id: j.id, cmd: j.cmd } });
  }
  // mesin AI: auto (Claude, cadangan Antigravity saat kuota habis) / claude / agy
  if (method === "GET" && path === "/api/ai") return send(res, 200, aiInfo());
  if (method === "POST" && path === "/api/ai") {
    const b = JSON.parse((await readBody(req)) || "{}") as { mode?: string; clearQuota?: boolean; autoPilot?: boolean };
    if (b.mode !== undefined) {
      if (!["auto", "claude", "agy", "api"].includes(String(b.mode))) return fail(res, 400, "mesin tidak dikenal");
      saveAiConf({ mode: b.mode as AiMode });
    }
    if (typeof b.autoPilot === "boolean") saveAiConf({ autoPilot: b.autoPilot });
    if (b.clearQuota) saveAiConf({ claudeQuotaUntil: null, claudeQuotaMsg: null });
    // model & tingkat berpikir per mesin ("" = bawaan CLI)
    const ok = (v: unknown) => typeof v === "string" && /^[\w.:\- ]{0,60}$/.test(v);
    const bb = b as { model?: { engine?: string; value?: string }; effort?: { engine?: string; value?: string } };
    for (const k of ["model", "effort"] as const) {
      const v = bb[k];
      if (!v) continue;
      if ((v.engine !== "claude" && v.engine !== "agy") || !ok(v.value)) return fail(res, 400, `${k} tidak valid`);
      const c = aiConf();
      const key = k === "model" ? "models" : "efforts";
      saveAiConf({ [key]: { ...c[key], [v.engine]: String(v.value).trim() } } as Partial<AiConf>);
    }
    return send(res, 200, aiInfo());
  }
  if (method === "GET" && path === "/api/styles") return send(res, 200, stylesInfo());
  // paket gaya (keputusan pemilik 2026-12-17): status & pasang ZIP paket gaya (edisi jual inti/lengkap)
  if (method === "GET" && path === "/api/paket-gaya") {
    const pg = paketGaya(ROOT);
    const boleh = studioBerlisensi() as string[];
    return send(res, 200, { aktif: pg.aktif(), paket: pg.status().map((p) => ({ ...p, berlisensi: boleh.includes(p.id) })) });
  }
  if (method === "POST" && path === "/api/paket-gaya/pasang") {
    const tmp = join(ROOT, `.paket-unggah-${Date.now()}.zip`);
    try {
      let n = 0;
      const ws = createWriteStream(tmp);
      for await (const c of req as AsyncIterable<Buffer>) {
        n += c.length;
        if (n > 2e9) throw new Error("berkas terlalu besar (maks. 2 GB)");
        if (!ws.write(c)) await new Promise((r) => ws.once("drain", r));
      }
      await new Promise<void>((ok, bad) => ws.end((e?: Error | null) => (e ? bad(e) : ok())));
      if (n < 22) throw new Error("berkas kosong");
      const log: string[] = [];
      const m = paketGaya(ROOT).pasang(tmp, sidik, (x) => log.push(x));
      // paket dari versi lain → samakan dengan versi aplikasi terpasang (dari gudang rilis)
      const sl = pembaruan(ROOT).selaraskanPaket(m.id);
      if (sl.beda) log.push(sl.dipulihkan === sl.beda ? `✔ ${sl.beda} file paket disamakan dengan versi aplikasi` : `⚠ ${sl.beda - sl.dipulihkan} file paket berbeda dari versi aplikasi`);
      const berlisensi = (studioBerlisensi() as string[]).includes(m.id);
      return send(res, 200, { ok: true, id: m.id, nama: STUDIOS[m.id].nama, versi: m.versi, berlisensi, log, styles: stylesInfo() });
    } catch (e) {
      return fail(res, 400, (e as Error).message);
    } finally {
      rmSync(tmp, { force: true });
    }
  }
  // bantuan CLI mentah (untuk memeriksa nama opsi model)
  if (method === "GET" && path === "/api/ai/help") return send(res, 200, { claude: CLAUDE_BIN ? helpOf("claude").slice(0, 8000) : null, agy: AGY_BIN ? helpOf("agy").slice(0, 8000) : null });
  // daftar model resmi dari CLI (agy models) — dipakai studio agar ID model selalu benar
  if (method === "GET" && path === "/api/ai/models") {
    const out: Record<string, string | null> = { agy: null };
    if (AGY_BIN) {
      const r = spawnSync(AGY_BIN, ["models"], { encoding: "utf8", shell: /\.cmd$/i.test(AGY_BIN), timeout: 30000 });
      out.agy = `${r.stdout ?? ""}\n${r.stderr ?? ""}`.slice(0, 6000);
    }
    return send(res, 200, out);
  }
  // akun Claude milik pengguna: status login resmi (claude auth status) + status kuota yang dicatat studio
  if (method === "GET" && path === "/api/ai/claude-usage") {
    if (!CLAUDE_BIN) return fail(res, 400, "Claude Code tidak terpasang — jalankan Install.cmd lagi");
    const r = spawnSync(CLAUDE_BIN, ["auth", "status", "--text"], { encoding: "utf8", shell: /\.cmd$/i.test(CLAUDE_BIN), timeout: 30000, windowsHide: true });
    let text = `${r.stdout ?? ""}\n${r.stderr ?? ""}`.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").trim();
    if (r.status !== 0 && !text) text = "Belum login ke akun Claude. Tekan “Ganti akun” untuk login.";
    const q = aiInfo().claudeQuotaUntil;
    const quota = q
      ? `Kuota: HABIS menurut tugas terakhir, dicoba lagi otomatis setelah ${new Date(q).toLocaleString("id-ID")}.`
      : "Kuota: belum ada tanda habis pada tugas terakhir.";
    return send(res, 200, { ok: r.status === 0, text: `${text.slice(0, 3000)}\n\n${quota}\nSisa kuota rinci (5 jam & mingguan): tekan “Lihat sisa kuota”, lalu ketik /usage di jendela Claude.` });
  }
  // jendela Claude untuk melihat sisa kuota rinci (/usage) — akun milik pengguna sendiri
  if (method === "POST" && path === "/api/ai/claude-quota") {
    if (!CLAUDE_BIN) return fail(res, 400, "Claude Code tidak terpasang");
    if (process.platform !== "win32") return fail(res, 400, "buka terminal lalu jalankan: claude, kemudian ketik /usage");
    spawn(`start "Sisa kuota Claude - ketik /usage lalu Enter" /D "${ROOT}" cmd /k "${CLAUDE_BIN}"`, { shell: true, stdio: "ignore", detached: true }).unref();
    return send(res, 200, { ok: true });
  }
  // ganti akun Claude: logout lalu login resmi Anthropic di jendela baru (pengguna login dengan akunnya sendiri)
  if (method === "POST" && path === "/api/ai/claude-login") {
    if (!CLAUDE_BIN) return fail(res, 400, "Claude Code tidak terpasang");
    if (job && job.endedAt === null) return fail(res, 409, `masih berjalan: ${job.cmd} ${job.slug} — tunggu selesai sebelum ganti akun`);
    loginWatch.from = claudeAccount();
    loginWatch.until = Date.now() + 30 * 60000;
    const q = `"${CLAUDE_BIN}"`;
    if (process.platform === "win32")
      spawn(`start "Ganti akun Claude" cmd /c "${q} auth logout & ${q} auth login & echo. & echo Selesai. Jendela ini boleh ditutup. & pause"`, { shell: true, stdio: "ignore", detached: true }).unref();
    else spawn(`${q} auth logout; ${q} auth login`, { shell: true, stdio: "ignore", detached: true }).unref();
    return send(res, 200, { ok: true });
  }
  // akun & sisa kuota Antigravity (agy usage)
  if (method === "GET" && path === "/api/ai/agy-usage") {
    if (!AGY_BIN) return fail(res, 400, "Antigravity CLI tidak terpasang");
    const r = spawnSync(AGY_BIN, ["usage"], { encoding: "utf8", shell: /\.cmd$/i.test(AGY_BIN), timeout: 45000 });
    const text = `${r.stdout ?? ""}\n${r.stderr ?? ""}`.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").trim().slice(0, 4000);
    return send(res, 200, { ok: r.status === 0, text: text || "(tidak ada keluaran)" });
  }
  // ganti akun: buka jendela login resmi Antigravity (logout lalu login; masuk lewat browser)
  if (method === "POST" && path === "/api/ai/agy-login") {
    if (!AGY_BIN) return fail(res, 400, "Antigravity CLI tidak terpasang");
    if (job && job.endedAt === null) return fail(res, 409, `masih berjalan: ${job.cmd} ${job.slug} — tunggu selesai sebelum ganti akun`);
    const q = `"${AGY_BIN}"`;
    if (process.platform === "win32")
      spawn(`start "Ganti akun Antigravity" cmd /c "${q} logout & ${q} login & echo. & echo Selesai. Jendela ini boleh ditutup. & pause"`, { shell: true, stdio: "ignore", detached: true }).unref();
    else spawn(`${q} logout; ${q} login`, { shell: true, stdio: "ignore", detached: true }).unref();
    return send(res, 200, { ok: true });
  }
  // 🧹 kebersihan folder (aturan pemilik 2026-12-18): laporan sampah uji & hapus yang sudah dilihat pemilik
  if (method === "GET" && path === "/api/bersih") {
    const d = pindaiSampah();
    return send(res, 200, { umurJam: UMUR_JAM, total: +d.reduce((a, x) => a + x.mb, 0).toFixed(2), daftar: d });
  }
  if (method === "POST" && path === "/api/bersih/hapus") {
    if (job && job.endedAt === null) return fail(res, 409, `masih berjalan: ${job.cmd} ${job.slug} — tunggu selesai dulu`);
    const b = JSON.parse((await readBody(req)) || "{}") as { paths?: unknown };
    const dipilih = new Set(Array.isArray(b.paths) ? b.paths.filter((x): x is string => typeof x === "string") : []);
    // hanya yang dilihat pemilik DAN masih terdeteksi sampah saat ini (dipindai ulang di server)
    const d = pindaiSampah().filter((x) => dipilih.has(x.path));
    hapusSampah(d);
    const sisa = pindaiSampah();
    return send(res, 200, { dihapus: d.length, mb: +d.reduce((a, x) => a + x.mb, 0).toFixed(2), umurJam: UMUR_JAM, total: +sisa.reduce((a, x) => a + x.mb, 0).toFixed(2), daftar: sisa });
  }
  // matikan studio (dipakai saat studio berjalan tersembunyi tanpa jendela)
  if (method === "POST" && path === "/api/shutdown") {
    if (job && job.endedAt === null) return fail(res, 409, `masih berjalan: ${job.cmd} ${job.slug} — hentikan dulu`);
    send(res, 200, { ok: true });
    setTimeout(() => process.exit(0), 300);
    return;
  }
  // muat ulang server studio 1-klik (pemilik 2026-12-20): dipakai otomatis saat file engine/ui.ts diperbarui
  if (method === "POST" && path === "/api/restart") {
    if (job && job.endedAt === null) return fail(res, 409, `masih berjalan: ${job.cmd} ${job.slug} — tunggu selesai sebelum memuat ulang server`);
    send(res, 200, { ok: true });
    setTimeout(() => {
      server.close(() => {
        const ch = spawn(process.execPath, ["scripts/ui.ts", "--port", String(PORT), "--tunggu-port"], { cwd: ENGINE, detached: true, stdio: "ignore", windowsHide: true });
        ch.unref();
        process.exit(0);
      });
      setTimeout(() => process.exit(0), 1500).unref();
    }, 150);
    return;
  }
  // Preflight 3 Detik (pemilik 2026-12-20): cek cepat font lokal offline, aset Bumi, lock, RAM/GPU, ruang disk
  if (method === "GET" && path === "/api/preflight") {
    const st = url.searchParams.get("studio") ?? "geografi-3d";
    return send(res, 200, jalankanPreflight(st));
  }
  if (method === "POST" && path === "/api/preflight/siapkan") {
    const logPf: string[] = [];
    try {
      await ensureFontsLokal((s) => logPf.push(s));
      const st = url.searchParams.get("studio") ?? "geografi-3d";
      return send(res, 200, { ...jalankanPreflight(st), log: logPf });
    } catch (e) {
      return fail(res, 500, (e as Error).message);
    }
  }
  // pengaturan lokal (token tidak pernah dikirim balik ke browser)
  // unduh model 3D ke pustaka bersama (Poly Haven / Sketchfab skf:<uid>; token dibaca server, tidak pernah dikirim ke klien)
  // pembaruan aplikasi (edisi jual saja): file yang diubah pembeli tidak pernah disentuh — lihat scripts/lib/pembaruan.ts
  if (path.startsWith("/api/pembaruan")) {
    if (!isKit()) return send(res, 200, { kit: false });
    const upd = (args: string[]) =>
      new Promise<Record<string, unknown>>((ok) => {
        const ch = spawn(process.execPath, ["scripts/perbarui.ts", ...args, "--json"], { cwd: ENGINE, windowsHide: true });
        let o = "";
        ch.stdout.on("data", (d: Buffer) => (o += d.toString("utf8")));
        ch.on("close", () => {
          try {
            ok(JSON.parse(o.trim().split(/\r?\n/).pop() ?? "{}") as Record<string, unknown>);
          } catch {
            ok({ galat: o.trim().slice(-300) || "perintah pembaruan gagal" });
          }
        });
      });
    if (method === "GET" && path === "/api/pembaruan") return send(res, 200, { kit: true, ...(await upd(["status"])) });
    if (method === "POST" && path === "/api/pembaruan/cek") return send(res, 200, await upd(["cek"]));
    if (method === "POST" && path === "/api/pembaruan/tawaran") {
      const b = JSON.parse((await readBody(req)) || "{}") as { off?: boolean };
      await upd(["tawaran", b.off ? "off" : "on"]);
      return send(res, 200, { off: !!b.off });
    }
    if (method === "POST" && path === "/api/pembaruan/kembalikan") {
      const b = JSON.parse((await readBody(req)) || "{}") as { paths?: string[]; semua?: boolean };
      const paths = (b.paths ?? []).filter((x) => typeof x === "string" && !x.startsWith("-") && !x.includes(".."));
      return send(res, 200, await upd(["kembalikan", ...(b.semua ? ["--semua"] : paths)]));
    }
    if (method === "POST" && path === "/api/pembaruan/pasang") {
      if (job && job.endedAt === null) return fail(res, 409, `masih berjalan: ${job.cmd} ${job.slug}`);
      const j = startJob("pembaruan", "aplikasi", ["pasang"], "scripts/perbarui.ts");
      return send(res, 200, { job: { id: j.id, cmd: "pembaruan" } });
    }
  }
  // cek komputer: alat, mode GPU, render uji 3 dtk, unduh Whisper → engine/.mesin.json
  if (method === "GET" && path === "/api/mesin") return send(res, 200, { mesin: readMesin() });
  if (method === "POST" && path === "/api/mesin/cek") {
    if (job && job.endedAt === null) return fail(res, 409, `masih berjalan: ${job.cmd} ${job.slug}`);
    const j = startJob("cek-mesin", "komputer", []);
    return send(res, 200, { job: { id: j.id, cmd: "cek-mesin" } });
  }
  if (method === "POST" && path === "/api/asset") {
    const b = JSON.parse((await readBody(req)) || "{}") as Record<string, unknown>;
    const id = String(b.id ?? "");
    if (!/^(skf:[a-f0-9]{32}|[a-z0-9_]{2,64})$/.test(id)) return fail(res, 400, "id aset tidak valid");
    if (job && job.endedAt === null) return fail(res, 409, `masih berjalan: ${job.cmd} ${job.slug}`);
    const j = startJob("asset", id, typeof b.res === "string" ? ["--res", b.res] : []);
    return send(res, 200, { job: { id: j.id, cmd: "asset" } });
  }
  if (method === "GET" && path === "/api/settings") return send(res, 200, { sketchfab: !!sketchfabToken() });
  if (method === "POST" && path === "/api/settings") {
    const b = JSON.parse((await readBody(req)) || "{}") as { sketchfab?: string | null };
    if (b.sketchfab === null || b.sketchfab === "") {
      saveSecret("sketchfab", null);
      return send(res, 200, { sketchfab: false });
    }
    const tok = String(b.sketchfab ?? "").trim();
    if (!/^[A-Za-z0-9]{20,64}$/.test(tok)) return fail(res, 400, "format token tidak dikenali (salin persis dari Sketchfab → Settings → Password & API)");
    const me = await fetch("https://api.sketchfab.com/v3/me", { headers: { Authorization: `Token ${tok}`, "User-Agent": "ainemo-engine/1.0" } }).catch(() => null);
    if (!me || !me.ok) return fail(res, 400, me ? `Sketchfab menolak token ini (HTTP ${me.status})` : "tidak bisa menghubungi Sketchfab");
    const user = ((await me.json()) as { username?: string }).username ?? "";
    saveSecret("sketchfab", tok);
    return send(res, 200, { sketchfab: true, user });
  }
  if (method === "GET" && path === "/api/events") {
    const s = url.searchParams.get("slug");
    if (s) proj(s); // validasi slug
    return sse(req, res, s);
  }
  if (method === "GET" && path === "/api/job") return send(res, 200, { job: publicJob(), tail: job?.tail.slice(-80) ?? [], antrean: publicAntrean(), antreanJeda: antreanJeda(), serverStale: serverStale() });
  if (method === "POST" && path === "/api/job/stop") return send(res, 200, { stopped: stopJob() });

  // --- sistem antrean otomatis (pemilik 2026-12-19): daftar, jeda/lanjutkan, batalkan, urutkan prioritas, kosongkan
  if (method === "GET" && path === "/api/antrean") return send(res, 200, { antrean: publicAntrean(), jeda: antreanJeda() });
  if (method === "POST" && path === "/api/antrean/jeda") {
    const b = JSON.parse((await readBody(req)) || "{}") as { jeda?: boolean };
    const j = setAntreanJeda(!!b.jeda);
    if (!j && !sedangSibuk() && bacaAntrean().length) jadwalkanAntrean(150);
    return send(res, 200, { ok: true, jeda: j, antrean: publicAntrean() });
  }
  if (method === "POST" && path === "/api/antrean/hapus") {
    const b = JSON.parse((await readBody(req)) || "{}") as { id?: string };
    const r = hapusAntrean(String(b.id ?? ""));
    return r.ok ? send(res, 200, { ok: true, jeda: antreanJeda(), antrean: publicAntrean() }) : fail(res, 404, "item antrean tidak ditemukan");
  }
  if (method === "POST" && path === "/api/antrean/geser") {
    const b = JSON.parse((await readBody(req)) || "{}") as { id?: string; arah?: string };
    const arah = b.arah === "naik" || b.arah === "turun" || b.arah === "atas" ? b.arah : null;
    if (!arah) return fail(res, 400, "arah harus naik, turun, atau atas");
    const r = geserAntrean(String(b.id ?? ""), arah);
    return r.ok ? send(res, 200, { ok: true, jeda: antreanJeda(), antrean: publicAntrean() }) : fail(res, 404, "item antrean tidak ditemukan");
  }
  if (method === "POST" && path === "/api/antrean/kosongkan") {
    kosongkanAntrean();
    return send(res, 200, { ok: true, jeda: antreanJeda(), antrean: [] });
  }

  if (method === "POST" && path === "/api/new") {
    const b = JSON.parse((await readBody(req)) || "{}") as Record<string, string>;
    const title = String(b.title ?? "").trim();
    const slug = String(b.slug ?? "").trim();
    if (title.length < 3) return fail(res, 400, "judul minimal 3 huruf");
    proj(slug);
    if (existsSync(proj(slug).dir)) return fail(res, 409, `proyek "${slug}" sudah ada`);
    const a = ["scripts/ainemo.ts", "new", slug, "--title", title, "--category", String(b.category), "--duration", String(b.duration ?? 80)];
    if (b.style && b.style !== "auto") a.push("--style", b.style);
    const r = spawnSync(process.execPath, a, { cwd: ENGINE, encoding: "utf8" });
    if (r.status !== 0) return fail(res, 400, (r.stderr || r.stdout).trim());
    return send(res, 200, { slug, out: r.stdout.trim() });
  }

  // judul -> proyek baru -> Claude langsung menulis naskah (atau masuk antrean bila ada tugas lain berjalan)
  if (method === "POST" && path === "/api/create") {
    const b = JSON.parse((await readBody(req)) || "{}") as Record<string, string>;
    const title = String(b.title ?? "").trim();
    if (title.length < 3) return fail(res, 400, "judul minimal 3 huruf");
    if (!pickEngine()) return fail(res, 400, noEngineMsg());
    {
      const kurangKredit = await cekKreditSebelumMulai();
      if (kurangKredit) return fail(res, 400, kurangKredit);
    }
    const duration = Number(b.duration) || 80;
    const auto = !b.category || b.category === "auto";
    // studio (2026-12-16): judul milik studio lain → proyek TIDAK dibuat, studio menawarkan pindah studio
    const si0 = stylesInfo();
    if (isStudio(b.style) && si0.styles.some((x) => x.id === b.style && x.status === "terkunci")) return fail(res, 403, `studio ${STUDIOS[b.style].nama} tidak termasuk lisensimu`);
    if (isStudio(b.style) && si0.styles.some((x) => x.id === b.style && x.status === "belum-dipasang"))
      return fail(res, 403, `paket gaya ${STUDIOS[b.style].nama} belum dipasang — ⚙ Pengaturan → Paket gaya → Pasang paket`);
    const studio: StudioId = isStudio(b.style) && si0.styles.some((x) => x.id === b.style && !x.status) ? b.style : (si0.default as StudioId);
    const tebakan = nilaiStudioJudul(title);
    const cocok = tebakan.yakin;
    // ragu = hanya saran di toast, proyek tetap dibuat (Gelombang 0B, 2026-12-22)
    const saranStudio = tebakan.saran && tebakan.saran !== studio ? STUDIOS[tebakan.saran].nama : null;
    if (cocok && cocok !== studio && si0.styles.some((x) => x.id === cocok && !x.status))
      return send(res, 409, { error: `Judul ini cocok untuk studio ${STUDIOS[cocok].nama}`, salahStudio: cocok, studio });
    if (!auto && !(STUDIOS[studio].kategori as string[]).includes(String(b.category))) return fail(res, 400, `kategori "${String(b.category)}" bukan milik studio ${STUDIOS[studio].nama}`);
    const category = auto ? STUDIOS[studio].kategori[0] : String(b.category);
    const slug = uniqueSlug(title);
    // format cerita (2026-12-17): pilihan pemilik, atau tebakan dari judul (AI boleh mengoreksi)
    const formatAuto = !isFormat(b.format);
    const format = isFormat(b.format) ? b.format : (tebakFormatJudul(title) ?? "penjelasan");
    const r = spawnSync(process.execPath, ["scripts/ainemo.ts", "new", slug, "--title", title, "--category", category, "--duration", String(duration), "--format", format], { cwd: ENGINE, encoding: "utf8" });
    if (r.status !== 0) return fail(res, 400, (r.stderr || r.stdout).trim());
    const bahasa = ["formal", "informal", "kasar"].includes(String(b.bahasa)) ? String(b.bahasa) : "formal";
    const alur = String(b.alur) === "absurd" ? "absurd" : "beneran";
    const style = studio;
    const sp = proj(slug).script;
    if (existsSync(sp)) writeFileSync(sp, readFileSync(sp, "utf8").replace(/^- Gaya: .*\n/m, "").replace(/^(- Durasi:.*)$/m, `$1\n- Style video: ${style}\n- Gaya bahasa: ${bahasa}\n- Alur cerita: ${alur}`), "utf8");
    const notesTxt = String(b.notes ?? "").trim().slice(0, 600);
    if (alur === "absurd" && notesTxt) writeFileSync(join(proj(slug).dir, "catatan-pemilik.txt"), `${notesTxt}\n`, "utf8");
    const payload = { title, duration, category: auto ? "auto" : category, placeholder: category, bahasa, alur, style, format, formatAuto, notes: notesTxt };
    if (harusAntre()) {
      const q = antrekan({ jenis: "claude", slug, judul: title, task: "naskah", body: payload });
      return send(res, 200, { slug, antre: true, posisi: q.posisi, item: q.item, saranStudio });
    }
    startClaude("naskah", slug, payload);
    return send(res, 200, { slug, antre: false, saranStudio });
  }

  // sudah punya MP3: unggah suara → proyek sementara → transkripsi oleh kode (## Narasi apa adanya) → satu tugas AI (atau masuk antrean otomatis bila sibuk)
  if (method === "POST" && path === "/api/create-audio") {
    const name = url.searchParams.get("name") ?? "voice.mp3";
    if (!AUDIO_EXT.test(name)) return fail(res, 400, "format audio tidak didukung (mp3, wav, m4a, aac, ogg, flac)");
    if (!pickEngine()) return fail(res, 400, noEngineMsg());
    {
      const kurangKredit = await cekKreditSebelumMulai();
      if (kurangKredit) return fail(res, 400, kurangKredit);
    }
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const slug = uniqueSlug(`suara-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`);
    const qs0 = url.searchParams.get("style") ?? "";
    const studioA: StudioId = isStudio(qs0) && stylesInfo().styles.some((x) => x.id === qs0 && !x.status) ? qs0 : (stylesInfo().default as StudioId);
    const r = spawnSync(process.execPath, ["scripts/ainemo.ts", "new", slug, "--title", "Narasi dari suara (sedang ditranskripsi)", "--category", STUDIOS[studioA].kategori[0], "--duration", "80"], { cwd: ENGINE, encoding: "utf8" });
    if (r.status !== 0) return fail(res, 400, (r.stderr || r.stdout).trim());
    const p = proj(slug);
    try {
      await saveVoice(req, slug, name);
    } catch (e) {
      return fail(res, 400, (e as Error).message);
    }
    durCache.delete(p.voice);
    const sec = mediaDuration(p.voice) ?? 80;
    const dur = DUR_BUCKET(sec);
    const style = studioA;
    writeFileSync(
      p.script,
      readFileSync(p.script, "utf8")
        .replace(/^- Gaya: .*\n/m, "")
        .replace(/^- Durasi:.*$/m, `- Durasi: ${dur} dtk (suara ${sec.toFixed(1)} dtk)\n- Style video: ${style}\n- Gaya bahasa: formal\n- Sumber naskah: suara pemilik`),
      "utf8",
    );
    const notes = (url.searchParams.get("notes") ?? "").trim().slice(0, 600);
    if (notes) appendFileSync(join(p.dir, "catatan-pemilik.txt"), `${notes}\n`, "utf8");
    mkdirSync(p.build, { recursive: true });
    writeFileSync(join(p.build, "asal-audio.txt"), basename(name), "utf8");
    if (harusAntre()) {
      const q = antrekan({ jenis: "dari-suara", slug, judul: `MP3 (${basename(name)})` });
      return send(res, 200, { slug, seconds: sec, duration: dur, antre: true, posisi: q.posisi, item: q.item });
    }
    mulaiDariSuara(slug);
    return send(res, 200, { slug, seconds: sec, duration: dur, antre: false });
  }

  if (seg[1] === "projects" && seg[2]) {
    const slug = seg[2];
    const pDir = proj(slug).dir;
    const sudahPindah = !existsSync(pDir) || existsSync(join(pDir, TANDA_PINDAH));
    if (method === "GET" && seg.length === 3 && sudahPindah) {
      const to = MOVED.get(slug) ?? slugTerkini(slug);
      if (to !== slug && existsSync(proj(to).dir)) return send(res, 200, { movedTo: to });
    }
    const p = proj(slug);
    if (method === "GET" && seg.length === 3) {
      const d = projectDetail(slug);
      return d ? send(res, 200, d) : fail(res, 404, "proyek tidak ada");
    }
    if (!existsSync(p.dir)) return fail(res, 404, "proyek tidak ada");
    if (method === "PUT" && seg[3] === "script") {
      const b = JSON.parse(await readBody(req)) as { md?: string };
      if (typeof b.md !== "string" || !b.md.trim()) return fail(res, 400, "naskah kosong");
      writeFileSync(p.script, b.md.replace(/\r\n/g, "\n"), "utf8");
      return send(res, 200, { ok: true, words: readNarration(b.md).length });
    }
    if (method === "POST" && seg[3] === "voice") {
      if (job?.endedAt === null && job.slug === slug) return fail(res, 409, "tunggu proses yang sedang berjalan selesai");
      try {
        await saveVoice(req, slug, url.searchParams.get("name") ?? "voice.mp3");
        durCache.delete(p.voice);
        return send(res, 200, { ok: true, seconds: mediaDuration(p.voice) });
      } catch (e) {
        return fail(res, 400, (e as Error).message);
      }
    }
    // 📁 UNGGAH ASET (pemilik 2026-12-18): foto/video proyek → projects/<slug>/aset/ + baris asal di aset/sumber.txt
    if (seg[3] === "aset") {
      // ?pustaka=1 → perpustakaan footage bersama aset-saya/footage (dipakai semua proyek, tidak pernah ikut edisi jual)
      const lib = url.searchParams.get("pustaka") === "1";
      const dirPustaka = join(ROOT, "aset-saya", "footage");
      const dir = lib ? dirPustaka : join(p.dir, "aset");
      const sumberF = join(dir, "sumber.txt");
      const EXT_FOTO = [".jpg", ".jpeg", ".png", ".webp"];
      const EXT_VIDEO = [".mp4", ".mov", ".m4v", ".webm"];
      const bacaSumber = () => {
        const m = new Map<string, string>();
        if (existsSync(sumberF))
          for (const l of readFileSync(sumberF, "utf8").split(/\r?\n/)) {
            if (!l.trim() || l.trim().startsWith("#")) continue;
            const [nama, ...rest] = l.split("|").map((x) => x.trim());
            if (nama) m.set(nama, rest.filter((x) => x && x !== "-").join(" · "));
          }
        return m;
      };
      const daftar = (d = dir) => {
        const sm = bacaSumber();
        return existsSync(d)
          ? readdirSync(d)
              .filter((n) => [...EXT_FOTO, ...EXT_VIDEO].includes(extname(n).toLowerCase()) && statSync(join(d, n)).isFile())
              .sort()
              .map((n) => ({ nama: n, mb: +(statSync(join(d, n)).size / 1e6).toFixed(2), jenis: EXT_VIDEO.includes(extname(n).toLowerCase()) ? "video" : "foto", sumber: sm.get(n) ?? "" }))
          : [];
      };
      if (method === "GET" && seg.length === 4) {
        const pus = existsSync(dirPustaka) ? readdirSync(dirPustaka).filter((n) => [...EXT_FOTO, ...EXT_VIDEO].includes(extname(n).toLowerCase())).length : 0;
        return send(res, 200, { folder: dir, file: daftar(), pustaka: { folder: dirPustaka, jumlah: pus } });
      }
      if (method === "POST" && seg.length === 4) {
        const asli = basename(url.searchParams.get("nama") ?? "");
        const ext = extname(asli).toLowerCase();
        if (![...EXT_FOTO, ...EXT_VIDEO].includes(ext)) return fail(res, 400, `format tidak didukung: ${asli || "(tanpa nama)"} — foto JPG/PNG/WEBP atau video MP4/MOV/WEBM`);
        // nama aman: huruf kecil, angka, minus; tidak menimpa file lain
        const dasar = asli.slice(0, -ext.length).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "aset";
        mkdirSync(dir, { recursive: true });
        let nama = `${dasar}${ext}`;
        for (let i = 2; existsSync(join(dir, nama)); i++) nama = `${dasar}-${i}${ext}`;
        const tujuan = join(dir, nama);
        try {
          let n = 0;
          const ws = createWriteStream(tujuan);
          for await (const c of req as AsyncIterable<Buffer>) {
            n += c.length;
            if (n > 2e9) throw new Error("berkas terlalu besar (maks. 2 GB)");
            if (!ws.write(c)) await new Promise((r) => ws.once("drain", r));
          }
          await new Promise<void>((ok, bad) => ws.end((e?: Error | null) => (e ? bad(e) : ok())));
          if (n < 100) throw new Error("berkas kosong");
        } catch (e) {
          rmSync(tujuan, { force: true });
          return fail(res, 400, (e as Error).message);
        }
        const bersihkan = (x: string | null) => (x ?? "").replace(/[|\r\n]+/g, " ").trim().slice(0, 300);
        const sumber = bersihkan(url.searchParams.get("sumber")) || "belum diisi";
        if (!existsSync(sumberF)) writeFileSync(sumberF, "# nama-file | sumber | tautan | catatan\n", "utf8");
        appendFileSync(sumberF, `${nama} | ${sumber} | ${bersihkan(url.searchParams.get("tautan")) || "-"} | ${bersihkan(url.searchParams.get("catatan")) || (asli !== nama ? `nama asli: ${asli}` : "-")}\n`, "utf8");
        return send(res, 200, { ok: true, nama, file: daftar() });
      }
      if (method === "DELETE" && seg.length === 5) {
        const nama = basename(decodeURIComponent(seg[4]));
        const f = join(dir, nama);
        if (!existsSync(f) || ![...EXT_FOTO, ...EXT_VIDEO].includes(extname(nama).toLowerCase())) return fail(res, 404, "file tidak ada");
        rmSync(f, { force: true });
        if (existsSync(sumberF)) writeFileSync(sumberF, readFileSync(sumberF, "utf8").split(/\r?\n/).filter((l) => l.split("|")[0].trim() !== nama).join("\n"), "utf8");
        return send(res, 200, { ok: true, file: daftar() });
      }
    }
    // Alur seragam semua 5 studio (pemilik 2026-12-20): pemilik menyetujui storyboard → persetujuan dicatat (token pemilik) → render penuh otomatis
    if (method === "POST" && seg[3] === "storyboard-setujui") {
      const catatan = (JSON.parse((await readBody(req)) || "{}") as { catatan?: boolean }).catatan === true;
      if (!existsSync(p.voice)) return fail(res, 400, "voice.mp3 belum ada");
      if (harusAntre()) {
        if (sedangSibuk() && job?.slug === slug) return fail(res, 409, "proyek ini sedang dikerjakan sekarang");
        const q = antrekan({ jenis: "storyboard-setujui", slug, body: { catatan } });
        return send(res, 200, { antre: true, posisi: q.posisi, duplikat: q.duplikat, item: q.item });
      }
      const j = mulaiSetujuiDanRender(slug, [], catatan);
      return send(res, 200, { job: { id: j.id, cmd: j.cmd } });
    }
    if (method === "POST" && seg[3] === "review-ok") {
      const sp = statusProduksi(slug);
      if (sp.produksiJalan || sp.revisiJalan) return fail(res, 409, "tunggu proses render/revisi selesai dulu");
      if (!sp.published) return fail(res, 400, "video belum diterbitkan — selesaikan langkah 3 dulu");
      mkdirSync(p.build, { recursive: true });
      writeFileSync(join(p.build, "tinjau-ok.json"), JSON.stringify({ at: new Date().toISOString() }), "utf8");
      return send(res, 200, { ok: true });
    }
    if (method === "POST" && seg[3] === "use-voice") {
      const b = JSON.parse(await readBody(req)) as { file?: string };
      const f = resolve(p.audioDir, String(b.file ?? ""));
      if (!f.startsWith(p.audioDir + sep) || !existsSync(f) || !AUDIO_EXT.test(f)) return fail(res, 400, "file tidak valid");
      if (existsSync(p.voice)) return fail(res, 409, "voice.mp3 sudah ada");
      if (/\.mp3$/i.test(f)) renameSync(f, p.voice);
      else {
        const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", f, "-codec:a", "libmp3lame", "-q:a", "2", p.voice], { encoding: "utf8" });
        if (r.status !== 0) return fail(res, 400, "konversi ke mp3 gagal");
      }
      return send(res, 200, { ok: true });
    }
    if (method === "POST" && seg[3] === "claude") {
      const b = JSON.parse((await readBody(req)) || "{}") as Record<string, unknown>;
      const task = String(b.task ?? "");
      if (!["naskah", "video", "ask", "paket", "lanjut"].includes(task)) return fail(res, 400, "tugas tidak dikenal");
      const kurangKredit = await cekKreditSebelumMulai();
      if (kurangKredit) return fail(res, 400, kurangKredit);
      if (task === "lanjut") {
        const pend = pendingOf(slug);
        if (!pend) return fail(res, 400, "tidak ada pekerjaan yang terhenti di proyek ini");
        // akun Claude sudah diganti → tanda "kuota habis" milik akun lama tidak berlaku lagi
        if (pend.reason === "limit" && claudeQuotaActive()) {
          const acc = claudeAccount();
          if (acc && acc !== pend.account) saveAiConf({ claudeQuotaUntil: null, claudeQuotaMsg: null });
        }
      }
      if (task === "paket" && !sudahTerbit(slug)) return fail(res, 400, "video belum diterbitkan — selesaikan langkah 3 dulu");
      if (task === "video" && !existsSync(p.voice)) return fail(res, 400, "unggah suara (voice.mp3) dulu di langkah 2");
      if (task === "ask" && String(b.message ?? "").trim().length < 3) return fail(res, 400, "tulis pesannya dulu");
      // proyek MP3 yang belum diberi judul/nama folder: tugas video memakai alur "dari suara" (judul → nama folder → animasi)
      if (task === "video" && proyekSuaraBelumBernama(slug)) {
        if (!existsSync(p.captions)) return fail(res, 400, "transkripsi suara dulu (Langkah 2 → Ulangi transkripsi)");
        const nf = join(p.dir, "catatan-pemilik.txt");
        Object.assign(b, { dariSuara: true, style: studioDariNaskah(readFileSync(p.script, "utf8")), notes: existsSync(nf) ? readFileSync(nf, "utf8").trim().slice(0, 600) : "" });
      }
      if (task === "naskah") {
        const meta = scriptMeta(existsSync(p.script) ? readFileSync(p.script, "utf8") : "");
        Object.assign(b, { title: meta.title ?? slug, duration: meta.duration ?? 80, category: meta.category ?? "auto", placeholder: meta.category });
      }
      if (harusAntre()) {
        if (sedangSibuk() && job?.slug === slug) return fail(res, 409, "proyek ini sedang dikerjakan sekarang");
        const q = antrekan({ jenis: "claude", slug, task, body: b });
        return send(res, 200, { antre: true, posisi: q.posisi, duplikat: q.duplikat, item: q.item });
      }
      try {
        const j = startClaude(task, slug, b);
        return send(res, 200, { job: { id: j.id, cmd: j.cmd } });
      } catch (e) {
        return fail(res, 400, (e as Error).message);
      }
    }
    // alur "Sudah punya MP3": ulangi transkripsi (kode) lalu lanjut otomatis ke satu tugas AI
    if (method === "POST" && seg[3] === "transkrip-suara") {
      if (!existsSync(p.voice)) return fail(res, 400, "voice.mp3 belum ada");
      if (!pickEngine()) return fail(res, 400, noEngineMsg());
      const kurangKredit = await cekKreditSebelumMulai();
      if (kurangKredit) return fail(res, 400, kurangKredit);
      if (harusAntre()) {
        if (sedangSibuk() && job?.slug === slug) return fail(res, 409, "proyek ini sedang dikerjakan sekarang");
        const q = antrekan({ jenis: "dari-suara", slug });
        return send(res, 200, { antre: true, posisi: q.posisi, duplikat: q.duplikat, item: q.item });
      }
      const j = mulaiDariSuara(slug);
      return send(res, 200, { job: { id: j.id, cmd: j.cmd } });
    }
    if (method === "POST" && seg[3] === "run" && seg[4]) {
      const cmd = seg[4];
      const make = JOBS[cmd];
      if (!make) return fail(res, 400, `perintah tidak diizinkan: ${cmd}`);
      const b = JSON.parse((await readBody(req)) || "{}") as Record<string, unknown>;
      if (cmd === "clean" && b.confirm !== slug) return fail(res, 400, "ketik slug proyek untuk mengonfirmasi pembersihan");
      if ((cmd === "transcribe" || cmd === "render") && !existsSync(p.voice)) return fail(res, 400, "voice.mp3 belum ada");
      if (cmd === "terbitkan" && !existsSync(kandidatMp4(slug))) return fail(res, 400, "tidak ada kandidat render untuk diterbitkan");
      if (cmd === "clean" && sedangSibuk()) return fail(res, 409, `tunggu dulu: ${job!.cmd} ${job!.slug} masih berjalan (pembersihan tidak boleh bersamaan dengan render)`);
      if (cmd !== "clean" && harusAntre()) {
        if (sedangSibuk() && job?.slug === slug) return fail(res, 409, "proyek ini sedang dikerjakan sekarang");
        const q = antrekan({ jenis: "run", slug, cmd, body: b });
        return send(res, 200, { antre: true, posisi: q.posisi, duplikat: q.duplikat, item: q.item });
      }
      if (cmd === "clean") hapusAntreanProyek(slug);
      const j = cmd === "render" ? mulaiRenderDenganAutoQa(slug, make(b)) : startJob(cmd, slug, make(b));
      return send(res, 200, { job: { id: j.id, cmd } });
    }
  }
  return fail(res, 404, "API tidak dikenal");
};

const server = createServer((req, res) => {
  route(req, res).catch((e: unknown) => {
    if (!res.headersSent) fail(res, 500, (e as Error).message);
    else res.end();
  });
});
// ---------------------------------------------------------------- lanjut otomatis (pemilik 2026-12-16)
/** tugas yang terhenti karena limit dilanjutkan sendiri saat limit pulih atau setelah ganti akun Claude di studio */
const loginWatch: { from: string | null; until: number } = { from: null, until: 0 };
const AUTO_MAX = 3;
const autoResume = () => {
  if (job && job.endedAt === null) return;
  // Antrean eksplisit pemilik selalu didahulukan sebelum auto-resume (kecuali sedang dijeda)
  if (!antreanJeda() && bacaAntrean().length) {
    void prosesAntreanBerikutnya();
    return;
  }
  const live = existsSync(PROJECTS) ? readdirSync(PROJECTS).filter((d) => /^[a-z0-9-]+$/.test(d) && existsSync(proj(d).dir) && !existsSync(join(PROJECTS, d, TANDA_PINDAH))) : [];
  const cands = live
    .map((slug) => ({ slug, pend: pendingOf(slug) }))
    .filter((c): c is { slug: string; pend: Pending } => !!c.pend && c.pend.reason === "limit" && c.pend.auto < AUTO_MAX && Date.now() - Date.parse(c.pend.at) < 24 * 3600000)
    .sort((a, b) => Date.parse(b.pend.at) - Date.parse(a.pend.at));
  if (!cands.length) return;
  const { slug, pend } = cands[0];
  let why: string | null = null;
  if (pend.quotaUntil && Date.now() >= Date.parse(pend.quotaUntil) + 60000) why = "limit akun sudah pulih";
  if (!why && Date.now() < loginWatch.until) {
    const acc = claudeAccount();
    if (acc && acc !== loginWatch.from) {
      why = `akun Claude sudah diganti (${acc})`;
      loginWatch.until = 0;
      saveAiConf({ claudeQuotaUntil: null, claudeQuotaMsg: null });
    }
  }
  if (!why) return;
  const st = claudeState(slug);
  st.pending = { ...pend, auto: pend.auto + 1 };
  saveClaude(slug, st);
  try {
    appendFileSync(activityPath(slug), `\n↻ Lanjut otomatis (${why}) · percobaan ${pend.auto + 1}/${AUTO_MAX}\n`, "utf8");
    startClaude("lanjut", slug, {});
  } catch (e) {
    try {
      appendFileSync(activityPath(slug), `✖ Lanjut otomatis gagal dimulai: ${(e as Error).message}\n`, "utf8");
    } catch {
      /* abaikan */
    }
  }
};
setInterval(autoResume, 60000).unref();

// studio sudah menyala (mis. dibuka dua kali lewat peluncur tersembunyi): cukup buka browser lalu keluar.
// Jika dijalankan dengan --tunggu-port (dari /api/restart), coba ulang listen hingga 5 dtk menunggu proses lama melepas port.
let tungguPortCoba = 0;
server.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code !== "EADDRINUSE") throw e;
  if (args.includes("--tunggu-port") && tungguPortCoba < 20) {
    tungguPortCoba++;
    setTimeout(() => server.listen(PORT, "127.0.0.1"), 250);
    return;
  }
  const link = `http://127.0.0.1:${PORT}`;
  console.log(`studio sudah berjalan → ${link}`);
  if (args.includes("--open")) spawn(process.platform === "win32" ? `start "" "${link}"` : `xdg-open ${link}`, { shell: true, stdio: "ignore", detached: true }).unref();
  setTimeout(() => process.exit(0), 500);
});
server.listen(PORT, "127.0.0.1", () => {
  const link = `http://127.0.0.1:${PORT}`;
  console.log(`${edition().product} → ${link}   (Ctrl+C untuk berhenti)`);
  if (args.includes("--open")) spawn(process.platform === "win32" ? `start "" "${link}"` : `xdg-open ${link}`, { shell: true, stdio: "ignore", detached: true }).unref();
  if (!antreanJeda() && bacaAntrean().length) jadwalkanAntrean(2500);
});
