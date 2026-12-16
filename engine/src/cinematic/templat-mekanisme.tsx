/**
 * Templat studio BEDAH MEKANISME (keputusan pemilik 2026-12-16) — semua memakai latar `PanggungBengkel`
 * (DNA sinematik modern + warna biru-baja/oranye). Tanpa tokoh, tanpa teks di layar.
 *   { "cinematic": "cutaway-model",  "params": { "src": "assets/models/<id>/scene.gltf", "size": 2, "normal": [0,0,1] }, "beats": { "cut": 1.2 } }
 *   { "cinematic": "model-showcase", "params": { "src": "...", "size": 2.2, "explodeTo": 0.6 }, "beats": { "explode": 2, "assemble": 6 } }
 *   { "cinematic": "bongkar-mesin",  "params": { "silinder": 2, "sorot": "piston", "potong": true, "rpm": 90 }, "beats": { "bongkar": 2.2, "rakit": 6 } }
 *   { "cinematic": "aliran-dalam",   "params": { "mode": "pendingin", "kecepatan": 1 }, "beats": { "alir": 0.4, "sorot": 2.5 } }
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { PALET_STUDIO, PanggungBengkel } from "./latar-studio.tsx";
import { clamp01, ramp } from "./look.ts";
import { Model } from "./model.tsx";
import { Dots, Glow, useSec, type CamKey, type V3 } from "./stage.tsx";
import { Bongkar, Cutaway } from "./templat.tsx";
import type { CineProps } from "./templates.tsx";

const P = PALET_STUDIO.bengkel;
const str = (p: Record<string, unknown> | undefined, k: string, d = "") => (typeof p?.[k] === "string" ? (p[k] as string) : d);
const num = (p: Record<string, unknown> | undefined, k: string, d = 0) => (typeof p?.[k] === "number" ? (p[k] as number) : d);
const bt = (beats: Record<string, number>, k: string, d: number) => beats[k] ?? d;

// =====================================================================================================
// cutaway-model — model GLB dipotong bidang bergerak (dipindah dari templat.tsx)
// =====================================================================================================
export const CutawayModel: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const src = str(params, "src");
  if (!src) throw new Error('cutaway-model butuh params.src (jalankan "npm run ainemo -- asset <id>")');
  const size = num(params, "size", 2);
  const normal = (Array.isArray(params?.normal) ? (params.normal as number[]) : [0, 0, 1]) as V3;
  const cutAt = bt(beats, "cut", dur * 0.3);
  const amount = ramp(t, cutAt, cutAt + 1.4) * (beats.uncut === undefined ? 1 : 1 - ramp(t, beats.uncut, beats.uncut + 1.2));
  const shots = useMemo<CamKey[][]>(
    () => [
      [
        { t: 0, pos: [size * 1.6, size * 0.5, size * 3.2], look: [0, 0, 0], fov: 32 },
        { t: dur, pos: [size * 0.6, size * 0.7, size * 3.4], look: [0, 0, 0], fov: 32 },
      ],
    ],
    [dur, size],
  );
  return (
    <PanggungBengkel shots={shots} alas={-size * 0.62} lebar={Math.max(0.6, size / 2)}>
      <group rotation={[0, t * num(params, "spin", 0.15), 0]}>
        <Cutaway amount={amount} normal={normal} size={size * 0.75} offset={num(params, "offset", 0)} edge={P.accent}>
          <Model src={src} size={size} anchor="center" />
        </Cutaway>
      </group>
    </PanggungBengkel>
  );
};

// =====================================================================================================
// model-showcase — model GLB berputar, bisa meledak (exploded) & dirakit kembali, sinar-X opsional
// =====================================================================================================
export const ModelShowcase: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const src = str(params, "src");
  if (!src) throw new Error('model-showcase butuh params.src (jalankan "npm run ainemo -- asset <id>")');
  const size = num(params, "size", 2.2);
  const explodeAt = beats.explode;
  const assembleAt = beats.assemble;
  const ex =
    explodeAt === undefined ? 0 : num(params, "explodeTo", 0.6) * ramp(t, explodeAt, explodeAt + 1.6) * (assembleAt === undefined ? 1 : 1 - ramp(t, assembleAt, assembleAt + 1.2));
  const room = explodeAt === undefined ? 1 : 1 + 0.6 * num(params, "explodeTo", 0.6);
  const dist = size * 3.6 * room;
  const shots = useMemo<CamKey[][]>(
    () => [
      [
        { t: 0, pos: [dist * 0.45, 0.9, dist * 0.95], look: [0, 0, 0], fov: 32 },
        { t: dur * 0.55, pos: [-dist * 0.3, 0.6, dist * 0.98], look: [0, 0, 0], fov: 32 },
        { t: dur, pos: [-dist * 0.12, 0.5, dist * 0.8], look: [0, 0, 0], fov: 31 },
      ],
    ],
    [dur, dist],
  );
  return (
    <PanggungBengkel shots={shots} alas={-size * 0.62} lebar={Math.max(0.6, (size * room) / 2)}>
      <group position={[0, -size * 0.08, 0]} rotation={[num(params, "tilt", 0), t * num(params, "spin", 0.25), 0]}>
        <Model src={src} size={size} anchor="center" explode={ex} xray={beats.xray === undefined ? undefined : ramp(t, beats.xray, beats.xray + 1.2)} xrayColor={P.accent} />
      </group>
    </PanggungBengkel>
  );
};

// =====================================================================================================
// bongkar-mesin — mesin piston prosedural: bekerja (piston naik-turun, poros engkol berputar), lalu dibongkar
// (exploded view) dan dirakit kembali. `sorot` = komponen yang menyala oranye.
// =====================================================================================================
type Sorot = "piston" | "poros" | "kepala" | "blok" | "bak" | "";
const logam = (warna: string, nyala: boolean, rough = 0.38, metal = 0.9) => (
  <meshStandardMaterial color={warna} roughness={rough} metalness={metal} emissive={nyala ? P.accent : "#000000"} emissiveIntensity={nyala ? 0.55 : 0} />
);

const BlokSilinder: React.FC<{ n: number; nyala: boolean }> = ({ n, nyala }) => {
  const W = n * 0.82 + 0.3;
  return (
    <group>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[W, 1.0, 0.9]} />
        {logam("#3c444d", nyala, 0.55, 0.75)}
      </mesh>
      {/* rusuk pendingin di sisi depan & belakang */}
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i}>
          {[0.47, -0.47].map((z) => (
            <mesh key={z} position={[0, -0.4 + i * 0.16, z]}>
              <boxGeometry args={[W - 0.1, 0.05, 0.05]} />
              {logam("#4a535d", nyala, 0.5, 0.8)}
            </mesh>
          ))}
        </group>
      ))}
      {/* liang silinder (dinding dalam terang terlihat saat dipotong) */}
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[(i - (n - 1) / 2) * 0.82, 0.02, 0]}>
          <cylinderGeometry args={[0.31, 0.31, 1.02, 32, 1, true]} />
          <meshStandardMaterial color="#9aa6b1" roughness={0.25} metalness={1} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* dek atas & baut */}
      <mesh position={[0, 0.52, 0]}>
        <boxGeometry args={[W + 0.04, 0.05, 0.94]} />
        {logam("#58616b", nyala, 0.35, 0.9)}
      </mesh>
    </group>
  );
};

