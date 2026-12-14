/**
 * Benda tambahan adegan sinematik: kerumunan piktogram orang, bola dunia bertitik, peta Indonesia 3D,
 * jam pasir kaca, cincin pengukur (gauge) persentase, dan palang medis.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm, makeHolo, rnd } from "./look.ts";
import { Dots, Glow, type V3 } from "./stage.tsx";

const stripTo = (g: THREE.BufferGeometry) => {
  const x = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(x.attributes)) if (k !== "position" && k !== "normal") x.deleteAttribute(k);
  return x;
};

// ------------------------------------------------------------------ piktogram orang
const personGeo = () => {
  const prof: [number, number][] = [
    [0.001, 0.74], [0.12, 0.735], [0.2, 0.69], [0.235, 0.6], [0.225, 0.36], [0.17, 0.08], [0.15, 0.0], [0.001, 0.0],
  ];
  const body = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40);
  body.scale(1, 1, 0.62);
  const head = new THREE.SphereGeometry(0.14, 32, 24).translate(0, 0.9, 0);
  const g = mergeGeometries([stripTo(body), stripTo(head)]);
  if (!g) throw new Error("gagal membuat geometri piktogram");
  g.computeVertexNormals();
  return g;
};

export type PersonItem = { p: V3; s: number; hi: number };

/** Kerumunan piktogram; `hi` 0..1 = disorot (warna sorot + halo) */
export const Crowd: React.FC<{ items: PersonItem[]; base: string; hiColor: string; glow?: boolean }> = ({ items, base, hiColor, glow = true }) => {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(personGeo(), new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05 }), items.length);
    m.frustumCulled = false;
    return m;
  }, [items.length]);
  const cb = useMemo(() => new THREE.Color(base), [base]);
  const ch = useMemo(() => new THREE.Color(hiColor), [hiColor]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  items.forEach((it, i) => {
    dummy.position.set(...it.p);
    dummy.scale.setScalar(it.s * (1 + it.hi * 0.06));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, cb.clone().lerp(ch, it.hi).multiplyScalar(1 + it.hi * 0.6));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return (
    <>
      <primitive object={mesh} />
      {glow ? (
        <Dots count={items.length} color={hiColor} order={2} fn={(i) => ({ p: [items[i].p[0], items[i].p[1] + 0.5 * items[i].s, items[i].p[2] - 0.05], size: 0.9 * items[i].s, alpha: 0.35 * items[i].hi })} />
      ) : null}
    </>
  );
};

// ------------------------------------------------------------------ bola dunia bertitik
const GLOBE_N = 7000;
export const DotGlobe: React.FC<{ radius?: number; spin: number; deaths: number; time: number }> = ({ radius = 2, spin, deaths, time }) => {
  const pts = useMemo(() => {
    const out: { v: THREE.Vector3; land: boolean; rank: number }[] = [];
    for (let i = 0; i < GLOBE_N; i++) {
      const y = 1 - ((i + 0.5) / GLOBE_N) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = i * 2.399963;
      const v = new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r);
      const land = fbm(v.x * 2.1 + 3.1, v.y * 2.1 + 1.7, v.z * 2.1 + 5.3, 4) > 0.5 && Math.abs(y) < 0.86;
      out.push({ v, land, rank: rnd(i, 21) });
    }
    return out;
  }, []);
  const holo = useMemo(() => makeHolo("#4fc3ff", { power: 3, base: 0.0 }), []);
  holo.uniforms.uTime.value = time;
  const red = useMemo(() => new THREE.Color("#ff3b4f"), []);
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  return (
    <group>
      <mesh>
        <sphereGeometry args={[radius * 0.985, 64, 48]} />
        <meshBasicMaterial color="#06101f" />
      </mesh>
      <mesh material={holo} scale={1.06}>
        <sphereGeometry args={[radius, 64, 48]} />
      </mesh>
      <Dots
        count={GLOBE_N}
        color="#a6ecff"
        fn={(i) => {
          const { v, land, rank } = pts[i];
          const x = v.x * c + v.z * s;
          const z = -v.x * s + v.z * c;
          const dead = land && rank < deaths * 0.5;
          return {
            p: [x * radius, v.y * radius, z * radius],
            size: dead ? 0.085 : land ? 0.062 : 0.028,
            alpha: dead ? (z > -0.1 ? 1 : 0.3) : land ? (z > -0.1 ? 0.9 : 0.2) : z > -0.1 ? 0.3 : 0.06,
            color: dead ? red : undefined,
          };
        }}
      />
    </group>
  );
};

