/**
 * Program B (templat umum) & E (peningkatan visual) — style sinematik-manekin. Disimpan permanen 2026-12-14.
 *
 * KOMPONEN untuk adegan bespoke (scenes/<topik>.tsx):
 *   <Bongkar t at parts={[{ node, dir, dist }]} />   exploded view benda prosedural apa pun (komponen keluar bertahap)
 *   <Cutaway amount normal size>…</Cutaway>          potong benda dengan bidang yang bergerak → isi/dinding dalam terlihat
 *   <SinarDebu from to radius color t />             (E) partikel volumetrik: berkas cahaya + debu melayang di dalamnya
 *   <KurvaData3D values t at />                      (E) kurva data 3D: garis tabung tumbuh + titik bercahaya + bidang di bawah
 *   <IkonKaca bentuk color />                        (E) ikon kaca tebal (centang, silang, peringatan, hati, petir, panah)
 *
 * TEKS DI LAYAR DIMATIKAN (keputusan pemilik 2026-12-14): params headline/label/value/kicker diabaikan — angka & kalimat
 * disampaikan narasi + subtitle; layar hanya logo + subtitle.
 *
 * TEMPLAT scene.json ("cinematic": "<kunci>"):
 *   "xray-organ"   tubuh hologram → kamera masuk ke organ (heart | lungs | brain) yang menyala. params: organ, headline,
 *                  accent, label, value, suffix, kicker, palette. beats: zoom, stat
 *   "benar-salah"  dua manekin berdampingan: kiri SALAH (ikon kaca ✗ merah) kanan BENAR (ikon kaca ✓ hijau), tanpa teks.
 *                  params: salah {gerak}, benar {gerak}, palette. gerak: berdiri | jalan | lari | duduk | berdiri-dari-duduk |
 *                  angkat | dorong | tarik | tunjuk-atas | tunjuk-bawah (gerak yang sudah di-ACC). beats: salah, benar
 *   "cutaway-model" model GLB dipotong bidang bergerak (isi terlihat). params: src, size, normal [x,y,z], headline,
 *                  palette. beats: cut (mulai memotong), uncut (menutup lagi)
 *   "kurva-data"   kurva data 3D tumbuh. params: values [..], headline, accent, label, value, suffix, kicker, palette.
 *                  beats: draw (mulai menggambar), stat
 *   "ikon-kaca"    ikon kaca besar berputar pelan + judul/angka. params: bentuk, headline, accent, label, value, suffix,
 *                  kicker, palette. beats: headline, stat
 */
import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { PanggungLab } from "./latar-studio.tsx";
import { bingkaiOrgan, kunciOrgan, TubuhNyata, useAnatomi } from "./anatomi-nyata.tsx";
import { simulasiDipakai, type Simulasi } from "../scene/simulasi-anatomi.ts";
import { pushPull } from "./gerak/dorong.ts";
import { chairAt, seated, sitStandPose } from "./gerak/duduk.ts";
import { liftBox } from "./gerak/angkat.ts";
import { walkDist, walkGait } from "./gerak/jalan.ts";
import { runDist, runGait } from "./gerak/lari.ts";
import { pointAt, standFrame } from "./gerak/tunjuk.ts";
import type { Frame } from "./actor.tsx";
import { Headline, Hud, Stat } from "./labels.tsx";
import { clamp01, easeInOut, glowTex, ramp, rnd } from "./look.ts";
import { manToWorld } from "./manekin.tsx";
import { TokohUtama } from "./kapsul.tsx";
import { Kardus, Kursi, Peti } from "./perabot.tsx";
import { Backdrop, Bokeh, Camera, CineCanvas, Glow, GridWall, useSec, type CamKey, type V3 } from "./stage.tsx";
import { PALETTES, type CineProps, type PaletteName } from "./templates.tsx";

const pal = (p: Record<string, unknown> | undefined) => PALETTES[(p?.palette as PaletteName) ?? "blue"] ?? PALETTES.blue;
const str = (p: Record<string, unknown> | undefined, k: string, d = "") => (typeof p?.[k] === "string" ? (p[k] as string) : d);
const num = (p: Record<string, unknown> | undefined, k: string, d = 0) => (typeof p?.[k] === "number" ? (p[k] as number) : d);
const bt = (beats: Record<string, number>, k: string, d: number) => beats[k] ?? d;

