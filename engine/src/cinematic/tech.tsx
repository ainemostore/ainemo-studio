/**
 * Pustaka objek mesin/elektronik untuk seri "Membedah": CPU (substrat, die, tutup logam yang bisa diangkat),
 * medan transistor FinFET, transistor tunggal, hujan digit biner, layar piksel, penggaris, berkas cahaya,
 * keping RAM, keyboard, butir pasir kuarsa, wafer silikon, helai rambut. Semua geometri gabungan, realistis-modern.
 */
import { useThree } from "@react-three/fiber";
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvasTex, fbm, rnd } from "./look.ts";
import { Dots, Glow, type V3 } from "./stage.tsx";

// ======================================================================================== tata letak die
/** wilayah die dalam koordinat 0..1 (u ke kanan, v ke bawah) — dipakai tekstur & sorotan adegan */
export type Rect = { x0: number; y0: number; x1: number; y1: number };
const CORES: Rect[] = Array.from({ length: 8 }, (_, k) => {
  const col = k % 2;
  const row = Math.floor(k / 2);
  const x0 = col === 0 ? 0.05 : 0.67;
  const y0 = 0.06 + row * 0.205;
  return { x0, y0, x1: x0 + 0.28, y1: y0 + 0.18 };
});
export const DIE = {
  cores: CORES,
  cache: { x0: 0.36, y0: 0.06, x1: 0.64, y1: 0.88 } as Rect,
  io: { x0: 0.05, y0: 0.9, x1: 0.95, y1: 0.97 } as Rect,
  /** ALU di dalam inti 0 (kiri atas) */
  alu: { x0: 0.07, y0: 0.13, x1: 0.17, y1: 0.22 } as Rect,
  /** pengurai instruksi (decoder) di inti 0 */
  decoder: { x0: 0.19, y0: 0.08, x1: 0.31, y1: 0.13 } as Rect,
};
/** titik (u,v) die → koordinat lokal permukaan atas die berukuran `size` */
export const dieXZ = (u: number, v: number, size: number): [number, number] => [(u - 0.5) * size, (v - 0.5) * size];

const drawDie = (ctx: CanvasRenderingContext2D, S: number, mask: boolean) => {
  const R = (r: Rect) => [r.x0 * S, r.y0 * S, (r.x1 - r.x0) * S, (r.y1 - r.y0) * S] as const;
  ctx.fillStyle = mask ? "#000" : "#0d1424";
  ctx.fillRect(0, 0, S, S);
  // jalur kabel halus acak
  for (let i = 0; i < 900; i++) {
    const x = rnd(i, 3) * S;
    const y = rnd(i, 4) * S;
    const horiz = rnd(i, 5) > 0.5;
    const L = (0.02 + rnd(i, 6) * 0.12) * S;
    ctx.strokeStyle = mask ? `rgba(255,255,255,${0.08 + rnd(i, 7) * 0.12})` : `rgba(110,140,200,${0.1 + rnd(i, 7) * 0.18})`;
    ctx.lineWidth = 1 + rnd(i, 8) * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(horiz ? x + L : x, horiz ? y : y + L);
    ctx.stroke();
  }
  const tints = ["#23365a", "#2a2f5e", "#1f3f55", "#33305a"];
  CORES.forEach((c, k) => {
    const [x, y, w, h] = R(c);
    ctx.fillStyle = mask ? "rgba(255,255,255,.05)" : tints[k % tints.length];
    ctx.fillRect(x, y, w, h);
    // sub-blok: ALU, register, decoder, cache L1/L2
    for (let b = 0; b < 14; b++) {
      const bx = x + (0.04 + rnd(b + k * 31, 11) * 0.7) * w;
      const by = y + (0.06 + rnd(b + k * 31, 12) * 0.7) * h;
      const bw = (0.12 + rnd(b + k * 31, 13) * 0.22) * w;
      const bh = (0.1 + rnd(b + k * 31, 14) * 0.25) * h;
      ctx.fillStyle = mask ? `rgba(255,255,255,${0.06 + rnd(b, 15) * 0.1})` : ["#3b5b8f", "#4d4a8a", "#2f6b7d", "#6a5a3a"][b % 4];
      ctx.globalAlpha = mask ? 1 : 0.55;
      ctx.fillRect(bx, by, Math.min(bw, x + w - bx - 4), Math.min(bh, y + h - by - 4));
      ctx.globalAlpha = 1;
    }
    // L2 bergaris
    for (let r = 0; r < 10; r++) {
      ctx.fillStyle = mask ? "rgba(255,255,255,.12)" : r % 2 ? "#3c5a86" : "#2a4064";
      ctx.fillRect(x + w * 0.72, y + h * (0.1 + r * 0.08), w * 0.24, h * 0.05);
    }
    ctx.strokeStyle = mask ? "rgba(255,255,255,.85)" : "#7fa6e0";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
  });
  // L3 cache: garis-garis rapat + bus emas
  {
    const [x, y, w, h] = R(DIE.cache);
    for (let r = 0; r < 70; r++) {
      ctx.fillStyle = mask ? `rgba(255,255,255,${r % 2 ? 0.1 : 0.04})` : r % 2 ? "#2d4670" : "#1d2d4c";
      ctx.fillRect(x, y + (r / 70) * h, w, h / 70);
    }
    for (let c = 1; c < 4; c++) {
      ctx.fillStyle = mask ? "rgba(255,255,255,.6)" : "#c9a253";
      ctx.fillRect(x + (c / 4) * w - 2, y, 4, h);
    }
    ctx.strokeStyle = mask ? "rgba(255,255,255,.85)" : "#7fa6e0";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
  }
  // I/O + bantalan sambungan di tepi
  {
    const [x, y, w, h] = R(DIE.io);
    ctx.fillStyle = mask ? "rgba(255,255,255,.08)" : "#24304a";
    ctx.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 64; i++) {
    const p = (i + 0.5) / 64;
    ctx.fillStyle = mask ? "rgba(255,255,255,.7)" : "#d8b45e";
    const q = 0.012 * S;
    ctx.fillRect(p * S - q / 2, 0.012 * S, q, q);
    ctx.fillRect(p * S - q / 2, S - 0.024 * S, q, q);
    ctx.fillRect(0.012 * S, p * S - q / 2, q, q);
    ctx.fillRect(S - 0.024 * S, p * S - q / 2, q, q);
  }
};
const dieTex = () => canvasTex("die-color", 1024, (ctx, s) => drawDie(ctx, s, false));
const dieMask = () => canvasTex("die-mask", 1024, (ctx, s) => drawDie(ctx, s, true));

