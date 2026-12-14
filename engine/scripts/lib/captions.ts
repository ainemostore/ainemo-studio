/**
 * Transkripsi voice-over → caption per kata (Whisper WebGPU, lokal di GPU),
 * koreksi ejaan dengan menyejajarkan ke naskah, dan ekspor SRT.
 */
import { readFileSync } from "node:fs";
import { normWord } from "../../src/scene/timing.ts";
import type { CaptionWord } from "../../src/scene/schema.ts";

/** Ambil teks narasi dari script.md (bagian "## Narasi"). */
export const readNarration = (scriptMd: string) => {
  const m = scriptMd.match(/^##\s*Narasi\s*$([\s\S]*?)(?=^##\s|$(?![\s\S]))/im);
  const body = (m ? m[1] : "").replace(/<!--[\s\S]*?-->/g, "").replace(/\[[^\]]*\]/g, " ");
  return body
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && normWord(w).length > 0);
};

/** Teks narasi utuh (paragraf dipertahankan) untuk ditempel ke ElevenLabs. */
export const narrationText = (scriptMd: string) => {
  const m = scriptMd.match(/^##\s*Narasi\s*$([\s\S]*?)(?=^##\s|$(?![\s\S]))/im);
  return (m ? m[1] : "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(/\r?\n\s*\r?\n/)
    .map((para) => para.replace(/\s+/g, " ").trim())
    .filter((para) => para.length > 0)
    .join("\n\n");
};

export const countWords = (scriptMd: string) => readNarration(scriptMd).length;

const similar = (a: string, b: string) => {
  if (a === b) return 0;
  if (!a || !b) return 1;
  // jarak Levenshtein ternormalisasi
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  const d = dp[a.length][b.length] / Math.max(a.length, b.length);
  return d <= 0.4 ? 0.4 : 1;
};

/**
 * Sejajarkan kata caption (timing dari audio) dengan kata naskah (ejaan benar).
 * Kata naskah yang tak berpasangan ditempel ke caption terdekat (mis. "2.000" ↔ "dua ribu").
 */
// ---------- normalisasi token Whisper sebelum penyelarasan ----------
const SATUAN = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
/** angka → kata bahasa Indonesia (terbilang), 0 … 999 miliar */
export const terbilang = (n: number): string => {
  const rest = (r: number) => (r ? ` ${terbilang(r)}` : "");
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${terbilang(n - 10)} belas`;
  if (n < 100) return `${terbilang(Math.floor(n / 10))} puluh${rest(n % 10)}`;
  if (n < 200) return `seratus${rest(n - 100)}`;
  if (n < 1000) return `${terbilang(Math.floor(n / 100))} ratus${rest(n % 100)}`;
  if (n < 2000) return `seribu${rest(n - 1000)}`;
  if (n < 1e6) return `${terbilang(Math.floor(n / 1000))} ribu${rest(n % 1000)}`;
  if (n < 1e9) return `${terbilang(Math.floor(n / 1e6))} juta${rest(n % 1e6)}`;
  return `${terbilang(Math.floor(n / 1e9))} miliar${rest(n % 1e9)}`;
};

/** "7.000" / "69" / "80%" / "2,5" → kata-kata; null bila bukan angka */
const numberWords = (core: string): string[] | null => {
  const m = core.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(%)?$/);
  if (!m) return null;
  const whole = Number(m[1].replace(/\./g, ""));
  if (!Number.isFinite(whole) || whole >= 1e12) return null;
  const words = terbilang(whole).split(" ");
  if (m[2]) words.push("koma", ...m[2].split("").map((d) => SATUAN[Number(d)]));
  if (m[3]) words.push("persen");
  return words;
};

/**
 * Rapikan token Whisper: (1) potongan lanjutan (" -paru", " .000") digabung ke token sebelumnya;
 * (2) angka diganti kata & waktunya dibagi rata per kata, agar sejajar 1:1 dengan naskah.
 */
/**
 * Whisper berpotongan (chunk) kadang mentranskripsi ulang wilayah yang sama: token tiba-tiba mundur waktunya
 * ("…juta orang. dan banyak yang memiliki." lalu "Di Indonesia…" lagi dari 45,3 dtk). Salinan pertama terpotong di
 * batas chunk, jadi yang dibuang adalah token lama yang dimulai pada/sesudah titik mundur; potongan berikutnya dipakai.
 */
export const dedupeOverlaps = (caps: CaptionWord[]) => {
  const out: CaptionWord[] = [];
  let dropped = 0;
  for (const c of caps) {
    const last = out[out.length - 1];
    if (last && c.startMs < last.startMs - 20) {
      while (out.length && out[out.length - 1].startMs >= c.startMs - 20) {
        out.pop();
        dropped++;
      }
    }
    out.push(c);
  }
  return { captions: out, dropped };
};

export const normalizeWhisper = (rawCaps: CaptionWord[]): CaptionWord[] => {
  const caps = dedupeOverlaps(rawCaps).captions;
  const merged: CaptionWord[] = [];
  for (const c of caps) {
    const tr = c.text.trim();
    const prev = merged[merged.length - 1];
    if (prev && /^[-.,][\p{L}\p{N}]/u.test(tr)) {
      merged[merged.length - 1] = { ...prev, text: prev.text + tr, endMs: c.endMs };
    } else merged.push({ ...c });
  }
  const out: CaptionWord[] = [];
  for (const c of merged) {
    const tr = c.text.trim();
    const mm = tr.match(/^(.*?)([.,!?;:]*)$/);
    const core = mm ? mm[1] : tr;
    const tail = mm ? mm[2] : "";
    const words = numberWords(core);
    if (!words) {
      out.push(c);
      continue;
    }
    const lead = c.text.startsWith(" ") || out.length > 0 ? " " : "";
    const total = words.reduce((a, w) => a + w.length, 0);
    let t = c.startMs;
    words.forEach((w, k) => {
      const dur = ((c.endMs - c.startMs) * w.length) / total;
      const end = k === words.length - 1 ? c.endMs : t + dur;
      out.push({ ...c, text: `${k === 0 ? lead : " "}${w}${k === words.length - 1 ? tail : ""}`, startMs: Math.round(t), endMs: Math.round(end), timestampMs: Math.round((t + end) / 2) });
      t = end;
    });
  }
  return out;
};

export const alignToScript = (rawCaps: CaptionWord[], script: string[]) => {
  const caps = normalizeWhisper(rawCaps);
  const A = caps.map((c) => normWord(c.text));
  const B = script.map(normWord);
  const n = A.length;
  const m = B.length;
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const move = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)); // 1 diag, 2 up(del cap), 3 left(del script)
  for (let i = 1; i <= n; i++) {
    cost[i][0] = i;
    move[i][0] = 2;
  }
  for (let j = 1; j <= m; j++) {
    cost[0][j] = j;
    move[0][j] = 3;
  }
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++) {
      const d = cost[i - 1][j - 1] + similar(A[i - 1], B[j - 1]);
      const u = cost[i - 1][j] + 1;
      const l = cost[i][j - 1] + 1;
      if (d <= u && d <= l) {
        cost[i][j] = d;
        move[i][j] = 1;
      } else if (u <= l) {
        cost[i][j] = u;
        move[i][j] = 2;
      } else {
        cost[i][j] = l;
        move[i][j] = 3;
      }
    }
  const assigned: string[][] = caps.map(() => []);
  let exact = 0;
  let i = n;
  let j = m;
  let pendingLeft: string[] = [];
  while (i > 0 || j > 0) {
    const mv = move[i][j];
    if (mv === 1) {
      if (A[i - 1] === B[j - 1]) exact++;
      assigned[i - 1].unshift(script[j - 1], ...pendingLeft);
      pendingLeft = [];
      i--;
      j--;
    } else if (mv === 2) {
      i--;
    } else {
      // kata naskah tanpa pasangan → gabung ke caption berikutnya yang sudah diproses (kanan) atau kiri
      pendingLeft.unshift(script[j - 1]);
      j--;
    }
  }
  if (pendingLeft.length && assigned.length) assigned[0].unshift(...pendingLeft);
  // kata yang menempel melewati akhir kalimat ("berhenti. Dua") pindah ke caption berikutnya
  for (let k = 0; k < assigned.length - 1; k++) {
    const cut = assigned[k].findIndex((w, x) => x < assigned[k].length - 1 && /[.!?]$/.test(w));
    if (cut >= 0) assigned[k + 1].unshift(...assigned[k].splice(cut + 1));
  }
  const quality = m ? exact / m : 0;
  if (quality < 0.55) return { captions: caps, quality, applied: false };
  const out = caps.map((c, k) => {
    if (assigned[k].length === 0) return c;
    // tanda baca dipertahankan (penanda akhir kalimat untuk paging); disembunyikan saat tampil
    const text = assigned[k].join(" ");
    return { ...c, text: (k === 0 ? "" : " ") + text };
  });
  return { captions: out, quality, applied: true };
};

export const transcribeVoice = async (voicePath: string, model: string, onLog: (s: string) => void, language = "indonesian") => {
  const { registerMediabunnyServer } = await import("@mediabunny/server");
  const wg = await import("@remotion/whisper-webgpu");
  const mb = await import("mediabunny");
  registerMediabunnyServer();
  const support = await wg.canUseWhisperWebGpu();
  if (!support.supported) throw new Error(`WebGPU tidak tersedia untuk Whisper: ${support.detailedReason}`);

  const chunks: { startFrame: number; waveform: Float32Array }[] = [];
  const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.FilePathSource(voicePath) });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error("voice.mp3 tidak berisi trek audio");
    const conv = await mb.Conversion.init({
      input,
      output: new mb.Output({ format: new mb.WavOutputFormat(), target: new mb.NullTarget() }),
      video: { discard: true },
      audio: (tr) =>
        tr.id !== track.id
          ? { discard: true }
          : {
              codec: "pcm-f32",
              forceTranscode: true,
              numberOfChannels: 1,
              sampleFormat: "f32",
              sampleRate: wg.WHISPER_WEBGPU_SAMPLE_RATE,
              process: (sample) => {
                const w = new Float32Array(sample.allocationSize({ format: "f32", planeIndex: 0 }) / 4);
                sample.copyTo(w, { format: "f32", planeIndex: 0 });
                chunks.push({ startFrame: Math.round(sample.timestamp * wg.WHISPER_WEBGPU_SAMPLE_RATE), waveform: w });
                return sample;
              },
            },
    });
    if (!conv.isValid) throw new Error("audio voice.mp3 tidak bisa didekode");
    await conv.execute();
  } finally {
    input.dispose();
  }
  const len = chunks.reduce((mx, c) => Math.max(mx, c.startFrame + c.waveform.length), 0);
  const wave = new Float32Array(len);
  for (const c of chunks) {
    const ds = Math.max(0, c.startFrame);
    const ss = Math.max(0, -c.startFrame);
    const n = Math.min(c.waveform.length - ss, wave.length - ds);
    if (n > 0) wave.set(c.waveform.subarray(ss, ss + n), ds);
  }
  const mdl = model as Parameters<typeof wg.downloadWhisperModel>[0]["model"];
  onLog(`model ${mdl}: memeriksa/mengunduh…`);
  let lastPct = -10;
  await wg.downloadWhisperModel({
    model: mdl,
    onProgress: (p) => {
      const pct = Math.floor(((p as { progress?: number }).progress ?? 0) * 100);
      if (pct >= lastPct + 10) {
        lastPct = pct;
        onLog(`  unduh ${pct}%`);
      }
    },
  });
  onLog(`mentranskripsi (bahasa: ${language})…`);
  const tr = await wg.transcribe({ channelWaveform: wave, model: mdl, language });
  await wg.disposeWhisperModel({ model: mdl });
  const { captions } = wg.toCaptions({ whisperWebGpuOutput: tr });
  return { captions: captions as CaptionWord[], durationSec: len / wg.WHISPER_WEBGPU_SAMPLE_RATE };
};

const srtTime = (ms: number) => {
  const h = Math.floor(ms / 3600000);
  const mm = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = Math.floor(ms % 1000);
  const p = (x: number, l = 2) => String(x).padStart(l, "0");
  return `${p(h)}:${p(mm)}:${p(s)},${p(r, 3)}`;
};

/** SRT baris pendek (≤ 42 karakter / ≤ 3 dtk, putus di tanda baca) untuk diunggah ke platform. */
export const toSrt = (caps: CaptionWord[]) => {
  const lines: CaptionWord[][] = [];
  let cur: CaptionWord[] = [];
  const text = (l: CaptionWord[]) => l.map((c) => c.text).join("").trim();
  for (const c of caps) {
    const next = [...cur, c];
    const tooLong = text(next).length > 42 || (cur.length > 0 && c.endMs - cur[0].startMs > 3000);
    const gap = cur.length > 0 && c.startMs - cur[cur.length - 1].endMs > 600;
    if (cur.length && (tooLong || gap)) {
      lines.push(cur);
      cur = [c];
    } else cur = next;
    if (/[.!?]$/.test(c.text.trim())) {
      lines.push(cur);
      cur = [];
    }
  }
  if (cur.length) lines.push(cur);
  return lines
    .map((l, i) => `${i + 1}\n${srtTime(l[0].startMs)} --> ${srtTime(l[l.length - 1].endMs)}\n${text(l)}\n`)
    .join("\n");
};

export const readJson = <T>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;
