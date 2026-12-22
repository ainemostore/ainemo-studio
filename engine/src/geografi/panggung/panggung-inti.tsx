/**
 * PANGGUNG GEOGRAFI INTI (Gelombang 0B, 2026-12-22) — SATU panggung untuk Mesin Langit dan semua mesin baru (Air & Elevasi, Wilayah
 * Waktu, Sebaran Radius, Koridor, Bumi Purba). Mesin baru WAJIB memakai `PanggungGeoInti` agar pagar ini tidak pernah terlewat:
 *  1. pengawas kamera anti-patah (termasuk bola yang berputar lewat `putarPada`);
 *  2. tema warna kategori (Buku Visual) + Mode Render Aman;
 *  3. variasi kamera dari rencana visual (`variasi` 0..1; 0 = lintasan persis seperti ditulis, dipakai adegan kustom);
 *  4. label anti-tumpuk (`susunLabelAdegan`).
 * Panggung lama (PanggungBumi, PanggungAlam) sudah punya pengawas sendiri; dijaga `uji-pemeriksa`.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { temaById } from "../aturan/buku-visual.ts";
import { variasiGerak } from "../aturan/kamera-variasi.ts";
import { susunLabel, type Jangkar } from "../aturan/label-susun.ts";
import { ukuranLabel } from "../negara/gaya-geo.tsx";
import { Camera, CineCanvas } from "../../cinematic/stage.tsx";
import { periksaLonjakanKamera, qaSekali, skalaKamera, useSutradara } from "./sutradara.tsx";

export type PoseInti = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number; up?: THREE.Vector3 };
export type ArahanInti = (t: number) => PoseInti;

/**
 * PENGAWAS KAMERA (Gelombang 0A): lintasan diperiksa 1× per adegan pada 30 fps. Bila yang bergerak bolanya (gerhana, siang–malam,
 * ISS, terbang di planet), `putarPada` mengubahnya menjadi gerak kamera setara sehingga sentakan putaran bola juga tertangkap.
 * `arahan`/`putarPada` WAJIB fungsi murni dari `t` (tidak memakai nilai frame saat ini).
 */
export const useJagaKamera = (arahan: ArahanInti, dur: number, putarPada?: ((t: number) => THREE.Quaternion) | null) => {
  const { id = "?" } = useSutradara();
  useMemo(() => {
    const setara = (tt: number) => {
      const p = arahan(tt);
      if (!putarPada) return p;
      const q = putarPada(tt).clone().invert();
      return { ...p, pos: p.pos.clone().applyQuaternion(q), look: p.look.clone().applyQuaternion(q) };
    };
    const err = periksaLonjakanKamera(setara, dur, 30, skalaKamera(arahan, dur));
    if (err) qaSekali(`cam-patah:${id}`, `adegan "${id}": ${err}`);
  }, [id, dur]); // eslint-disable-line react-hooks/exhaustive-deps
};

/** lintasan + variasi kecil dari rencana visual: orbit az/el di sekitar titik bidik, jarak dikali */
const denganVariasi = (arahan: ArahanInti, dur: number, gerak: Parameters<typeof variasiGerak>[0], seed: number, kekuatan: number): ArahanInti => {
  if (kekuatan <= 0 || !gerak) return arahan;
  const Y = new THREE.Vector3(0, 1, 0);
  return (tt) => {
    const p = arahan(tt);
    const v = variasiGerak(gerak, seed, tt / Math.max(0.5, dur), kekuatan);
    const d = p.pos.clone().sub(p.look);
    const kanan = new THREE.Vector3().crossVectors(Y, d);
    if (kanan.lengthSq() > 1e-8) d.applyAxisAngle(kanan.normalize(), (-v.el * Math.PI) / 180);
    d.applyAxisAngle(Y, (v.az * Math.PI) / 180).multiplyScalar(v.jarak);
    return { ...p, pos: p.look.clone().add(d) };
  };
};

type Fx = NonNullable<React.ComponentProps<typeof CineCanvas>["fx"]>;
export const PanggungGeoInti: React.FC<{
  arahan: ArahanInti;
  dur: number;
  children: React.ReactNode;
  putarPada?: ((t: number) => THREE.Quaternion) | null;
  /** 0 = lintasan persis (bawaan, untuk adegan kustom); templat memberi 0,3–1 */
  variasi?: number;
  bg?: string;
  exposure?: number;
  env?: number;
  fx?: Fx;
  shake?: number;
}> = ({ arahan, dur, children, putarPada = null, variasi = 0, bg = "#000000", exposure = 1, env = 0.05, fx, shake = 0.07 }) => {
  const { rencana, renderAman } = useSutradara();
  const jalur = denganVariasi(arahan, dur, rencana?.gerak, rencana?.seed ?? 0, variasi);
  useJagaKamera(jalur, dur, putarPada);
  const tema = temaById(rencana?.tema)?.grade ?? null;
  const dasar: Fx = { dof: 0, bloom: 0.62, ao: 0, grain: 0, grade: 1, blur: 0.1, ...fx, tema };
  return (
    <CineCanvas bg={bg} exposure={exposure} env={env} fx={renderAman ? { ...dasar, dof: 0, ao: 0, blur: 0, bloom: Math.min(0.45, dasar.bloom ?? 0.45) } : dasar}>
      <Camera shots={[[{ t: 0, pos: [0, 0, 10], look: [0, 0, 0], fov: 34 }]]} shake={renderAman ? Math.min(0.03, shake) : shake} halus dur={dur} arahan={jalur as React.ComponentProps<typeof Camera>["arahan"]} />
      {children}
    </CineCanvas>
  );
};

// ------------------------------------------------------------------ label anti-tumpuk
export type LabelAdegan = { nama: string; tinggiPx: number; a3?: string | null; sub?: string; tetap?: Jangkar; tegak?: boolean | "tengah"; /** posisi dunia di detik t; null = tersembunyi */ di: (t: number) => THREE.Vector3 | null };
const cacheSusun = new Map<string, Jangkar[]>();
/** jangkar tiap label untuk seluruh adegan (dihitung sekali dari 5 titik waktu). `kunci` = apa pun yang mengubah tata letak */
export const susunLabelAdegan = (kunci: string, labels: LabelAdegan[], arahan: ArahanInti, dur: number): Jangkar[] => {
  const k = `${kunci}|${dur}|${labels.map((l) => `${l.nama}:${l.tinggiPx}`).join(",")}`;
  const hit = cacheSusun.get(k);
  if (hit) return hit;
  const cam = new THREE.PerspectiveCamera(34, 1080 / 1920, 0.005, 800);
  const waktu = [0.12, 0.32, 0.52, 0.72, 0.94].map((f) => f * dur);
  const titik = labels.map(() => [] as ({ x: number; y: number } | null)[]);
  for (const tt of waktu) {
    const p = arahan(tt);
    cam.fov = p.fov;
    cam.position.copy(p.pos);
    cam.up.copy(p.up ?? new THREE.Vector3(0, 1, 0));
    cam.lookAt(p.look);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    labels.forEach((l, i) => {
      const v = l.di(tt)?.clone().project(cam);
      titik[i].push(v && v.z < 1 && v.z > -1 ? { x: ((v.x + 1) / 2) * 1080, y: ((1 - v.y) / 2) * 1920 } : null);
    });
  }
  const r = susunLabel(labels.map((l, i) => ({ titik: titik[i], ...ukuranLabel(l.nama, l.a3 ?? null, l.sub ?? "", l.tinggiPx), tetap: l.tetap, tegak: l.tegak })));
  cacheSusun.set(k, r.jangkar);
  return r.jangkar;
};
