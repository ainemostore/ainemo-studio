/**
 * Pemasang Buku Gerak Kamera di adegan (aturan/gerak-kamera.ts). Hasilnya langsung dipakai <PanggungMedan arahan>, <PanggungGeoInti arahan>,
 * atau <Camera arahan>. Untuk <MedanAsli>: `subjekMedan(m, { lat, lon }, km)` menghitung pusat, ukuran, dan tinggi lereng sendiri.
 */
import { useMemo } from "react";
import * as THREE from "three";
import type { DataMedan } from "../alam/medan-asli.tsx";
import { bacaKamera, lintasanKamera, type Subjek } from "../aturan/gerak-kamera.ts";
import { hashStr } from "../aturan/rencana-geo.ts";
import { useSutradara } from "./sutradara.tsx";

export type ArahanKamera = ((t: number) => { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number; up: THREE.Vector3; fokus: number }) & { /** kekuatan buram lensa (0 = tajam) → prop `buram` panggung */ buram: number };
export const buatGerakKamera = (kamera: unknown, s: Subjek, dur: number, benih = 0): ArahanKamera => {
  const k = bacaKamera(kamera);
  if (!k) throw new Error(`params.kamera ${JSON.stringify(kamera)} tidak dikenal — pilih gerakan dari Buku Gerak Kamera`);
  const f = lintasanKamera(k, s, dur, benih);
  const atas = new THREE.Vector3(0, 1, 0);
  return Object.assign((t: number) => {
    const p = f(t);
    return { pos: new THREE.Vector3(...p.pos), look: new THREE.Vector3(...p.look), fov: p.fov, roll: p.roll, up: atas, fokus: p.fokus };
  }, { buram: k.fokus?.buram ?? 0 });
};
/** `s` null selama data dimuat → arahan null */
export const useGerakKamera = (kamera: unknown, s: Subjek | null): ArahanKamera | null => {
  const { dur, id = "" } = useSutradara();
  return useMemo(() => (s ? buatGerakKamera(kamera, s, dur, hashStr(id) % 97) : null), [JSON.stringify(kamera), s?.pusat.join(), s?.ukuran, dur, id]); // eslint-disable-line react-hooks/exhaustive-deps
};
/** subjek nyata di medan asli: titik + jari-jari (km) yang harus terlihat */
export const subjekMedan = (m: DataMedan, di: { lat: number; lon: number; naikMeter?: number }, jariKm: number): Subjek => {
  const p = m.titik(di.lat, di.lon, di.naikMeter ?? 0);
  const S = m.ukuran / 2;
  const air = !!m.matDekat.userData.bawahAir;
  return {
    pusat: [p.x, p.y, p.z],
    ukuran: (jariKm * m.ukuran) / m.lok.lebarKm,
    lantai: (x, z) => (Math.abs(x) < S && Math.abs(z) < S ? m.di(x, z) : m.meter(...m.balik(x, z)) * m.perMeter),
    ...(air ? { langitLangit: -0.6 } : {}),
  };
};