const pcbTex = () =>
  canvasTex("pcb", 512, (ctx, s) => {
    ctx.fillStyle = "#123224";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 380; i++) {
      const x = rnd(i, 21) * s;
      const y = rnd(i, 22) * s;
      const L = (0.04 + rnd(i, 23) * 0.25) * s;
      ctx.strokeStyle = `rgba(70,160,110,${0.18 + rnd(i, 24) * 0.25})`;
      ctx.lineWidth = 1.5 + rnd(i, 25) * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const h = rnd(i, 26) > 0.5;
      ctx.lineTo(h ? x + L : x, h ? y : y + L);
      ctx.lineTo(h ? x + L + L * 0.3 : x + L * 0.3, h ? y + L * 0.3 : y + L + L * 0.3);
      ctx.stroke();
    }
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = "rgba(220,180,90,.55)";
      const r = 2 + rnd(i, 27) * 3;
      ctx.beginPath();
      ctx.arc(rnd(i, 28) * s, rnd(i, 29) * s, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

const brushedTex = () =>
  canvasTex("brushed", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const n = 0.82 + 0.18 * fbm(x / 140, y / 2.2, 0.3, 3);
        const i = (y * s + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, n * 235);
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });

// ======================================================================================== CPU
/**
 * Prosesor utuh: substrat PCB + kapasitor SMD + bantalan emas + die silikon (+ tutup logam yang bisa diangkat).
 * Lebar ±2,2 unit. `lid` 0 = tertutup, 1 = terangkat jauh. `glow` = cahaya jalur die. `light(u,v)` opsional.
 */
export const CpuChip: React.FC<{ lid?: number; glow?: number; lidOpacity?: number; glowColor?: string; showLid?: boolean }> = ({
  lid = 0,
  glow = 0.15,
  lidOpacity = 1,
  glowColor = "#4fd8ff",
  showLid = true,
}) => {
  const parts = useMemo(() => {
    const sub = new RoundedBoxGeometry(2.2, 0.09, 2.2, 3, 0.035);
    const lidG = new RoundedBoxGeometry(1.86, 0.11, 1.86, 4, 0.05);
    const lidLip = new RoundedBoxGeometry(1.5, 0.05, 1.5, 3, 0.03);
    const die = new THREE.BoxGeometry(0.96, 0.035, 0.96);
    const cap = new RoundedBoxGeometry(0.075, 0.04, 0.045, 2, 0.01);
    const capEnd = new THREE.BoxGeometry(0.018, 0.042, 0.047);
    const pad = new THREE.BoxGeometry(0.045, 0.006, 0.045);
    const subMat = new THREE.MeshStandardMaterial({ color: "#ffffff", map: pcbTex(), roughness: 0.55, metalness: 0.1 });
    const dieTop = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      map: dieTex(),
      emissiveMap: dieMask(),
      emissive: new THREE.Color(glowColor),
      emissiveIntensity: 0,
      metalness: 0.55,
      roughness: 0.2,
      iridescence: 0.9,
      iridescenceIOR: 1.7,
      clearcoat: 0.7,
      clearcoatRoughness: 0.1,
    });
    const dieSide = new THREE.MeshStandardMaterial({ color: "#2a3346", metalness: 0.7, roughness: 0.3 });
    const lidMat = new THREE.MeshStandardMaterial({ color: "#aeb3bb", map: brushedTex(), metalness: 1, roughness: 0.36, transparent: true });
    const capMat = new THREE.MeshStandardMaterial({ color: "#8a6a45", roughness: 0.55 });
    const endMat = new THREE.MeshStandardMaterial({ color: "#d8dde4", metalness: 1, roughness: 0.25 });
    const padMat = new THREE.MeshStandardMaterial({ color: "#e2b553", metalness: 1, roughness: 0.3 });
    // kapasitor: dua gugus di sisi die
    const capPos: V3[] = [];
    for (let i = 0; i < 26; i++) {
      const side = i % 4;
      const k = Math.floor(i / 4);
      const off = -0.55 + (k / 6) * 1.1;
      const d = 0.78 + (i % 2) * 0.1;
      capPos.push(side === 0 ? [off, 0.065, d] : side === 1 ? [off, 0.065, -d] : side === 2 ? [d, 0.065, off] : [-d, 0.065, off]);
    }
    const padPos: V3[] = [];
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 26; j++) {
        const x = -1.0 + (i / 25) * 2.0;
        const z = -1.0 + (j / 25) * 2.0;
        if (Math.abs(x) < 0.35 && Math.abs(z) < 0.35) continue;
        padPos.push([x, -0.048, z]);
      }
    return { sub, lidG, lidLip, die, cap, capEnd, pad, subMat, dieTop, dieSide, lidMat, capMat, endMat, padMat, capPos, padPos };
  }, [glowColor]);
  parts.dieTop.emissiveIntensity = glow;
  parts.lidMat.opacity = lidOpacity;
  const m = new THREE.Matrix4();
  const capRef = React.useCallback(
    (im: THREE.InstancedMesh | null) => {
      if (!im) return;
      parts.capPos.forEach((p, i) => {
        const rot = Math.abs(p[2]) > 0.7 ? 0 : Math.PI / 2;
        im.setMatrixAt(i, m.makeRotationY(rot).setPosition(p[0], p[1], p[2]));
      });
      im.instanceMatrix.needsUpdate = true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parts],
  );
  const endRef = React.useCallback(
    (im: THREE.InstancedMesh | null) => {
      if (!im) return;
      parts.capPos.forEach((p, i) => {
        const rot = Math.abs(p[2]) > 0.7 ? 0 : Math.PI / 2;
        for (const s of [-1, 1]) {
          const local = new THREE.Vector3(s * 0.034, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
          im.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), m.makeRotationY(rot).setPosition(p[0] + local.x, p[1], p[2] + local.z));
        }
      });
      im.instanceMatrix.needsUpdate = true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parts],
  );
  const padRef = React.useCallback(
    (im: THREE.InstancedMesh | null) => {
      if (!im) return;
      parts.padPos.forEach((p, i) => im.setMatrixAt(i, m.makeTranslation(p[0], p[1], p[2])));
      im.instanceMatrix.needsUpdate = true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parts],
  );
  const lift = lid * 1.5;
  return (
    <group>
      <mesh geometry={parts.sub} material={parts.subMat} />
      <instancedMesh ref={padRef} args={[parts.pad, parts.padMat, parts.padPos.length]} />
      <instancedMesh ref={capRef} args={[parts.cap, parts.capMat, parts.capPos.length]} />
      <instancedMesh ref={endRef} args={[parts.capEnd, parts.endMat, parts.capPos.length * 2]} />
      <mesh geometry={parts.die} position={[0, 0.062, 0]} material={[parts.dieSide, parts.dieSide, parts.dieTop, parts.dieSide, parts.dieSide, parts.dieSide]} />
      {showLid && lidOpacity > 0.01 ? (
        <group position={[0, 0.13 + lift, -lid * 0.25]} rotation={[lid * 0.35, 0, -lid * 0.12]}>
          <mesh geometry={parts.lidG} material={parts.lidMat} />
          <mesh geometry={parts.lidLip} position={[0, 0.07, 0]} material={parts.lidMat} />
        </group>
      ) : null}
    </group>
  );
};

