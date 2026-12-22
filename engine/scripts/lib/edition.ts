/**
 * Edisi engine: "personal" (folder milik pemilik, tanpa lisensi) atau "kit" (paket yang dijual).
 *
 * Versi pribadi TIDAK punya nilai BAKED (null) → selalu "personal", tidak butuh lisensi, perilaku tidak berubah.
 * Saat membuat paket jual, kit/build-kit.ts mengganti baris BAKED di salinan paket dengan data produk
 * (nama produk, versi, kunci publik penjual). Berkas di folder pribadi tidak pernah diubah oleh build.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "./paths.ts";

export type EditionInfo = {
  edition: "personal" | "kit";
  product: string;
  version: string;
  /** kunci publik Ed25519 penjual (base64url, 32 byte) untuk memverifikasi lisensi */
  publicKey: string | null;
  /** awalan kunci lisensi, mis. "AINEMO" */
  prefix: string;
  vendor: string;
  support: string;
};

// prettier-ignore
const BAKED = {"product":"ainemo Studio","version":"1.2.11","publicKey":"HSQu0v7LGRBF1D-uC8B-qsyy7DyTuFXs7DaT6YeIZY4","prefix":"AINEMO","vendor":"ainemo.store","support":"Hubungi penjual lewat kontak di halaman pembelian (ainemo.store)."} as Partial<EditionInfo> | null; // edisi jual 1.2.11

let cached: EditionInfo | null = null;
export const edition = (): EditionInfo => {
  if (cached) return cached;
  cached = BAKED
    ? {
        edition: "kit",
        product: BAKED.product ?? "Studio",
        version: BAKED.version ?? "1.0.0",
        publicKey: BAKED.publicKey ?? null,
        prefix: BAKED.prefix ?? "KIT",
        vendor: BAKED.vendor ?? "",
        support: BAKED.support ?? "",
      }
    : { edition: "personal", product: "ainemo studio", version: "pribadi", publicKey: null, prefix: "", vendor: "", support: "" };
  return cached;
};
export const isKit = () => edition().edition === "kit";

// ---------------------------------------------------------------- pengaturan pengguna (nama channel, onboarding)
export type UserConfig = { channelName: string; handle: string; setupDone: boolean };
export const CONFIG_FILE = join(ROOT, "config.json");
export const readConfig = (): UserConfig => {
  const def: UserConfig = { channelName: "", handle: "", setupDone: false };
  if (!existsSync(CONFIG_FILE)) return def;
  try {
    return { ...def, ...(JSON.parse(readFileSync(CONFIG_FILE, "utf8")) as Partial<UserConfig>) };
  } catch {
    return def;
  }
};
export const writeConfig = (patch: Partial<UserConfig>) => {
  const next = { ...readConfig(), ...patch };
  mkdirSync(dirname(CONFIG_FILE), { recursive: true });
  writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2), "utf8");
  return next;
};