// =====================================================================================================
// B · Bongkar (exploded view) — komponen
// =====================================================================================================
export type BongkarPart = { node: React.ReactNode; dir: V3; dist: number; delay?: number; spin?: number };
/** komponen keluar bertahap sepanjang `dir` sejauh `dist` mulai detik `at` (+delay), kembali menyatu mulai `back` */
export const Bongkar: React.FC<{ t: number; at: number; dur?: number; back?: number; parts: BongkarPart[] }> = ({ t, at, dur = 1.3, back, parts }) => (
  <group>
    {parts.map((p, i) => {
      const k0 = easeInOut(clamp01((t - at - (p.delay ?? i * 0.12)) / dur));
      const k = back === undefined ? k0 : k0 * (1 - easeInOut(clamp01((t - back - (p.delay ?? i * 0.12) * 0.5) / dur)));
      const d = new THREE.Vector3(...p.dir).normalize().multiplyScalar(p.dist * k);
      return (
        <group key={i} position={[d.x, d.y, d.z]} rotation={[0, (p.spin ?? 0) * k, 0]}>
          {p.node}
        </group>
      );
    })}
  </group>
);

// =====================================================================================================
// B · Cutaway — komponen (bidang potong bergerak, isi & dinding dalam terlihat)
// =====================================================================================================
/**
 * `amount` 0 = utuh … 1 = terpotong sampai `offset` (jarak bidang dari pusat grup sepanjang `normal`).
 * Bagian di sisi +normal dari bidang dibuang. Bidang dipasang ke material di dalam grup (material per objek).
 */
export const Cutaway: React.FC<{ amount: number; normal?: V3; size?: number; offset?: number; edge?: string; children: React.ReactNode }> = ({
  amount,
  normal = [0, 0, 1],
  size = 1.5,
  offset = 0,
  edge = "#2fe0c0",
  children,
}) => {
  const ref = useRef<THREE.Group>(null);
  const gl = useThree((s) => s.gl);
  const plane = useMemo(() => new THREE.Plane(), []);
  // pemasang bidang potong: dijalankan sebelum setiap gambar dirender (menangkap model GLB yang dimuat belakangan)
  const hook = useMemo(() => {
    const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    m.frustumCulled = false;
    m.renderOrder = -1e6;
    return m;
  }, []);
  const n0 = new THREE.Vector3(...normal).normalize();
  const dCut = size + (offset - size) * clamp01(amount);
  hook.onBeforeRender = () => {
    const g = ref.current;
    if (!g) return;
    gl.localClippingEnabled = true;
    g.updateWorldMatrix(true, false);
    // bidang lokal: buang titik dengan n·p > d  →  (-n)·p + d < 0
    plane.copy(new THREE.Plane(n0.clone().negate(), dCut)).applyMatrix4(g.matrixWorld);
    g.traverse((o) => {
      const me = o as THREE.Mesh;
      if (o === hook || !me.isMesh || !me.material) return;
      for (const mt of Array.isArray(me.material) ? me.material : [me.material]) {
        if (mt.clippingPlanes?.[0] === plane) continue;
        mt.clippingPlanes = [plane];
        mt.clipShadows = true;
        mt.side = THREE.DoubleSide;
        mt.needsUpdate = true;
      }
    });
  };
  useLayoutEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);
  // garis tepi bidang potong (cincin cahaya tipis) supaya penonton melihat "pisau" potongnya
  const n = new THREE.Vector3(...normal).normalize();
  const d = size + (offset - size) * clamp01(amount);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  return (
    <group ref={ref}>
      <primitive object={hook} />
      {children}
      {amount > 0.01 && amount < 0.999 ? (
        <mesh position={n.clone().multiplyScalar(d).toArray()} quaternion={q}>
          <ringGeometry args={[size * 0.98, size, 64]} />
          <meshBasicMaterial color={edge} transparent opacity={0.5 * Math.sin(Math.PI * clamp01(amount))} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ) : null}
    </group>
  );
};

// =====================================================================================================
// E · Sinar debu (partikel volumetrik)
// =====================================================================================================
const beamMat = (color: string) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0.22 } },
    vertexShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }",
    fragmentShader:
      "uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float rim=pow(abs(dot(vN,vV)),1.6); float fall=(1.-vUv.y); float a=uOpacity*rim*fall*fall*smoothstep(0.,0.08,vUv.y); gl_FragColor=vec4(uColor*a,a); }",
  });

