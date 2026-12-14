/**
 * Rig kamera: rangkaian shot per adegan → pose (target, azimuth, elevasi, jarak) per frame.
 * Ortho: `dist` = setengah tinggi bidang pandang (zoom). Whip-pan di batas adegan.
 */
import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { ObjectSpec, ShotSpec, Vec3 } from "../scene/schema.ts";
import type { ResolvedScene } from "../scene/timing.ts";
import { DEG, ease, focusOf, useT } from "./anim.ts";
import { ORTHO_DISTANCE, STYLE_DEFS, type StyleDef } from "./styles.ts";

export type CamPose = { target: Vec3; az: number; el: number; dist: number };

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const lerpV = (a: Vec3, b: Vec3, u: number): Vec3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const lerpPose = (a: CamPose, b: CamPose, u: number): CamPose => ({
  target: lerpV(a.target, b.target, u),
  az: lerp(a.az, b.az, u),
  el: lerp(a.el, b.el, u),
  // interpolasi jarak secara logaritmik terasa lebih natural untuk dolly/zoom
  dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), u)),
});

type Segment = { t0: number; t1: number; shot: ShotSpec; S: CamPose; E: CamPose; focus: ((t: number) => Vec3) | null };

export const WHIP_SEC = 0.3;

export const buildSegments = (scene: ResolvedScene, def: StyleDef, fps: number): Segment[] => {
  const spec = scene.spec;
  const dur = scene.durationInFrames / fps;
  const base: CamPose = {
    target: spec.camera.target ?? def.base.target,
    az: spec.camera.az ?? def.base.az,
    el: spec.camera.el ?? def.base.el,
    dist: def.base.dist * (spec.camera.dist ?? 1),
  };
  const objs = new Map<string, ObjectSpec>();
  for (const o of [...spec.background, ...spec.midground, ...spec.foreground]) if (o.id) objs.set(o.id, o);

  const total = spec.shots.reduce((a, s) => a + s.dur, 0);
  const k = dur / total;
  let t = 0;
  let prevE: CamPose | null = null;
  const segs: Segment[] = [];

  for (const shot of spec.shots) {
    const t0 = t;
    const t1 = t + shot.dur * k;
    t = t1;
    const obj = shot.targetId ? objs.get(shot.targetId) : undefined;
    if (shot.targetId && !obj) throw new Error(`shot ${shot.type}: targetId "${shot.targetId}" tidak ada di adegan ${spec.id}`);
    const focus: Segment["focus"] = obj ? (tt) => focusOf(obj, tt, fps) : shot.target ? () => shot.target as Vec3 : null;
    const amt = shot.amount;

    const fresh = (): CamPose => {
      switch (shot.type) {
        case "establish":
          return { ...base, dist: base.dist * 1.15, az: base.az - 6 };
        case "pull-out":
          return { ...base, dist: base.dist * (amt ?? 0.65) };
        case "orbit":
          return { ...base, az: base.az - (amt ?? 40) / 2 };
        case "crane":
          return { ...base, el: base.el - (amt ?? 18) / 2 };
        case "close-up":
          return { ...base, target: focus?.(t0) ?? base.target, dist: base.dist * (amt ?? 0.38) * 1.12, az: base.az + 8 };
        case "follow":
          return { ...base, target: focus?.(t0) ?? base.target, dist: base.dist * (amt ?? 0.6) };
        default:
          return { ...base };
      }
    };
    const S: CamPose = shot.cut || !prevE ? fresh() : prevE;
    let E: CamPose;
    switch (shot.type) {
      case "establish":
        E = { ...S, dist: S.dist * 0.92, az: S.az + 8 };
        break;
      case "push-in":
        E = { ...S, dist: S.dist * (amt ?? 0.65), target: focus?.(t1) ?? S.target };
        break;
      case "pull-out":
        E = { ...S, dist: S.dist / (amt ?? 0.65) };
        break;
      case "orbit":
        E = { ...S, az: S.az + (amt ?? 40), target: focus?.(t1) ?? S.target };
        break;
      case "crane": {
        const a = amt ?? 18;
        E = { ...S, el: Math.min(85, Math.max(-8, S.el + a)), target: [S.target[0], S.target[1] + Math.sign(a) * 0.3, S.target[2]] };
        break;
      }
      case "close-up":
        E = { ...S, target: focus?.(t1) ?? S.target, dist: base.dist * (amt ?? 0.38), az: S.az + 10 };
        break;
      case "follow":
        E = { ...S, target: focus?.(t1) ?? S.target, dist: base.dist * (amt ?? 0.6) };
        break;
      default:
        E = { ...S, dist: S.dist * 0.97 };
    }
    if (shot.az !== undefined) E.az = shot.az;
    if (shot.el !== undefined) E.el = shot.el;
    if (shot.dist !== undefined) E.dist = base.dist * shot.dist;
    if (shot.target) E.target = shot.target;
    segs.push({ t0, t1, shot, S, E, focus });
    prevE = E;
  }
  return segs;
};

