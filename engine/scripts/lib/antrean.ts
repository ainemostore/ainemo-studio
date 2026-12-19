/**
 * SISTEM ANTREAN OTOMATIS / JOB QUEUE (keputusan pemilik 2026-12-19, permanen):
 *  - Pengguna bisa membuat proyek baru (judul / unggah 1 atau banyak MP3 sekaligus), mengirim revisi, membuat
 *    animasi/render, atau paket unggah kapan saja meski proyek lain sedang berjalan — tanpa error menunggu.
 *  - Tugas baru disimpan persisten di `engine/.studio/antrean.json` (tidak ikut edisi jual, milik tiap pengguna)
 *    dan dijalankan berurutan satu per satu begitu pekerjaan aktif selesai 100%, sehingga 0 bentrok file bersama
 *    (`pribadi/index.tsx`, `.bundle/`) dan 0 bentrok GPU/VRAM.
 *  - Mendukung melihat daftar antrean, mengubah urutan prioritas (naik / turun / paling atas), membatalkan item,
 *    serta menjeda / melanjutkan antrean (`jeda`) tanpa menghentikan tugas yang sedang berjalan.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ENGINE, proj } from "./paths.ts";

export type JenisAntrean = "claude" | "dari-suara" | "run" | "storyboard-setujui";

export type ItemAntrean = {
  id: string;
  jenis: JenisAntrean;
  slug: string;
  judul: string;
  label: string;
  task?: string;
  cmd?: string;
  body?: Record<string, unknown>;
  dibuatAt: string;
};

type DataAntrean = { jeda: boolean; items: ItemAntrean[] };

const FILE_ANTREAN = join(ENGINE, ".studio", "antrean.json");
let seq = 0;

const bacaData = (): DataAntrean => {
  if (!existsSync(FILE_ANTREAN)) return { jeda: false, items: [] };
  try {
    const raw = JSON.parse(readFileSync(FILE_ANTREAN, "utf8")) as unknown;
    const jeda = !Array.isArray(raw) && !!raw && typeof raw === "object" && !!(raw as { jeda?: unknown }).jeda;
    const arr = Array.isArray(raw) ? raw : raw && typeof raw === "object" && Array.isArray((raw as { items?: unknown }).items) ? (raw as { items: unknown[] }).items : [];
    const items = (arr as ItemAntrean[]).filter((x) => {
      if (!x || typeof x.id !== "string" || typeof x.slug !== "string") return false;
      try {
        return existsSync(proj(x.slug).dir);
      } catch {
        return false;
      }
    });
    return { jeda, items };
  } catch {
    return { jeda: false, items: [] };
  }
};

const simpanData = (data: DataAntrean) => {
  mkdirSync(dirname(FILE_ANTREAN), { recursive: true });
  writeFileSync(FILE_ANTREAN, JSON.stringify(data, null, 2), "utf8");
};

/** Status jeda antrean (true = antrean berhenti mengambil item baru setelah tugas aktif selesai). */
export const antreanJeda = (): boolean => bacaData().jeda;

/** Ubah status jeda antrean (persisten di disk). */
export const setAntreanJeda = (jeda: boolean): boolean => {
  const d = bacaData();
  d.jeda = !!jeda;
  simpanData(d);
  return d.jeda;
};

/** Baca daftar antrean dari disk (otomatis menyaring proyek yang foldernya sudah dibersihkan). */
export const bacaAntrean = (): ItemAntrean[] => bacaData().items;

/** Simpan daftar antrean ke disk (mempertahankan status jeda). */
export const simpanAntrean = (items: ItemAntrean[]) => {
  const d = bacaData();
  d.items = items;
  simpanData(d);
};

const kunciDuplikat = (x: Pick<ItemAntrean, "jenis" | "slug" | "task" | "cmd" | "body">) =>
  `${x.slug}|${x.jenis}|${x.task ?? ""}|${x.cmd ?? ""}|${String(x.body?.message ?? "").trim().slice(0, 80)}`;

/** Tambahkan item ke ekor antrean (mencegah duplikat identik untuk proyek & tugas yang sama). */
export const tambahAntrean = (
  baru: Omit<ItemAntrean, "id" | "dibuatAt">,
): { item: ItemAntrean; posisi: number; duplikat: boolean; antrean: ItemAntrean[] } => {
  const d = bacaData();
  const k = kunciDuplikat(baru);
  const idx = d.items.findIndex((x) => kunciDuplikat(x) === k);
  if (idx >= 0) return { item: d.items[idx], posisi: idx + 1, duplikat: true, antrean: d.items };
  const item: ItemAntrean = {
    ...baru,
    id: `q-${Date.now()}-${++seq}`,
    dibuatAt: new Date().toISOString(),
  };
  d.items.push(item);
  simpanData(d);
  return { item, posisi: d.items.length, duplikat: false, antrean: d.items };
};

/** Ambil & keluarkan item terdepan dari antrean (FIFO). */
export const ambilBerikutnya = (): { item: ItemAntrean | null; antrean: ItemAntrean[] } => {
  const d = bacaData();
  const item = d.items.shift() ?? null;
  if (item) simpanData(d);
  return { item, antrean: d.items };
};

/** Hapus satu item antrean berdasarkan ID. */
export const hapusAntrean = (id: string): { ok: boolean; antrean: ItemAntrean[] } => {
  const d = bacaData();
  const next = d.items.filter((x) => x.id !== id);
  if (next.length === d.items.length) return { ok: false, antrean: d.items };
  d.items = next;
  simpanData(d);
  return { ok: true, antrean: d.items };
};

/** Hapus semua item antrean milik satu proyek (mis. saat proyek dibersihkan). */
export const hapusAntreanProyek = (slug: string): ItemAntrean[] => {
  const d = bacaData();
  const next = d.items.filter((x) => x.slug !== slug);
  if (next.length !== d.items.length) {
    d.items = next;
    simpanData(d);
  }
  return d.items;
};

/** Geser prioritas item di antrean: naik (-1), turun (+1), atau ke paling atas (indeks 0). */
export const geserAntrean = (id: string, arah: "naik" | "turun" | "atas"): { ok: boolean; antrean: ItemAntrean[] } => {
  const d = bacaData();
  const i = d.items.findIndex((x) => x.id === id);
  if (i < 0) return { ok: false, antrean: d.items };
  const target = arah === "atas" ? 0 : arah === "naik" ? Math.max(0, i - 1) : Math.min(d.items.length - 1, i + 1);
  if (target === i) return { ok: true, antrean: d.items };
  const [item] = d.items.splice(i, 1);
  d.items.splice(target, 0, item);
  simpanData(d);
  return { ok: true, antrean: d.items };
};

/** Kosongkan seluruh antrean yang menunggu. */
export const kosongkanAntrean = (): ItemAntrean[] => {
  const d = bacaData();
  d.items = [];
  simpanData(d);
  return [];
};