const Piston: React.FC<{ nyala: boolean }> = ({ nyala }) => (
  <group>
    <mesh castShadow>
      <cylinderGeometry args={[0.29, 0.29, 0.34, 32]} />
      {logam("#c3ccd4", nyala, 0.28, 1)}
    </mesh>
    {[0.1, 0.04, -0.02].map((y) => (
      <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.292, 0.008, 6, 40]} />
        <meshStandardMaterial color="#2a2f35" roughness={0.4} metalness={0.9} />
      </mesh>
    ))}
    {/* pena piston */}
    <mesh position={[0, -0.08, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.05, 0.05, 0.5, 16]} />
      {logam("#8d97a1", nyala, 0.3, 1)}
    </mesh>
  </group>
);

const Batang: React.FC<{ len: number; nyala: boolean }> = ({ len, nyala }) => (
  <group>
    <mesh position={[0, -len / 2, 0]} castShadow>
      <boxGeometry args={[0.09, len, 0.06]} />
      {logam("#7b858f", nyala, 0.35, 1)}
    </mesh>
    <mesh position={[0, -len, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.08, 0.03, 8, 24]} />
      {logam("#7b858f", nyala, 0.35, 1)}
    </mesh>
  </group>
);

const PorosEngkol: React.FC<{ n: number; a: number; r: number; nyala: boolean }> = ({ n, a, r, nyala }) => {
  const W = n * 0.82 + 0.5;
  return (
    <group rotation={[a, 0, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, W, 20]} />
        {logam("#9aa4ae", nyala, 0.25, 1)}
      </mesh>
      {Array.from({ length: n }, (_, i) => {
        const x = (i - (n - 1) / 2) * 0.82;
        const ph = i % 2 ? Math.PI : 0;
        return (
          <group key={i} position={[x, 0, 0]} rotation={[ph, 0, 0]}>
            {[-0.12, 0.12].map((dx) => (
              <group key={dx} position={[dx, 0, 0]}>
                {/* pipi engkol + pemberat */}
                <mesh position={[0, r / 2, 0]}>
                  <boxGeometry args={[0.06, r + 0.16, 0.18]} />
                  {logam("#6c7680", nyala, 0.4, 1)}
                </mesh>
                <mesh position={[0, -0.12, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.2, 0.2, 0.06, 24, 1, false, Math.PI * 0.25, Math.PI * 0.5]} />
                  {logam("#5c6670", nyala, 0.45, 1)}
                </mesh>
              </group>
            ))}
            {/* pena engkol */}
            <mesh position={[0, r, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.06, 0.06, 0.3, 16]} />
              {logam("#b5bec7", nyala, 0.25, 1)}
            </mesh>
          </group>
        );
      })}
      {/* roda gila */}
      <mesh position={[W / 2 + 0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.42, 0.42, 0.08, 40]} />
        {logam("#4b545e", nyala, 0.45, 0.9)}
      </mesh>
    </group>
  );
};