/** 0..1 kekuatan whip-pan pada detik t (untuk kamera & blur). Tanda: + keluar, − masuk. */
export const whipAt = (scene: ResolvedScene, t: number, fps: number) => {
  const dur = scene.durationInFrames / fps;
  if (scene.whipOut && t > dur - WHIP_SEC) return ease.in(Math.min(1, (t - (dur - WHIP_SEC)) / WHIP_SEC));
  if (scene.whipIn && t < WHIP_SEC) return -(1 - ease.out(Math.max(0, t / WHIP_SEC)));
  return 0;
};

export const poseAt = (segs: Segment[], scene: ResolvedScene, t: number, fps: number): CamPose => {
  const seg = segs.find((s) => t < s.t1) ?? segs[segs.length - 1];
  const u = Math.min(1, Math.max(0, (t - seg.t0) / Math.max(1e-6, seg.t1 - seg.t0)));
  const e = ease[seg.shot.ease](u);
  const p = lerpPose(seg.S, seg.E, e);
  if (seg.focus && (seg.shot.type === "follow" || seg.shot.type === "close-up")) {
    // target mengikuti objek hidup (mis. karakter berjalan)
    p.target = lerpV(seg.S.target, seg.focus(t), seg.shot.type === "follow" ? Math.min(1, u * 4) : e);
  }
  // napas kamera halus agar shot diam tetap hidup
  p.az += Math.sin(t * 0.5) * 0.6;
  p.el += Math.sin(t * 0.37 + 1) * 0.4;
  // whip-pan: putar & geser cepat ke samping
  const w = whipAt(scene, t, fps);
  if (w !== 0) {
    p.az += w * 50;
    const right: Vec3 = [Math.cos(p.az * DEG), 0, -Math.sin(p.az * DEG)];
    const shift = w * p.dist * 0.9;
    p.target = [p.target[0] + right[0] * shift, p.target[1], p.target[2] + right[2] * shift];
  }
  return p;
};

const tmp = new THREE.Vector3();

export const CameraRig: React.FC<{ scene: ResolvedScene; segs: Segment[] }> = ({ scene, segs }) => {
  const { t, fps } = useT();
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const def = STYLE_DEFS[scene.style];
  const p = poseAt(segs, scene, t, fps);

  // useLayoutEffect: berjalan sebelum ThreeCanvas memanggil advance() di useEffect,
  // jadi frame yang dirender selalu memakai pose frame ini.
  useLayoutEffect(() => {
    const az = p.az * DEG;
    const el = p.el * DEG;
    const dir = tmp.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const D = def.camera === "ortho" ? ORTHO_DISTANCE : p.dist;
    camera.position.set(p.target[0] + dir.x * D, p.target[1] + dir.y * D, p.target[2] + dir.z * D);
    camera.near = 0.1;
    camera.far = 300;
    if (camera instanceof THREE.OrthographicCamera) {
      camera.zoom = size.height / (2 * p.dist);
    } else if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = def.fov;
    }
    camera.lookAt(p.target[0], p.target[1], p.target[2]);
    camera.updateProjectionMatrix();
  });
  return null;
};