/** kotak sorot bercahaya di permukaan die (menandai inti, cache, ALU) */
export const DieHighlight: React.FC<{ rect: Rect; size?: number; y?: number; color: string; opacity: number }> = ({ rect, size = 0.96, y = 0.081, color, opacity }) => {
  const [x0, z0] = dieXZ(rect.x0, rect.y0, size);
  const [x1, z1] = dieXZ(rect.x1, rect.y1, size);
  const w = x1 - x0;
  const d = z1 - z0;
  if (opacity <= 0.01) return null;
  return (
    <group position={[(x0 + x1) / 2, y, (z0 + z1) / 2]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={12}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial color={color} transparent opacity={0.28 * opacity} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <lineSegments rotation={[-Math.PI / 2, 0, 0]} renderOrder={13}>
        <edgesGeometry args={[new THREE.PlaneGeometry(w, d)]} />
        <lineBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} />
      </lineSegments>
    </group>
  );
};

// ======================================================================================== transistor FinFET
/**
 * Medan transistor FinFET: sirip silikon sejajar sumbu x, gerbang logam melintang sumbu z, kontak, jalur tembaga
 * di atasnya. `active(i,j)` 0..1 = cahaya kanal tiap transistor. Satu sel = `cell` unit.
 */
export const TransistorField: React.FC<{ nx: number; nz: number; cell?: number; active: (i: number, j: number) => number; glowColor?: string; copper?: boolean }> = ({
  nx,
  nz,
  cell = 0.1,
  active,
  glowColor = "#46e0ff",
  copper = true,
}) => {
  const W = nx * cell;
  const D = nz * cell;
  const res = useMemo(() => {
    const fin = new THREE.BoxGeometry(W, 0.32 * cell, 0.12 * cell);
    const gate = new THREE.BoxGeometry(0.22 * cell, 0.55 * cell, D);
    const contact = new THREE.BoxGeometry(0.2 * cell, 0.42 * cell, 0.22 * cell);
    const glow = new THREE.BoxGeometry(0.3 * cell, 0.12 * cell, 0.3 * cell);
    const wire = new THREE.BoxGeometry(W, 0.1 * cell, 0.14 * cell);
    const via = new THREE.CylinderGeometry(0.05 * cell, 0.05 * cell, 0.6 * cell, 10);
    const finMat = new THREE.MeshStandardMaterial({ color: "#7d8db0", metalness: 0.35, roughness: 0.35 });
    const gateMat = new THREE.MeshStandardMaterial({ color: "#c99d4a", metalness: 1, roughness: 0.48 });
    const conMat = new THREE.MeshStandardMaterial({ color: "#c3cbd8", metalness: 1, roughness: 0.25 });
    const glowMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const wireMat = new THREE.MeshStandardMaterial({ color: "#d9824b", metalness: 1, roughness: 0.3, transparent: true, opacity: 0.85 });
    const subMat = new THREE.MeshStandardMaterial({ color: "#1b2438", metalness: 0.5, roughness: 0.45 });
    return { fin, gate, contact, glow, wire, via, finMat, gateMat, conMat, glowMat, wireMat, subMat };
  }, [W, D, cell]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const base = useMemo(() => new THREE.Color(glowColor), [glowColor]);
  const x = (i: number) => -W / 2 + (i + 0.5) * cell;
  const z = (j: number) => -D / 2 + (j + 0.5) * cell;
  const finRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    for (let j = 0; j < nz; j++) im.setMatrixAt(j, m.makeTranslation(0, 0.16 * cell, z(j)));
    im.instanceMatrix.needsUpdate = true;
  };
  const gateRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    for (let i = 0; i < nx; i++) im.setMatrixAt(i, m.makeTranslation(x(i), 0.275 * cell, 0));
    im.instanceMatrix.needsUpdate = true;
  };
  const conRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    let k = 0;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) im.setMatrixAt(k++, m.makeTranslation(x(i) + cell * 0.5, 0.21 * cell, z(j)));
    im.instanceMatrix.needsUpdate = true;
  };
  const glowRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    let k = 0;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const a = Math.max(0, Math.min(1, active(i, j)));
        im.setMatrixAt(k, m.makeTranslation(x(i), 0.6 * cell, z(j)));
        im.setColorAt(k, col.copy(base).multiplyScalar(a * 0.6));
        k++;
      }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  };
  const wires = Math.ceil(nz / 3);
  const wireRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    for (let w = 0; w < wires; w++) im.setMatrixAt(w, m.makeTranslation(0, 1.05 * cell, z(Math.min(nz - 1, w * 3 + 1))));
    im.instanceMatrix.needsUpdate = true;
  };
  const vias = Math.ceil(nx / 2) * wires;
  const viaRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    let k = 0;
    for (let w = 0; w < wires; w++) for (let i = 0; i < nx; i += 2) im.setMatrixAt(k++, m.makeTranslation(x(i) + cell * 0.5, 0.72 * cell, z(Math.min(nz - 1, w * 3 + 1))));
    im.instanceMatrix.needsUpdate = true;
  };
  return (
    <group>
      <mesh position={[0, -0.05 * cell, 0]} material={res.subMat}>
        <boxGeometry args={[W + cell, 0.1 * cell, D + cell]} />
      </mesh>
      <instancedMesh ref={finRef} args={[res.fin, res.finMat, nz]} />
      <instancedMesh ref={gateRef} args={[res.gate, res.gateMat, nx]} />
      <instancedMesh ref={conRef} args={[res.contact, res.conMat, nx * nz]} />
      <instancedMesh ref={glowRef} args={[res.glow, res.glowMat, nx * nz]} renderOrder={14} />
      {copper ? (
        <>
          <instancedMesh ref={wireRef} args={[res.wire, res.wireMat, wires]} />
          <instancedMesh ref={viaRef} args={[res.via, res.wireMat, vias]} />
        </>
      ) : null}
    </group>
  );
};

