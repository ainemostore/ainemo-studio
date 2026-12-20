/**
 * Objek 3D realistis PBR untuk dunia lift & keselamatan (video "Posisi Tubuh Paling Aman Jika Lift Jatuh Bebas", 2026-12-14).
 * Protokol realisme: satuan meter, material PBR bertekstur `canvasTex` (stainless brushed, beton poros, granit gelap, kayu
 * abad-19), detail sekunder (sambungan panel, handrail + braket, rel profil T, kabel pilin, pegas hitch, safety gear baji,
 * governor puli, peredam oli pit, kerangka tulang sinar-X). Semua deterministik dari prop `t`.
 * ATURAN PEMILIK 2026-12-14: tidak ada teks overlay; HUD kecepatan hanya busur & jarum bercahaya tanpa angka.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { AbsoluteFill } from "remotion";
import { noise2D } from "@remotion/noise";
import { canvasTex, clamp01, easeInOut, easeOut, fbm, rnd } from "./look.ts";
import { Dots, EFEK_SALJU_DEBU, Glow, type V3 } from "./stage.tsx";
import { XRay } from "./xray.tsx";

/** Dimensi interior kabin penumpang standar (meter): alas lantai di y=0, plafon di y=2.24, dinding belakang di z=-0.72 */
export const CAB = {
  w: 1.66,
  d: 1.44,
  h: 2.24,
  railY: 0.96,
  railZ: -0.63,
  shaftW: 2.38,
  shaftD: 2.1,
  floorH: 3.1,
};

const geoCache = new Map<string, THREE.BufferGeometry>();
const RB = (w: number, h: number, d: number, seg = 3, r = 0.015) => {
  const k = `rb|${w}|${h}|${d}|${seg}|${r}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, seg, r);
    geoCache.set(k, g);
  }
  return g;
};
const CYL = (rt: number, rb: number, h: number, seg = 20) => {
  const k = `cy|${rt}|${rb}|${h}|${seg}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new THREE.CylinderGeometry(rt, rb, h, seg);
    geoCache.set(k, g);
  }
  return g;
};

// =====================================================================================================
// Tekstur prosedural PBR
// =====================================================================================================
const stainlessTex = () =>
  canvasTex("lift-stainless", 512, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, "#8c95a2");
    g.addColorStop(0.5, "#a6b0bd");
    g.addColorStop(1, "#7c8592");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // guratan brushed horizontal halus
    for (let i = 0; i < 1800; i++) {
      const y = rnd(i, 1) * s;
      const a = 0.02 + rnd(i, 2) * 0.055;
      ctx.strokeStyle = rnd(i, 3) > 0.5 ? `rgba(255,255,255,${a})` : `rgba(20,26,36,${a})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y + (rnd(i, 4) - 0.5) * 1.6);
      ctx.stroke();
    }
  });

const graniteTex = () =>
  canvasTex("lift-granite", 512, (ctx, s) => {
    ctx.fillStyle = "#1c222c";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2400; i++) {
      const x = rnd(i, 11) * s;
      const y = rnd(i, 12) * s;
      const r = 0.6 + rnd(i, 13) * 2.2;
      const bright = rnd(i, 14) > 0.4;
      ctx.fillStyle = bright ? `rgba(170,185,205,${0.06 + rnd(i, 15) * 0.14})` : `rgba(8,11,16,${0.25 + rnd(i, 15) * 0.2})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // garis nat ubin 2x2
    ctx.strokeStyle = "rgba(8,10,14,0.65)";
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, s - 4, s - 4);
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s / 2, s);
    ctx.moveTo(0, s / 2);
    ctx.lineTo(s, s / 2);
    ctx.stroke();
  });

const concreteTex = () =>
  canvasTex("lift-concrete", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const n = fbm(x / 64, y / 64, 2.3, 4);
        const fine = (rnd(x * 733 + y, 5) - 0.5) * 0.08;
        const seam = y % 128 < 3 ? -0.14 : 0;
        const v = Math.max(0.14, Math.min(0.62, 0.25 + n * 0.24 + fine + seam));
        img.data[k] = Math.round(v * 205);
        img.data[k + 1] = Math.round(v * 218);
        img.data[k + 2] = Math.round(v * 238);
        img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });

const oldWoodTex = () =>
  canvasTex("lift-old-wood", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const warp = fbm(x / 110, y / 40, 6.1, 3) * 2.4;
        const grain = 0.5 + 0.5 * Math.sin(y / 8 + warp);
        const plank = y % 85 < 2 ? -0.22 : 0;
        const v = Math.max(0.18, 0.42 + grain * 0.22 + plank + (rnd(x * 317 + y, 9) - 0.5) * 0.05);
        img.data[k] = Math.min(255, Math.round(188 * v));
        img.data[k + 1] = Math.min(255, Math.round(132 * v));
        img.data[k + 2] = Math.min(255, Math.round(78 * v));
        img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });

const useLiftMats = () =>
  useMemo(() => {
    const st = stainlessTex();
    st.wrapS = st.wrapT = THREE.RepeatWrapping;
    const gr = graniteTex();
    gr.wrapS = gr.wrapT = THREE.RepeatWrapping;
    gr.repeat.set(2, 2);
    const co = concreteTex();
    co.wrapS = co.wrapT = THREE.RepeatWrapping;
    co.repeat.set(2, 3);
    const wd = oldWoodTex();
    wd.wrapS = wd.wrapT = THREE.RepeatWrapping;
    return {
      steel: new THREE.MeshStandardMaterial({ map: st, color: "#bfc7d2", metalness: 0.9, roughness: 0.38 }),
      steelDark: new THREE.MeshStandardMaterial({ map: st, color: "#4e5868", metalness: 0.88, roughness: 0.44 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#cbd4df", metalness: 0.92, roughness: 0.4 }),
      frameSteel: new THREE.MeshStandardMaterial({ color: "#2c3442", metalness: 0.85, roughness: 0.45 }),
      granite: new THREE.MeshStandardMaterial({ map: gr, roughness: 0.42, metalness: 0.15 }),
      concrete: new THREE.MeshStandardMaterial({ map: co, roughness: 0.88, metalness: 0.04 }),
      railSteel: new THREE.MeshStandardMaterial({ color: "#7f8b9c", metalness: 0.92, roughness: 0.36 }),
      cable: new THREE.MeshStandardMaterial({ color: "#8b96a6", metalness: 0.9, roughness: 0.42 }),
      rubber: new THREE.MeshStandardMaterial({ color: "#1a1e26", roughness: 0.82, metalness: 0.05 }),
      hazardYellow: new THREE.MeshStandardMaterial({ color: "#d99b26", roughness: 0.42, metalness: 0.35 }),
      brass: new THREE.MeshStandardMaterial({ color: "#c99a4a", metalness: 0.9, roughness: 0.38 }),
      iron: new THREE.MeshStandardMaterial({ color: "#343942", metalness: 0.88, roughness: 0.5 }),
      oldWood: new THREE.MeshStandardMaterial({ map: wd, roughness: 0.65, metalness: 0.05 }),
      rope: new THREE.MeshStandardMaterial({ color: "#b59668", roughness: 0.9, metalness: 0.02 }),
      ledPanel: new THREE.MeshStandardMaterial({ color: "#dce9f8", emissive: "#94c4ee", emissiveIntensity: 0.3, roughness: 0.32 }),
      mirrorGlass: new THREE.MeshPhysicalMaterial({ color: "#4e6178", metalness: 0.32, roughness: 0.38, clearcoat: 0.25, transparent: true, opacity: 0.28 }),
    };
  }, []);

// =====================================================================================================
// 1. Kabin Lift Cutaway PBR (`ElevatorCar`)
// =====================================================================================================
export const ElevatorCar: React.FC<{
  /** warna tepi potongan cutaway & cahaya rim */
  accent?: string;
  /** 0 = panel dinding padat, 1 = sinar-X tembus pandang */
  xray?: number;
  /** 0 = pintu depan terbuka penuh (cutaway), 1 = pintu baja tertutup (untuk shot luar) */
  frontDoor?: number;
  /** intensitas lampu lantai (mis. hijau aman / merah bahaya) */
  floorGlow?: number;
  floorGlowColor?: string;
  /** 0..1 kedipan panel lampu plafon / retak */
  flicker?: number;
  /** tampilkan rangka atas crosshead + blok rem bawah */
  rigging?: boolean;
  /** 0..1 tuas rem pengaman mencengkeram */
  brakeClamp?: number;
  /** warna nyala rem pengaman */
  brakeColor?: string;
  children?: React.ReactNode;
}> = ({
  accent = "#6fd3ff",
  xray = 0,
  frontDoor = 0,
  floorGlow = 0,
  floorGlowColor = "#2fe0c0",
  flicker = 1,
  rigging = true,
  brakeClamp = 0,
  brakeColor = "#2fe0c0",
  children,
}) => {
  const m = useLiftMats();
  const { w, d, h } = CAB;
  const hw = w / 2;
  const hd = d / 2;
  const wallT = 0.045;
  const rimMat = useMemo(() => new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.72, toneMapped: false }), [accent]);
  const ledMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#dce9f8", emissive: "#94c4ee", emissiveIntensity: 0.28 * flicker, roughness: 0.32 }),
    [flicker],
  );
  const indicatorMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.65, roughness: 0.32 }),
    [accent],
  );
  const floorLightMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: floorGlowColor, transparent: true, opacity: 0.38 * floorGlow, toneMapped: false, depthWrite: false }),
    [floorGlowColor, floorGlow],
  );
  const brakeEmMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: brakeColor, emissive: brakeColor, emissiveIntensity: 0.65 * brakeClamp + 0.15, roughness: 0.35, metalness: 0.5 }),
    [brakeColor, brakeClamp],
  );

  const shell = (
    <group>
      {/* lantai dasar baja + granit gelap */}
      <mesh geometry={RB(w + 0.12, 0.1, d + 0.12, 2, 0.015)} material={m.frameSteel} position={[0, -0.055, 0]} castShadow receiveShadow />
      <mesh geometry={RB(w, 0.024, d, 2, 0.005)} material={m.granite} position={[0, -0.012, 0]} receiveShadow />
      {/* dinding belakang: 3 panel stainless brushed dengan celah vertikal */}
      {[-0.54, 0, 0.54].map((px, i) => (
        <mesh key={i} geometry={RB(0.51, h - 0.06, wallT, 2, 0.008)} material={m.steel} position={[px, h / 2, -hd]} castShadow receiveShadow />
      ))}
      {/* panel kaca/cermin tipis di bagian atas dinding belakang */}
      <mesh geometry={RB(1.36, 0.72, 0.014, 2, 0.005)} material={m.mirrorGlass} position={[0, 1.56, -hd + 0.026]} />
      {/* dinding kiri & kanan: 2 panel stainless + skirting bawah */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          {[-0.35, 0.35].map((pz, i) => (
            <mesh key={i} geometry={RB(wallT, h - 0.06, 0.66, 2, 0.008)} material={m.steel} position={[sd * hw, h / 2, pz]} castShadow receiveShadow />
          ))}
          <mesh geometry={RB(0.02, 0.11, d - 0.04, 2, 0.004)} material={m.steelDark} position={[sd * (hw - 0.028), 0.055, 0]} />
        </group>
      ))}
      <mesh geometry={RB(w - 0.04, 0.11, 0.02, 2, 0.004)} material={m.steelDark} position={[0, 0.055, -hd + 0.028]} />
      {/* panel tombol lantai di dinding kanan dalam (tanpa angka/teks — tombol bundar logam menyala samar) */}
      <group position={[hw - 0.032, 1.18, 0.44]}>
        <mesh geometry={RB(0.018, 0.54, 0.16, 2, 0.006)} material={m.steelDark} />
        {Array.from({ length: 8 }, (_, i) => {
          const row = Math.floor(i / 2);
          const col = i % 2;
          return (
            <mesh key={i} geometry={CYL(0.013, 0.013, 0.01, 14)} material={i === 7 ? brakeEmMat : m.chrome} position={[-0.01, -0.15 + row * 0.075, -0.032 + col * 0.064]} rotation={[0, 0, Math.PI / 2]} />
          );
        })}
        {/* indikator bar LED vertikal di atas tombol (tanpa angka; pakai StandardMaterial agar kompatibel XRay) */}
        <mesh geometry={RB(0.008, 0.06, 0.09, 1, 0.002)} material={indicatorMat} position={[-0.01, 0.19, 0]} />
      </group>
      {/* plafon drop-ceiling dengan 4 panel LED persegi + rangka aluminium */}
      <mesh geometry={RB(w + 0.08, 0.08, d + 0.08, 2, 0.01)} material={m.frameSteel} position={[0, h + 0.04, 0]} castShadow />
      {[-0.36, 0.36].map((px) =>
        [-0.32, 0.32].map((pz) => (
          <group key={`${px}|${pz}`} position={[px, h - 0.006, pz]}>
            <mesh geometry={RB(0.62, 0.018, 0.52, 2, 0.004)} material={m.steelDark} />
            <mesh geometry={RB(0.56, 0.012, 0.46, 2, 0.003)} material={ledMat} position={[0, -0.005, 0]} />
          </group>
        )),
      )}
      {/* pintu depan opsional (untuk shot eksterior poros / sudut gelap dalam kabin) */}
      {frontDoor > 0.01 ? (
        <group>
          {[-1, 1].map((sd) => {
            const leafW = (w / 2) * clamp01(frontDoor);
            return (
              <mesh
                key={sd}
                geometry={RB(Math.max(0.02, leafW), h - 0.04, 0.04, 2, 0.006)}
                material={m.steel}
                position={[sd * (hw - leafW / 2), h / 2, hd]}
                castShadow
              />
            );
          })}
        </group>
      ) : null}
    </group>
  );

  return (
    <group>
      {xray > 0.01 ? (
        <XRay amount={xray} color={accent}>
          {shell}
        </XRay>
      ) : (
        shell
      )}
      {/* pegangan tangan (handrail) stainless bulat di dinding belakang — selalu solid agar kontak tangan terbaca jelas */}
      <group position={[0, CAB.railY, CAB.railZ]}>
        <mesh geometry={CYL(0.02, 0.02, w - 0.24, 18)} material={m.chrome} rotation={[0, 0, Math.PI / 2]} castShadow />
        {[-0.55, 0.55].map((bx) => (
          <group key={bx} position={[bx, 0, -0.045]}>
            <mesh geometry={CYL(0.012, 0.012, 0.09, 12)} material={m.steelDark} rotation={[Math.PI / 2, 0, 0]} />
            <mesh geometry={CYL(0.028, 0.028, 0.012, 16)} material={m.chrome} position={[0, 0, -0.042]} rotation={[Math.PI / 2, 0, 0]} />
          </group>
        ))}
      </group>
      {/* bingkai cutaway bertepi cahaya (sisi depan +z) */}
      {frontDoor < 0.2 ? (
        <group position={[0, 0, hd + 0.01]}>
          <mesh material={rimMat} position={[-hw, h / 2, 0]}>
            <boxGeometry args={[0.016, h + 0.06, 0.016]} />
          </mesh>
          <mesh material={rimMat} position={[hw, h / 2, 0]}>
            <boxGeometry args={[0.016, h + 0.06, 0.016]} />
          </mesh>
          <mesh material={rimMat} position={[0, h + 0.02, 0]}>
            <boxGeometry args={[w + 0.02, 0.016, 0.016]} />
          </mesh>
          <mesh material={rimMat} position={[0, -0.02, 0]}>
            <boxGeometry args={[w + 0.02, 0.016, 0.016]} />
          </mesh>
        </group>
      ) : null}
      {/* cahaya status di permukaan lantai kabin */}
      {floorGlow > 0.01 ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} material={floorLightMat}>
          <planeGeometry args={[w - 0.08, d - 0.08]} />
        </mesh>
      ) : null}
      {/* rangka luar sling baja, crosshead atas + 6 jangkar kabel, dan blok rem pengaman (safety gear) di bawah */}
      {rigging ? (
        <group>
          {/* balok crosshead atas */}
          <mesh geometry={RB(w + 0.26, 0.14, 0.22, 2, 0.012)} material={m.frameSteel} position={[0, h + 0.15, 0]} castShadow />
          {/* tiang sling kiri-kanan (stiles) */}
          {[-1, 1].map((sd) => (
            <mesh key={sd} geometry={RB(0.08, h + 0.34, 0.12, 2, 0.01)} material={m.frameSteel} position={[sd * (hw + 0.09), h / 2 + 0.04, 0]} />
          ))}
          {/* 6 pegas jangkar kabel baja (hitch springs) */}
          {[-0.25, -0.15, -0.05, 0.05, 0.15, 0.25].map((cx, i) => (
            <group key={i} position={[cx, h + 0.28, 0]}>
              <mesh geometry={CYL(0.022, 0.022, 0.14, 12)} material={m.chrome} />
              <mesh geometry={CYL(0.032, 0.032, 0.025, 12)} material={m.steelDark} position={[0, -0.06, 0]} />
            </group>
          ))}
          {/* balok pengaman bawah & sepasang blok rem pengaman (safety gear) menjepit rel */}
          <mesh geometry={RB(w + 0.24, 0.12, 0.24, 2, 0.01)} material={m.frameSteel} position={[0, -0.15, 0]} />
          {[-1, 1].map((sd) => (
            <group key={sd} position={[sd * (hw + 0.11), -0.15, 0]}>
              <mesh geometry={RB(0.14, 0.18, 0.2, 2, 0.012)} material={m.steelDark} />
              {/* baji penjepit bergerak ke luar menuju rel saat brakeClamp > 0 */}
              <mesh geometry={RB(0.05, 0.13, 0.09, 2, 0.008)} material={brakeEmMat} position={[sd * (0.04 + 0.025 * brakeClamp), 0.04 * brakeClamp, 0]} />
            </group>
          ))}
        </group>
      ) : null}
      {/* lampu interior lembut di langit-langit depan (hindari pantulan putih di dinding belakang) */}
      <pointLight position={[0, h - 0.24, 0.48]} intensity={0.95 * flicker} distance={3.8} color="#dceeff" />
      {children}
    </group>
  );
};