/** berkas cahaya kerucut dari `from` ke `to` + debu melayang perlahan di dalamnya (deterministik dari t) */
export const SinarDebu: React.FC<{ from: V3; to: V3; radius?: number; color?: string; count?: number; t: number; opacity?: number }> = ({
  from,
  to,
  radius = 0.9,
  color = "#ffe8c8",
  count = 140,
  t,
  opacity = 1,
}) => {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const len = a.distanceTo(b);
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  const mat = useMemo(() => beamMat(color), [color]);
  mat.uniforms.uOpacity.value = 0.22 * opacity;
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.04, radius, len, 48, 1, true);
    g.translate(0, -len / 2, 0);
    // uv.y: 0 di sumber → 1 di ujung
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    return g;
  }, [radius, len]);
  const spriteMat = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), [color]);
  const motes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        u: rnd(i, 11),
        r: Math.sqrt(rnd(i, 12)),
        ang: rnd(i, 13) * Math.PI * 2,
        sp: 0.02 + rnd(i, 14) * 0.05,
        s: 0.012 + rnd(i, 15) * 0.02,
        ph: rnd(i, 16) * 6.28,
      })),
    [count],
  );
  const side = new THREE.Vector3(1, 0, 0);
  if (Math.abs(dir.x) > 0.9) side.set(0, 0, 1);
  const s1 = side.clone().cross(dir).normalize();
  const s2 = dir.clone().cross(s1).normalize();
  return (
    <group>
      <mesh geometry={geo} material={mat} position={from} quaternion={q} renderOrder={5} />
      {motes.map((m, i) => {
        const u = (m.u + t * m.sp) % 1;
        const rad = 0.04 + (radius - 0.04) * u;
        const ang = m.ang + Math.sin(t * 0.4 + m.ph) * 0.3;
        const p = a.clone().addScaledVector(dir, u * len).addScaledVector(s1, Math.cos(ang) * m.r * rad).addScaledVector(s2, Math.sin(ang) * m.r * rad);
        const tw = 0.55 + 0.45 * Math.sin(t * 2.1 + m.ph);
        return <sprite key={i} material={spriteMat} position={p.toArray()} scale={m.s * (0.8 + tw * 0.4)} renderOrder={6} />;
      })}
    </group>
  );
};

// =====================================================================================================
// E · Kurva data 3D
// =====================================================================================================
/** garis data tabung tumbuh (k 0..1) di atas bidang lantai data; `values` dinormalisasi ke tinggi `h` */
export const KurvaData3D: React.FC<{ values: number[]; k: number; w?: number; h?: number; color?: string; t: number }> = ({ values, k, w = 1.35, h = 1.5, color = "#6fd3ff", t }) => {
  const vmax = Math.max(...values, 1e-6);
  const vmin = Math.min(0, ...values);
  const pts = values.map((v, i) => new THREE.Vector3(-w / 2 + (w * i) / Math.max(1, values.length - 1), ((v - vmin) / (vmax - vmin)) * h, 0));
  const curve = useMemo(() => new THREE.CatmullRomCurve3(pts, false, "centripetal"), [values.join(","), w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  const kk = clamp01(k);
  const geo = useMemo(() => {
    if (kk < 0.01) return null;
    const n = Math.max(4, Math.round(160 * kk));
    const sub = new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => curve.getPoint((i / n) * kk)));
    return new THREE.TubeGeometry(sub, n, 0.022, 12, false);
  }, [curve, kk]);
  const area = useMemo(() => {
    if (kk < 0.01) return null;
    const n = Math.max(4, Math.round(120 * kk));
    const shape = new THREE.Shape();
    const p0 = curve.getPoint(0);
    shape.moveTo(p0.x, 0);
    for (let i = 0; i <= n; i++) {
      const p = curve.getPoint((i / n) * kk);
      shape.lineTo(p.x, p.y);
    }
    shape.lineTo(curve.getPoint(kk).x, 0);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, [curve, kk]);
  const tubeMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 1.2, roughness: 0.25, clearcoat: 1 }), [color]);
  const areaMat = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), [color]);
  const head = curve.getPoint(kk);
  return (
    <group>
      {/* sumbu dasar & garis bantu */}
      {[0, 0.5, 1].map((f) => (
        <mesh key={f} position={[0, f * h, -0.02]}>
          <boxGeometry args={[w + 0.2, 0.004, 0.004]} />
          <meshBasicMaterial color={color} transparent opacity={f === 0 ? 0.6 : 0.18} toneMapped={false} />
        </mesh>
      ))}
      {area ? <mesh geometry={area} material={areaMat} position={[0, 0, -0.01]} /> : null}
      {geo ? <mesh geometry={geo} material={tubeMat} castShadow /> : null}
      {pts.map((p, i) => {
        const at = i / Math.max(1, values.length - 1);
        const on = clamp01((kk - at) * 12 + 0.6);
        return on > 0.01 ? (
          <mesh key={i} position={p.toArray()} scale={0.045 * on}>
            <sphereGeometry args={[1, 20, 14]} />
            <meshPhysicalMaterial color="#ffffff" emissive={color} emissiveIntensity={1.5} roughness={0.2} clearcoat={1} />
          </mesh>
        ) : null;
      })}
      {kk > 0.01 ? <Glow at={head.toArray() as V3} size={0.35 + 0.05 * Math.sin(t * 6)} color={color} opacity={0.9} /> : null}
    </group>
  );
};

