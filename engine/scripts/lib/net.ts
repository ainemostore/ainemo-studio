/**
 * Pengunduh jaringan tahan banting + pengunci proses global (keputusan pemilik 2026-12-20):
 *  - `fetchTahanBanting`: retry 4× dengan exponential backoff + timeout 20 dtk agar koneksi berkedip tidak menggagalkan Langkah 3.
 *  - `tulisAtomik`: tulis dulu ke `<path>.tmp.<pid>` lalu rename atomik sehingga file aset tidak pernah korup setengah jadi.
 *  - `kunciProsesRender`: lockfile global di `engine/.studio/render.lock` untuk mencegah `render`, `render-cek`, `storyboard`,
 *    dan `still` berjalan bersamaan dan saling menimpa folder `public/projects/` atau `.bundle/`.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ENGINE } from "./paths.ts";

const tidur = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export type FetchOpsi = {
  headers?: Record<string, string>;
  timeoutMs?: number;
  percobaan?: number;
  /** status HTTP yang tidak perlu di-retry (mis. 404 = memang tidak ada) */
  janganUlangStatus?: number[];
  log?: (s: string) => void;
  label?: string;
};

/** Unduh URL dengan auto-retry + backoff bertingkat + timeout; melempar error hanya setelah seluruh percobaan habis. */
export const fetchTahanBanting = async (url: string, opsi: FetchOpsi = {}): Promise<Response> => {
  const maks = Math.max(1, opsi.percobaan ?? 4);
  const timeoutMs = opsi.timeoutMs ?? 20000;
  const skip = new Set(opsi.janganUlangStatus ?? [404]);
  let lastErr: unknown = null;
  for (let i = 1; i <= maks; i++) {
    try {
      const r = await fetch(url, { headers: opsi.headers, signal: AbortSignal.timeout(timeoutMs) });
      if (r.ok || skip.has(r.status)) return r;
      lastErr = new Error(`HTTP ${r.status}`);
      // 4xx selain 408/429 tidak akan sembuh dengan retry
      if (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) return r;
    } catch (e) {
      lastErr = e;
    }
    if (i < maks) {
      const jeda = Math.min(8000, 600 * 2 ** (i - 1));
      if (i === 1 && opsi.log && opsi.label) opsi.log(`  ↻ koneksi tersendat saat mengunduh ${opsi.label}, mencoba ulang otomatis…`);
      await tidur(jeda);
    }
  }
  const msg = lastErr instanceof Error ? lastErr.message : String(lastErr ?? "gagal terhubung");
  throw new Error(`gagal mengunduh ${opsi.label ?? url} setelah ${maks}× percobaan (${msg})`);
};

/** Tulis buffer/string secara atomik (tulis ke .tmp lalu rename) agar file aset tidak pernah korup setengah jadi. */
export const tulisAtomik = (tujuan: string, isi: Buffer | string) => {
  mkdirSync(dirname(tujuan), { recursive: true });
  const tmp = `${tujuan}.tmp.${process.pid}.${Date.now()}`;
  try {
    writeFileSync(tmp, isi);
    renameSync(tmp, tujuan);
  } catch (e) {
    try {
      rmSync(tmp, { force: true });
    } catch {
      /* abaikan */
    }
    throw e;
  }
};

// ------------------------------------------------------------------ lockfile global anti-bentrok proses render
const LOCK_FILE = join(ENGINE, ".studio", "render.lock");

const pidHidup = (pid: number): boolean => {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
};

export type InfoLock = { pid: number; cmd: string; slug: string; at: string };

export const bacaLockRender = (): InfoLock | null => {
  if (!existsSync(LOCK_FILE)) return null;
  try {
    const info = JSON.parse(readFileSync(LOCK_FILE, "utf8")) as InfoLock;
    if (!info || typeof info.pid !== "number") return null;
    if (!pidHidup(info.pid)) {
      // proses lama sudah mati (mis. crash/dimatikan): bersihkan lock basi otomatis
      try {
        rmSync(LOCK_FILE, { force: true });
      } catch {
        /* abaikan */
      }
      return null;
    }
    return info;
  } catch {
    return null;
  }
};

/**
 * Ambil kunci proses tunggal untuk perintah yang menyentuh `public/projects/` & `.bundle/`.
 * Bila proses lain sedang berjalan, tunggu sebentar (hingga `tungguMs`) sebelum menolak dengan pesan jelas.
 * Mengembalikan fungsi `lepas()` yang aman dipanggil berulang kali.
 */
export const kunciProsesRender = async (cmd: string, slug: string, log: (s: string) => void, tungguMs = 45000): Promise<() => void> => {
  const mulai = Date.now();
  let sudahLog = false;
  while (true) {
    const aktif = bacaLockRender();
    if (!aktif || aktif.pid === process.pid) break;
    if (Date.now() - mulai >= tungguMs) {
      throw new Error(`proses lain sedang memakai mesin render (${aktif.cmd} ${aktif.slug}, PID ${aktif.pid}) — tunggu selesai dulu agar file proyek tidak saling timpa`);
    }
    if (!sudahLog) {
      log(`⏳ menunggu proses lain selesai (${aktif.cmd} ${aktif.slug})…`);
      sudahLog = true;
    }
    await tidur(1500);
  }
  mkdirSync(dirname(LOCK_FILE), { recursive: true });
  const info: InfoLock = { pid: process.pid, cmd, slug, at: new Date().toISOString() };
  tulisAtomik(LOCK_FILE, JSON.stringify(info));
  let lepasSudah = false;
  const lepas = () => {
    if (lepasSudah) return;
    lepasSudah = true;
    try {
      const cur = existsSync(LOCK_FILE) ? (JSON.parse(readFileSync(LOCK_FILE, "utf8")) as InfoLock) : null;
      if (cur?.pid === process.pid) rmSync(LOCK_FILE, { force: true });
    } catch {
      /* abaikan */
    }
  };
  process.once("exit", lepas);
  return lepas;
};
