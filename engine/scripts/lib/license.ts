/**
 * Lisensi offline untuk edisi jual (kit). Penjual menandatangani data pembeli dengan kunci privat Ed25519
 * (disimpan di folder kit/ milik penjual, TIDAK ikut paket); paket hanya membawa kunci publik untuk memverifikasi.
 *
 * Format kunci:  <PREFIX>-<base64url(JSON data)>.<base64url(tanda tangan)>
 * Data: { v:1, id, name, email, tier, issued, exp?, studio? }   — exp kosong = selamanya; studio = daftar id studio yang
 * dibeli (sejak 2026-12-16, tiga studio). Kunci lama tanpa `studio` = SEMUA studio (pembeli lama tidak dirugikan).
 *
 * Catatan jujur: verifikasi offline mencegah orang membuat kunci palsu, tetapi tidak mencegah kunci asli dibagikan.
 * Nama & email pembeli selalu tampil di studio sebagai pencegah. Edisi pribadi tidak pernah memeriksa lisensi.
 */
import { createPublicKey, verify } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { edition } from "./edition.ts";
import { ROOT } from "./paths.ts";
import { paketGaya } from "./paket-gaya.ts";
import { isStudio, STUDIO_IDS, STUDIOS, type StudioId } from "../../src/scene/studios.ts";

export type LicenseData = { v: 1; id: string; name: string; email: string; tier: string; issued: string; exp?: string | null; studio?: string[] | null };
export type LicenseStatus =
  | { required: false; ok: true }
  | { required: true; ok: true; data: LicenseData }
  | { required: true; ok: false; error: string; data?: LicenseData };

export const LICENSE_FILE = join(ROOT, "license.key");

const b64u = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");

/** periksa satu kunci lisensi terhadap kunci publik penjual */
export const checkKey = (raw: string, publicKey: string, prefix: string): { ok: true; data: LicenseData } | { ok: false; error: string; data?: LicenseData } => {
  const key = raw.replace(/\s+/g, "");
  if (!key) return { ok: false, error: "kunci lisensi kosong" };
  const head = `${prefix}-`;
  if (!key.startsWith(head)) return { ok: false, error: `kunci lisensi harus diawali "${head}"` };
  const [body, sig] = key.slice(head.length).split(".");
  if (!body || !sig) return { ok: false, error: "format kunci lisensi tidak lengkap (salin seluruhnya)" };
  let pub;
  try {
    pub = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: publicKey }, format: "jwk" });
  } catch {
    return { ok: false, error: "kunci publik produk rusak — hubungi penjual" };
  }
  let good = false;
  try {
    good = verify(null, Buffer.from(`${prefix}.${body}`), pub, b64u(sig));
  } catch {
    good = false;
  }
  if (!good) return { ok: false, error: "kunci lisensi tidak valid" };
  let data: LicenseData;
  try {
    data = JSON.parse(b64u(body).toString("utf8")) as LicenseData;
  } catch {
    return { ok: false, error: "isi kunci lisensi rusak" };
  }
  if (data.exp && Date.parse(data.exp) < Date.now()) return { ok: false, error: `lisensi berakhir pada ${data.exp.slice(0, 10)}`, data };
  return { ok: true, data };
};

export const licenseStatus = (): LicenseStatus => {
  const ed = edition();
  if (ed.edition !== "kit") return { required: false, ok: true };
  if (!ed.publicKey) return { required: true, ok: false, error: "paket tidak memiliki kunci publik — hubungi penjual" };
  if (!existsSync(LICENSE_FILE)) return { required: true, ok: false, error: "lisensi belum diaktifkan" };
  const r = checkKey(readFileSync(LICENSE_FILE, "utf8"), ed.publicKey, ed.prefix);
  return r.ok ? { required: true, ok: true, data: r.data } : { required: true, ok: false, error: r.error, data: r.data };
};

/** simpan kunci bila valid; mengembalikan status baru */
export const activateLicense = (raw: string): LicenseStatus => {
  const ed = edition();
  if (ed.edition !== "kit" || !ed.publicKey) return licenseStatus();
  const r = checkKey(raw, ed.publicKey, ed.prefix);
  if (!r.ok) return { required: true, ok: false, error: r.error, data: r.data };
  writeFileSync(LICENSE_FILE, raw.replace(/\s+/g, "") + "\n", "utf8");
  return { required: true, ok: true, data: r.data };
};

/** untuk CLI: hentikan perintah produksi bila edisi jual belum berlisensi */
export const requireLicense = (cmd: string) => {
  const st = licenseStatus();
  if (st.ok) return;
  console.error(`✖ ${edition().product}: ${st.error}. Buka studio (Buka Studio.vbs) → Pengaturan awal → Lisensi. (perintah: ${cmd})`);
  process.exit(3);
};

/** studio yang boleh dipakai: edisi pribadi = semua; edisi jual = sesuai lisensi (kunci lama tanpa daftar = semua) */
export const studioBerlisensi = (): StudioId[] => {
  const st = licenseStatus();
  if (!st.required) return [...STUDIO_IDS];
  if (!st.ok) return [];
  const own = st.data.studio;
  if (!Array.isArray(own)) return [...STUDIO_IDS];
  // keputusan pemilik 2026-12-17: kunci yang memuat ketiga studio awal (= "semua" sebelum studio ke-4) membuka SEMUA studio,
  // termasuk studio baru (Anatomi 3D dan seterusnya)
  if (["sinematik-manekin", "bedah-mekanisme", "geografi-3d"].every((x) => own.includes(x))) return [...STUDIO_IDS];
  return STUDIO_IDS.filter((id) => own.includes(id));
};

/** untuk CLI: hentikan perintah bila studio proyek tidak termasuk lisensi, atau paket gayanya belum dipasang */
export const requireStudio = (id: string, cmd: string) => {
  if (!isStudio(id)) return;
  if (!studioBerlisensi().includes(id)) {
    console.error(`✖ ${edition().product}: studio ${STUDIOS[id].nama} tidak termasuk lisensimu. Hubungi penjual untuk menambah studio ini. (perintah: ${cmd})`);
    process.exit(3);
  }
  if (!paketGaya(ROOT).terpasang(id)) {
    console.error(`✖ ${edition().product}: paket gaya ${STUDIOS[id].nama} belum dipasang. Buka studio → ⚙ Pengaturan → Paket gaya → Pasang paket (ZIP ainemo-gaya-${STUDIOS[id].pendek}-…). (perintah: ${cmd})`);
    process.exit(3);
  }
};