// =====================================================================================================
// E · Ikon kaca
// =====================================================================================================
export type BentukIkon = "centang" | "silang" | "peringatan" | "hati" | "petir" | "panah";
const ikonShape = (b: BentukIkon): THREE.Shape => {
  const s = new THREE.Shape();
  switch (b) {
    case "centang":
      s.moveTo(-0.55, 0.05).lineTo(-0.3, 0.3).lineTo(-0.12, 0.12).lineTo(0.38, 0.62).lineTo(0.62, 0.38).lineTo(-0.12, -0.36).closePath();
      break;
    case "silang":
      s.moveTo(-0.5, -0.32).lineTo(-0.18, 0).lineTo(-0.5, 0.32).lineTo(-0.32, 0.5).lineTo(0, 0.18).lineTo(0.32, 0.5).lineTo(0.5, 0.32).lineTo(0.18, 0).lineTo(0.5, -0.32).lineTo(0.32, -0.5).lineTo(0, -0.18).lineTo(-0.32, -0.5).closePath();
      break;
    case "peringatan": {
      s.moveTo(0, 0.62).lineTo(0.62, -0.46).lineTo(-0.62, -0.46).closePath();
      const hole = new THREE.Path();
      hole.moveTo(-0.06, 0.25).lineTo(0.06, 0.25).lineTo(0.035, -0.12).lineTo(-0.035, -0.12).closePath();
      const dot = new THREE.Path();
      dot.absarc(0, -0.27, 0.06, 0, Math.PI * 2, false);
      s.holes.push(hole, dot);
      break;
    }
    case "hati":
      s.moveTo(0, -0.55).bezierCurveTo(-0.15, -0.38, -0.62, -0.1, -0.62, 0.2).bezierCurveTo(-0.62, 0.48, -0.38, 0.62, -0.2, 0.62).bezierCurveTo(-0.08, 0.62, 0, 0.52, 0, 0.42).bezierCurveTo(0, 0.52, 0.08, 0.62, 0.2, 0.62).bezierCurveTo(0.38, 0.62, 0.62, 0.48, 0.62, 0.2).bezierCurveTo(0.62, -0.1, 0.15, -0.38, 0, -0.55);
      break;
    case "petir":
      s.moveTo(0.12, 0.65).lineTo(-0.42, -0.05).lineTo(-0.04, -0.05).lineTo(-0.16, -0.65).lineTo(0.42, 0.08).lineTo(0.04, 0.08).closePath();
      break;
    case "panah":
      s.moveTo(-0.55, -0.12).lineTo(0.1, -0.12).lineTo(0.1, -0.4).lineTo(0.62, 0).lineTo(0.1, 0.4).lineTo(0.1, 0.12).lineTo(-0.55, 0.12).closePath();
      break;
  }
  return s;
};
const ikonGeo = new Map<string, THREE.BufferGeometry>();
/** ikon kaca tebal berbevel (transmisi + kilap), inti bercahaya tipis di dalamnya */
export const IkonKaca: React.FC<{ bentuk: BentukIkon; color?: string; glow?: number }> = ({ bentuk, color = "#6fd3ff", glow = 1 }) => {
  let geo = ikonGeo.get(bentuk);
  if (!geo) {
    geo = new THREE.ExtrudeGeometry(ikonShape(bentuk), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 8, curveSegments: 32 });
    geo.center();
    ikonGeo.set(bentuk, geo);
  }
  // kaca hologram: badan bening berpantulan + tepi fresnel bercahaya (tanpa transmisi; serasi dengan hologram kaca style ini)
  const glass = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.6),
        transparent: true,
        opacity: 0.32,
        roughness: 0.04,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        specularIntensity: 1,
        envMapIntensity: 2.6,
        iridescence: 0.4,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [color],
  );
  const fresnel = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.35) } },
        vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }",
        fragmentShader: "uniform vec3 uColor; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2); gl_FragColor=vec4(uColor*f*1.6, f); }",
      }),
    [color],
  );
  const core = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 * glow, toneMapped: false }), [color, glow]);
  return (
    <group>
      {/* inti bercahaya di dalam kaca (terlihat menembus), badan kaca bening, tepi fresnel bercahaya */}
      <mesh geometry={geo} material={core} scale={[0.55, 0.55, 0.15]} />
      <mesh geometry={geo} material={glass} renderOrder={2} />
      <mesh geometry={geo} material={fresnel} renderOrder={3} />
    </group>
  );
};

