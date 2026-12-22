/**
 * PERSETUJUAN PEMILIK (keputusan pemilik 2026-12-17, usulan nomor 4–5; diperluas seragam ke semua 5 studio 2026-12-20):
 * menyetujui storyboard dan galeri uji hanya boleh dari tombol studio. Studio membuat token acak setiap kali menyala,
 * menyimpan SIDIKNYA (bukan tokennya) di engine/.studio/pemilik.sha, dan hanya memberikan token itu ke proses persetujuan
 * yang ia jalankan sendiri (env AINEMO_PEMILIK). Tugas AI tidak pernah menerima token → AI tidak bisa menyetujui
 * storyboard/galeri atas nama pemilik.
 */
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ENGINE, proj } from "./paths.ts";

const SHA_FILE = join(ENGINE, ".studio", "pemilik.sha");
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** dipanggil studio saat menyala: token baru (lama tidak berlaku lagi) */
export const buatTokenPemilik = () => {
  const t = randomBytes(24).toString("hex");
  mkdirSync(dirname(SHA_FILE), { recursive: true });
  writeFileSync(SHA_FILE, sha(t), "utf8");
  return t;
};
/** proses ini dijalankan dari tombol pemilik di studio? */
export const dariPemilik = () => {
  const t = process.env.AINEMO_PEMILIK;
  return !!t && existsSync(SHA_FILE) && readFileSync(SHA_FILE, "utf8").trim() === sha(t);
};

// ------------------------------------------------------------------ storyboard
export type StatusStoryboard = { hash: string; garam: number; at: string; masalah: string[]; ok: boolean; adegan: number; /** 5 putaran habis & masih ada sisa: pemilik boleh memutuskan tetap render (2026-12-22) */ batas?: boolean };
const sbFile = (slug: string) => join(proj(slug).build, "storyboard.json");
const okFile = (slug: string) => join(proj(slug).build, "storyboard-ok.json");

/**
 * scene.json TANPA bagian bunyi (pemilik 2026-12-22): mengubah musik/SFX/suasana tidak mengubah gambar, jadi storyboard yang
 * sudah bersih & disetujui tidak perlu diulang. `params.suasana` = bunyi suasana, kecuali kode adegan memakainya untuk cahaya.
 */
export const tanpaBunyi = (slug: string, teks: string): Record<string, unknown> => {
  const j = JSON.parse(teks || "{}") as Record<string, unknown> & { scenes?: Record<string, unknown>[] };
  delete j.audio;
  const kode = join(ENGINE, "src", "cinematic", "pribadi", `${slug}.tsx`);
  const suasanaVisual = existsSync(kode) && /(params|\bp)\??\.suasana|\{[^}]*\bsuasana\b[^}]*\}\s*=\s*params/.test(readFileSync(kode, "utf8"));
  for (const s of j.scenes ?? []) {
    delete s.sfx;
    const p = s.params as Record<string, unknown> | undefined;
    if (p) {
      delete p.bunyi;
      if (!suasanaVisual) delete p.suasana;
    }
  }
  return j;
};

/** sidik isi storyboard: scene.json + caption + kode adegan pribadi (jika ada) + garam rencana visual (berubah = storyboard harus disetujui ulang) */
export const hashStoryboard = (slug: string, garam: number, caraLama = false) => {
  const p = proj(slug);
  const h = createHash("sha1");
  let isi = existsSync(p.scene) ? readFileSync(p.scene, "utf8").replace(/\r\n/g, "\n") : "";
  if (!caraLama && isi)
    try {
      isi = JSON.stringify(tanpaBunyi(slug, isi));
    } catch {
      /* scene.json sedang ditulis: pakai teks apa adanya */
    }
  h.update(isi);
  h.update("\n#caption\n");
  h.update(existsSync(p.captions) ? readFileSync(p.captions, "utf8").replace(/\r\n/g, "\n") : "");
  const kodePribadi = join(ENGINE, "src", "cinematic", "pribadi", `${slug}.tsx`);
  if (existsSync(kodePribadi)) {
    h.update("\n#pribadi\n");
    // pindah rumah Geografi (2026-12-22): alamat impor baru dihitung sama dengan alamat lama → persetujuan pemilik tidak hangus
    h.update(readFileSync(kodePribadi, "utf8").replace(/\r\n/g, "\n").replace(/"\.\.\/\.\.\/geografi\/(data|aturan)\//g, '"../../scene/').replace(/"\.\.\/\.\.\/geografi\/[a-z]+\//g, '"../'));
  }
  h.update(`\n#garam ${garam}`);
  return h.digest("hex").slice(0, 16);
};
/** isi proyek masih sama dengan sidik tersimpan? (sidik cara lama sebelum 2026-12-22 tetap diterima, persetujuan lama tidak hangus) */
export const cocokStoryboard = (slug: string, garam: number, hash: string | undefined) => !!hash && (hashStoryboard(slug, garam) === hash || hashStoryboard(slug, garam, true) === hash);
export const bacaStoryboard = (slug: string): StatusStoryboard | null => {
  try {
    return existsSync(sbFile(slug)) ? (JSON.parse(readFileSync(sbFile(slug), "utf8")) as StatusStoryboard) : null;
  } catch {
    return null;
  }
};
export const simpanStoryboard = (slug: string, s: StatusStoryboard) => {
  mkdirSync(proj(slug).build, { recursive: true });
  writeFileSync(sbFile(slug), JSON.stringify(s, null, 1), "utf8");
};
export const bacaSetuju = (slug: string): { hash: string; at: string; /** disetujui pemilik walau masih ada sisa masalah */ catatan?: boolean; /** sidik termasuk bunyi saat terakhir dirender: berbeda = perlu render ulang walau gambar sama */ isiPenuh?: string } | null => {
  try {
    return existsSync(okFile(slug)) ? (JSON.parse(readFileSync(okFile(slug), "utf8")) as { hash: string; at: string; catatan?: boolean; isiPenuh?: string }) : null;
  } catch {
    return null;
  }
};
/**
 * Apakah storyboard terbaru sudah disetujui pemilik dan isinya belum diubah sesudahnya?
 * Berbasis ISI (`hashStoryboard`: scene.json + captions.json + kode pribadi + garam) + status `sb.ok` — BUKAN jam
 * pembuatan file — sehingga menjalankan ulang `storyboard` pada adegan yang 100% identik tidak pernah menghanguskan
 * persetujuan atau memicu deadlock tombol (perbaikan pemilik 2026-12-20).
 */
export const storyboardSudahDisetujui = (slug: string, garam: number) => {
  const sb = bacaStoryboard(slug);
  const ok = bacaSetuju(slug);
  if (!sb || !ok || !(sb.ok || ok.catatan)) return false;
  return ok.hash === sb.hash && cocokStoryboard(slug, garam, sb.hash);
};
/** gambar sudah disetujui, tetapi musik/SFX berubah sejak render terakhir → cukup render ulang, storyboard tidak perlu diulang */
export const bunyiBerubah = (slug: string, garam: number) => {
  const ok = bacaSetuju(slug);
  return !!ok && storyboardSudahDisetujui(slug, garam) && (ok.isiPenuh ?? ok.hash) !== hashStoryboard(slug, garam, true);
};
export const simpanSetuju = (slug: string, hash: string, isiPenuh: string, catatan = false) => {
  mkdirSync(proj(slug).build, { recursive: true });
  writeFileSync(okFile(slug), JSON.stringify({ hash, isiPenuh, at: new Date().toISOString(), ...(catatan ? { catatan } : {}) }, null, 1), "utf8");
};
