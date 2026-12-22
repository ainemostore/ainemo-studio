/** Uji <MedanAsli>: satu lokasi nyata dilihat dari satu kamera. Hanya untuk still uji & katalog. */
import React from "react";
import { buatGerakKamera, subjekMedan } from "../panggung/gerak-kamera.ts";
import { kameraMedan, MedanAsli, PanggungMedan, useMedanAsli, type OpsiMedan, type SuasanaMedan, SUASANA_MEDAN } from "../alam/medan-asli.tsx";

export type UjiMedanProps = { medan: { lat: number; lon: number; lebarKm: number; zoom?: number; citra?: boolean }; opsi: OpsiMedan; ke: { lat: number; lon: number; naikMeter?: number } | null; kamera: { jarak: number; az: number; el: number; fov?: number }; /** uji Buku Gerak Kamera: params.kamera + jari-jari subjek (km) */ gerak?: Record<string, unknown>; jariKm?: number; dur?: number; suasana?: keyof typeof SUASANA_MEDAN; ubah?: Partial<SuasanaMedan> };
export const UjiMedan: React.FC<UjiMedanProps> = ({ medan, opsi, ke, kamera, suasana, ubah, gerak, jariKm = 8, dur = 5 }) => {
  const m = useMedanAsli(medan, opsi);
  if (!m) return null;
  const sasaran = ke ?? (opsi.bawahAir ? m.dasar : m.puncak);
  const pose = kameraMedan(m, sasaran, kamera);
  const arahan = gerak ? buatGerakKamera(gerak, subjekMedan(m, sasaran, jariKm), dur) : null;
  return (
    <PanggungMedan arahan={arahan ?? (() => pose)} dur={gerak ? dur : 2} buram={arahan?.buram ?? 0} suasana={suasana ?? (opsi.bawahAir ? "bawah-air" : "pagi")} ubah={ubah}>
      <MedanAsli data={m} t={1} />
    </PanggungMedan>
  );
};