// =====================================================================================================
// panggung bersama templat (gaya sinematik: gradien gelap + grid pemindai + bokeh + HUD)
// =====================================================================================================
const Panggung: React.FC<{ p: ReturnType<typeof pal>; shots: CamKey[][]; overlay: React.ReactNode; children: React.ReactNode; lantai?: boolean }> = ({ p, shots, overlay, children, lantai }) => (
  <CineCanvas bg={p.bottom} fx={{ dof: 0.8, bloom: 0.35 }} overlay={<><Hud opacity={0.35} color={p.hud} />{overlay}</>}>
    <Camera shots={shots} />
    <ambientLight intensity={0.35} />
    <directionalLight position={[3, 5, 4]} intensity={2.1} color="#fff4e8" castShadow />
    <directionalLight position={[-4, 2, -4]} intensity={1.4} color={p.accent} />
    <Backdrop top={p.top} bottom={p.bottom} glow={p.glow} />
    <GridWall at={[0, 0.8, -3.2]} color={p.grid} />
    <Bokeh color={p.bokeh} radius={7} alpha={0.35} count={360} size={0.1} />
    {lantai ? (
      <>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[6, 64]} />
          <meshStandardMaterial color="#0c1220" roughness={0.35} metalness={0.4} />
        </mesh>
        {/* lantai grid pemindai: bagian bawah layar tidak pernah polos */}
        <GridWall at={[0, 0.004, 1.2]} rot={[-Math.PI / 2, 0, 0]} color={p.grid} size={7} />
        <Bokeh color={p.bokeh} center={[0, 0.25, 1.5]} radius={2.5} alpha={0.3} count={160} size={0.06} seed={7} />
      </>
    ) : null}
    {children}
  </CineCanvas>
);

// =====================================================================================================
// TEMPLAT: xray-organ
// =====================================================================================================
/**
 * Tokoh utama kapsul berdiri tegap untuk TRANSISI PINDAI (studio Anatomi 3D, pemilik 2026-12-17): tinggi disamakan dengan
 * tubuh anatomi (±1,72 m, kaki di y=0), bagian DI ATAS garis pindai dibuang (clipping) sehingga tubuh bedah muncul dari
 * kepala ke kaki. Tidak berubah bentuk — garis pindai yang menutupi perbedaan bentuk kartun vs anatomi asli.
 */
const KapsulPindai: React.FC<{ potong: number; waktu: number; tinggi?: number }> = ({ potong, waktu, tinggi = 1.72 }) => {
  const { gl } = useThree();
  gl.localClippingEnabled = true;
  const ref = useRef<THREE.Group>(null);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  plane.constant = potong; // tampil hanya y < potong
  // tinggi tokoh diukur langsung (tanpa state, agar sudah benar di frame yang sama), lalu diskalakan ke tinggi anatomi
  useLayoutEffect(() => {
    const g = ref.current;
    if (!g) return;
    g.scale.setScalar(1);
    g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g);
    const h = b.max.y - Math.min(0, b.min.y);
    g.scale.setScalar(h > 0.3 ? tinggi / h : 1);
  });
  // setiap render: semua material tokoh dipotong bidang pindai; dilepas lagi saat adegan selesai (material dipakai bersama)
  useLayoutEffect(() => {
    const mats: THREE.Material[] = [];
    ref.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m) mats.push(...(Array.isArray(m) ? m : [m]));
    });
    for (const m of mats)
      if (m.clippingPlanes?.[0] !== plane) {
        m.clippingPlanes = [plane];
        m.needsUpdate = true;
      }
    return () => {
      for (const m of mats) {
        m.clippingPlanes = null;
        m.needsUpdate = true;
      }
    };
  });
  return (
    <group ref={ref}>
      <TokohUtama at={{ x: 0, z: 0, yaw: 0 }} frame={standFrame({ sway: 0.006 * Math.sin(waktu * 1.2) })} />
    </group>
  );
};

