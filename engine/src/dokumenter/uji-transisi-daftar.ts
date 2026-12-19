/**
 * Urutan contoh transisi (data murni, dibaca UjiTransisi.tsx & perintah `pratinjau-transisi`) — Pratinjau transisi pemilik 2026-12-19.
 * Adegan i (i ≥ 1) masuk dengan URUTAN_TRANSISI[i]; transisinya selesai tepat di frame i·D.
 * zoom-mundur DIHAPUS pemilik 2026-12-19 (tidak dicontohkan lagi).
 */
import type { JenisModern, Arah } from "../scene/sutradara-transisi.ts";

export const D_CONTOH = 48;
export const URUTAN_TRANSISI: ({ jenis: JenisModern; arah?: Arah } | undefined)[] = [
  undefined,
  { jenis: "tempel", arah: "bawah" },
  { jenis: "dorong", arah: "atas" },
  { jenis: "geser-meja", arah: "kiri" },
  { jenis: "fokus" },
  { jenis: "kibas", arah: "kanan" },
  { jenis: "tembus" },
  { jenis: "sobek" },
  { jenis: "balik", arah: "kiri" },
  { jenis: "glitch" },
  { jenis: "cahaya" },
  { jenis: "iris" },
  { jenis: "putar", arah: "kanan" },
  { jenis: "tirai", arah: "kanan" },
];
/** jadwal tiap jenis: frame akhir transisi di video contoh */
export const JADWAL_CONTOH = URUTAN_TRANSISI.flatMap((m, i) => (m ? [{ jenis: m.jenis, akhir: i * D_CONTOH }] : []));