const KepalaSilinder: React.FC<{ n: number; nyala: boolean }> = ({ n, nyala }) => {
  const W = n * 0.82 + 0.3;
  return (
    <group>
      {/* kepala silinder cor aluminium + rusuk pendingin */}
      <mesh castShadow>
        <boxGeometry args={[W, 0.3, 0.9]} />
        {logam("#9aa3aa", nyala, 0.5, 0.8)}
      </mesh>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} position={[0, -0.1 + i * 0.05, 0.47]}>
          <boxGeometry args={[W - 0.08, 0.022, 0.04]} />
          {logam("#848d95", nyala, 0.5, 0.85)}
        </mesh>
      ))}
      {/* tutup klep hitam bergaris + baut tepi */}
      <mesh position={[0, 0.23, 0]} castShadow>
        <boxGeometry args={[W - 0.14, 0.16, 0.64]} />
        <meshStandardMaterial color="#14181c" roughness={0.35} metalness={0.5} />
      </mesh>
      {Array.from({ length: 4 }, (_, i) => (
        <mesh key={i} position={[0, 0.32, -0.21 + i * 0.14]}>
          <boxGeometry args={[W - 0.24, 0.025, 0.05]} />
          <meshStandardMaterial color="#2a3036" roughness={0.3} metalness={0.7} />
        </mesh>
      ))}
      {Array.from({ length: n * 2 + 2 }, (_, i) => {
        const x = -W / 2 + 0.12 + (i % (n + 1)) * ((W - 0.24) / n);
        const z = i < n + 1 ? 0.33 : -0.33;
        return (
          <mesh key={i} position={[x, 0.17, z]}>
            <cylinderGeometry args={[0.03, 0.03, 0.04, 6]} />
            <meshStandardMaterial color="#c9d1d8" roughness={0.25} metalness={1} />
          </mesh>
        );
      })}
      {Array.from({ length: n }, (_, i) => (
        <group key={i} position={[(i - (n - 1) / 2) * 0.82, 0.31, 0]}>
          {/* koil busi + busi */}
          <mesh position={[0, 0.1, 0]}>
            <boxGeometry args={[0.12, 0.12, 0.16]} />
            <meshStandardMaterial color="#1f2328" roughness={0.45} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.12, 12]} />
            <meshStandardMaterial color="#e8e2d6" roughness={0.3} metalness={0.1} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const BakOli: React.FC<{ n: number; nyala: boolean }> = ({ n, nyala }) => {
  const W = n * 0.82 + 0.3;
  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[W, 0.36, 0.86]} />
        {logam("#2f363d", nyala, 0.5, 0.8)}
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[W + 0.06, 0.04, 0.92]} />
        {logam("#4c555e", nyala, 0.4, 0.9)}
      </mesh>
    </group>
  );
};

