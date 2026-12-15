/**
 * Uji KARAKTER TAMBAHAN kartun kapsul (2026-12-16): tokoh utama kapsul (TokohUtama) + karakter tambahan kapsul.
 * kelompok: dewasa (bapak & ibu) | muda (cowok & cewek) | utama (tokoh utama berjalan; wajah = depan + samping). params.view: lebar (bawaan) | wajah (close-up) | jalan (kamera mengikuti tokoh utama dari samping);
 * params.rambut: sanggul | panjang | kerudung; params.kelompok: dewasa (bapak & ibu, bawaan) | muda (cowok & cewek ±24 th). Semua gerak memakai pustaka yang sudah di-ACC (walkGait, standFrame, pointAt).
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { useSec, type CamKey, type V3 } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { walkGait } from "../gerak/jalan.ts";
import { pointAt, standFrame } from "../gerak/tunjuk.ts";
import { Kapsul, TokohUtama } from "../kapsul.tsx";
import { LatarRumah, PanggungRuang } from "../latar.tsx";

export const UjiKapsul: React.FC<CineProps> = ({ params, dur }) => {
  const t = useSec();
  const view = (params?.view as string) ?? "lebar";
  const muda = params?.kelompok === "muda";
  const utama = params?.kelompok === "utama";
  const rambut = params?.rambut === "kerudung" ? "kerudung" : muda ? "panjang" : "sanggul";
  const L = muda ? "cowok" : "bapak";
  const P = muda ? "cewek" : "ibu";
  // walkGait sudah memajukan panggul sendiri: posisi awal tetap
  const bapakAt = { x: -1.75, z: 1.05, yaw: Math.PI / 2 };
  const shots = useMemo<CamKey[][]>(() => {
    if (view === "jalan") {
      // kamera mengikuti tokoh utama dari samping-serong (menilai kehalusan langkah)
      const keys: CamKey[] = [];
      for (let i = 0; i <= 8; i++) {
        const tk = (i / 8) * dur;
        const hx = bapakAt.x + walkGait(tk).P.z;
        keys.push({ t: tk, pos: [hx + 0.8, 1.2, 4.6] as V3, look: [hx + 0.1, 0.92, bapakAt.z] as V3, fov: 44 });
      }
      return [keys];
    }
    const k0: CamKey =
      view === "wajah"
        ? { t: 0, pos: [0.04, 1.6, 2.6] as V3, look: [0.04, 1.45, 0.35] as V3, fov: 38 }
        : { t: 0, pos: [0.05, 1.35, 5.1] as V3, look: [0.05, 0.95, -0.1] as V3, fov: 58 };
    const k1: CamKey = { ...k0, t: dur, pos: [k0.pos[0] + 0.15, k0.pos[1], k0.pos[2] * 0.94] as V3 };
    return [[k0, k1]];
  }, [dur, view]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <PanggungRuang shots={shots}>
      <LatarRumah>
        {/* kelompok "utama": tokoh utama dari depan + samping (cek fade) */}
        {utama && view === "wajah" ? (
          <>
            <TokohUtama at={{ x: -0.3, z: 0.35, yaw: 0.15 }} frame={standFrame()} />
            <TokohUtama at={{ x: 0.36, z: 0.35, yaw: -0.85 }} frame={standFrame()} />
          </>
        ) : utama ? (
          <>
            <TokohUtama at={bapakAt} frame={walkGait(t)} />
            <Kapsul at={{ x: -1.0, z: 0.1, yaw: 0.45 }} frame={standFrame()} jenis="bapak" />
            <Kapsul at={{ x: 1.0, z: 0.1, yaw: -0.45 }} frame={pointAt(Math.max(0, t - 0.3), new THREE.Vector3(0.55, 1.55, 1.1))} jenis="cewek" />
          </>
        ) : view === "wajah" ? (
          <>
            <Kapsul at={{ x: -0.28, z: 0.35, yaw: 0.22 }} frame={standFrame()} jenis={L} />
            <Kapsul at={{ x: 0.36, z: 0.35, yaw: -0.22 }} frame={standFrame()} jenis={P} rambut={rambut} />
          </>
        ) : (
          <>
            {/* karakter UTAMA = tokoh utama kapsul (sejak 2026-12-16) */}
            <TokohUtama at={{ x: -1.0, z: 0.1, yaw: 0.45 }} frame={standFrame()} />
            <Kapsul at={bapakAt} frame={walkGait(t)} jenis={L} />
            <Kapsul at={{ x: 1.0, z: 0.1, yaw: -0.45 }} frame={pointAt(Math.max(0, t - 0.3), new THREE.Vector3(0.55, 1.55, 1.1))} jenis={P} rambut={rambut} />
          </>
        )}
      </LatarRumah>
    </PanggungRuang>
  );
};
