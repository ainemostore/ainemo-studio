/**
 * Panggung adegan sinematik: ThreeCanvas + tone mapping + IBL, kamera berkeyframe yang selalu bergerak,
 * latar gradien, medan bokeh, sprite cahaya, dan asap. Semua nilai diturunkan dari frame.
 */
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { PostFX, type FxOpts } from "./postfx.tsx";
import { clamp01, easeInOut, glowTex, makeBackdrop, makeDots, makeGrid, rnd, smokeTex } from "./look.ts";

export type V3 = [number, number, number];

/** detik relatif awal adegan */
export const useSec = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
};

const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();

/**
 * Lingkungan pantulan "studio foto produk": ruang gelap + softbox besar di atas, lampu strip kiri (hangat) & kanan (dingin),
 * pantulan lantai redup. Logam, kaca, dan plastik memantulkan panel-panel ini → sorotan tajam seperti foto produk nyata.
 */
const studioScene = () => {
  const sc = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: "#2a3448", side: THREE.BackSide }));
  sc.add(room);
  const panel = (w: number, h: number, color: string, k: number, pos: [number, number, number], look: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    sc.add(m);
  };
  panel(14, 9, "#ffffff", 3, [0, 9, 2], [0, 0, 0]); // softbox atas
  panel(1.6, 12, "#ffe2c4", 7, [-9, 3, 3], [0, 0, 0]); // strip kiri hangat
  panel(1.6, 12, "#bfe4ff", 6, [9, 2.5, -2], [0, 0, 0]); // strip kanan dingin (rim)
  panel(9, 5, "#ffffff", 2.4, [0, 3, 10], [0, 0, 0]); // fill depan
  panel(20, 20, "#3a5a8a", 1.0, [0, -6, 0], [0, 0, 0]); // pantulan lantai biru gelap
  return sc;
};
const Look: React.FC<{ exposure: number; env: number }> = ({ exposure, env }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const tex = useMemo(() => {
    const hit = envCache.get(gl);
    if (hit) return hit;
    const pm = new THREE.PMREMGenerator(gl);
    const t = pm.fromScene(studioScene(), 0.03).texture;
    pm.dispose();
    envCache.set(gl, t);
    return t;
  }, [gl]);
  useLayoutEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    scene.environment = tex;
    scene.environmentIntensity = env;
  }, [gl, scene, tex, exposure, env]);
  return null;
};

export type CamKey = { t: number; pos: V3; look: V3; fov?: number; roll?: number };

/**
 * Kamera melewati keyframe dengan kurva Catmull-Rom (tidak berhenti di tiap key → gerak mengalir).
 * `shots` = beberapa rangkaian; pergantian rangkaian = potongan (cut). Ditambah goyang genggam halus.
 */
/**
 * `halus` (Geografi v2, pemilik 2026-12-17 "kurang lancar"): satu ease untuk seluruh rangkaian + lintasan berparameter
 * panjang busur → kecepatan rata, TIDAK melambat di titik kunci tengah.
 */