/** satu transistor FinFET besar (±3,2 unit): sumber, saluran (drain), sirip, gerbang; elektron mengalir saat `on` */
export const Transistor: React.FC<{ on: number; time: number; color?: string }> = ({ on, time, color = "#46e0ff" }) => {
  const mats = useMemo(
    () => ({
      sub: new THREE.MeshStandardMaterial({ color: "#1c2640", metalness: 0.4, roughness: 0.5 }),
      fin: new THREE.MeshStandardMaterial({ color: "#8796b8", metalness: 0.35, roughness: 0.3 }),
      sd: new THREE.MeshStandardMaterial({ color: "#5e8fa3", metalness: 0.6, roughness: 0.3 }),
      gate: new THREE.MeshStandardMaterial({ color: "#d6aa52", metalness: 1, roughness: 0.28, emissive: new THREE.Color(color), emissiveIntensity: 0 }),
      oxide: new THREE.MeshPhysicalMaterial({ color: "#a8e6ff", transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0 }),
      cu: new THREE.MeshStandardMaterial({ color: "#d9824b", metalness: 1, roughness: 0.3 }),
      chan: new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    }),
    [color],
  );
  const geo = useMemo(
    () => ({
      sub: new RoundedBoxGeometry(3.4, 0.36, 1.8, 3, 0.05),
      sd: new RoundedBoxGeometry(0.72, 0.64, 0.66, 3, 0.08),
      gateTop: new RoundedBoxGeometry(0.6, 0.2, 0.96, 3, 0.04),
      gateSide: new RoundedBoxGeometry(0.6, 0.52, 0.16, 2, 0.03),
    }),
    [],
  );
  mats.gate.emissiveIntensity = on * 0.6;
  mats.chan.opacity = on * 0.85;
  return (
    <group>
      <mesh geometry={geo.sub} position={[0, -0.18, 0]} material={mats.sub} />
      {/* sirip silikon */}
      <mesh position={[0, 0.25, 0]} material={mats.fin}>
        <boxGeometry args={[3.0, 0.5, 0.3]} />
      </mesh>
      {/* kanal bercahaya di bawah gerbang */}
      <mesh position={[0, 0.25, 0]} material={mats.chan} renderOrder={12}>
        <boxGeometry args={[0.62, 0.42, 0.34]} />
      </mesh>
      {/* sumber & saluran */}
      <mesh geometry={geo.sd} position={[-1.12, 0.32, 0]} material={mats.sd} />
      <mesh geometry={geo.sd} position={[1.12, 0.32, 0]} material={mats.sd} />
      {/* oksida + gerbang membungkus sirip */}
      <mesh position={[0, 0.28, 0]} material={mats.oxide}>
        <boxGeometry args={[0.66, 0.6, 0.42]} />
      </mesh>
      <mesh geometry={geo.gateTop} position={[0, 0.62, 0]} material={mats.gate} />
      <mesh geometry={geo.gateSide} position={[0, 0.26, 0.29]} material={mats.gate} />
      <mesh geometry={geo.gateSide} position={[0, 0.26, -0.29]} material={mats.gate} />
      {/* kontak tembaga vertikal */}
      {([-1.12, 0, 1.12] as const).map((x) => (
        <mesh key={x} position={[x, x === 0 ? 1.05 : 0.95, 0]} material={mats.cu}>
          <cylinderGeometry args={[0.07, 0.07, x === 0 ? 0.65 : 0.62, 16]} />
        </mesh>
      ))}
      <Dots
        count={110}
        color={color}
        order={15}
        fn={(i) => {
          const sp = 0.55 + rnd(i, 2) * 0.35;
          const u = (rnd(i, 1) + time * sp) % 1;
          const xx = -1.4 + u * 2.8;
          return {
            p: [xx, 0.25 + (rnd(i, 3) - 0.5) * 0.36, (rnd(i, 4) - 0.5) * 0.26],
            size: 0.07 + rnd(i, 5) * 0.04,
            alpha: on * Math.sin(Math.PI * u) * 0.95,
          };
        }}
      />
      <Glow at={[0, 0.7, 0]} size={1.6} color={color} opacity={0.4 * on} />
    </group>
  );
};