// =====================================================================================================
// 2. Poros Lift Vertikal (`ElevatorShaft`) — dinding beton, rel profil T, pintu lantai berderet, kabel
// =====================================================================================================
export const ElevatorShaft: React.FC<{
  /** pergeseran vertikal (meter) — dinaikkan cepat saat lift jatuh agar lantai melesat ke atas */
  scrollY?: number;
  /** jumlah lantai yang dirender di sekitar kabin */
  floors?: number;
  /** warna garis lampu poros */
  accent?: string;
  /** 0 = kabel baja tegang, 1 = kabel putus/mengendur melambai */
  cableSlack?: number;
  t?: number;
  /** kecepatan debu jatuh (0 = diam, 1 = kencang) */
  speed?: number;
  /** posisi dasar kabin relatif pusat poros (untuk memanjang kabel dari atas) */
  carY?: number;
}> = ({ scrollY = 0, floors = 7, accent = "#5cb8ff", cableSlack = 0, t = 0, speed = 1, carY = 0 }) => {
  const m = useLiftMats();
  const halfW = CAB.shaftW / 2;
  const backZ = -CAB.shaftD / 2 - 0.28;
  const fH = CAB.floorH;
  const offsetY = ((scrollY % fH) + fH) % fH;
  const halfFloors = Math.floor(floors / 2);
  const stripMat = useMemo(() => new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.42, toneMapped: false }), [accent]);

  // 6 kabel baja di atas kabin: lurus bila cableSlack=0, melambai organik (@remotion/noise) bila cableSlack>0
  const cableGeos = useMemo(() => {
    const xs = [-0.25, -0.15, -0.05, 0.05, 0.15, 0.25];
    return xs.map((cx, i) => {
      const pts: THREE.Vector3[] = [];
      const steps = 16;
      const topY = carY + CAB.h + 11;
      const botY = carY + CAB.h + 0.32;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const y = botY + (topY - botY) * u;
        const wave = cableSlack * Math.sin(u * Math.PI) * 0.42;
        const nx = noise2D(`cx${i}`, u * 2.2, t * 2.1 + i * 0.7) * wave;
        const nz = noise2D(`cz${i}`, u * 2.2 + 5, t * 1.9 + i * 0.5) * wave * 0.7;
        pts.push(new THREE.Vector3(cx + nx, y, nz));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.011, 7, false);
    });
  }, [cableSlack, t, carY]);

  return (
    <group>
      {/* dinding beton poros (belakang + kiri + kanan) setinggi 36 m */}
      <mesh material={m.concrete} position={[0, 1, backZ]} receiveShadow>
        <boxGeometry args={[CAB.shaftW + 0.6, 38, 0.16]} />
      </mesh>
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <mesh material={m.concrete} position={[sd * (halfW + 0.16), 1, -0.1]} receiveShadow>
            <boxGeometry args={[0.16, 38, CAB.shaftD + 0.8]} />
          </mesh>
          {/* rel pemandu baja profil T di kiri & kanan */}
          <mesh material={m.railSteel} position={[sd * (CAB.w / 2 + 0.17), 1, 0]}>
            <boxGeometry args={[0.026, 38, 0.11]} />
          </mesh>
          <mesh material={m.chrome} position={[sd * (CAB.w / 2 + 0.12), 1, 0]}>
            <boxGeometry args={[0.08, 38, 0.022]} />
          </mesh>
          {/* strip cahaya tipis di sisi belakang rel — memberi tekstur vertikal & kedalaman layar penuh */}
          <mesh material={stripMat} position={[sd * (halfW - 0.04), 1, backZ + 0.1]}>
            <boxGeometry args={[0.018, 36, 0.018]} />
          </mesh>
        </group>
      ))}
      {/* deretan balok beton + pintu lantai + braket rel tiap 3.1 m */}
      {Array.from({ length: floors }, (_, idx) => {
        const fi = idx - halfFloors;
        const y = fi * fH + offsetY;
        return (
          <group key={idx} position={[0, y, 0]}>
            {/* balok pemisah lantai beton */}
            <mesh geometry={RB(CAB.shaftW + 0.1, 0.24, 0.28, 2, 0.01)} material={m.frameSteel} position={[0, -0.14, backZ + 0.16]} />
            {/* pintu lantai baja dua daun di dinding belakang poros */}
            <mesh geometry={RB(1.48, 2.18, 0.06, 2, 0.008)} material={m.steelDark} position={[0, 1.09, backZ + 0.11]} />
            <mesh geometry={RB(0.018, 2.16, 0.08, 1, 0.002)} material={m.rubber} position={[0, 1.09, backZ + 0.13]} />
            {/* lampu poros horizontal tipis per lantai */}
            <mesh material={stripMat} position={[0, 2.38, backZ + 0.14]}>
              <boxGeometry args={[1.6, 0.032, 0.02]} />
            </mesh>
            {/* braket pengikat rel ke dinding */}
            {[-1, 1].map((sd) => (
              <mesh key={sd} geometry={RB(0.28, 0.08, 0.16, 2, 0.006)} material={m.frameSteel} position={[sd * (halfW - 0.08), 0.1, 0]} />
            ))}
          </group>
        );
      })}
      {/* 6 kabel baja paralel di atas kabin */}
      {cableGeos.map((g, i) => (
        <mesh key={i} geometry={g} material={m.cable} />
      ))}
      {/* debu vertikal poros — dimatikan permanen lewat EFEK_SALJU_DEBU (keputusan pemilik 2026-12-20) */}
      {EFEK_SALJU_DEBU ? (
        <Dots
          count={130}
          color={accent}
          fn={(i, tt) => {
            const x = (rnd(i, 21) - 0.5) * (CAB.shaftW - 0.2);
            const z = -0.95 + rnd(i, 22) * 1.9;
            const sp = (1.6 + rnd(i, 23) * 3.8) * (0.25 + speed * 2.2);
            const y = (((rnd(i, 24) * 14 + tt * sp) % 14) + 14) % 14 - 5;
            return { p: [x, y, z], size: 0.03 + rnd(i, 25) * 0.055, alpha: 0.28 + 0.35 * clamp01(speed) };
          }}
        />
      ) : null}
    </group>
  );
};

