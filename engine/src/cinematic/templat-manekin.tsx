/**
 * Templat `manekin-aksi` (audit langkah 3, 2026-12-15): manekin kayu melakukan SATU aksi di salah satu latar siap
 * pakai, seluruhnya diatur lewat scene.json — tanpa menulis kode adegan baru.
 *
 *   { "cinematic": "manekin-aksi", "params": {
 *       "latar": "rumah" | "dapur" | "lorong" | "studio",          (bawaan studio)
 *       "aksi": "berdiri" | "tunjuk" | "jalan" | "lari" | "duduk" | "bangun" | "angkat" |
 *               "dorong" | "tarik" | "merangkak" | "jongkok",     (bawaan berdiri)
 *       "mulai": 0.4,            detik aksi dimulai sejak awal adegan
 *       "kamera": "lebar" | "dekat" | "samping" | "depan",          (bawaan lebar)
 *       "arah": "kanan" | "kiri", arah berpindah untuk aksi yang berjalan (bawaan kanan)
 *       "palet": "blue" | "amber" | "red" | "teal" | "violet",      (warna latar studio)
 *       "asap": 0..1, "api": 0..1   (latar lorong),   "kulkas": 0..1 (pintu kulkas latar dapur) } }
 *
 * Gerak memakai pustaka prosedural yang sudah di-ACC (gerak/*.ts, merangkak.ts): tapak diam, tangan tidak tembus.
 * Aksi berpindah (jalan/lari/dorong/tarik/merangkak) otomatis dibatasi agar manekin tidak menembus dinding:
 * bila adegan terlalu panjang untuk luas latar, manekin berdiri dulu lalu bergerak di bagian akhir adegan.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { mixFrame, type Frame } from "./actor.tsx";
import { liftBox } from "./gerak/angkat.ts";
import { pushPull } from "./gerak/dorong.ts";
import { chairAt, seated, sitDown, standUp } from "./gerak/duduk.ts";
import { walkGait } from "./gerak/jalan.ts";
import { runGait } from "./gerak/lari.ts";
import { crouchFrame } from "./gerak/lift.ts";
import { pointAt, standFrame } from "./gerak/tunjuk.ts";
import { LATAR_AREA, LATAR_IDS, Latar, type LatarId } from "./latar.tsx";
import { ramp } from "./look.ts";
import { manToWorld } from "./manekin.tsx";
import { TokohUtama } from "./kapsul.tsx";
import { crawlGait } from "./merangkak.ts";
import { Kardus, Kursi, Peti } from "./perabot.tsx";
import { useSec, type CamKey, type V3 } from "./stage.tsx";
import { PALETTES, type CineProps } from "./templates.tsx";

export const AKSI = ["berdiri", "tunjuk", "jalan", "lari", "duduk", "bangun", "angkat", "dorong", "tarik", "merangkak", "jongkok"] as const;
export type Aksi = (typeof AKSI)[number];
const BERPINDAH: Aksi[] = ["jalan", "lari", "dorong", "tarik", "merangkak"];
const KAMERA = ["lebar", "dekat", "samping", "depan"] as const;

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TARGET_TUNJUK = v3(0.55, 1.75, 1.4);

/** frame + benda pendamping aksi pada waktu u (detik sejak aksi mulai; boleh < 0) */
export const pose = (aksi: Aksi, u: number): { frame: Frame; box?: { c: THREE.Vector3; w: number; h: number; d: number }; peti?: ReturnType<typeof pushPull> } => {
  const uu = Math.max(0, u);
  switch (aksi) {
    case "tunjuk":
      return { frame: pointAt(uu, TARGET_TUNJUK) };
    case "jalan":
      return { frame: u < 0 ? mixFrame(standFrame(), walkGait(0), ramp(u, -0.35, 0)) : walkGait(u) };
    case "lari":
      return { frame: u < 0 ? mixFrame(standFrame(), runGait(0), ramp(u, -0.35, 0)) : runGait(u) };
    case "duduk":
      return { frame: sitDown(uu) };
    case "bangun":
      return { frame: u < 0 ? seated() : standUp(uu) };
    case "angkat": {
      const s = liftBox(uu);
      return { frame: s.frame, box: s.box };
    }
    case "dorong":
    case "tarik": {
      const s = pushPull(uu, aksi);
      return { frame: s.frame, box: s.box, peti: s };
    }
    case "merangkak":
      return { frame: crawlGait(uu) };
    case "jongkok":
      return { frame: crouchFrame(ramp(uu, 0, 0.9)) };
    default:
      return { frame: standFrame({ yaw: 0.06 * Math.sin(uu * 1.1) }) };
  }
};

const pick = <T extends string>(v: unknown, list: readonly T[], def: T): T => (list.includes(v as T) ? (v as T) : def);