// ======================================================================================== digit biner
const glyphTex = () =>
  canvasTex(
    "glyph01",
    256,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 200px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("0", w * 0.25, h * 0.54);
      ctx.fillText("1", w * 0.75, h * 0.54);
    },
    256,
  );

export type GlyphState = { p: V3; s: number; alpha: number; bit: 0 | 1 };
/** digit 0/1 bercahaya yang selalu menghadap kamera */
export const GlyphRain: React.FC<{ count: number; color: string; fn: (i: number) => GlyphState; onTop?: boolean }> = ({ count, color, fn, onTop = false }) => {
  const camera = useThree((s) => s.camera);
  const { im, aBit, aAlpha } = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.5, 1);
    const bit = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    const alpha = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    g.setAttribute("aBit", bit);
    g.setAttribute("aAlpha", alpha);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: glyphTex() }, uColor: { value: new THREE.Color(color) } },
      vertexShader: `attribute float aBit; attribute float aAlpha; varying vec2 vUv; varying float vBit; varying float vA;
        void main(){ vUv = uv; vBit = aBit; vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D uTex; uniform vec3 uColor; varying vec2 vUv; varying float vBit; varying float vA;
        void main(){ float a = texture2D(uTex, vec2(vUv.x * 0.5 + vBit * 0.5, vUv.y)).a * vA; if (a < 0.01) discard; gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.25), a); }`,
      transparent: true,
      depthWrite: false,
      depthTest: !onTop,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.InstancedMesh(g, mat, count);
    mesh.frustumCulled = false;
    mesh.renderOrder = onTop ? 21 : 9;
    return { im: mesh, aBit: bit, aAlpha: alpha };
  }, [count, color, onTop]);
  const m = new THREE.Matrix4();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const d = fn(i);
    m.compose(pos.set(...d.p), camera.quaternion, sc.set(d.s, d.s, d.s));
    im.setMatrixAt(i, m);
    aBit.setX(i, d.bit);
    aAlpha.setX(i, d.alpha);
  }
  im.instanceMatrix.needsUpdate = true;
  aBit.needsUpdate = aAlpha.needsUpdate = true;
  return <primitive object={im} />;
};

