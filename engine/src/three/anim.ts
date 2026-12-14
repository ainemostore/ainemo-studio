/**
 * Animasi objek — fungsi murni (objek, detik) → transform. Dipakai oleh <Placed>
 * dan rig kamera (shot follow/close-up) sehingga keduanya selalu sinkron.
 */
import { Easing, interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ObjectSpec, Vec3 } from "../scene/schema.ts";

export const DEG = Math.PI / 180;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Detik lokal adegan (Sequence me-reset frame ke 0 di awal adegan). */
export const useT = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { t: frame / fps, frame, fps };
};

export const seedOf = (o: ObjectSpec, salt = 0) =>
  random(`${o.id ?? ""}${o.type}${o.at.join(",")}${salt}`) * 1000;

export type Placement = { pos: Vec3; rot: Vec3; scale: number; heading: number | null };

export const placement = (o: ObjectSpec, t: number, fps: number): Placement => {
  const pos: Vec3 = [...o.at];
  const rot: Vec3 = o.rot ? [o.rot[0] * DEG, o.rot[1] * DEG, o.rot[2] * DEG] : [0, o.rotY * DEG, 0];
  let scale = o.scale;
  let heading: number | null = null;
  const ph = seedOf(o);

  for (const a of o.anim) {
    const speed = a.speed ?? 1;
    switch (a.type) {
      case "float":
        pos[1] += Math.sin(t * 1.4 * speed + ph) * (a.amount ?? 0.12);
        break;
      case "bob":
        pos[1] += Math.abs(Math.sin(t * 2.6 * speed + ph)) * (a.amount ?? 0.06);
        break;
      case "spin":
        rot[1] += t * (a.speed ?? 0.8);
        break;
      case "sway":
        rot[2] += Math.sin(t * 1.3 * speed + ph) * (a.amount ?? 0.12);
        break;
      case "pulse":
        scale *= 1 + Math.max(0, Math.sin(t * 2.5 * speed + ph)) * (a.amount ?? 0.06);
        break;
      case "pop": {
        const s = spring({ frame: (t - (a.at ?? 0)) * fps, fps, config: { damping: 10, mass: 0.6, stiffness: 140 } });
        scale *= t < (a.at ?? 0) ? 0 : s;
        break;
      }
      case "rise": {
        const s = spring({ frame: (t - (a.at ?? 0)) * fps, fps, config: { damping: 14, mass: 0.8 } });
        pos[1] += (1 - s) * -(a.amount ?? 2.5);
        scale *= interpolate(s, [0, 0.3], [0, 1], clamp);
        break;
      }
      case "out": {
        const at = a.at ?? 0;
        scale *= interpolate(t, [at, at + (a.dur ?? 0.35)], [1, 0], { ...clamp, easing: Easing.in(Easing.back(1.6)) });
        break;
      }
      case "move": {
        if (!a.to) break;
        const at = a.at ?? 0;
        const dur = a.dur ?? 2;
        const u = interpolate(t, [at, at + dur], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
        const from: Vec3 = [o.at[0], o.at[1], o.at[2]];
        for (let i = 0; i < 3; i++) pos[i] += (a.to[i] - from[i]) * u;
        if (t >= at && t <= at + dur) heading = Math.atan2(a.to[0] - from[0], a.to[2] - from[2]);
        break;
      }
    }
  }
  return { pos, rot, scale: Math.max(0, scale), heading };
};

/** Apakah objek sedang berpindah (dipakai pose walk agar kaki hanya melangkah saat bergerak). */
export const isMoving = (o: ObjectSpec, t: number) =>
  o.anim.some((a) => a.type === "move" && a.to && t >= (a.at ?? 0) && t <= (a.at ?? 0) + (a.dur ?? 2));

/** Titik fokus kamera untuk objek (wajah karakter, pusat ikon, dsb.) */
export const focusOf = (o: ObjectSpec, t: number, fps: number): Vec3 => {
  const p = placement(o, t, fps);
  const h = o.type === "character" ? (o.pose === "sleep" ? 0.9 : o.pose === "sit" ? 1.5 : 1.6) : o.type === "island" ? 0.5 : 0.3;
  return [p.pos[0], p.pos[1] + h * o.scale, p.pos[2]];
};

export const ease = {
  inOut: Easing.inOut(Easing.cubic),
  out: Easing.out(Easing.cubic),
  in: Easing.in(Easing.cubic),
  linear: (x: number) => x,
};