export const BongkarMesin: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const n = Math.round(Math.min(4, Math.max(1, num(params, "silinder", 2))));
  const sorot = str(params, "sorot") as Sorot;
  const potong = params?.potong !== false;
  const at = bt(beats, "bongkar", dur * 0.35);
  const back = beats.rakit;
  const kBuka = ramp(t, at, at + 1.6) * (back === undefined ? 1 : 1 - ramp(t, back, back + 1.4));
  // mesin bekerja saat utuh; melambat saat dibongkar
  const rpm = num(params, "rpm", 90);
  const a = ((t * rpm) / 60) * Math.PI * 2 * (1 - 0.85 * kBuka);
  const r = 0.17;
  const len = 0.62;
  const W = n * 0.82 + 0.3;
  const sorotOn = (k: Sorot) => sorot === k && t > bt(beats, "sorot", at * 0.5);
  const cutAmt = potong ? ramp(t, 0.2, 1.4) : 0;
  const pistonY = (i: number) => {
    const ph = a + (i % 2 ? Math.PI : 0);
    const y = r * Math.cos(ph) + Math.sqrt(len * len - (r * Math.sin(ph)) ** 2);
    return y;
  };
  // kamera mundur & naik saat mesin dibongkar supaya kepala silinder (paling atas) dan bak oli tetap di dalam layar
  const dist = Math.max(6.4, W * 3.4);
  const shots = useMemo<CamKey[][]>(
    () => {
      const keys: CamKey[] = [
        { t: 0, pos: [dist * 0.42, 1.2, dist * 0.92], look: [0, 0.1, 0], fov: 32 },
        { t: at, pos: [dist * 0.2, 1.3, dist * 0.98], look: [0, 0.2, 0], fov: 32 },
        { t: at + 1.8, pos: [dist * 0.1, 1.6, dist * 1.32], look: [0, 0.75, 0], fov: 32 },
        { t: dur, pos: [-dist * 0.25, 1.5, dist * 1.3], look: [0, 0.75, 0], fov: 31 },
      ];
      // kunci kamera wajib berurutan waktu (bongkar yang terlambat → lewati kunci yang melewati durasi)
      return [keys.filter((k, i) => i === 0 || i === keys.length - 1 || (k.t > 0 && k.t < dur - 0.05))];
    },
    [dur, dist, at],
  );
  return (
    <PanggungBengkel shots={shots} alas={-1.32} lebar={Math.max(1, W / 2.4)}>
      <group position={[0, -0.6, 0]} rotation={[0, -0.25 + t * 0.03, 0]}>
        <Bongkar
          t={t}
          at={at}
          back={back}
          parts={[
            {
              node: (
                <Cutaway amount={cutAmt} normal={[0, 0, 1]} size={0.6} offset={0} edge={P.accent}>
                  <BlokSilinder n={n} nyala={sorotOn("blok")} />
                </Cutaway>
              ),
              dir: [0, 0, -1],
              dist: 0.6,
              delay: 0.2,
            },
            {
              node: (
                <group>
                  {Array.from({ length: n }, (_, i) => (
                    <group key={i} position={[(i - (n - 1) / 2) * 0.82, pistonY(i) - 0.62, 0]}>
                      <Piston nyala={sorotOn("piston")} />
                      <Batang len={len - 0.08} nyala={sorotOn("piston")} />
                    </group>
                  ))}
                </group>
              ),
              dir: [0, 1, 0],
              dist: 1.25,
              delay: 0.35,
            },
            { node: <group position={[0, 0.66 + 0.16, 0]}><KepalaSilinder n={n} nyala={sorotOn("kepala")} /></group>, dir: [0, 1, 0], dist: 1.75, delay: 0 },
            { node: <group position={[0, -0.62, 0]}><PorosEngkol n={n} a={a} r={r} nyala={sorotOn("poros")} /></group>, dir: [0, -1, 0.2], dist: 0.75, delay: 0.25 },
            { node: <group position={[0, -0.96, 0]}><BakOli n={n} nyala={sorotOn("bak")} /></group>, dir: [0, -1, 0], dist: 1.25, delay: 0.1 },
          ]}
        />
        {sorot ? <Glow at={[0, 0.3 + kBuka * 0.8, 0.4]} size={2.6} color={P.accent} opacity={0.12 * clamp01(t - at * 0.5)} /> : null}
      </group>
    </PanggungBengkel>
  );
};