export const ManekinAksi: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const latar = pick<LatarId>(params.latar, LATAR_IDS, "studio");
  const aksi = pick<Aksi>(params.aksi, AKSI, "berdiri");
  const kamera = pick(params.kamera, KAMERA, "lebar");
  const arah = params.arah === "kiri" ? -1 : 1;
  const palet = (Object.keys(PALETTES).includes(String(params.palet)) ? params.palet : "blue") as keyof typeof PALETTES;
  const asap = Math.min(1, Math.max(0, Number(params.asap ?? 0)));
  const api = Math.min(1, Math.max(0, Number(params.api ?? 0)));
  const kulkas = Math.min(1, Math.max(0, Number(params.kulkas ?? 0)));
  const mulaiAsli = Math.max(0, Number(params.mulai ?? 0.4));
  const area = LATAR_AREA[latar];
  const pindah = BERPINDAH.includes(aksi);

  // penempatan: aksi berpindah menghadap arah gerak; aksi di tempat menghadap 3/4 ke kamera
  const { at, mulai } = useMemo(() => {
    const yaw = pindah ? (arah > 0 ? Math.PI / 2 : -Math.PI / 2) : ["angkat", "duduk", "bangun"].includes(aksi) ? -1.0 : 0.35;
    const base = { x: 0, z: area.z, yaw };
    const xc = (area.x0 + area.x1) / 2;
    if (!pindah) return { at: { ...base, x: xc }, mulai: mulaiAsli };
    // batasi lama bergerak agar lintasan muat di lantai latar (margin 0,5 m tiap sisi)
    const maxJarak = area.x1 - area.x0 - 1.0;
    let uMax = Math.max(0.1, dur - mulaiAsli);
    const jarak = (u: number) => Math.abs(pose(aksi, u).frame.P.z);
    if (jarak(uMax) > maxJarak) {
      let lo = 0;
      let hi = uMax;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (jarak(mid) > maxJarak) hi = mid;
        else lo = mid;
      }
      uMax = lo;
    }
    const m = Math.max(mulaiAsli, dur - uMax);
    // pusatkan lintasan panggul di area
    const h0 = manToWorld(pose(aksi, 0).frame.P, base);
    const h1 = manToWorld(pose(aksi, dur - m).frame.P, base);
    return { at: { ...base, x: xc - (h0[0] + h1[0]) / 2 }, mulai: m };
  }, [aksi, arah, area, dur, mulaiAsli, pindah]);

  const st = pose(aksi, t - mulai);

  // kamera mengikuti panggul (key tiap 0,5 dtk), dorongan pelan 7 % sepanjang adegan
  const shots = useMemo<CamKey[][]>(() => {
    const keys: CamKey[] = [];
    const n = Math.max(2, Math.ceil(dur / 0.5) + 1);
    for (let i = 0; i < n; i++) {
      const tk = (i / (n - 1)) * dur;
      const hip = manToWorld(pose(aksi, tk - mulai).frame.P, at);
      // titik bidik mengikuti tinggi panggul sebenarnya (berdiri ±1,0 m · duduk/merangkak lebih rendah); "dekat" = badan atas
      const look: V3 = [hip[0], hip[1] + (kamera === "dekat" ? 0.42 : 0.05), at.z];
      const push = 1 - 0.07 * (tk / dur);
      // lorong: semua sudut serong menyusuri lorong (panel pintu gelap tidak memenuhi layar)
      const ser = latar === "lorong" ? -arah : 0;
      const off: [number, number, number, number] =
        kamera === "dekat"
          ? [ser ? ser * 1.5 : 0.5, look[1] + 0.12, ser ? 2.3 : 2.7, 32]
          : kamera === "samping"
            ? // lorong: serong agar kedalaman lorong terlihat (panel pintu gelap tidak memenuhi layar)
              [ser * 2.2, Math.max(1.05, look[1] + 0.2), ser ? 3.6 : 4.6, 34]
            : kamera === "depan"
              ? [(pindah ? arah : -0.6) * 2.2, look[1] + 0.35, 3.1, 34]
              : [ser ? ser * 2.4 : 0.9, look[1] + 0.6, ser ? 4.0 : 4.6, 36];
      const pos: V3 = [look[0] + off[0] * push, look[1] + (off[1] - look[1]) * push, look[2] + off[2] * push];
      keys.push({ t: tk, pos, look, fov: off[3] });
    }
    return [keys];
  }, [aksi, at, dur, kamera, mulai, arah, pindah, latar]);

  const chair = aksi === "duduk" || aksi === "bangun" ? chairAt() : null;
  const pt = st.peti;
  return (
    <Latar id={latar} shots={shots} t={t} palet={palet} asap={asap} api={api} kulkas={kulkas}>
      {chair ? <Kursi at={manToWorld(v3(chair.x, 0, chair.z), at)} yaw={at.yaw} seatH={chair.seatH} /> : null}
      {aksi === "angkat" && st.box ? <Kardus c={manToWorld(st.box.c, at)} yaw={at.yaw} w={st.box.w} h={st.box.h} d={st.box.d} /> : null}
      {pt ? (
        <Peti c={manToWorld(pt.box.c, at)} yaw={at.yaw} w={pt.box.w} h={pt.box.h} d={pt.box.d} handle={pt.handle ? { y: pt.handle.c.y, standoff: pt.handle.standoff, len: pt.handle.len } : null} />
      ) : null}
      <TokohUtama at={at} frame={st.frame} />
    </Latar>
  );
};