// =====================================================================================================
// 3. Dasar Lubang Lift (`PitBuffers`) — peredam oli hidrolik + pegas spiral + gulungan kabel opsional
// =====================================================================================================
export const PitBuffers: React.FC<{
  /** 0 = normal, 1 = piston tertekan */
  compress?: number;
  /** warna nyala status peredam */
  glowColor?: string;
  glow?: number;
  /** 0..1 tumpukan kabel baja menggulung di dasar pit (adegan Betty Lou Oliver) */
  coiledCable?: number;
}> = ({ compress = 0, glowColor = "#ff3b4f", glow = 0.5, coiledCable = 0 }) => {
  const m = useLiftMats();
  const c = clamp01(compress);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.55 * glow, toneMapped: false }), [glowColor, glow]);

  // pegas spiral besar di tengah pit
  const springGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const turns = 6.5;
    const h = 0.72 * (1 - 0.42 * c);
    for (let i = 0; i <= 72; i++) {
      const u = i / 72;
      const a = u * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.13, 0.06 + u * h, Math.sin(a) * 0.13));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 84, 0.018, 8, false);
  }, [c]);

  // gulungan kabel baja bertumpuk di dasar pit (bila coiledCable > 0)
  const coilGeo = useMemo(() => {
    if (coiledCable <= 0.01) return null;
    const pts: THREE.Vector3[] = [];
    const total = 150;
    for (let i = 0; i <= total; i++) {
      const u = i / total;
      const a = u * 11 * Math.PI * 2;
      const r = 0.26 + 0.46 * Math.sin(u * Math.PI * 3.2) * 0.5 + 0.25;
      const y = 0.04 + u * 0.78 * (1 - 0.35 * c) + 0.03 * Math.sin(a * 2);
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * 0.8));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.022, 7, false);
  }, [coiledCable, c]);

  return (
    <group>
      {/* lantai beton dasar pit + marka garis bahaya */}
      <mesh geometry={RB(CAB.shaftW + 0.4, 0.22, CAB.shaftD + 0.6, 2, 0.01)} material={m.concrete} position={[0, -0.11, -0.1]} receiveShadow />
      {[-0.45, 0.45].map((x, i) => (
        <group key={i} position={[x, 0, 0]}>
          {/* alas baut peredam oli */}
          <mesh geometry={RB(0.32, 0.05, 0.32, 2, 0.008)} material={m.frameSteel} position={[0, 0.025, 0]} />
          {/* silinder luar kuning-baja */}
          <mesh geometry={CYL(0.095, 0.105, 0.58, 24)} material={m.hazardYellow} position={[0, 0.33, 0]} castShadow />
          <mesh geometry={CYL(0.112, 0.112, 0.04, 24)} material={m.frameSteel} position={[0, 0.62, 0]} />
          {/* batang piston krom + bantalan karet atas */}
          <mesh geometry={CYL(0.052, 0.052, 0.5, 20)} material={m.chrome} position={[0, 0.74 - 0.24 * c, 0]} />
          <mesh geometry={CYL(0.125, 0.115, 0.07, 24)} material={m.rubber} position={[0, 1.0 - 0.24 * c, 0]} />
          {/* cincin cahaya status di kepala peredam */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.645, 0]} material={ringMat}>
            <ringGeometry args={[0.118, 0.145, 32]} />
          </mesh>
        </group>
      ))}
      {/* pegas spiral tengah */}
      <mesh geometry={springGeo} material={m.steelDark} castShadow />
      <mesh geometry={CYL(0.16, 0.16, 0.04, 20)} material={m.frameSteel} position={[0, 0.02, 0]} />
      <mesh geometry={CYL(0.15, 0.15, 0.045, 20)} material={m.rubber} position={[0, 0.78 * (1 - 0.42 * c) + 0.06, 0]} />
      {/* tumpukan kabel baja menggulung sebagai bantalan */}
      {coilGeo ? (
        <group scale={[1, clamp01(coiledCable), 1]}>
          <mesh geometry={coilGeo} material={m.cable} castShadow />
        </group>
      ) : null}
    </group>
  );
};