// ======================================================================================== layar piksel
/** monitor; gambar (langit senja + gunung) tersusun piksel demi piksel sesuai `fill` 0..1 */
export const PixelScreen: React.FC<{ fill: number; time: number }> = ({ fill, time }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uFill: { value: 0 }, uTime: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uFill; uniform float uTime; varying vec2 vUv;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main(){
            vec2 grid = vec2(64.0, 36.0);
            vec2 c = floor(vUv * grid); vec2 f = fract(vUv * grid);
            vec2 uv = (c + 0.5) / grid;
            vec3 sky = mix(vec3(0.98, 0.55, 0.32), vec3(0.18, 0.2, 0.55), smoothstep(0.25, 1.0, uv.y));
            float sun = smoothstep(0.13, 0.11, distance(uv * vec2(1.78, 1.0), vec2(1.1, 0.48)));
            vec3 col = mix(sky, vec3(1.0, 0.92, 0.6), sun);
            float m1 = 0.36 + 0.09 * sin(uv.x * 9.0) + 0.05 * sin(uv.x * 23.0 + 1.0);
            float m2 = 0.22 + 0.06 * sin(uv.x * 13.0 + 2.0) + 0.03 * sin(uv.x * 31.0);
            if (uv.y < m1) col = mix(vec3(0.16, 0.12, 0.3), vec3(0.3, 0.2, 0.42), uv.y / m1);
            if (uv.y < m2) col = vec3(0.07, 0.07, 0.16);
            float on = step(h(c), uFill);
            float gap = step(0.08, f.x) * step(0.08, f.y);
            vec3 off = vec3(0.02, 0.05, 0.1) + 0.05 * vec3(0.2, 0.8, 1.0) * step(0.93, h(c + floor(uTime * 8.0)));
            gl_FragColor = vec4(mix(off, col * 0.95, on) * gap, 1.0);
          }`,
        toneMapped: false,
      }),
    [],
  );
  mat.uniforms.uFill.value = fill;
  mat.uniforms.uTime.value = time;
  const bezel = useMemo(() => new RoundedBoxGeometry(3.3, 1.95, 0.12, 4, 0.05), []);
  return (
    <group>
      <mesh geometry={bezel}>
        <meshStandardMaterial color="#0c0f16" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.065]} material={mat}>
        <planeGeometry args={[3.12, 1.76]} />
      </mesh>
      <mesh position={[0, -1.25, -0.12]}>
        <boxGeometry args={[0.22, 0.6, 0.1]} />
        <meshStandardMaterial color="#1a1e27" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, -1.56, -0.12]}>
        <cylinderGeometry args={[0.62, 0.7, 0.06, 48]} />
        <meshStandardMaterial color="#1a1e27" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
};

// ======================================================================================== penggaris & cahaya
export const RULER_CM = 0.56; // unit per sentimeter
const rulerTex = () =>
  canvasTex(
    "ruler",
    2048,
    (ctx, w, h) => {
      ctx.fillStyle = "rgba(8,20,36,0.0)";
      ctx.clearRect(0, 0, w, h);
      const pad = w * (0.2 / (11 * RULER_CM + 0.4));
      const perCm = (w - pad * 2) / 11;
      for (let mm = 0; mm <= 110; mm++) {
        const x = pad + (mm / 10) * perCm;
        const major = mm % 10 === 0;
        const half = mm % 5 === 0;
        ctx.fillStyle = major ? "rgba(190,240,255,1)" : "rgba(140,210,240,.75)";
        const L = major ? h * 0.5 : half ? h * 0.33 : h * 0.2;
        ctx.fillRect(x - (major ? 3 : 1.5), 0, major ? 6 : 3, L);
        if (major) {
          ctx.font = `bold ${Math.round(h * 0.3)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(String(mm / 10), x, h * 0.86);
        }
      }
    },
    256,
  );