// Revisi pemilik 2026-12-17: tubuh UTUH dari data anatomi asli (BodyParts3D) — tangan & kaki tampil, semua organ, pembuluh
// darah, saraf & kerangka tetap terlihat; organ yang disorot berwarna realistis, sisanya abu-abu hantu X-ray.
// params: organ (jantung | paru | otak | hati | lambung | usus | ginjal | kandung-kemih | limpa | pankreas | kerongkongan |
//         mata | tulang | otot | arteri | vena | saraf; kunci lama heart/lungs/brain tetap diterima), fokus (daftar kunci,
//         mis. ["jantung","arteri"]), otot (true = lapisan otot ikut tampil), palette (bawaan teal),
//         pembuka: "kapsul" (tokoh utama berdiri tegap lalu dipindai jadi tubuh bedah), simulasi: ["detak","aliran"].
// beats: pindai (mulai transisi, bawaan 1,2), zoom (kamera masuk ke organ)
export const XrayOrgan: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal({ palette: "teal", ...params }); // Anatomi 3D: bawaan tosca medis
  const d = useAnatomi();
  const fokus = (Array.isArray(params?.fokus) ? (params.fokus as string[]) : [str(params, "organ", "jantung")]).map((k) => kunciOrgan(k) ?? "jantung");
  const utama = fokus[0];
  // simulasi WAJIB (pemilik 2026-12-18): organ yang disorot selalu disimulasikan, ditambah simulasi yang ditulis di params
  const simulasi: Simulasi[] = simulasiDipakai(params);
  const kapsul = str(params, "pembuka") === "kapsul";
  // transisi pindai: garis turun dari atas kepala ke kaki (±1,8 dtk, makin cepat di tengah)
  const p0 = bt(beats, "pindai", 1.2);
  const p1 = p0 + 1.8;
  const u = kapsul ? ramp(t, p0, p1) : 1;
  const ease = u * u * (3 - 2 * u);
  const potong = kapsul ? 1.95 - ease * 2.05 : -1e6;
  const zoomAt = bt(beats, "zoom", kapsul ? Math.max(p1 + 2.2, dur * 0.45) : dur * 0.3);
  // organ & pembuluh yang disimulasikan berwarna sejak tubuh selesai dipindai; kamera masuk di beat zoom
  const lit = simulasi.length ? (kapsul ? ramp(t, p1, p1 + 0.8) : ramp(t, 0.3, 1.1)) : ramp(t, zoomAt, zoomAt + 1.2);
  const masuk = ramp(t, zoomAt, zoomAt + 1.2);
  const b = useMemo(() => (d ? bingkaiOrgan(d, utama) : null), [d, utama]);
  const shots = useMemo<CamKey[][]>(() => {
    const c = b?.pusat ?? [0, 0.95, 0];
    // sistem seluruh tubuh (pembuluh, saraf, kerangka): paling jauh = tubuh utuh setinggi layar
    const jarak = Math.min(3.1, Math.max(0.45, ((b?.ukuran ?? 1.8) * 4.2) / (2 * Math.tan((15 * Math.PI) / 180))));
    return [
      [
        // tubuh utuh dari kepala sampai kaki, kamera mengitari pelan
        { t: 0, pos: [0.9, 1.05, 3.5], look: [0, 0.88, 0], fov: 30 },
        { t: zoomAt, pos: [0.45, 1.0, 3.2], look: [0, 0.9, 0], fov: 30 },
        // masuk menembus kulit ke organ yang disorot
        { t: zoomAt + 1.6, pos: [c[0] + 0.18 * jarak, c[1] + 0.06 * jarak, c[2] + jarak], look: c, fov: 30 },
        { t: dur, pos: [c[0] - 0.14 * jarak, c[1] + 0.1 * jarak, c[2] + 0.9 * jarak], look: c, fov: 30 },
      ],
    ];
  }, [dur, zoomAt, b]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return null;
  return (
    // studio Anatomi 3D (2026-12-17): latar laboratorium hologram medis (PanggungLab)
    <PanggungLab
      kaki={0}
      tinggi={1.75}
      lebar={0.55}
      pindaiY={kapsul && t >= p0 && t <= p1 ? potong : null}
      shots={shots}
      overlay={str(params, "headline") ? <Headline at={bt(beats, "headline", 0.15)} until={dur + 1} text={str(params, "headline")} accent={str(params, "accent") || undefined} color={p.accent} /> : null}
    >
      {kapsul && t < p1 + 0.05 ? <KapsulPindai potong={potong} waktu={t} /> : null}
      <TubuhNyata fokus={fokus} nyala={lit} redup={masuk} waktu={t} otot={params?.otot === true} kulit={p.accent} simulasi={simulasi} potong={potong} />
    </PanggungLab>
  );
};

// =====================================================================================================
// TEMPLAT: benar-salah (dua manekin)
// =====================================================================================================
type Gerak = "berdiri" | "jalan" | "lari" | "duduk" | "berdiri-dari-duduk" | "angkat" | "dorong" | "tarik" | "tunjuk-atas" | "tunjuk-bawah";
type Peraga = { frame: Frame; maju: number; benda: React.ReactNode | null; kursi: boolean };
/** pose + benda untuk satu gerak yang sudah di-ACC (berjalan di tempat: jarak maju dikembalikan lewat `maju`) */
const peraga = (g: Gerak, t: number, at: { x: number; z: number; yaw: number }): Peraga => {
  switch (g) {
    case "jalan":
      return { frame: walkGait(t), maju: walkDist(t), benda: null, kursi: false };
    case "lari":
      return { frame: runGait(t), maju: runDist(t), benda: null, kursi: false };
    case "duduk":
      return { frame: seated(), maju: 0, benda: null, kursi: true };
    case "berdiri-dari-duduk":
      return { frame: sitStandPose(clamp01((t % 3.2) / 1.9)), maju: 0, benda: null, kursi: true };
    case "angkat": {
      const st = liftBox(t % 3.6);
      return { frame: st.frame, maju: 0, benda: <Kardus c={manToWorld(st.box.c, at)} yaw={at.yaw} w={st.box.w} h={st.box.h} d={st.box.d} />, kursi: false };
    }
    case "dorong":
    case "tarik": {
      const st = pushPull(t, g);
      const zB = st.frame.P.z;
      const shift = { ...at, x: at.x - Math.sin(at.yaw) * zB, z: at.z - Math.cos(at.yaw) * zB };
      return {
        frame: st.frame,
        maju: zB,
        benda: <Peti c={manToWorld(st.box.c, shift)} yaw={at.yaw} w={st.box.w} h={st.box.h} d={st.box.d} handle={st.handle ? { y: st.handle.c.y, standoff: st.handle.standoff, len: st.handle.len } : null} />,
        kursi: false,
      };
    }
    case "tunjuk-atas":
      return { frame: pointAt(t % 3.6, new THREE.Vector3(-0.3, 1.95, 1.1)), maju: 0, benda: null, kursi: false };
    case "tunjuk-bawah":
      return { frame: pointAt(t % 3.6, new THREE.Vector3(-0.2, 0.02, 0.95)), maju: 0, benda: null, kursi: false };
    default:
      return { frame: standFrame(), maju: 0, benda: null, kursi: false };
  }
};