// =====================================================================================================
// 4. Overspeed Governor (puli pengatur kecepatan) & Blok Rem Pengaman Detail
// =====================================================================================================
export const OverspeedGovernor: React.FC<{ spin?: number; tripped?: number; accent?: string }> = ({ spin = 0, tripped = 0, accent = "#2fe0c0" }) => {
  const m = useLiftMats();
  const glowMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.75 * tripped + 0.15, roughness: 0.3 }),
    [accent, tripped],
  );
  return (
    <group>
      {/* rangka dudukan baja */}
      <mesh geometry={RB(0.56, 0.06, 0.36, 2, 0.008)} material={m.frameSteel} position={[0, -0.34, 0]} />
      {[-0.2, 0.2].map((x) => (
        <mesh key={x} geometry={RB(0.06, 0.42, 0.12, 2, 0.008)} material={m.frameSteel} position={[x, -0.14, 0]} />
      ))}
      {/* roda puli beralur yang berputar */}
      <group rotation={[0, 0, -spin]}>
        <mesh material={m.steelDark}>
          <torusGeometry args={[0.26, 0.036, 16, 42]} />
        </mesh>
        <mesh geometry={CYL(0.07, 0.07, 0.09, 20)} material={m.chrome} rotation={[Math.PI / 2, 0, 0]} />
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <mesh key={i} geometry={RB(0.03, 0.48, 0.025, 1, 0.004)} material={m.steel} rotation={[0, 0, a]} />
          );
        })}
        {/* pemberat sentrifugal (flyweights) mengembang saat tripped > 0 */}
        {[-1, 1].map((sd) => (
          <mesh key={sd} geometry={RB(0.09, 0.055, 0.045, 2, 0.008)} material={glowMat} position={[sd * (0.14 + 0.06 * tripped), 0, 0.055]} />
        ))}
      </group>
      {/* pengunci rahang governor */}
      <mesh geometry={RB(0.12, 0.1, 0.1, 2, 0.008)} material={glowMat} position={[0.28, 0.18 - 0.05 * tripped, 0]} />
      {/* tali baja tipis governor turun */}
      {[-0.26, 0.26].map((x) => (
        <mesh key={x} geometry={CYL(0.007, 0.007, 2.2, 8)} material={m.cable} position={[x, -1.1, 0]} />
      ))}
    </group>
  );
};

