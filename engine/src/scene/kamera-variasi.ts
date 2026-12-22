/**
 * VARIASI KAMERA panggung ber-lintasan sendiri (Gelombang 0B, bug 8, 2026-12-22): gerak yang dipilih rencana visual (rencana-geo.ts)
 * sekarang benar-benar dipakai Mesin Langit & mesin baru. Dulu tercatat di sidik visual tetapi kameranya selalu sama.
 * Sengaja kecil (±6°, ±8 % jarak) agar komposisi, garis fajar, dan label tetap di tempatnya. Murni (tanpa React/three).
 */
import type { GerakGeo } from "./rencana-geo.ts";

/** az/el derajat, jarak = pengali jarak kamera → titik bidik; [awal, akhir] */
type V = { az: [number, number]; el: [number, number]; jarak: [number, number] };
const T: Record<string, V> = {
  "orbit-kanan": { az: [-6, 6], el: [0, 1], jarak: [1.03, 1] },
  "orbit-kiri": { az: [6, -6], el: [1, 0], jarak: [1.03, 1] },
  dorong: { az: [-1.5, 1.5], el: [2.5, 0], jarak: [1.08, 1] },
  "tarik-ungkap": { az: [2, -2], el: [0, 2.5], jarak: [0.96, 1.1] },
  "crane-turun": { az: [-1, 1], el: [6, 0], jarak: [1.04, 1] },
  "crane-naik": { az: [1, -1], el: [0, 6], jarak: [1, 1.04] },
  spiral: { az: [-5, 5], el: [4, 0], jarak: [1.08, 1] },
};
const SETARA: Partial<Record<GerakGeo, string>> = {
  lintas: "orbit-kanan",
  "putar-atas": "orbit-kiri",
  "miring-dorong": "dorong",
  "globe-orbit": "orbit-kanan",
  "globe-melayang": "orbit-kiri",
  "globe-dorong": "dorong",
  "globe-tarik": "tarik-ungkap",
  "globe-naik": "crane-naik",
};
export const variasiGerak = (gerak: GerakGeo | null | undefined, seed: number, u: number, kekuatan = 1) => {
  const v = gerak ? (T[gerak] ?? T[SETARA[gerak] ?? ""]) : null;
  if (!v || kekuatan <= 0) return { az: 0, el: 0, jarak: 1 };
  const x = Math.min(1, Math.max(0, u));
  const k = 0.55 * x + 0.45 * x * x * (3 - 2 * x);
  const q = kekuatan * (0.85 + ((seed % 1000) / 1000) * 0.3);
  const L = (a: [number, number]) => a[0] + (a[1] - a[0]) * k;
  return { az: L(v.az) * q, el: L(v.el) * q, jarak: 1 + (L(v.jarak) - 1) * q };
};