/** tanda sisi TANPA TEKS (keputusan pemilik 2026-12-14): ikon kaca 3D ✓ / ✗ melayang di atas kepala manekin */
const TandaSisi3D: React.FC<{ ok: boolean; at: V3; k: number; t: number }> = ({ ok, at, k, t }) => (
  <group position={[at[0], at[1] + 0.04 * Math.sin(t * 2.2 + (ok ? 0 : 1.5)), at[2]]} scale={0.24 * k} rotation={[0, 0.35 * Math.sin(t * 0.9), 0]}>
    <IkonKaca bentuk={ok ? "centang" : "silang"} color={ok ? "#2fe0c0" : "#ff3b4f"} />
  </group>
);

export const BenarSalah: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal(params);
  const sisi = (k: "salah" | "benar") => {
    const v = (params?.[k] ?? {}) as Record<string, unknown>;
    return { gerak: (str(v, "gerak", "berdiri") as Gerak) ?? "berdiri" };
  };
  const S = sisi("salah");
  const B = sisi("benar");
  const salahAt = bt(beats, "salah", 0.3);
  const benarAt = bt(beats, "benar", Math.min(dur * 0.45, salahAt + 1.2));
  const shots = useMemo<CamKey[][]>(
    () => [
      [
        { t: 0, pos: [0.2, 1.5, 7.4], look: [0, 0.95, 0], fov: 34 },
        { t: dur, pos: [-0.2, 1.4, 7.0], look: [0, 0.95, 0], fov: 34 },
      ],
    ],
    [dur],
  );
  // kiri = SALAH (x−), kanan = BENAR (x+); keduanya menghadap serong ke kamera agar gerak terbaca.
  // dorong/tarik menghadap ke luar (peti berada di sisi luar, tidak menutupi manekin sebelah)
  const keluar = (g: Gerak) => g === "dorong" || g === "tarik";
  const atS = { x: -0.6, z: 0, yaw: keluar(S.gerak) ? -1.05 : 0.75 };
  const atB = { x: 0.6, z: 0, yaw: keluar(B.gerak) ? 1.05 : -0.75 };
  const pS = peraga(S.gerak, t, atS);
  const pB = peraga(B.gerak, t, atB);
  // berjalan/berlari/mendorong di tempat: badan ditarik balik, lantai di bawah kaki ikut bergeser (tidak terlihat meluncur)
  const treadmill = (at: typeof atS, maju: number) => ({ ...at, x: at.x - Math.sin(at.yaw) * maju, z: at.z - Math.cos(at.yaw) * maju });
  const lantaiSisi = (at: typeof atS, maju: number, c: string) => {
    const tiles = [];
    for (let i = -6; i <= 6; i++) {
      const s = i * 0.5 - (maju % 0.5);
      tiles.push(
        <mesh key={i} position={[at.x + Math.sin(at.yaw) * s, 0.002, at.z + Math.cos(at.yaw) * s]} rotation={[-Math.PI / 2, 0, at.yaw]}>
          <planeGeometry args={[0.9, 0.012]} />
          <meshBasicMaterial color={c} transparent opacity={0.35 * (1 - Math.abs(i) / 7)} toneMapped={false} />
        </mesh>,
      );
    }
    return tiles;
  };
  const kS = ramp(t, salahAt, salahAt + 0.5);
  const kB = ramp(t, benarAt, benarAt + 0.5);
  return (
    <Panggung
      p={p}
      shots={shots}
      lantai
      overlay={null}
    >
      <TandaSisi3D ok={false} at={[atS.x, 2.15, atS.z]} k={kS} t={t} />
      <TandaSisi3D ok at={[atB.x, 2.15, atB.z]} k={kB} t={t} />
      {/* garis pembatas tengah */}
      <mesh position={[0, 1.1, -0.3]}>
        <boxGeometry args={[0.012, 2.4, 0.012]} />
        <meshBasicMaterial color={p.accent} transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <SinarDebu from={[-0.6, 3.4, 0.3]} to={[-0.6, 0, 0]} radius={0.9} color="#ff8a96" t={t} count={90} opacity={0.6 + 0.4 * kS} />
      <SinarDebu from={[0.6, 3.4, 0.3]} to={[0.6, 0, 0]} radius={0.9} color="#8ff5df" t={t} count={90} opacity={0.6 + 0.4 * kB} />
      {lantaiSisi(atS, pS.maju, "#ff3b4f")}
      {lantaiSisi(atB, pB.maju, "#2fe0c0")}
      <TokohUtama at={treadmill(atS, pS.maju)} frame={pS.frame} />
      <TokohUtama at={treadmill(atB, pB.maju)} frame={pB.frame} />
      {pS.benda}
      {pB.benda}
      {pS.kursi ? <Kursi at={manToWorld(new THREE.Vector3(chairAt().x, 0, chairAt().z), atS)} yaw={atS.yaw} seatH={chairAt().seatH} /> : null}
      {pB.kursi ? <Kursi at={manToWorld(new THREE.Vector3(chairAt().x, 0, chairAt().z), atB)} yaw={atB.yaw} seatH={chairAt().seatH} /> : null}
    </Panggung>
  );
};