// =====================================================================================================
// 5. Kerangka Anatomi Sinar-X (`SkeletonXRay`) — sejajar ukuran MANNEQUIN
// =====================================================================================================
const BoneSeg: React.FC<{ a: V3; b: V3; r: number; mat: THREE.Material }> = ({ a, b, r, mat }) => {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const len = d.length();
  const mid = va.clone().lerp(vb, 0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return (
    <group position={mid} quaternion={q}>
      <mesh material={mat} scale={[r, len, r]}>
        <cylinderGeometry args={[0.72, 0.85, 1, 14]} />
      </mesh>
      <mesh material={mat} position={[0, len / 2, 0]} scale={[r * 1.35, r * 1.15, r * 1.2]}>
        <sphereGeometry args={[1, 14, 10]} />
      </mesh>
      <mesh material={mat} position={[0, -len / 2, 0]} scale={[r * 1.35, r * 1.15, r * 1.2]}>
        <sphereGeometry args={[1, 14, 10]} />
      </mesh>
    </group>
  );
};

export const SkeletonXRay: React.FC<{
  /** 0..1 tinggi gelombang benturan merah merambat dari telapak kaki (y=0) ke tulang belakang (y=1.55) */
  shock?: number;
  /** 0..1 retakan merah bercahaya di tulang kering & paha */
  crack?: number;
  opacity?: number;
}> = ({ shock = 0, crack = 0, opacity = 1 }) => {
  const boneBase = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#b6e6ff", emissive: "#38a6e8", emissiveIntensity: 0.45, roughness: 0.35, transparent: true, opacity }),
    [opacity],
  );
  const boneHit = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#ff9ca6", emissive: "#ff2a40", emissiveIntensity: 1.1, roughness: 0.3, transparent: true, opacity }),
    [opacity],
  );
  const crackMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ff243c", transparent: true, opacity: clamp01(crack), toneMapped: false }), [crack]);

  const shockY = shock * 1.62;
  const matAt = (y: number) => (shock > 0.02 && y <= shockY ? boneHit : boneBase);

  // garis retakan zig-zag di sepanjang tulang kering (tibia) dan paha (femur)
  const crackGeos = useMemo(() => {
    const mk = (x0: number, y0: number, z0: number, h: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        pts.push(new THREE.Vector3(x0 + (i % 2 === 0 ? -0.018 : 0.018), y0 + u * h, z0 + 0.028 + (i % 3 === 0 ? 0.008 : 0)));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.0055, 6, false);
    };
    return [mk(-0.12, 0.14, 0.01, 0.28), mk(0.12, 0.16, 0.01, 0.26), mk(-0.11, 0.56, 0.01, 0.26), mk(0.11, 0.58, 0.01, 0.24)];
  }, []);

  return (
    <group>
      {/* kaki kiri & kanan: telapak, tulang kering (tibia+fibula), lutut, paha (femur) */}
      {[-1, 1].map((sd) => {
        const fx = sd * 0.12;
        const hx = sd * 0.095;
        return (
          <group key={sd}>
            {/* telapak kaki */}
            <BoneSeg a={[fx, 0.04, -0.02]} b={[fx, 0.03, 0.15]} r={0.018} mat={matAt(0.04)} />
            {/* tulang kering (tibia) + fibula tipis */}
            <BoneSeg a={[fx, 0.06, 0]} b={[fx * 0.92, 0.48, 0.02]} r={0.022} mat={matAt(0.28)} />
            <BoneSeg a={[fx + sd * 0.018, 0.08, -0.01]} b={[fx * 0.92 + sd * 0.018, 0.46, 0.01]} r={0.011} mat={matAt(0.28)} />
            {/* tulang paha (femur) */}
            <BoneSeg a={[fx * 0.92, 0.5, 0.02]} b={[hx, 0.9, 0]} r={0.026} mat={matAt(0.72)} />
          </group>
        );
      })}
      {/* panggul (pelvis) */}
      <mesh geometry={RB(0.22, 0.1, 0.09, 2, 0.035)} material={matAt(0.92)} position={[0, 0.93, 0]} />
      {/* 15 ruas tulang belakang (vertebrae) lurus dari panggul ke leher */}
      {Array.from({ length: 15 }, (_, i) => {
        const y = 1.0 + i * 0.038;
        const z = 0.015 * Math.sin((i / 14) * Math.PI);
        return <mesh key={i} geometry={CYL(0.026, 0.028, 0.024, 12)} material={matAt(y)} position={[0, y, z]} />;
      })}
      {/* tulang rusuk lengkung tipis */}
      {Array.from({ length: 6 }, (_, i) => {
        const y = 1.18 + i * 0.046;
        const rw = 0.125 - Math.abs(i - 2.5) * 0.01;
        return (
          <mesh key={i} material={boneBase} position={[0, y, 0.01]} rotation={[Math.PI / 2, 0, 0]} scale={[1.15, 0.72, 1]}>
            <torusGeometry args={[rw, 0.0065, 8, 28]} />
          </mesh>
        );
      })}
      {/* retakan merah pada tulang kaki */}
      {crack > 0.02 ? crackGeos.map((g, i) => <mesh key={i} geometry={g} material={crackMat} />) : null}
      {/* cincin gelombang gaya vertikal yang naik */}
      {shock > 0.02 && shock < 0.98 ? (
        <group position={[0, shockY, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.16, 0.24, 36]} />
            <meshBasicMaterial color="#ff3b4f" transparent opacity={0.85} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
          <Glow at={[0, 0, 0.05]} size={0.85} color="#ff3b4f" opacity={0.55} />
        </group>
      ) : null}
    </group>
  );
};

// =====================================================================================================
// 6. Peta Tekanan Lantai 3D (`PressureMap`) — menyebar hijau vs menumpuk merah
// =====================================================================================================
export const PressureMap: React.FC<{ mode: "spread" | "point"; k?: number; t?: number }> = ({ mode, k = 1, t = 0 }) => {
  const kk = clamp01(k);
  const pulse = 0.85 + 0.15 * Math.sin(t * 4.5);
  if (mode === "spread") {
    // distribusi merata hijau-teal di seluruh area punggung + panggul + kaki
    const pts: { x: number; z: number; r: number }[] = [
      { x: 0, z: -0.58, r: 0.24 },
      { x: 0, z: -0.32, r: 0.34 },
      { x: 0, z: 0.0, r: 0.32 },
      { x: -0.14, z: 0.38, r: 0.2 },
      { x: 0.14, z: 0.38, r: 0.2 },
      { x: -0.14, z: 0.74, r: 0.18 },
      { x: 0.14, z: 0.74, r: 0.18 },
    ];
    return (
      <group>
        {pts.map((pt, i) => (
          <group key={i} position={[pt.x, 0.008, pt.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} scale={pt.r * kk * pulse}>
              <circleGeometry args={[1, 28]} />
              <meshBasicMaterial color="#2fe0c0" transparent opacity={0.34 * kk} depthWrite={false} toneMapped={false} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} scale={pt.r * 1.15 * kk}>
              <ringGeometry args={[0.85, 1, 28]} />
              <meshBasicMaterial color="#8ff5df" transparent opacity={0.55 * kk} depthWrite={false} toneMapped={false} />
            </mesh>
          </group>
        ))}
        {/* kolom tekanan rendah & seragam di sepanjang badan */}
        {Array.from({ length: 14 }, (_, i) => {
          const z = -0.62 + i * 0.11;
          const x = (i % 2 === 0 ? -1 : 1) * 0.11;
          return (
            <mesh key={i} position={[x, 0.06 * kk, z]}>
              <cylinderGeometry args={[0.022, 0.022, 0.12 * kk, 10]} />
              <meshBasicMaterial color="#2fe0c0" transparent opacity={0.62 * kk} toneMapped={false} />
            </mesh>
          );
        })}
      </group>
    );
  }
  // mode === "point": menumpuk ekstrem di dua titik tapak kaki (merah pekat + kerucut tekanan tinggi)
  return (
    <group>
      {[-0.12, 0.12].map((x, i) => (
        <group key={i} position={[x, 0.008, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} scale={0.18 * kk * pulse}>
            <circleGeometry args={[1, 28]} />
            <meshBasicMaterial color="#ff2a40" transparent opacity={0.78 * kk} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} scale={(0.22 + 0.08 * ((t * 1.5 + i * 0.5) % 1)) * kk}>
            <ringGeometry args={[0.78, 1, 28]} />
            <meshBasicMaterial color="#ff5c6c" transparent opacity={0.85 * kk} depthWrite={false} toneMapped={false} />
          </mesh>
          {/* menara puncak tekanan tajam */}
          <mesh position={[0, 0.42 * kk, 0]}>
            <coneGeometry args={[0.075, 0.84 * kk, 18]} />
            <meshBasicMaterial color="#ff3b4f" transparent opacity={0.72 * kk} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// =====================================================================================================
// 7. Panah Vektor 3D Proporsional (`ForceArrow3D`) — tanpa teks
// =====================================================================================================
export const ForceArrow3D: React.FC<{
  /** panjang total panah (meter) */
  length: number;
  dir: "down" | "up";
  color: string;
  radius?: number;
  t?: number;
}> = ({ length, dir, color, radius = 0.065, t = 0 }) => {
  const len = Math.max(0.08, length);
  const headH = Math.min(len * 0.48, radius * 4.2);
  const shaftH = Math.max(0.02, len - headH);
  const mat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.65, roughness: 0.25, clearcoat: 0.9 }),
    [color],
  );
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.72, toneMapped: false }), []);
  const s = dir === "up" ? 1 : -1;
  return (
    <group>
      <mesh material={mat} position={[0, (s * shaftH) / 2, 0]}>
        <cylinderGeometry args={[radius, radius, shaftH, 20]} />
      </mesh>
      <mesh material={mat} position={[0, s * (shaftH + headH / 2), 0]} rotation={[dir === "down" ? Math.PI : 0, 0, 0]}>
        <coneGeometry args={[radius * 2.1, headH, 24]} />
      </mesh>
      {/* cincin aliran gerak di sepanjang batang */}
      {shaftH > 0.3
        ? [0, 0.33, 0.66].map((ph, i) => {
            const u = (t * 0.9 + ph) % 1;
            return (
              <mesh key={i} material={ringMat} position={[0, s * u * shaftH, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[radius * 1.25, 0.01, 8, 24]} />
              </mesh>
            );
          })
        : null}
    </group>
  );
};