const kamLalu = new THREE.PerspectiveCamera();
const kamRef = new THREE.PerspectiveCamera();
/** pasang pose arahan (Sutradara Geografi) ke kamera + simpan matriks pandang setengah frame sebelumnya (kabur gerak) */
const pasangPose = (c: THREE.PerspectiveCamera, p: { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number }) => {
  c.position.copy(p.pos);
  c.up.set(0, 1, 0);
  c.lookAt(p.look);
  if (p.roll) c.rotateZ((p.roll * Math.PI) / 180);
  if (c.fov !== p.fov) {
    c.fov = p.fov;
    c.updateProjectionMatrix();
  }
  c.updateMatrixWorld(true);
};
export const Camera: React.FC<{ shots: CamKey[][]; shake?: number; halus?: boolean; dur?: number; arahan?: ((t: number) => { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number }) | null }> = ({ shots, shake = 1, halus = false, dur, arahan = null }) => {
  const t = useSec();
  const { fps } = useVideoConfig();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const curves = useMemo(
    () =>
      shots.map((keys) => ({
        keys,
        pos: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.pos)), false, "centripetal"),
        look: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.look)), false, "centripetal"),
      })),
    [shots],
  );
  if (arahan) {
    // kamera Sutradara (Geografi 2026-12-17): subjek selalu utuh & di tengah; pose setengah frame lalu → kabur gerak
    const lalu = arahan(t - 0.5 / fps);
    kamLalu.aspect = camera.aspect;
    pasangPose(kamLalu, lalu);
    kamLalu.updateProjectionMatrix();
    const now = arahan(t);
    pasangPose(camera, now);
    // Kamera referensi statis di tengah adegan agar Pelat3D layar-kunci tenang terbaca & 0% kedip sub-piksel
    kamRef.aspect = camera.aspect;
    pasangPose(kamRef, arahan((dur ?? 5) * 0.5));
    kamRef.updateProjectionMatrix();
    camera.userData._camStatis = kamRef;
    camera.userData.focus = (now as { fokus?: number }).fokus ?? now.pos.distanceTo(now.look); // Buku Gerak Kamera: pindah fokus
    camera.userData.prevVP = new THREE.Matrix4().multiplyMatrices(kamLalu.projectionMatrix, kamLalu.matrixWorldInverse);
    return null;
  }
  // rangkaian aktif = yang terakhir dimulai sebelum t
  let si = 0;
  for (let i = 0; i < curves.length; i++) if (t >= curves[i].keys[0].t) si = i;
  const { keys, pos, look } = curves[si];
  let seg = 0;
  while (seg < keys.length - 2 && t > keys[seg + 1].t) seg++;
  const a = keys[seg];
  const b = keys[Math.min(seg + 1, keys.length - 1)];
  const lin = b.t > a.t ? clamp01((t - a.t) / (b.t - a.t)) : 1;
  // ujung rangkaian di-ease, tengahnya campuran → tidak ada henti mendadak di key tengah
  const first = seg === 0;
  const last = seg >= keys.length - 2;
  const eased = easeInOut(lin);
  const f = first && last ? eased : first ? lin < 0.5 ? eased : 0.5 * lin + 0.5 * eased : last ? (lin > 0.5 ? eased : 0.5 * lin + 0.5 * eased) : 0.4 * lin + 0.6 * eased;
  const u = keys.length > 1 ? (seg + f) / (keys.length - 1) : 0;
  const k0 = keys[0];
  const kN = keys[keys.length - 1];
  const gRaw = kN.t > k0.t ? (t - k0.t) / (kN.t - k0.t) : 1;
  const g = clamp01(gRaw);
  // halus (Geografi v2.1, pemilik 2026-12-17 "tidak patah-patah"): kecepatan TETAP dari awal sampai akhir adegan — tidak
  // melambat/berhenti di ujung — dan terus melaju lurus setelah key terakhir (saat larut-silang ke adegan berikutnya)
  const gh = halus ? g : keys.length > 2 ? 0.5 - 0.5 * Math.cos(Math.PI * g) : g * g * (3 - 2 * g);
  const p = halus && keys.length > 1 ? pos.getPointAt(gh) : pos.getPoint(Math.min(1, u));
  const l = halus && keys.length > 1 ? look.getPointAt(gh) : look.getPoint(Math.min(1, u));
  if (halus && keys.length > 1 && gRaw > 1) {
    const lebih = gRaw - 1;
    p.addScaledVector(pos.getTangentAt(1), lebih * pos.getLength());
    l.addScaledVector(look.getTangentAt(1), lebih * look.getLength());
  }
  const dist = p.distanceTo(l);
  // jarak fokus lensa (dibaca PostFX untuk depth of field)
  camera.userData.focus = dist;
  const s = 0.006 * dist * shake;
  p.x += Math.sin(t * 1.3) * s + Math.sin(t * 2.9 + 1) * s * 0.4;
  p.y += Math.sin(t * 1.7 + 2) * s * 0.8;
  camera.position.copy(p);
  camera.up.set(0, 1, 0);
  camera.lookAt(l);
  const roll = halus ? (k0.roll ?? 0) + ((kN.roll ?? 0) - (k0.roll ?? 0)) * gh : (a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * f;
  if (roll) camera.rotateZ((roll * Math.PI) / 180);
  const fov = halus ? (k0.fov ?? 32) + ((kN.fov ?? k0.fov ?? 32) - (k0.fov ?? 32)) * gh : (a.fov ?? 32) + ((b.fov ?? a.fov ?? 32) - (a.fov ?? 32)) * f;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld(true);
  kamRef.aspect = camera.aspect;
  pasangPose(kamRef, {
    pos: keys.length > 1 ? pos.getPointAt(0.5) : pos.getPoint(0.5),
    look: keys.length > 1 ? look.getPointAt(0.5) : look.getPoint(0.5),
    fov: ((k0.fov ?? 32) + (kN.fov ?? k0.fov ?? 32)) * 0.5,
    roll: 0,
  });
  kamRef.updateProjectionMatrix();
  camera.userData._camStatis = kamRef;
  return null;
};