// ------------------------------------------------------------------ peta Indonesia (siluet disederhanakan)
type LL = [number, number];
const ISLANDS: { name: string; w: number; pts: LL[] }[] = [
  { name: "sumatra", w: 0.22, pts: [[95.2, 5.6], [97.5, 5.2], [100.3, 2.5], [103.8, -1.0], [106.1, -3.1], [105.8, -5.9], [104.5, -5.9], [102.3, -4.0], [100.4, -1.1], [98.7, 1.7], [96.4, 3.8]] },
  { name: "jawa", w: 0.55, pts: [[105.2, -6.8], [106.1, -6.0], [108.3, -6.2], [110.4, -6.9], [112.6, -6.9], [114.5, -7.7], [114.4, -8.7], [111.0, -8.2], [108.3, -7.8], [106.4, -7.4]] },
  { name: "bali", w: 0.02, pts: [[114.6, -8.1], [115.7, -8.4], [115.2, -8.85]] },
  { name: "lombok-sumbawa", w: 0.025, pts: [[116.0, -8.3], [117.6, -8.3], [119.1, -8.4], [119.0, -8.8], [117.0, -9.0], [116.0, -8.9]] },
  { name: "flores", w: 0.012, pts: [[119.8, -8.4], [121.5, -8.3], [123.0, -8.2], [122.8, -8.7], [120.5, -8.9]] },
  { name: "timor", w: 0.008, pts: [[123.5, -10.2], [125.3, -9.1], [127.2, -8.4], [126.0, -9.3], [124.2, -10.3]] },
  { name: "kalimantan", w: 0.07, pts: [[108.9, 0.5], [109.6, 1.9], [111, 1.6], [112.5, 1.4], [114.6, 1.4], [115.5, 3.0], [117.6, 4.2], [118.9, 1.0], [117.9, 0.0], [117.5, -1.5], [116.5, -3.3], [116.0, -3.9], [114.5, -3.6], [113.0, -3.2], [111.7, -3.0], [110.2, -2.9], [110.0, -1.5], [109.0, -0.5]] },
  { name: "sulawesi", w: 0.07, pts: [[119.4, -5.5], [119.6, -3.5], [118.8, -2.6], [119.4, -0.5], [120.0, 0.6], [121.5, 1.0], [123.0, 0.9], [124.5, 1.2], [125.2, 1.6], [124.5, 0.4], [123.0, 0.3], [121.4, 0.5], [120.6, -0.8], [121.6, -1.0], [123.3, -0.9], [121.4, -1.9], [122.3, -3.2], [123.2, -4.6], [122.5, -5.4], [121.0, -4.0], [120.8, -2.7], [120.3, -3.6], [120.4, -5.6]] },
  { name: "halmahera", w: 0.005, pts: [[127.6, 1.9], [128.4, 1.0], [128.0, -0.5], [127.4, 0.5]] },
  { name: "seram", w: 0.005, pts: [[128.2, -2.9], [130.8, -3.1], [130.6, -3.6], [128.4, -3.5]] },
  { name: "papua", w: 0.03, pts: [[131.0, -1.2], [132.3, -0.4], [134.1, -0.9], [135.0, -3.3], [137.5, -1.5], [139.0, -2.1], [141.0, -2.6], [141.0, -9.1], [139.3, -8.1], [138.0, -8.4], [137.6, -6.0], [136.0, -4.7], [134.5, -4.0], [133.4, -4.0], [132.0, -2.8], [131.3, -1.5]] },
];
/** lon/lat → koordinat dunia (x timur, z selatan); skala 0.12 unit per derajat */
export const llToXZ = (lon: number, lat: number): [number, number] => [(lon - 118) * 0.12, -(lat + 2) * 0.12];

