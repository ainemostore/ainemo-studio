/** Panggung lorong hotel bersama (Hall, CleanZone, Ruler, CountBadge) — dipindah dari scenes/asap.tsx (2026-12-15) agar dipakai adegan uji & templat tanpa bergantung pada adegan video. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { Hud } from "./labels.tsx";
import { canvasTex } from "./look.ts";
import { Camera, CineCanvas, type CamKey, type V3 } from "./stage.tsx";
import { Corridor, Embers, FireGlow, HALL_D, SmokeLayer, SmokeSlab, StairDoor, useHotelMats } from "./hotel.tsx";

const TEAL = "#2fe0c0";

// ------------------------------------------------------------------ panggung lorong bersama
export const Hall: React.FC<{
  t: number;
  shots: CamKey[][];
  smoke: number;
  density?: number;
  overlay?: React.ReactNode;
  children?: React.ReactNode;
  stair?: React.ReactNode;
  fire?: number;
  hud?: string;
  fog?: [number, number];
  zone?: number;
  x0?: number;
  x1?: number;
}> = ({ t, shots, smoke, density = 1, overlay, children, stair, fire = 1, hud = "#ffb0ba", fog = [3.5, 15], zone = 0, x0, x1 }) => {
  const m = useHotelMats();
  return (
    <CineCanvas bg="#07050a" exposure={1.05} fx={{ dof: 0.8, bloom: 0.35 }} overlay={<><Hud opacity={0.28} color={hud} />{overlay}</>}>
      <Camera shots={shots} shake={0.6} />
      <fog attach="fog" args={["#140d0b", fog[0], fog[1]]} />
      <ambientLight intensity={0.32} color="#d9b8a0" />
      <hemisphereLight args={["#5a4a40", "#1a0d0a", 0.35]} />
      <directionalLight position={[2.5, 3.2, 5]} intensity={1.25} color="#fff0e0" castShadow />
      <directionalLight position={[-5, 1.2, 2]} intensity={0.5} color="#6fd3ff" />
      {fire > 0 ? <FireGlow at={[8.6, 1.3, 0]} t={t} power={fire} /> : null}
      <Corridor m={m} stair={stair ?? <StairDoor m={m} />} x0={x0} x1={x1} />
      <SmokeSlab t={t} bottom={smoke} density={density} />
      <Embers t={t} y0={Math.max(0.3, smoke - 0.5)} />
      <SmokeLayer t={t} bottom={smoke} density={density * 0.8} x0={-9} x1={9} count={110} color="#120e0b" />
      {zone > 0.01 ? <CleanZone k={zone} t={t} /> : null}
      {children}
    </CineCanvas>
  );
};

/** zona udara bersih: lempeng kaca teal tipis 0–0,6 m dengan garis pindai */
export const CleanZone: React.FC<{ k: number; t: number; top?: number }> = ({ k, t, top = 0.6 }) => {
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: canvasTex("zone-scan", 256, (ctx, s) => {
          const g = ctx.createLinearGradient(0, 0, 0, s);
          g.addColorStop(0, "rgba(47,224,192,.55)");
          g.addColorStop(0.08, "rgba(47,224,192,.12)");
          g.addColorStop(1, "rgba(47,224,192,.05)");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, s, s);
          ctx.fillStyle = "rgba(47,224,192,.18)";
          for (let y = 0; y < s; y += 8) ctx.fillRect(0, y, s, 1);
        }),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [],
  );
  mat.opacity = 0.9 * k;
  return (
    <group>
      <mesh material={mat} position={[0, top / 2, HALL_D + 0.1]}>
        <planeGeometry args={[18, top]} />
      </mesh>
      <mesh material={mat} position={[0, top / 2, -HALL_D + 0.05]}>
        <planeGeometry args={[18, top]} />
      </mesh>
      <mesh position={[0, top, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, HALL_D * 2]} />
        <meshBasicMaterial color={TEAL} transparent opacity={0.05 * k * (0.8 + 0.2 * Math.sin(t * 3))} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

/** penggaris tegak dengan pita 30–60 cm */
export const Ruler: React.FC<{ at: V3; k: number }> = ({ at, k }) => {
  const tex = useMemo(
    () =>
      canvasTex(
        "ruler-cm",
        128,
        (ctx, s, h) => {
          ctx.fillStyle = "rgba(10,14,20,.85)";
          ctx.fillRect(0, 0, s, h);
          ctx.fillStyle = "rgba(47,224,192,.35)";
          ctx.fillRect(0, h * (1 - 0.6 / 0.8), s, h * (0.3 / 0.8));
          ctx.fillStyle = "#e9fbff";
          ctx.font = `700 26px Inter, Arial`;
          for (let c = 0; c <= 80; c += 2) {
            const y = h * (1 - c / 80);
            const big = c % 10 === 0;
            ctx.fillRect(0, y - 1, big ? 54 : 26, 2);
            if (big && c > 0) ctx.fillText(`${c}`, 62, y + 9);
          }
        },
        1024,
      ),
    [],
  );
  if (k <= 0.001) return null;
  return (
    <group position={at} scale={[1, Math.max(0.001, k), 1]}>
      <mesh position={[0, 0.4, 0]}>
        <planeGeometry args={[0.1, 0.8]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} />
      </mesh>
    </group>
  );
};


const numTex = (n: number) =>
  canvasTex(`count-${n}`, 128, (ctx, s) => {
    ctx.fillStyle = "rgba(6,16,20,.85)";
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = "#eafffb";
    ctx.font = `800 72px "Plus Jakarta Sans", Inter, Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${n}`, s / 2, s / 2 + 4);
  });
export const CountBadge: React.FC<{ at: V3; n: number; k: number }> = ({ at, n, k }) => {
  if (k <= 0.001) return null;
  return (
    <sprite position={at} scale={[0.32 * (0.6 + 0.4 * k), 0.32 * (0.6 + 0.4 * k), 1]} renderOrder={12}>
      <spriteMaterial map={numTex(n)} transparent opacity={k} depthTest={false} toneMapped={false} />
    </sprite>
  );
};