// =====================================================================================================
// aliran-dalam — sirkuit tertutup berpipa kaca: pompa → pipa naik → penukar panas (koil) → katup → tangki → kembali.
// Partikel mengalir di dalam pipa; warna mengikuti `mode`: pendingin (oranye panas → biru dingin), energi (oranye), data (cyan).
// =====================================================================================================
const JALUR: V3[] = [
  [0, -1.55, 0],
  [0.45, -1.55, 0],
  [0.75, -1.45, 0],
  [0.78, -0.6, 0],
  [0.78, 0.4, 0],
  [0.75, 1.15, 0],
  [0.6, 1.55, 0],
  [0.45, 1.55, 0],
  [0.45, 1.05, 0],
  [0.15, 1.05, 0],
  [0.15, 1.55, 0],
  [-0.15, 1.55, 0],
  [-0.15, 1.05, 0],
  [-0.45, 1.05, 0],
  [-0.45, 1.55, 0],
  [-0.6, 1.55, 0],
  [-0.75, 1.15, 0],
  [-0.78, 0.4, 0],
  [-0.78, -0.6, 0],
  [-0.75, -1.45, 0],
  [-0.45, -1.55, 0],
];

const Pompa: React.FC<{ a: number; nyala: number }> = ({ a, nyala }) => (
  <group>
    <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.26, 0.26, 0.42, 32]} />
      <meshStandardMaterial color="#3a434c" roughness={0.4} metalness={0.9} emissive={P.accent} emissiveIntensity={0.5 * nyala} />
    </mesh>
    {Array.from({ length: 7 }, (_, i) => (
      <mesh key={i} position={[0, 0, -0.18 + i * 0.06]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.015, 32]} />
        <meshStandardMaterial color="#56606a" roughness={0.35} metalness={0.95} />
      </mesh>
    ))}
    {/* kipas/rotor terlihat di muka */}
    <group position={[0, 0, 0.23]} rotation={[0, 0, a]}>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} rotation={[0, 0, (i / 5) * Math.PI * 2]} position={[0, 0, 0]}>
          <boxGeometry args={[0.04, 0.36, 0.015]} />
          <meshStandardMaterial color="#c3ccd4" roughness={0.3} metalness={1} />
        </mesh>
      ))}
    </group>
    <mesh position={[0, -0.32, 0]}>
      <boxGeometry args={[0.5, 0.08, 0.4]} />
      <meshStandardMaterial color="#232a31" roughness={0.6} metalness={0.7} />
    </mesh>
  </group>
);

