/** Peredam musik saat bicara (murni, dipakai render & `ainemo dengar`). */
import type { CaptionWord } from "../scene/schema.ts";

type Interval = [number, number];

/** Gabungkan kata menjadi blok bicara (jeda < 0.6 dtk dianggap satu blok). */
export const speechIntervals = (captions: CaptionWord[]): Interval[] => {
  const out: Interval[] = [];
  for (const c of captions) {
    const s = c.startMs / 1000;
    const e = c.endMs / 1000;
    const last = out[out.length - 1];
    if (last && s - last[1] < 0.6) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
};

const ATTACK = 0.25;
const RELEASE = 0.7;
export const duckEnvelope = (iv: Interval[], t: number) => {
  let env = 0;
  for (const [s, e] of iv) {
    if (t < s - ATTACK) break;
    if (t <= e) env = Math.max(env, Math.min(1, (t - (s - ATTACK)) / ATTACK));
    else env = Math.max(env, Math.max(0, 1 - (t - e) / RELEASE));
  }
  return env;
};