// =====================================================================================================
// TEMPLAT: kurva-data
// =====================================================================================================
export const KurvaData: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal(params);
  const values = Array.isArray(params?.values) ? (params.values as number[]).filter((v) => typeof v === "number") : [2, 3, 2.6, 4, 5.2, 7];
  const drawAt = bt(beats, "draw", 0.4);
  const statAt = bt(beats, "stat", Math.min(dur * 0.7, drawAt + 2.4));
  const k = ramp(t, drawAt, drawAt + Math.min(2.4, dur * 0.6), (x) => x);
  const shots = useMemo<CamKey[][]>(
    () => [
      [
        { t: 0, pos: [-0.9, 1.0, 4.9], look: [0, 0.75, 0], fov: 32 },
        { t: dur, pos: [0.8, 0.9, 4.6], look: [0.05, 0.75, 0], fov: 32 },
      ],
    ],
    [dur],
  );
  const label = str(params, "label");
  return (
    <Panggung
      p={p}
      shots={shots}
      overlay={
        <>
          {str(params, "headline") ? <Headline at={0.15} until={label ? statAt - 0.05 : dur + 1} text={str(params, "headline")} accent={str(params, "accent") || undefined} color={p.accent} /> : null}
          {label ? <Stat at={statAt} until={dur + 1} value={num(params, "value", values[values.length - 1])} decimals={num(params, "decimals")} suffix={str(params, "suffix")} kicker={str(params, "kicker") || undefined} label={label} color={p.accent} size={160} /> : null}
        </>
      }
    >
      <group position={[0, 0, 0]} rotation={[0, -0.18, 0]}>
        <KurvaData3D values={values} k={k} color={p.accent} t={t} />
      </group>
    </Panggung>
  );
};

// =====================================================================================================
// TEMPLAT: ikon-kaca
// =====================================================================================================
export const IkonKacaTemplate: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal(params);
  const bentuk = (str(params, "bentuk", "peringatan") as BentukIkon) ?? "peringatan";
  const statAt = bt(beats, "stat", dur * 0.5);
  const pop = ramp(t, 0, 0.7);
  const shots = useMemo<CamKey[][]>(
    () => [
      [
        { t: 0, pos: [0.7, 0.35, 4.6], look: [0, 0.15, 0], fov: 32 },
        { t: dur, pos: [-0.6, 0.25, 4.3], look: [0, 0.15, 0], fov: 32 },
      ],
    ],
    [dur],
  );
  const label = str(params, "label");
  return (
    <Panggung
      p={p}
      shots={shots}
      overlay={
        <>
          {str(params, "headline") ? <Headline at={bt(beats, "headline", 0.15)} until={label ? statAt - 0.05 : dur + 1} text={str(params, "headline")} accent={str(params, "accent") || undefined} color={p.accent} /> : null}
          {label ? <Stat at={statAt} until={dur + 1} value={num(params, "value")} suffix={str(params, "suffix")} kicker={str(params, "kicker") || undefined} label={label} color={p.accent} size={160} /> : null}
        </>
      }
    >
      <group position={[0, 0.1 + 0.03 * Math.sin(t * 1.6), 0]} rotation={[0.15 * Math.sin(t * 0.7), 0.5 * Math.sin(t * 0.6), 0]} scale={0.62 * (0.6 + 0.4 * pop)}>
        <IkonKaca bentuk={bentuk} color={p.accent} />
      </group>
      <SinarDebu from={[0.4, 3.2, 0.4]} to={[0, -1, 0]} radius={1.2} color={p.bokeh} t={t} count={110} opacity={0.7} />
      <Glow at={[0, 0.1, -0.6]} size={2.6} color={p.accent} opacity={0.22} />
    </Panggung>
  );
};