const Katup: React.FC<{ a: number; nyala: number }> = ({ a, nyala }) => (
  <group>
    <mesh castShadow>
      <boxGeometry args={[0.2, 0.26, 0.2]} />
      <meshStandardMaterial color="#8a6a3a" roughness={0.35} metalness={0.95} emissive={P.cyan} emissiveIntensity={0.4 * nyala} />
    </mesh>
    <mesh position={[0, 0, 0.16]}>
      <cylinderGeometry args={[0.025, 0.025, 0.14, 10]} />
      <meshStandardMaterial color="#9aa4ae" roughness={0.3} metalness={1} />
    </mesh>
    <group position={[0, 0, 0.24]} rotation={[Math.PI / 2, a * 0.2, 0]}>
      <mesh>
        <torusGeometry args={[0.11, 0.018, 8, 28]} />
        <meshStandardMaterial color={P.merah} roughness={0.5} metalness={0.4} />
      </mesh>
    </group>
  </group>
);

const Tangki: React.FC<{ nyala: number }> = ({ nyala }) => (
  <group>
    <mesh castShadow>
      <capsuleGeometry args={[0.17, 0.5, 8, 24]} />
      <meshStandardMaterial color="#56616c" roughness={0.3} metalness={0.95} emissive={P.cyan} emissiveIntensity={0.3 * nyala} />
    </mesh>
    {[-0.2, 0.2].map((y) => (
      <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.175, 0.012, 6, 32]} />
        <meshStandardMaterial color="#2a3138" roughness={0.4} metalness={0.9} />
      </mesh>
    ))}
  </group>
);

/** pelat sirip di belakang koil penukar panas */
const SiripKoil: React.FC = () => (
  <group position={[0, 1.3, -0.09]}>
    {Array.from({ length: 22 }, (_, i) => (
      <mesh key={i} position={[-0.6 + i * 0.057, 0, 0]}>
        <boxGeometry args={[0.012, 0.62, 0.12]} />
        <meshStandardMaterial color="#9aa6b1" roughness={0.3} metalness={1} />
      </mesh>
    ))}
    <mesh position={[0, 0, -0.07]}>
      <boxGeometry args={[1.3, 0.7, 0.02]} />
      <meshStandardMaterial color="#1e2832" roughness={0.6} metalness={0.7} />
    </mesh>
  </group>
);