// =====================================================================================================
// 8. Rekonstruksi Lift Elisha Otis 1854 (`OtisPlatform1854`)
// =====================================================================================================
export const OtisPlatform1854: React.FC<{
  /** 0 = tali utuh & pegas melengkung, 1 = tali putus & cakar mengunci rel ratchet */
  cut?: number;
  /** warna sorot mekanisme rem saat mengunci */
  lockGlow?: number;
}> = ({ cut = 0, lockGlow = 0 }) => {
  const m = useLiftMats();
  const c = easeOut(clamp01(cut));
  // platform turun sedikit (12 cm) lalu tertahan keras oleh cakar di gigi rel!
  const drop = c * 0.14;
  const pawlMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#f5b856", emissive: "#2fe0c0", emissiveIntensity: 0.85 * lockGlow, metalness: 0.85, roughness: 0.32 }),
    [lockGlow],
  );
  // busur pegas daun di atas platform: melengkung saat tali menarik (c=0), melurus mendorong cakar keluar saat tali putus (c=1)
  const leafGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = (i / 16) * 2 - 1; // -1..1
      const arch = (1 - u * u) * (0.18 - 0.11 * c);
      pts.push(new THREE.Vector3(u * 0.82, arch, 0));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.024, 8, false);
  }, [c]);

  return (
    <group>
      {/* dua tiang rel kayu bergerigi (ratchet) kiri & kanan setinggi 5 m */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 1.02, 1.4, 0]}>
          <mesh geometry={RB(0.14, 5.4, 0.18, 2, 0.01)} material={m.oldWood} castShadow receiveShadow />
          {/* deretan gigi takik baja/kayu (ratchet) di sisi dalam rel */}
          {Array.from({ length: 24 }, (_, i) => {
            const y = -2.2 + i * 0.2;
            return (
              <mesh key={i} geometry={RB(0.06, 0.055, 0.11, 1, 0.004)} material={m.iron} position={[-sd * 0.085, y, 0]} rotation={[0, 0, sd * 0.28]} />
            );
          })}
        </group>
      ))}
      {/* platform kayu bergerak turun sedikit lalu terkunci */}
      <group position={[0, -drop, 0]}>
        {/* dek papan kayu jati */}
        <mesh geometry={RB(1.78, 0.12, 1.44, 2, 0.012)} material={m.oldWood} position={[0, -0.06, 0]} castShadow receiveShadow />
        {/* pagar besi tempa belakang & samping rendah */}
        {[-0.82, 0.82].map((x) => (
          <mesh key={x} geometry={CYL(0.028, 0.028, 2.38, 12)} material={m.iron} position={[x, 1.18, 0]} castShadow />
        ))}
        <mesh geometry={RB(1.76, 0.07, 0.09, 2, 0.008)} material={m.iron} position={[0, 2.32, 0]} />
        {/* balok pagar belakang */}
        <mesh geometry={RB(1.66, 0.05, 0.05, 1, 0.005)} material={m.oldWood} position={[0, 0.92, -0.66]} />
        {[-0.6, -0.2, 0.2, 0.6].map((x) => (
          <mesh key={x} geometry={CYL(0.016, 0.016, 0.92, 10)} material={m.iron} position={[x, 0.46, -0.66]} />
        ))}
        {/* pegas daun (wagon leaf spring) di atas rangka */}
        <group position={[0, 2.38, 0]}>
          <mesh geometry={leafGeo} material={m.brass} castShadow />
          {/* dua cakar baja (pawls) terdorong keluar masuk ke gigi ratchet saat cut → 1 */}
          {[-1, 1].map((sd) => (
            <group key={sd} position={[sd * (0.78 + 0.13 * c), 0.02, 0]}>
              <mesh geometry={RB(0.18, 0.065, 0.09, 2, 0.006)} material={pawlMat} rotation={[0, 0, -sd * 0.16 * c]} />
              {lockGlow > 0.1 ? <Glow at={[sd * 0.08, 0, 0.05]} size={0.55} color="#2fe0c0" opacity={0.6 * lockGlow} /> : null}
            </group>
          ))}
        </group>
        {/* sisa tali tambang bawah yang putus & mengendur */}
        <mesh geometry={CYL(0.02, 0.022, 0.42, 10)} material={m.rope} position={[0, 2.66 - 0.06 * c, 0]} rotation={[0, 0, 0.32 * c]} />
      </group>
      {/* tali tambang atas yang ditarik ke atas setelah terpotong */}
      <mesh geometry={CYL(0.02, 0.02, 2.4, 10)} material={m.rope} position={[0, 4.02 + 0.55 * c, 0]} rotation={[0, 0, -0.18 * c]} />
    </group>
  );
};