const inPoly = (x: number, y: number, pts: LL[]) => {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
};

const POP_N = 1600;
export const IndonesiaMap: React.FC<{ rise: number; pop: number; time: number }> = ({ rise, pop, time }) => {
  const { geo, lines } = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    const lines: THREE.BufferGeometry[] = [];
    for (const isl of ISLANDS) {
      const shape = new THREE.Shape(isl.pts.map(([lo, la]) => new THREE.Vector2(...llToXZ(lo, la)).multiply(new THREE.Vector2(1, -1))));
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
      g.rotateX(-Math.PI / 2);
      geos.push(stripTo(g));
      lines.push(new THREE.BufferGeometry().setFromPoints([...isl.pts, isl.pts[0]].map(([lo, la]) => { const [x, z] = llToXZ(lo, la); return new THREE.Vector3(x, 0.09, z); })));
    }
    const m = mergeGeometries(geos);
    if (!m) throw new Error("gagal membuat peta");
    m.computeVertexNormals();
    return { geo: m, lines };
  }, []);
  const people = useMemo(() => {
    const out: { p: V3; rank: number }[] = [];
    let k = 0;
    for (const isl of ISLANDS) {
      const n = Math.round(POP_N * isl.w);
      const xs = isl.pts.map((p) => p[0]);
      const ys = isl.pts.map((p) => p[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      let got = 0;
      for (let tries = 0; got < n && tries < n * 60; tries++) {
        const lo = x0 + rnd(k, 31) * (x1 - x0);
        const la = y0 + rnd(k, 32) * (y1 - y0);
        k++;
        if (!inPoly(lo, la, isl.pts)) continue;
        const [x, z] = llToXZ(lo, la);
        out.push({ p: [x, 0.1, z], rank: rnd(k, 33) });
        got++;
      }
    }
    return out;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#16455a", emissive: "#0d5a7a", emissiveIntensity: 0.45, roughness: 0.38, metalness: 0.25 }), []);
  const lmat = useMemo(() => new THREE.LineBasicMaterial({ color: "#8fe3ff", transparent: true }), []);
  lmat.opacity = 0.9 * rise;
  return (
    <group position={[0, -0.25 * (1 - rise), 0]}>
      <mesh geometry={geo} material={mat} />
      {lines.map((g, i) => (
        <lineLoop key={i} geometry={g} material={lmat} />
      ))}
      <Dots
        count={people.length}
        color="#ffae3d"
        fn={(i) => {
          const it = people[i];
          const on = it.rank < pop ? 1 : 0;
          return { p: [it.p[0], it.p[1] + 0.02 * Math.sin(time * 3 + i), it.p[2]], size: 0.045, alpha: on * (0.75 + 0.25 * Math.sin(time * 2 + i * 1.3)) };
        }}
      />
    </group>
  );
};

// ------------------------------------------------------------------ jam pasir
export const Hourglass: React.FC<{ time: number; flow: number; level: number }> = ({ time, flow, level }) => {
  const glass = useMemo(() => {
    const prof: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const y = -1 + (i / 40) * 2;
      const r = 0.07 + 0.55 * Math.pow(Math.abs(y), 0.9) * (1 - 0.35 * Math.pow(Math.abs(y), 6));
      prof.push([r, y * 1.1]);
    }
    return new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 64);
  }, []);
  const holo = useMemo(() => makeHolo("#9fdcff", { power: 2.2, base: 0.05 }), []);
  holo.uniforms.uTime.value = time;
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3b4252", roughness: 0.3, metalness: 0.9 }), []);
  const N = 900;
  const sand = useMemo(() => new THREE.Color("#ffc46b"), []);
  return (
    <group>
      <mesh geometry={glass} material={holo} />
      {[1.16, -1.16].map((y) => (
        <mesh key={y} material={metal} position={[0, y, 0]}>
          <cylinderGeometry args={[0.72, 0.72, 0.09, 48]} />
        </mesh>
      ))}
      {[0, 1, 2].map((k) => (
        <mesh key={k} material={metal} position={[Math.cos((k * Math.PI * 2) / 3) * 0.66, 0, Math.sin((k * Math.PI * 2) / 3) * 0.66]}>
          <cylinderGeometry args={[0.025, 0.025, 2.3, 12]} />
        </mesh>
      ))}
      <Dots
        count={N}
        color="#ffc46b"
        order={9}
        fn={(i) => {
          const u = rnd(i, 41);
          const a = rnd(i, 42) * Math.PI * 2;
          if (i < 120) {
            // aliran jatuh
            const ph = (time * 1.6 + i / 120) % 1;
            return { p: [Math.sin(i) * 0.012, -ph * 1.05, Math.cos(i) * 0.012], size: 0.025, alpha: flow * 0.9, color: sand };
          }
          const top = i % 2 === 0;
          const h = top ? 1 - level : level;
          const y = u * h * 0.85;
          const rr = 0.48 * (1 - u * 0.75) * Math.sqrt(rnd(i, 43));
          return top
            ? { p: [Math.cos(a) * rr * 0.9, 0.12 + (0.85 - y) * (h > 0.02 ? 1 : 0), Math.sin(a) * rr * 0.9], size: 0.03, alpha: h > 0.02 ? 0.8 : 0 }
            : { p: [Math.cos(a) * rr, -1.08 + y, Math.sin(a) * rr], size: 0.03, alpha: 0.85 };
        }}
      />
    </group>
  );
};

// ------------------------------------------------------------------ cincin pengukur persentase
const makeArc = (color: string) =>
  new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uArc: { value: 1 }, uGlow: { value: 0.6 } },
    vertexShader: /* glsl */ `varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){ vP = position; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uArc; uniform float uGlow; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){
        float a = atan(vP.x, vP.y); a = a < 0. ? a + 6.2831853 : a; a /= 6.2831853;
        if (a > uArc) discard;
        float d = .45 + .55*max(dot(normalize(vN), normalize(vec3(.3,.6,.7))), 0.);
        float f = pow(1.-abs(dot(normalize(vN), normalize(vV))), 2.);
        gl_FragColor = vec4(uColor*(d + f*.8 + uGlow), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

export const RingGauge: React.FC<{ value: number; color: string; radius?: number }> = ({ value, color, radius = 1.9 }) => {
  const arc = useMemo(() => makeArc(color), [color]);
  arc.uniforms.uColor.value.set(color);
  arc.uniforms.uArc.value = value;
  return (
    <group>
      <mesh>
        <torusGeometry args={[radius, 0.06, 16, 200]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.1} />
      </mesh>
      <mesh material={arc}>
        <torusGeometry args={[radius, 0.07, 24, 240]} />
      </mesh>
    </group>
  );
};

// ------------------------------------------------------------------ palang medis
export const MedCross: React.FC<{ color?: string; glow?: number }> = ({ color = "#2fe0c0", glow = 1 }) => {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const a = 0.32;
    const b = 1;
    const r = 0.12;
    const pts: [number, number][] = [[-a, b], [a, b], [a, a], [b, a], [b, -a], [a, -a], [a, -b], [-a, -b], [-a, -a], [-b, -a], [-b, a], [-a, a]];
    s.moveTo(...pts[0]);
    for (const p of pts.slice(1)) s.lineTo(...p);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 6 });
    g.center();
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.1 }), [color]);
  return (
    <group>
      <mesh geometry={geo} material={mat} />
      <Glow at={[0, 0, -0.3]} size={5 * glow} color={color} opacity={0.35 * glow} />
    </group>
  );
};