export const AliranDalam: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const mode = str(params, "mode", "pendingin");
  const v = num(params, "kecepatan", 1);
  const mulai = bt(beats, "alir", 0.4);
  const sorotAt = bt(beats, "sorot", dur * 0.45);
  const curve = useMemo(() => new THREE.CatmullRomCurve3(JALUR.map((p) => new THREE.Vector3(...p)), true, "centripetal", 0.15), []);
  const pipa = useMemo(() => new THREE.TubeGeometry(curve, 420, 0.055, 14, true), [curve]);
  const inti = useMemo(() => new THREE.TubeGeometry(curve, 420, 0.022, 8, true), [curve]);
  const panas = useMemo(() => new THREE.Color(P.accent), []);
  const dingin = useMemo(() => new THREE.Color(P.cyan), []);
  const putih = useMemo(() => new THREE.Color("#fff6ea"), []);
  const warna = (u: number) => {
    if (mode === "energi") return panas.clone().lerp(putih, 0.25 * Math.sin(u * Math.PI * 6) ** 2);
    if (mode === "data") return dingin.clone().lerp(putih, 0.3 * Math.sin(u * Math.PI * 10) ** 2);
    // pendingin: pompa (u≈0) panas → naik sisi kanan panas → koil (u .3–.7) melepas panas → sisi kiri & katup dingin → kembali menghangat
    if (u < 0.28) return panas.clone();
    if (u < 0.72) return panas.clone().lerp(dingin, clamp01((u - 0.28) / 0.44));
    if (u < 0.93) return dingin.clone();
    return dingin.clone().lerp(panas, clamp01((u - 0.93) / 0.07));
  };
  const k = ramp(t, mulai, mulai + 0.8);
  const flow = Math.max(0, t - mulai) * 0.11 * v;
  const sor = ramp(t, sorotAt, sorotAt + 0.8);
  const count = 260;
  const shots = useMemo<CamKey[][]>(
    () => [
      [
        { t: 0, pos: [1.6, 0.5, 7.4], look: [0, 0.05, 0], fov: 32 },
        { t: dur * 0.55, pos: [0.4, 0.2, 6.8], look: [0, 0.05, 0], fov: 32 },
        { t: dur, pos: [-1.1, 0.1, 6.9], look: [0, 0.05, 0], fov: 31 },
      ],
    ],
    [dur],
  );
  const at = (u: number) => curve.getPointAt(u).toArray() as V3;
  return (
    <PanggungBengkel shots={shots} alas={-1.92} lebar={1.05}>
      <group rotation={[0, -0.12 + t * 0.02, 0]}>
        {/* rangka penyangga */}
        {[-0.95, 0.95].map((x) => (
          <mesh key={x} position={[x, -0.2, -0.22]}>
            <boxGeometry args={[0.05, 3.5, 0.05]} />
            <meshStandardMaterial color="#26313c" roughness={0.5} metalness={0.8} />
          </mesh>
        ))}
        <mesh position={[0, -1.9, -0.05]}>
          <boxGeometry args={[2.2, 0.06, 0.6]} />
          <meshStandardMaterial color="#26313c" roughness={0.5} metalness={0.8} />
        </mesh>
        <SiripKoil />
        {/* pipa kaca + inti cairan */}
        <mesh geometry={pipa}>
          <meshPhysicalMaterial color="#dbe8f2" roughness={0.08} metalness={0} transparent opacity={0.28} clearcoat={1} depthWrite={false} />
        </mesh>
        <mesh geometry={inti}>
          <meshBasicMaterial color={mode === "data" ? P.cyan : P.accent} transparent opacity={0.18 * k} toneMapped={false} depthWrite={false} />
        </mesh>
        <Dots
          count={count}
          color={P.accent}
          order={12}
          fn={(i) => {
            const u = (((i / count + flow) % 1) + 1) % 1;
            const p = curve.getPointAt(u);
            const j = Math.sin(i * 12.9898) * 0.018;
            return { p: [p.x + j, p.y - j, p.z + j * 0.6], size: 0.07 + 0.04 * ((i * 7) % 3), alpha: 0.95 * k, color: warna(u) };
          }}
        />
        <group position={at(0)}>
          <Pompa a={flow * 40} nyala={mode === "data" ? 0 : sor} />
        </group>
        <group position={[0.78, -0.2, 0.0]}>
          <Katup a={flow * 30} nyala={mode === "pendingin" ? sor : 0} />
        </group>
        <group position={[-0.78, -0.2, 0.0]}>
          <Tangki nyala={mode === "pendingin" ? sor : 0} />
        </group>
        <Glow at={[0, 1.3, 0.2]} size={1.8} color={mode === "pendingin" ? P.accent : mode === "data" ? P.cyan : P.accent} opacity={0.14 * sor} />
      </group>
    </PanggungBengkel>
  );
};