/** bola latar gradien + glow */
export const Backdrop: React.FC<{ top: string; bottom: string; glow: string }> = ({ top, bottom, glow }) => {
  const mat = useMemo(() => makeBackdrop(top, bottom, glow), [top, bottom, glow]);
  return (
    <mesh material={mat} renderOrder={-10}>
      <sphereGeometry args={[90, 48, 32]} />
    </mesh>
  );
};

/** Sekumpulan titik bercahaya; `fn(i, t)` mengembalikan posisi/ukuran/alpha tiap titik per frame */
export type DotState = { p: V3; size: number; alpha: number; color?: THREE.Color };
export const Dots: React.FC<{ count: number; color: string; fn: (i: number, t: number) => DotState; order?: number; onTop?: boolean }> = ({ count, color, fn, order = 5, onTop = false }) => {
  const t = useSec();
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(count), 1));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(count), 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    const m = makeDots();
    m.depthTest = !onTop;
    return { geo: g, mat: m };
  }, [count, onTop]);
  const base = useMemo(() => new THREE.Color(color), [color]);
  const P = geo.getAttribute("position") as THREE.BufferAttribute;
  const S = geo.getAttribute("aSize") as THREE.BufferAttribute;
  const A = geo.getAttribute("aAlpha") as THREE.BufferAttribute;
  const C = geo.getAttribute("aColor") as THREE.BufferAttribute;
  for (let i = 0; i < count; i++) {
    const d = fn(i, t);
    P.setXYZ(i, d.p[0], d.p[1], d.p[2]);
    S.setX(i, d.size);
    A.setX(i, d.alpha);
    const c = d.color ?? base;
    C.setXYZ(i, c.r, c.g, c.b);
  }
  P.needsUpdate = S.needsUpdate = A.needsUpdate = C.needsUpdate = true;
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={onTop ? 20 : order} />;
};

/**
 * KEPUTUSAN PEMILIK 2026-12-20: efek partikel melayang seperti salju (Bokeh, butiran debu SinarDebu, DebuMelayang,
 * partikel snow/dust) DIHAPUS di seluruh studio. Sakelar ini mematikan semuanya di tingkat engine tanpa merusak
 * adegan atau impor lama. Jangan diubah tanpa izin pemilik.
 */
export const EFEK_SALJU_DEBU = false;

/** debu/bokeh mengambang — DIMATIKAN permanen (keputusan pemilik 2026-12-20: hapus semua efek salju di seluruh studio) */
export const Bokeh: React.FC<{ count?: number; color: string; center?: V3; radius?: number; size?: number; alpha?: number; seed?: number }> = ({
  count = 220,
  color,
  center = [0, 0, 0],
  radius = 9,
  size = 0.09,
  alpha = 0.35,
  seed = 1,
}) => {
  if (!EFEK_SALJU_DEBU) return null;
  return (
    <Dots
      count={count}
      color={color}
      order={1}
      fn={(i, t) => {
        const r = radius * (0.25 + 0.75 * Math.cbrt(rnd(i, seed)));
        const th = rnd(i, seed + 1) * Math.PI * 2;
        const ph = Math.acos(2 * rnd(i, seed + 2) - 1);
        const drift = t * (0.05 + 0.12 * rnd(i, seed + 3));
        return {
          p: [
            center[0] + r * Math.sin(ph) * Math.cos(th + drift * 0.2),
            center[1] + r * Math.cos(ph) * 0.8 + Math.sin(t * 0.4 + i) * 0.15 + drift * 0.3,
            center[2] + r * Math.sin(ph) * Math.sin(th + drift * 0.2),
          ],
          size: size * (0.35 + 1.6 * rnd(i, seed + 4) ** 3),
          alpha: alpha * (0.3 + 0.7 * rnd(i, seed + 5)) * (0.75 + 0.25 * Math.sin(t * 1.1 + i * 1.7)),
        };
      }}
    />
  );
};