// =====================================================================================================
// 9. Benda Melayang (tanpa bobot) & Serpihan Plafon
// =====================================================================================================
export const FloatingItems: React.FC<{ t: number }> = ({ t }) => {
  const m = useLiftMats();
  const screenMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#3898d8", transparent: true, opacity: 0.78, toneMapped: false }), []);
  return (
    <group>
      {/* ponsel pintar melayang (layar pola blok warna tanpa tulisan) */}
      <group position={[-0.46, 1.28 + 0.09 * Math.sin(t * 1.9), 0.18]} rotation={[0.4 + t * 0.7, 0.5 + t * 0.9, -0.3 + 0.2 * Math.sin(t)]}>
        <mesh geometry={RB(0.078, 0.158, 0.01, 2, 0.004)} material={m.frameSteel} castShadow />
        <mesh material={screenMat} position={[0, 0, 0.006]}>
          <planeGeometry args={[0.068, 0.142]} />
        </mesh>
      </group>
      {/* tas kerja/ransel kecil melayang di sisi kanan */}
      <group position={[0.48, 0.88 + 0.11 * Math.cos(t * 1.5), -0.05]} rotation={[-0.25 + 0.2 * Math.sin(t * 1.1), -0.4 + t * 0.45, 0.35]}>
        <mesh geometry={RB(0.32, 0.26, 0.14, 3, 0.03)} material={m.rubber} castShadow />
        <mesh geometry={RB(0.28, 0.07, 0.03, 2, 0.01)} material={m.steelDark} position={[0, 0.04, 0.072]} />
        <mesh material={m.frameSteel} position={[0, 0.15, 0]}>
          <torusGeometry args={[0.06, 0.012, 8, 16, Math.PI]} />
        </mesh>
      </group>
      {/* gantungan kunci logam kecil melayang */}
      <group position={[0.38, 1.62 + 0.08 * Math.sin(t * 2.4 + 1), 0.22]} rotation={[t * 1.2, t * 1.5, 0.4]}>
        <mesh material={m.chrome}>
          <torusGeometry args={[0.028, 0.005, 8, 16]} />
        </mesh>
        <mesh geometry={RB(0.018, 0.065, 0.005, 1, 0.002)} material={m.brass} position={[0, -0.045, 0]} />
      </group>
    </group>
  );
};

export const CeilingDebris: React.FC<{ t: number; start: number }> = ({ t, start }) => {
  const m = useLiftMats();
  const dt = Math.max(0, t - start);
  if (dt <= 0) return null;
  const items = [
    { x: -0.32, z: -0.22, s: [0.22, 0.018, 0.16] as V3, delay: 0, dx: -0.22, rot: [2.4, 1.8, 1.5] as V3 },
    { x: 0.28, z: -0.15, s: [0.18, 0.016, 0.14] as V3, delay: 0.18, dx: 0.24, rot: [-2.1, 2.2, -1.7] as V3 },
    { x: -0.08, z: -0.45, s: [0.16, 0.015, 0.12] as V3, delay: 0.34, dx: -0.15, rot: [1.9, -2.5, 2.1] as V3 },
    { x: 0.18, z: -0.42, s: [0.14, 0.014, 0.12] as V3, delay: 0.48, dx: 0.22, rot: [-1.8, 1.5, 2.6] as V3 },
    { x: -0.42, z: 0.12, s: [0.15, 0.014, 0.11] as V3, delay: 0.26, dx: -0.12, rot: [2.8, 1.1, -2.0] as V3 },
  ];
  return (
    <group>
      {items.map((it, i) => {
        const u = Math.max(0, dt - it.delay);
        if (u <= 0) return null;
        // jatuh pelan dari plafon lalu memantul menyamping menjauhi lengan pelindung
        const y = Math.max(0.06, CAB.h - 0.1 - u * 1.15 - 0.35 * u * u);
        const bounce = y < 0.42 ? easeInOut(clamp01((0.42 - y) / 0.36)) : 0;
        const px = it.x + it.dx * (u * 0.35 + bounce * 0.65);
        return (
          <mesh key={i} geometry={RB(it.s[0], it.s[1], it.s[2], 1, 0.004)} material={i % 2 === 0 ? m.steel : m.ledPanel} position={[px, y, it.z]} rotation={[it.rot[0] * u, it.rot[1] * u, it.rot[2] * u]} castShadow />
        );
      })}
    </group>
  );
};

// =====================================================================================================
// 10. HUD Busur Kecepatan 2D SVG (TANPA TEKS/ANGKA — mematuhi aturan pemilik 2026-12-14)
// =====================================================================================================
export const SpeedArcHud: React.FC<{
  /** 0..1 tingkat kecepatan (kuning → jingga → merah) */
  level: number;
  opacity?: number;
}> = ({ level, opacity = 0.92 }) => {
  const lv = clamp01(level);
  const cx = 175;
  const cy = 225;
  const r = 92;
  // busur 240° dari 150° sampai 390°
  const a0 = (150 * Math.PI) / 180;
  const span = (240 * Math.PI) / 180;
  const aNow = a0 + span * lv;
  const pt = (ang: number, rad = r) => [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad] as const;
  const arcPath = (start: number, end: number) => {
    const [x0, y0] = pt(start);
    const [x1, y1] = pt(end);
    const large = end - start > Math.PI ? 1 : 0;
    return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  const col = lv > 0.72 ? "#ff3b4f" : lv > 0.42 ? "#ff8a3d" : "#ffb547";
  const [nx, ny] = pt(aNow, r - 14);
  const ticks = Array.from({ length: 13 }, (_, i) => a0 + (i / 12) * span);
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity }}>
      <svg width={1080} height={1920}>
        {/* latar lingkaran kaca gelap tanpa tulisan */}
        <circle cx={cx} cy={cy} r={r + 22} fill="rgba(6,10,20,0.68)" stroke="rgba(255,255,255,0.14)" strokeWidth={2.5} />
        {/* jalur busur redup */}
        <path d={arcPath(a0, a0 + span)} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={14} strokeLinecap="round" />
        {/* isi busur bercahaya */}
        {lv > 0.01 ? (
          <path d={arcPath(a0, aNow)} fill="none" stroke={col} strokeWidth={14} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 12px ${col})` }} />
        ) : null}
        {/* tanda skala radial (tanpa angka) */}
        {ticks.map((a, i) => {
          const [x0, y0] = pt(a, r - 24);
          const [x1, y1] = pt(a, r - (i % 3 === 0 ? 36 : 30));
          return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={i / 12 <= lv ? col : "rgba(255,255,255,0.28)"} strokeWidth={i % 3 === 0 ? 3.5 : 2} strokeLinecap="round" />;
        })}
        {/* jarum bercahaya */}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#ffffff" strokeWidth={5} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 10px ${col})` }} />
        <circle cx={cx} cy={cy} r={11} fill={col} stroke="#ffffff" strokeWidth={3} />
      </svg>
    </AbsoluteFill>
  );
};
