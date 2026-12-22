/**
 * PEMERIKSA GEOGRAFI · DAFTAR MODUL (Gelombang 0B, 2026-12-22). Setiap mesin baru (Air & Elevasi, Wilayah Waktu, …) menambah SATU file
 * di folder ini lalu didaftarkan di MODUL_PERIKSA, sehingga aturan mesin lama tidak tersentuh. Murni (tanpa React/three/fs).
 */
import type { Negara } from "../../bumi/geo-core.ts";
import type { SceneSpec } from "../../../scene/schema.ts";
import { modulLangit } from "./langit.ts";
import type { kalimatCaption } from "./narasi.ts";
import { modulSejarah } from "./sejarah.ts";

export type KonteksAdegan = {
  /** `adegan "x"` untuk awal pesan */
  id: string;
  s: SceneSpec;
  /** params asli scene.json */
  p: Record<string, unknown>;
  /** params setelah kunci andalan diterapkan */
  params: Record<string, unknown>;
  kategori: string;
  judul: string;
  /** kalimat narasi yang terdengar di adegan ini */
  teksKal: string;
  tok: string[][];
  /** false = belum ada caption (pemeriksaan ucapan dilewati) */
  cek: boolean;
  kalimat: ReturnType<typeof kalimatCaption>;
  sampaiDtk: number;
  negara: Negara[] | null;
  errors: string[];
  warnings: string[];
  info: string[];
};
export type ModulPeriksa = { id: string; untuk: (k: KonteksAdegan) => boolean; periksa: (k: KonteksAdegan) => void };

export const MODUL_PERIKSA: ModulPeriksa[] = [modulLangit, modulSejarah];