/** sprite halo additive */
export const Glow: React.FC<{ at: V3; size: number; color: string; opacity?: number }> = ({ at, size, color, opacity = 1 }) => {
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), [color]);
  mat.opacity = opacity;
  return <sprite material={mat} position={at} scale={[size, size, size]} renderOrder={8} />;
};

/**
 * Asap: gumpalan sprite naik dari `from`, melebar dan berputar. Deterministik per indeks; `rate` gumpal/detik.
 */
export const Smoke: React.FC<{ from: V3; count?: number; life?: number; rise?: number; spread?: number; size?: number; color?: string; opacity?: number; dir?: V3; start?: number }> = ({
  from,
  count = 26,
  life = 4,
  rise = 1.6,
  spread = 0.5,
  size = 0.5,
  color = "#d9dde6",
  opacity = 0.32,
  dir = [0, 1, 0],
  start = -4,
}) => {
  const t = useSec();
  const mats = useMemo(
    () => Array.from({ length: count }, () => new THREE.SpriteMaterial({ map: smokeTex(), color, depthWrite: false, transparent: true })),
    [count, color],
  );
  return (
    <group>
      {mats.map((m, i) => {
        const local = t - start - (i / count) * life;
        const age = ((local % life) + life) % life;
        const k = age / life;
        const sway = Math.sin(age * 1.6 + i * 2.1) * spread * k;
        const p: V3 = [
          from[0] + dir[0] * rise * k + sway,
          from[1] + dir[1] * rise * k + Math.sin(age * 0.9 + i) * 0.05,
          from[2] + dir[2] * rise * k + Math.cos(age * 1.3 + i * 1.3) * spread * k * 0.6,
        ];
        m.opacity = local < 0 ? 0 : opacity * Math.sin(Math.PI * Math.min(1, k * 1.15));
        m.rotation = i * 1.3 + age * 0.35 * (i % 2 ? 1 : -1);
        const sc = size * (0.35 + 1.4 * k);
        return <sprite key={i} material={m} position={p} scale={[sc, sc, sc]} renderOrder={7} />;
      })}
    </group>
  );
};

/** Kanvas adegan sinematik + lapisan 2D di atasnya (label data, HUD) */
export const CineCanvas: React.FC<{ children: React.ReactNode; overlay?: React.ReactNode; bg: string; exposure?: number; env?: number; fx?: FxOpts | false }> = ({
  children,
  overlay,
  bg,
  exposure = 1.05,
  env = 0.75,
  fx = {},
}) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: bg }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: 32, near: 0.02, far: 300, position: [0, 0, 10] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <Look exposure={exposure} env={env} />
        {fx ? <PostFX {...fx} /> : null}
        {children}
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 90% 75% at 50% 45%, rgba(0,0,0,0) 50%, rgba(2,4,12,.62) 100%)", pointerEvents: "none" }} />
      {overlay}
    </AbsoluteFill>
  );
};

/** dinding grid pemindai medis di belakang subjek (garis halus + titik potong, memudar ke tepi) */
export const GridWall: React.FC<{ at: V3; color: string; size?: number; rot?: V3 }> = ({ at, color, size = 14, rot = [0, 0, 0] }) => {
  const t = useSec();
  const mat = useMemo(() => makeGrid(color), [color]);
  mat.uniforms.uTime.value = t;
  return (
    <mesh position={at} rotation={rot} material={mat} renderOrder={-5}>
      <planeGeometry args={[size, size * 1.6]} />
    </mesh>
  );
};