/** penggaris kaca 0–11 cm; titik nol di x = 0 (lokal), memanjang ke +x */
export const Ruler: React.FC = () => {
  const len = 11 * RULER_CM + 0.4;
  const geo = useMemo(() => new RoundedBoxGeometry(len, 0.05, len / 8, 3, 0.02), [len]);
  return (
    <group position={[len / 2 - 0.2, 0, 0]}>
      <mesh geometry={geo}>
        <meshPhysicalMaterial color="#7fc8ff" transparent opacity={0.22} roughness={0.08} metalness={0.1} clearcoat={1} />
      </mesh>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={11}>
        <planeGeometry args={[len, len / 8]} />
        <meshBasicMaterial map={rulerTex()} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** berkas cahaya melesat sepanjang +x dari `from`, panjang `len` (unit) */
export const LightBeam: React.FC<{ from: V3; len: number; time: number; color?: string; flash?: number }> = ({ from, len, time, color = "#bff4ff", flash = 0 }) => {
  if (len <= 0.001) return null;
  const head: V3 = [from[0] + len, from[1], from[2]];
  return (
    <group>
      <mesh position={[from[0] + len / 2, from[1], from[2]]} rotation={[0, 0, Math.PI / 2]} renderOrder={16}>
        <cylinderGeometry args={[0.022, 0.022, len, 12]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[from[0] + len / 2, from[1], from[2]]} rotation={[0, 0, Math.PI / 2]} renderOrder={15}>
        <cylinderGeometry args={[0.09, 0.09, len, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <Glow at={head} size={0.9 + flash * 1.4} color={color} opacity={0.9} />
      <Dots
        count={70}
        color={color}
        order={16}
        fn={(i) => {
          const u = rnd(i, 7);
          const back = u * Math.min(len, 1.6);
          const jit = Math.sin(time * 9 + i) * 0.03;
          return { p: [head[0] - back, from[1] + (rnd(i, 8) - 0.5) * 0.12 + jit, from[2] + (rnd(i, 9) - 0.5) * 0.12], size: 0.05, alpha: (1 - u) * 0.8 };
        }}
      />
    </group>
  );
};

// ======================================================================================== RAM, keyboard
/** keping RAM berdiri: PCB, 8 chip memori, kontak emas di tepi bawah. Lebar 3 unit. */
export const RamStick: React.FC<{ glow?: number; glowColor?: string }> = ({ glow = 0, glowColor = "#ffb547" }) => {
  const res = useMemo(() => {
    const chip = new RoundedBoxGeometry(0.3, 0.36, 0.05, 2, 0.015);
    const pin = new THREE.BoxGeometry(0.03, 0.09, 0.04);
    const chipMat = new THREE.MeshStandardMaterial({ color: "#14161b", roughness: 0.4, metalness: 0.3, emissive: new THREE.Color(glowColor), emissiveIntensity: 0 });
    const pinMat = new THREE.MeshStandardMaterial({ color: "#e2b553", metalness: 1, roughness: 0.3 });
    const pcbMat = new THREE.MeshStandardMaterial({ color: "#ffffff", map: pcbTex(), roughness: 0.55 });
    return { chip, pin, chipMat, pinMat, pcbMat };
  }, [glowColor]);
  res.chipMat.emissiveIntensity = glow * 0.5;
  const m = new THREE.Matrix4();
  const chipRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    for (let i = 0; i < 8; i++) im.setMatrixAt(i, m.makeTranslation(-1.26 + i * 0.36, 0.06, 0.04));
    im.instanceMatrix.needsUpdate = true;
  };
  const pinRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    for (let i = 0; i < 64; i++) im.setMatrixAt(i, m.makeTranslation(-1.4 + i * 0.0445 + (i >= 32 ? 0.06 : 0), -0.31, 0.0));
    im.instanceMatrix.needsUpdate = true;
  };
  return (
    <group>
      <mesh material={res.pcbMat}>
        <boxGeometry args={[3, 0.72, 0.035]} />
      </mesh>
      <instancedMesh ref={chipRef} args={[res.chip, res.chipMat, 8]} />
      <instancedMesh ref={pinRef} args={[res.pin, res.pinMat, 64]} />
    </group>
  );
};

/** keyboard: pelat aluminium + tuts; tuts `pressed` (indeks) turun sesuai `press` dan menyala dari bawah */
export const Keyboard: React.FC<{ press: number; pressed?: number; glowColor?: string; light?: number }> = ({ press, pressed = 11, glowColor = "#46e0ff", light = 0 }) => {
  const res = useMemo(() => {
    const key = new RoundedBoxGeometry(0.36, 0.16, 0.36, 3, 0.05);
    const keyMat = new THREE.MeshStandardMaterial({ color: "#1b1e24", roughness: 0.6, metalness: 0.2 });
    const hotMat = new THREE.MeshStandardMaterial({ color: "#20252d", roughness: 0.5, metalness: 0.2, emissive: new THREE.Color(glowColor), emissiveIntensity: 0 });
    const base = new RoundedBoxGeometry(3.5, 0.16, 1.6, 4, 0.05);
    return { key, keyMat, hotMat, base };
  }, [glowColor]);
  res.hotMat.emissiveIntensity = light * 0.6;
  const cols = 8;
  const rows = 3;
  const pos = (k: number): V3 => [-1.4 + (k % cols) * 0.4 + (Math.floor(k / cols) % 2) * 0.1, 0.16, -0.4 + Math.floor(k / cols) * 0.4];
  const m = new THREE.Matrix4();
  const keysRef = (im: THREE.InstancedMesh | null) => {
    if (!im) return;
    let n = 0;
    for (let k = 0; k < cols * rows; k++) {
      if (k === pressed) continue;
      const p = pos(k);
      im.setMatrixAt(n++, m.makeTranslation(p[0], p[1], p[2]));
    }
    im.instanceMatrix.needsUpdate = true;
  };
  const hp = pos(pressed);
  return (
    <group>
      <mesh geometry={res.base}>
        <meshStandardMaterial color="#2c3038" metalness={0.85} roughness={0.32} />
      </mesh>
      <instancedMesh ref={keysRef} args={[res.key, res.keyMat, cols * rows - 1]} />
      <mesh geometry={res.key} material={res.hotMat} position={[hp[0], hp[1] - press * 0.07, hp[2]]} />
      <Glow at={[hp[0], 0.1, hp[2]]} size={1.1} color={glowColor} opacity={0.7 * light} />
    </group>
  );
};

// ======================================================================================== pasir → wafer
/** tumpukan butir pasir kuarsa; `lift` 0..1 = butir terangkat & berkumpul ke `to` (menjadi silikon) */
export const SandPile: React.FC<{ lift: number; to: V3; time: number; count?: number }> = ({ lift, to, time, count = 700 }) => {
  const res = useMemo(() => {
    const g = new THREE.DodecahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.45, metalness: 0.05 });
    const im = new THREE.InstancedMesh(g, mat, count);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const tone = rnd(i, 41);
      c.set(tone > 0.82 ? "#f1ece0" : tone > 0.4 ? "#d8bf8e" : "#b99868");
      im.setColorAt(i, c);
    }
    im.frustumCulled = false;
    return { im };
  }, [count]);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(rnd(i, 42)) * 1.5;
    const a = rnd(i, 43) * Math.PI * 2;
    const hgt = Math.max(0, 0.75 * (1 - r / 1.5)) * rnd(i, 44);
    const base = new THREE.Vector3(Math.cos(a) * r, hgt, Math.sin(a) * r * 0.8);
    const delay = rnd(i, 45) * 0.45;
    const k = Math.min(1, Math.max(0, (lift - delay) / 0.55));
    const kk = k * k * (3 - 2 * k);
    const swirl = kk * (1 - kk) * 1.6;
    p.lerpVectors(base, new THREE.Vector3(...to), kk);
    p.x += Math.cos(a + time * 3) * swirl;
    p.z += Math.sin(a + time * 3) * swirl;
    p.y += swirl * 0.6;
    const s = (0.035 + rnd(i, 46) * 0.035) * (1 - kk * 0.9);
    e.set(rnd(i, 47) * 6 + time * kk, rnd(i, 48) * 6, rnd(i, 49) * 6);
    q.setFromEuler(e);
    m.compose(p, q, sc.set(s * (0.8 + rnd(i, 50) * 0.5), s * (0.6 + rnd(i, 51) * 0.4), s));
    res.im.setMatrixAt(i, m);
  }
  res.im.instanceMatrix.needsUpdate = true;
  return <primitive object={res.im} />;
};

