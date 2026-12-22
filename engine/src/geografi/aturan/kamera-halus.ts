/**
 * PENGAWAS KAMERA ANTI-PATAH (keputusan pemilik 2026-12-21, permanen di Studio Geografi 3D):
 * Fungsi murni (tanpa React/JSX/DOM) yang menyampling lintasan kamera per frame (30 fps) untuk mendeteksi
 * lompatan / sentakan patah-patah (`snap`) pada posisi maupun arah bidik kamera sebelum video dirender penuh.
 */
export type Titik3 = { x: number; y: number; z: number };
export type PoseKamera = { pos: Titik3; look: Titik3 };

const jarak3 = (a: Titik3, b: Titik3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const sudutArah = (a: Titik3, b: Titik3) => {
  const la = Math.hypot(a.x, a.y, a.z) || 1;
  const lb = Math.hypot(b.x, b.y, b.z) || 1;
  const dot = Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / (la * lb)));
  return Math.acos(dot);
};

/**
 * Memeriksa lintasan fungsi `arahan(t)` dari detik 0,35 sampai akhir adegan pada `fps` (bawaan 30 fps).
 * Bila ada lonjakan mendadak (snap / patah-patah > 4,2× gerak normal dalam 1 frame atau sudut bidik melompat > ~7°/frame),
 * mengembalikan pesan masalah QA agar langsung ditahan di storyboard sebelum dirender ke MP4.
 */
export const periksaLonjakanKamera = (
  arahan: ((t: number) => PoseKamera) | null | undefined,
  dur: number,
  fps = 30,
  /** skala dunia adegan (jarak kamera wajar ÷ ±6 unit). 1 = panggung peta/alam; adegan rapat (terbang di planet, zoom gerhana) < 1 */
  skala = 1,
): string | null => {
  if (!arahan || dur < 0.8) return null;
  const dt = 1 / Math.max(15, fps);
  const t0 = 0.35;
  const t1 = Math.max(t0 + dt * 6, dur - 0.12);
  const poses: { t: number; pos: Titik3; look: Titik3; dir: Titik3 }[] = [];
  for (let tt = t0; tt <= t1 + 1e-6; tt += dt) {
    const p = arahan(tt);
    poses.push({
      t: tt,
      pos: { x: p.pos.x, y: p.pos.y, z: p.pos.z },
      look: { x: p.look.x, y: p.look.y, z: p.look.z },
      dir: { x: p.look.x - p.pos.x, y: p.look.y - p.pos.y, z: p.look.z - p.pos.z },
    });
  }
  if (poses.length < 8) return null;
  const dPos: number[] = [];
  const dLook: number[] = [];
  const dAng: number[] = [];
  for (let i = 1; i < poses.length; i++) {
    dPos.push(jarak3(poses[i].pos, poses[i - 1].pos));
    dLook.push(jarak3(poses[i].look, poses[i - 1].look));
    dAng.push(sudutArah(poses[i].dir, poses[i - 1].dir));
  }
  const med = (arr: number[]) => {
    const s = arr.slice().sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)] ?? 0;
  };
  const medPos = med(dPos);
  const medLook = med(dLook);
  for (let i = 1; i < dPos.length - 1; i++) {
    const refPos = Math.max(medPos, (dPos[i - 1] + dPos[i + 1]) * 0.5, 0.025 * skala);
    const refLook = Math.max(medLook, (dLook[i - 1] + dLook[i + 1]) * 0.5, 0.025 * skala);
    const snapPos = dPos[i] > Math.max(0.22 * skala, refPos * 4.2) && dPos[i] > dPos[i - 1] * 3.0;
    const snapLook = dLook[i] > Math.max(0.22 * skala, refLook * 4.2) && dLook[i] > dLook[i - 1] * 3.0;
    const snapAng = dAng[i] > 0.12 && dAng[i] > Math.max(0.015, dAng[i - 1]) * 3.5;
    if (snapPos || snapLook || snapAng) {
      const tHit = poses[i + 1].t;
      const jenis = snapAng ? `sudut ${((dAng[i] * 180) / Math.PI).toFixed(1)}°` : `jarak ${Math.max(dPos[i], dLook[i]).toFixed(2)} unit`;
      return `kamera tersentak/patah-patah di detik ${tHit.toFixed(2)} (lonjakan ${jenis} dalam 1 frame) — pastikan lintasan kamera 100% kontinu tanpa snap`;
    }
  }
  return null;
};

/** skala dunia dari jarak bidik di tengah adegan (dibatasi 0,03–1) */
export const skalaKamera = (arahan: (t: number) => PoseKamera, dur: number): number => {
  const p = arahan(dur * 0.5);
  return Math.max(0.03, Math.min(1, jarak3(p.pos, p.look) / 6));
};