const waferTex = () =>
  canvasTex("wafer", 1024, (ctx, s) => {
    ctx.fillStyle = "#2b3550";
    ctx.fillRect(0, 0, s, s);
    const n = 15;
    const cs = s / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const cx = (i + 0.5) * cs - s / 2;
        const cy = (j + 0.5) * cs - s / 2;
        if (Math.hypot(cx, cy) > s * 0.46) continue;
        ctx.fillStyle = ["#3d5383", "#4a4f8f", "#35677f", "#4f5a7e"][(i * 7 + j * 3) % 4];
        ctx.fillRect(i * cs + 2, j * cs + 2, cs - 4, cs - 4);
        ctx.fillStyle = "rgba(200,220,255,.18)";
        ctx.fillRect(i * cs + cs * 0.15, j * cs + cs * 0.2, cs * 0.3, cs * 0.25);
        ctx.fillRect(i * cs + cs * 0.55, j * cs + cs * 0.2, cs * 0.3, cs * 0.6);
      }
  });
/** wafer silikon mengilap (pelangi tipis) berisi kisi die; radius 1,4 */
export const Wafer: React.FC<{ glow?: number; scale?: number }> = ({ glow = 0, scale = 1 }) => {
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        map: waferTex(),
        metalness: 0.9,
        roughness: 0.14,
        iridescence: 1,
        iridescenceIOR: 1.8,
        iridescenceThicknessRange: [200, 700],
        clearcoat: 1,
        emissive: new THREE.Color("#5fc8ff"),
        emissiveIntensity: 0,
      }),
    [],
  );
  const edge = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8a93a8", metalness: 1, roughness: 0.3 }), []);
  mat.emissiveIntensity = glow * 0.25;
  if (scale <= 0.001) return null;
  return (
    <group scale={scale}>
      <mesh material={[edge, mat, mat]}>
        <cylinderGeometry args={[1.4, 1.4, 0.03, 128]} />
      </mesh>
    </group>
  );
};

// ======================================================================================== rambut
const hairTex = () =>
  canvasTex("hair", 512, (ctx, s) => {
    ctx.fillStyle = "#5a3b26";
    ctx.fillRect(0, 0, s, s);
    // sisik kutikula berlapis
    for (let row = 0; row < 14; row++)
      for (let k = 0; k < 9; k++) {
        const x = (k + (row % 2) * 0.5) * (s / 8);
        const y = row * (s / 13);
        const g = ctx.createLinearGradient(x, y, x, y + s / 10);
        g.addColorStop(0, "#7d563a");
        g.addColorStop(1, "#4a2f1e");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x, y, s / 13, s / 11, 0, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,220,180,.25)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
  });
/** helai rambut besar (silinder bersisik kutikula) memanjang di sumbu x */
export const HairStrand: React.FC<{ radius: number; length: number }> = ({ radius, length }) => {
  const mat = useMemo(() => {
    const t = hairTex().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, length / (radius * 1.2));
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ color: "#ffffff", map: t, bumpMap: t, bumpScale: 2, roughness: 0.45, metalness: 0.05 });
  }, [radius, length]);
  return (
    <mesh rotation={[0, 0, Math.PI / 2]} material={mat}>
      <cylinderGeometry args={[radius, radius, length, 96, 1, true]} />
    </mesh>
  );
};

/** paket data: titik cahaya bergerak di sepanjang polyline `path`; `speed` = putaran per detik */
export const DataFlow: React.FC<{ path: V3[]; count?: number; time: number; speed?: number; color: string; size?: number; opacity?: number; onTop?: boolean }> = ({
  path,
  count = 40,
  time,
  speed = 0.5,
  color,
  size = 0.08,
  opacity = 1,
  onTop = false,
}) => {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, "centripetal", 0.1), [path]);
  const v = new THREE.Vector3();
  return (
    <Dots
      count={count}
      color={color}
      onTop={onTop}
      order={16}
      fn={(i) => {
        const u = (i / count + time * speed) % 1;
        curve.getPointAt(u, v);
        const head = (i % 8) / 8;
        return { p: [v.x, v.y, v.z], size: size * (0.6 + head * 0.8), alpha: opacity * (0.35 + head * 0.65) };
      }}
    />
  );
};
