/**
 * MESIN LANGIT · TAHAP 3 (ACC pemilik 2026-12-22): menjelajah — terbang di planet lain, kawah tumbukan, komet/asteroid, wahana.
 *  - `terbang-planet`   : terbang rendah di atas permukaan benda langit (peta NASA + detail & relief prosedural halus).
 *                         params: benda (Mars, Bulan, Merkurius, Pluto, …), dari/ke ({lat,lon} atau nama fitur dari FITUR),
 *                         tinggi (ketinggian relatif, bawaan 0.06), fitur (nama fitur yang DISEBUT → pin & label).
 *                         Koordinat fitur hanya tepat untuk peta yang bergeoreferensi (Mars); Bulan/Merkurius = ilustratif.
 *  - `kawah-tumbukan`   : asteroid jatuh → kilat → gelombang kejut → kawah dengan DIAMETER ASLI di bola Bumi.
 *                         params: kawah (nama dari KAWAH) atau {nama, lat, lon, diameterKm}, momen "tumbukan" | "sekarang".
 *  - `lintasan-komet`   : orbit komet/asteroid (Kepler, bidang ekliptika) + ekor yang selalu menjauhi Matahari & memanjang
 *                         dekat Matahari. params: benda (preset KOMET) atau {nama, a, e, peri, tPeri, retro}, dari/sampai.
 *  - `lintasan-wahana`  : wahana melintas antarplanet melalui titik singgah ASLI (planet berada di tempatnya pada tanggal
 *                         singgah). params: wahana (preset WAHANA) atau singgah [{benda, tanggal}], dari/sampai.
 * Semua animasi dari frame; data tetap di kode (tanpa internet); jalan di ketiga mesin AI.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { BENDA_LANGIT, cariBenda, FITUR, hariJ2000, KAWAH, KOMET, kunciLangit, posisiOrbit, skalaJarak, URUTAN_PLANET, WAHANA, type BendaLangit } from "../data/antariksa-data.ts";
import { BumiNyata, hadapkan, useBumiTex } from "../bumi/bumi.tsx";
import { LabelNegara } from "../negara/gaya-geo.tsx";
import { lonLatVec } from "../bumi/geo.tsx";
import { clamp01, easeInOut, glowTex, ramp } from "../../cinematic/look.ts";
import { BendaBola, Matahari, orbitGeo, PanggungLangit, useTexLangit } from "./antariksa.tsx";
import { susunLabelAdegan, type ArahanInti } from "../panggung/panggung-inti.tsx";
import { useSec } from "../../cinematic/stage.tsx";
import type { CineProps } from "../../cinematic/templates.tsx";

const rad = Math.PI / 180;
type LL = { lat: number; lon: number };

// data tetap (FITUR, KAWAH, KOMET, WAHANA) ada di ../scene/antariksa-data.ts agar validator membaca sumber yang sama
export { FITUR, KAWAH, KOMET, WAHANA };
const kunci = kunciLangit;

// ================================================================== terbang-planet
const VERT_PL = `varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FRAG_PL = `
  uniform sampler2D uTex; uniform vec3 uSun; uniform vec2 uTexel; uniform float uDetail; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float n2(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  float lum(vec2 uv){ return dot(texture2D(uTex, uv).rgb, vec3(0.3,0.59,0.11)); }
  void main(){
    vec3 c = texture2D(uTex, vUv).rgb;
    // relief halus dari gradien kecerahan + detail prosedural (kerikil/kawah kecil) agar tidak buram saat dekat
    float gx = lum(vUv + vec2(uTexel.x,0.0)) - lum(vUv - vec2(uTexel.x,0.0));
    float gy = lum(vUv + vec2(0.0,uTexel.y)) - lum(vUv - vec2(0.0,uTexel.y));
    vec3 n = normalize(vN);
    vec3 t = normalize(cross(vec3(0.0,1.0,0.0), n) + 1e-4);
    vec3 b = cross(n, t);
    vec2 q = vUv * vec2(9000.0, 4500.0);
    float d = n2(q)*0.5 + n2(q*2.7)*0.3 + n2(q*7.3)*0.2;
    n = normalize(n - (t*gx + b*gy)*0.9 - (t*(n2(q+1.7)-0.5) + b*(n2(q-2.3)-0.5))*0.05*uDetail);
    float l = max(dot(n, normalize(uSun)), 0.0);
    c *= 0.94 + 0.12*(d-0.5)*uDetail;
    // kabut atmosfer tipis ke arah cakrawala
    float jauh = smoothstep(0.02, 0.35, length(vW - cameraPosition));
    c = mix(c, c*0.6 + vec3(0.06,0.04,0.03), jauh*0.35);
    gl_FragColor = vec4(c*(0.06 + 1.12*l), 1.0);
  }`;
/** kuaternion yang memutar benda sehingga titik p (lokal) menghadap +y dan arah f (lokal) menghadap −z */
const hadapAtas = (p: THREE.Vector3, f: THREE.Vector3) => {
  const u = p.clone().normalize();
  const fw = f.clone().sub(u.clone().multiplyScalar(f.dot(u))).normalize();
  const r = fw.clone().cross(u).normalize();
  const m = new THREE.Matrix4().makeBasis(r, u, fw.clone().multiplyScalar(-1)).transpose();
  return new THREE.Quaternion().setFromRotationMatrix(m);
};
const slerpLL = (a: LL, b: LL, f: number) => {
  const va = lonLatVec(a.lon, a.lat, 1);
  const vb = lonLatVec(b.lon, b.lat, 1);
  const w = Math.acos(Math.min(1, Math.max(-1, va.dot(vb))));
  if (w < 1e-6) return va;
  return va.multiplyScalar(Math.sin((1 - f) * w) / Math.sin(w)).add(vb.multiplyScalar(Math.sin(f * w) / Math.sin(w)));
};
export const TerbangPlanet: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const b = cariBenda(params.benda) ?? BENDA_LANGIT.mars;
  const daftarFitur = FITUR[b.id] ?? {};
  const keLL = (v: unknown, cad: LL): LL => {
    if (v && typeof v === "object" && "lat" in (v as object)) return v as LL;
    const f = daftarFitur[kunci(v)];
    return f ?? cad;
  };
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uTex: { value: null }, uSun: { value: new THREE.Vector3() }, uTexel: { value: new THREE.Vector2(1 / 1440, 1 / 720) }, uDetail: { value: 1 } }, vertexShader: VERT_PL, fragmentShader: FRAG_PL }), []);
  if (!tex || !b.tex || b.tex === "bumi") return null;
  const dari = keLL(params.dari, { lat: 0, lon: -90 });
  const ke = keLL(params.ke, { lat: dari.lat, lon: dari.lon + 25 });
  const putarPada = (tt: number) => {
    const u = easeInOut(clamp01((tt - 0.1) / Math.max(0.5, dur - 0.2)));
    const p = slerpLL(dari, ke, u);
    // arah terbang = garis singgung lintasan. Di ujung (u → 1) titik depan habis → pakai titik BELAKANG agar arah tidak berbalik
    const arahLokal = u < 0.98 ? slerpLL(dari, ke, u + 0.02).sub(p) : p.clone().sub(slerpLL(dari, ke, u - 0.02));
    return hadapAtas(p, arahLokal.lengthSq() < 1e-10 ? lonLatVec(dari.lon + 1, dari.lat, 1).sub(p) : arahLokal);
  };
  const q = putarPada(t);
  const tinggi = Number(params.tinggi ?? 0.2);
  const img = tex[b.tex].image as { width: number; height: number };
  mat.uniforms.uTex.value = tex[b.tex];
  mat.uniforms.uTexel.value.set(1 / img.width, 1 / img.height);
  // Matahari rendah dari depan-samping → bayangan relief panjang (sinematik)
  const sun = new THREE.Vector3(-0.55, 0.35, -0.75).normalize();
  mat.uniforms.uSun.value.copy(sun);
  const fitur = (Array.isArray(params.fitur) ? params.fitur : params.fitur ? [params.fitur] : []).map((x) => daftarFitur[kunci(x)]).filter(Boolean);
  const atmos = b.id === "mars" ? "#ff9a5c" : b.id === "venus" ? "#ffd38a" : null;
  return (
    <PanggungLangit
      tex={tex}
      variasi={0.5}
      dur={dur}
      sun={sun}
      putarPada={putarPada}
      arahan={(tt) => {
        const uu = clamp01(tt / Math.max(0.5, dur));
        return { pos: new THREE.Vector3(0.02 * Math.sin(uu * 3), 1 + tinggi * (1.05 - 0.1 * uu), tinggi * 2.4), look: new THREE.Vector3(0, 1 - tinggi * 0.55, -tinggi * 2.4), fov: 38, roll: 0 };
      }}
    >
      <group quaternion={q}>
        <mesh material={mat}>
          <sphereGeometry args={[1, 768, 384]} />
        </mesh>
        {fitur.map((f, i) => {
          const v = lonLatVec(f.lon, f.lat, 1.003);
          return (
            <group key={f.nama + i}>
              <mesh position={v}>
                <sphereGeometry args={[tinggi * 0.035, 12, 10]} />
                <meshBasicMaterial color="#ffffff" toneMapped={false} />
              </mesh>
            </group>
          );
        })}
      </group>
      {fitur.map((f, i) => {
        const v = lonLatVec(f.lon, f.lat, 1.003 + tinggi * 0.12).applyQuaternion(q);
        if (v.y < 0.9) return null;
        return <LabelNegara key={f.nama + i} at={v} nama={f.nama} warna="#ffd166" k={ramp(t, 0.5 + i * 0.2, 1.1 + i * 0.2)} tinggiPx={32} jangkar={[0.5, 0]} />;
      })}
      {atmos ? (
        <mesh scale={1.012}>
          <sphereGeometry args={[1, 96, 64]} />
          <meshBasicMaterial color={atmos} transparent opacity={0.07} side={THREE.BackSide} depthWrite={false} toneMapped={false} />
        </mesh>
      ) : null}
      <LabelNegara at={[0, 1 + tinggi * 0.55, -tinggi * 6]} nama={b.nama} warna={b.warna} k={params.label === false ? 0 : ramp(t, 0.3, 0.9) * (1 - ramp(t, 2.6, 3.4))} tinggiPx={40} jangkar={[0.5, 0]} />
    </PanggungLangit>
  );
};

// ================================================================== kawah-tumbukan
const FRAG_KAWAH = `
  uniform vec2 uC; uniform float uR; uniform float uGel; uniform float uK; uniform float uBekas; varying vec3 vP;
  void main(){
    vec3 n = normalize(vP);
    float lon = atan(n.z, -n.x) - 3.14159265;
    float lat = asin(clamp(n.y, -1.0, 1.0));
    // jarak lewat tali busur (bukan acos): teliti untuk jarak kecil di semua GPU (2026-12-22; dulu kawah & bayangan kecil bisa hilang)
    vec3 qa = vec3(cos(lat)*cos(lon), cos(lat)*sin(lon), sin(lat));
    vec3 qb = vec3(cos(uC.x)*cos(uC.y), cos(uC.x)*sin(uC.y), sin(uC.x));
    float d = 2.0 * asin(clamp(length(qa - qb) * 0.5, 0.0, 1.0)) * 6371.0;
    // gelombang kejut: cincin terang yang membesar & memudar
    float lebar = max(uR*0.08, 8.0);
    float gel = (1.0 - smoothstep(0.0, lebar, abs(d - uGel))) * (1.0 - smoothstep(uR*0.2, uR*6.0, uGel)) * step(1.0, uGel);
    // kawah: tepi oranye menyala + dasar gelap (ukuran asli)
    // tepi minimal ± 3 piksel layar (2026-12-22): dulu 5 km → lebih tipis dari 1 piksel sehingga kawahnya tidak terlihat sama sekali
    float tepi = 1.0 - smoothstep(0.0, max(uR*0.12, fwidth(d)*3.0), abs(d - uR));
    float dasar = (1.0 - smoothstep(uR*0.85, uR, d)) * 0.55;
    vec3 col = vec3(1.0, 0.55, 0.2) * tepi * uBekas + vec3(1.0, 0.85, 0.6) * gel * 1.4;
    float a = max(max(tepi * uBekas, dasar * uBekas), gel) * uK;
    if (a < 0.004) discard;
    gl_FragColor = vec4(mix(vec3(0.02,0.01,0.0), col, step(0.001, tepi*uBekas + gel)), a);
  }`;
const VERT_P = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
export const KawahTumbukan: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const bumi = useBumiTex();
  const mats = useMemo(
    () => ({
      kawah: new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Vector2() }, uR: { value: 90 }, uGel: { value: 0 }, uK: { value: 1 }, uBekas: { value: 0 } }, vertexShader: VERT_P, fragmentShader: FRAG_KAWAH, transparent: true, depthWrite: false, toneMapped: false }),
      kilat: new THREE.SpriteMaterial({ map: glowTex(), color: "#fff1d0", blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false }),
      batu: new THREE.MeshStandardMaterial({ color: "#5b524a", roughness: 0.95, emissive: "#ff5a1a", emissiveIntensity: 0 }),
      ekor: new THREE.SpriteMaterial({ map: glowTex(), color: "#ffb36b", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }),
    }),
    [],
  );
  if (!tex || !bumi) return null;
  const k = typeof params.kawah === "object" && params.kawah ? (params.kawah as LL & { nama: string; diameterKm: number }) : KAWAH[kunci(params.kawah ?? "chicxulub")] ?? KAWAH.chicxulub;
  const R = 1;
  const momen = String(params.momen ?? "tumbukan");
  const rot = hadapkan(k.lon, k.lat, 0, 0.06);
  // jarak kamera: kawah (diameter asli) memenuhi ±1/3 lebar layar; dibatasi agar bola tetap utuh/sinematik
  const sudutKawah = k.diameterKm / 6371;
  const dKam = THREE.MathUtils.clamp(R + (sudutKawah * 6) / (2 * Math.tan(17 * rad) * (1080 / 1920)), 1.5, 6.2);
  const u = clamp01(t / Math.max(0.5, dur));
  const tImpak = momen === "tumbukan" ? 0.34 : -1;
  const sesudah = momen === "tumbukan" ? clamp01((u - tImpak) / (1 - tImpak)) : 1;
  const target = lonLatVec(k.lon, k.lat, R).applyQuaternion(rot);
  // asteroid datang dari kiri-atas DI DALAM bingkai (setengah tinggi pandang di permukaan)
  const halfH = (dKam - R) * Math.tan(17 * rad);
  const dariA = target.clone().add(new THREE.Vector3(-0.45, 0.85, 0.55).multiplyScalar(halfH));
  const pa = momen === "tumbukan" ? clamp01(u / tImpak) : 1;
  const posAst = dariA.clone().lerp(target, Math.pow(pa, 1.6));
  mats.kawah.uniforms.uC.value.set(k.lat * rad, k.lon * rad);
  mats.kawah.uniforms.uR.value = Math.max(k.diameterKm / 2, 0.6);
  mats.kawah.uniforms.uGel.value = momen === "tumbukan" && u > tImpak ? (k.diameterKm / 2) * (1 + 7 * easeInOut(clamp01(sesudah * 1.6))) : 0;
  mats.kawah.uniforms.uBekas.value = momen === "tumbukan" ? ramp(sesudah, 0.15, 0.5) : 1;
  const kilat = momen === "tumbukan" ? 0.9 * Math.max(0, 1 - Math.abs(u - tImpak) / 0.05) : 0;
  mats.kilat.opacity = kilat;
  mats.ekor.opacity = momen === "tumbukan" && u < tImpak ? 0.9 : 0;
  mats.batu.emissiveIntensity = 1.2 * pa;
  const arahJatuh = target.clone().sub(dariA).normalize();
  const sun = new THREE.Vector3(-0.5, 0.5, 0.7).normalize();
  const rAst = Math.max(0.006, halfH * 0.035);
  return (
    <PanggungLangit
      tex={tex}
      variasi={0.15}
      dur={dur}
      sun={sun}
      arahan={(tt) => {
        const uu = easeInOut(clamp01(tt / Math.max(0.5, dur)));
        // guncangan tumbukan (bug 11, 2026-12-22): 3 ayunan/dtk yang meredam sesudah benturan. Dulu 14/dtk → hampir berselang-seling tiap frame (risiko kedip)
        const dtImpak = tt - tImpak * dur;
        const goyang = momen === "tumbukan" && dtImpak > 0 ? 0.01 * Math.exp(-dtImpak * 2.6) * Math.sin(dtImpak * 19) : 0;
        return { pos: new THREE.Vector3(goyang, -0.02 + goyang, dKam * (1.06 - 0.06 * uu)), look: new THREE.Vector3(goyang * 0.5, 0.02, 0), fov: 34, roll: 0 };
      }}
    >
      <BumiNyata tex={bumi} fokus={{ lat: k.lat, lon: k.lon }} rot={rot} sun={sun} radius={R} malam={0.4}>
        <mesh material={mats.kawah} renderOrder={9}>
          <sphereGeometry args={[R * 1.004, 384, 256]} />
        </mesh>
      </BumiNyata>
      {momen === "tumbukan" && u < tImpak ? (
        <group position={posAst}>
          <mesh material={mats.batu}>
            <icosahedronGeometry args={[rAst, 2]} />
          </mesh>
          <sprite material={mats.ekor} position={arahJatuh.clone().multiplyScalar(-rAst * 4).toArray()} scale={[rAst * 12, rAst * 12, 1]} />
          <sprite material={mats.ekor} position={arahJatuh.clone().multiplyScalar(-rAst * 10).toArray()} scale={[rAst * 9, rAst * 9, 1]} />
        </group>
      ) : null}
      <sprite material={mats.kilat} position={target.clone().multiplyScalar(1.01)} scale={[dKam * 0.6, dKam * 0.6, 1]} renderOrder={20} />
      <LabelNegara at={target.clone().add(new THREE.Vector3(0, (k.diameterKm / 2 / 6371) * 1.15 + (dKam - R) * 0.035, 0.02))} nama={k.nama} warna="#ffb347" k={momen === "tumbukan" ? ramp(sesudah, 0.3, 0.6) : ramp(t, 0.4, 1)} tinggiPx={36} jangkar={[0.5, 0]} />
    </PanggungLangit>
  );
};

// ================================================================== lintasan-komet
type Orbit = { nama: string; a: number; e: number; peri: number; tPeri: string; retro?: boolean; komet: boolean };
const posKomet = (o: Orbit, hari: number) => {
  const n = 360 / (Math.pow(o.a, 1.5) * 365.25); // derajat/hari
  const M = (((n * (hari - hariJ2000(o.tPeri))) % 360) + 540) % 360 - 180;
  let E = M * rad;
  for (let i = 0; i < 40; i++) E = E - (E - o.e * Math.sin(E) - M * rad) / (1 - o.e * Math.cos(E));
  const nu = 2 * Math.atan2(Math.sqrt(1 + o.e) * Math.sin(E / 2), Math.sqrt(1 - o.e) * Math.cos(E / 2));
  const r = o.a * (1 - o.e * Math.cos(E));
  const bujur = o.peri * rad + (o.retro ? -nu : nu);
  return { r, bujur };
};
export const LintasanKomet: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const o: Orbit = typeof params.benda === "object" && params.benda ? ({ komet: true, ...(params.benda as object) } as Orbit) : KOMET[kunci(params.benda ?? "halley")] ?? KOMET.halley;
  const aphelion = o.a * (1 + o.e);
  const sampaiPlanet = URUTAN_PLANET.filter((id) => BENDA_LANGIT[id].orbit!.a <= Math.min(Math.max(aphelion * 1.1, 1.6), 31)).slice(-1)[0] ?? "neptunus";
  const iAkhir = URUTAN_PLANET.indexOf(sampaiPlanet);
  const planet = URUTAN_PLANET.slice(0, Math.max(3, iAkhir + 1)).map((i) => BENDA_LANGIT[i]);
  const auJauh = Math.max(planet[planet.length - 1].orbit!.a, Math.min(aphelion, 40)) * 1.05;
  const RMAX = 3.0;
  const sk = (au: number) => RMAX * skalaJarak(au, "padat", auJauh);
  const geos = useMemo(() => planet.map((p) => orbitGeo(p, sk)), [planet.length, auJauh]); // eslint-disable-line react-hooks/exhaustive-deps
  const matP = useMemo(() => planet.map((p) => new THREE.LineBasicMaterial({ color: p.warna, transparent: true, opacity: 0.22, toneMapped: false })), [planet.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const geoK = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 720; i++) {
      const E = (i / 720) * Math.PI * 2;
      const nu = 2 * Math.atan2(Math.sqrt(1 + o.e) * Math.sin(E / 2), Math.sqrt(1 - o.e) * Math.cos(E / 2));
      const r = o.a * (1 - o.e * Math.cos(E));
      if (r > auJauh * 1.4) continue;
      const L = o.peri * rad + (o.retro ? -nu : nu);
      pts.push(new THREE.Vector3(sk(r) * Math.cos(L), 0, -sk(r) * Math.sin(L)));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [o.nama, auJauh]); // eslint-disable-line react-hooks/exhaustive-deps
  const mats = useMemo(
    () => ({
      orbitK: new THREE.LineDashedMaterial({ color: "#bfe9ff", transparent: true, opacity: 0.55, dashSize: 0.06, gapSize: 0.04, toneMapped: false }),
      kepala: new THREE.SpriteMaterial({ map: glowTex(), color: "#dff6ff", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }),
      ekor: new THREE.MeshBasicMaterial({ color: "#9fdcff", transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }),
      batu: new THREE.MeshStandardMaterial({ color: "#8a8178", roughness: 0.9 }),
    }),
    [],
  );
  const lineK = useMemo(() => {
    const l = new THREE.Line(geoK, mats.orbitK);
    l.computeLineDistances();
    return l;
  }, [geoK, mats.orbitK]);
  if (!tex) return null;
  const h0 = hariJ2000(params.dari ?? addHari(o.tPeri, -Math.min(200, o.a * 40)));
  const h1 = hariJ2000(params.sampai ?? addHari(o.tPeri, Math.min(200, o.a * 40)));
  const u = easeInOut(clamp01((t - 0.3) / Math.max(0.6, dur - 0.6)));
  const hari = h0 + (h1 - h0) * u;
  const pk = posKomet(o, hari);
  const pos = new THREE.Vector3(sk(pk.r) * Math.cos(pk.bujur), 0, -sk(pk.r) * Math.sin(pk.bujur));
  const keLuar = pos.clone().normalize();
  const panjangEkor = o.komet ? THREE.MathUtils.clamp(1.6 / Math.max(0.35, pk.r), 0.05, 1.4) : 0;
  mats.orbitK.opacity = 0.55 * ramp(t, 0.1, 0.8);
  for (const m of matP) m.opacity = 0.22 * ramp(t, 0.1, 0.8);
  const ekorQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), keLuar);
  const tanggalLabel = new Date(Date.UTC(2000, 0, 1, 12) + hari * 86400000).toISOString().slice(0, 7);
  const sorot = new Set((Array.isArray(params.sorot) ? params.sorot : []).map((x) => cariBenda(x)?.id).filter(Boolean));
  return (
    <PanggungLangit
      tex={tex}
      variasi={1}
      dur={dur}
      terangLangit={0.7}
      arahan={(tt) => {
        const uu = easeInOut(clamp01(tt / Math.max(0.5, dur)));
        const d = ((RMAX * 1.12) / (Math.tan(17 * rad) * (1080 / 1920))) * (1.06 - 0.08 * uu);
        const el = 1.0 - 0.15 * uu;
        const az = 0.2 * uu - 0.1;
        return { pos: new THREE.Vector3(d * Math.sin(az) * Math.cos(el), d * Math.sin(el), d * Math.cos(az) * Math.cos(el)), look: new THREE.Vector3(0, 0, 0), fov: 34, roll: 0 };
      }}
    >
      <pointLight position={[0, 0, 0]} intensity={4.2} decay={0} distance={0} />
      <Matahari r={0.18} />
      {planet.map((p, i) => {
        const pp = posisiOrbit(p, hari);
        const s = sk(pp.r);
        const pv: [number, number, number] = [s * Math.cos(pp.bujur), 0, -s * Math.sin(pp.bujur)];
        return (
          <group key={p.id}>
            <primitive object={new THREE.Line(geos[i], matP[i])} />
            <BendaBola b={p} r={0.045 + 0.022 * Math.log10(p.radiusKm / 1000 + 1) * 2} pos={pv} tex={tex} sun={new THREE.Vector3(-pv[0], 0.2, -pv[2]).normalize()} fokusBumi={{ lon: 110, lat: 0 }} />
            {sorot.has(p.id) ? <LabelNegara at={[pv[0], 0.12, pv[2]]} nama={p.nama} warna={p.warna} k={ramp(t, 0.5, 1.1) * clamp01((Math.hypot(pv[0] - pos.x, pv[2] - pos.z) - 0.55) / 0.25)} tinggiPx={30} jangkar={[0.5, 0]} /> : null}
          </group>
        );
      })}
      <primitive object={lineK} />
      <group position={pos}>
        <mesh material={mats.batu}>
          <icosahedronGeometry args={[0.035, 1]} />
        </mesh>
        <sprite material={mats.kepala} scale={o.komet ? [0.32, 0.32, 1] : [0.16, 0.16, 1]} />
        {o.komet ? (
          <mesh material={mats.ekor} quaternion={ekorQ} position={keLuar.clone().multiplyScalar(panjangEkor * 0.5).toArray()}>
            <coneGeometry args={[0.09 * Math.min(1, panjangEkor + 0.3), panjangEkor, 24, 1, true]} />
          </mesh>
        ) : null}
      </group>
      <LabelNegara at={[pos.x, 0.16, pos.z]} nama={o.nama} warna="#bfe9ff" k={ramp(t, 0.4, 1)} tinggiPx={32} sub={params.tanggalLabel === false ? "" : tanggalLabel} jangkar={[0.5, 0]} />
    </PanggungLangit>
  );
};
const addHari = (tgl: string, d: number) => new Date(new Date(`${tgl}T00:00:00Z`).getTime() + d * 86400000).toISOString().slice(0, 10);

// ================================================================== lintasan-wahana
const ModelWahana: React.FC<{ s: number }> = ({ s }) => {
  const m = useMemo(
    () => ({
      piring: new THREE.MeshStandardMaterial({ color: "#f2f2ee", metalness: 0.3, roughness: 0.4, side: THREE.DoubleSide }),
      badan: new THREE.MeshStandardMaterial({ color: "#c9a24a", metalness: 0.7, roughness: 0.35 }),
      lengan: new THREE.MeshStandardMaterial({ color: "#8f969c", metalness: 0.6, roughness: 0.4 }),
    }),
    [],
  );
  return (
    <group scale={s}>
      <mesh material={m.piring} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.35, 0]}>
        <sphereGeometry args={[1.2, 32, 12, 0, Math.PI * 2, 0, 0.55]} />
      </mesh>
      <mesh material={m.badan}>
        <cylinderGeometry args={[0.45, 0.45, 0.45, 10]} />
      </mesh>
      <mesh material={m.lengan} rotation={[0, 0, Math.PI / 2]} position={[1.3, -0.1, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 2.2, 8]} />
      </mesh>
      <mesh material={m.lengan} position={[2.35, -0.1, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.5, 12]} />
      </mesh>
      <mesh material={m.lengan} rotation={[0, 0, -Math.PI / 2]} position={[-1.6, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 2.8, 6]} />
      </mesh>
    </group>
  );
};
export const LintasanWahana: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const preset = WAHANA[kunci(params.wahana ?? "voyager-2")] ?? null;
  const singgah = (Array.isArray(params.singgah) ? (params.singgah as { benda: string; tanggal: string }[]) : preset?.singgah ?? WAHANA["voyager-2"].singgah)
    .map((s) => ({ b: cariBenda(s.benda), h: hariJ2000(s.tanggal), tanggal: s.tanggal }))
    .filter((s): s is { b: BendaLangit; h: number; tanggal: string } => !!s.b && !!s.b.orbit);
  const nama = String(params.nama ?? preset?.nama ?? "Wahana");
  const terjauh = Math.max(...singgah.map((s) => s.b.orbit!.a), 5.2);
  const planet = URUTAN_PLANET.filter((id) => BENDA_LANGIT[id].orbit!.a <= terjauh * 1.01).map((i) => BENDA_LANGIT[i]);
  const auJauh = terjauh * 1.18;
  const RMAX = 3.0;
  const sk = (au: number) => RMAX * skalaJarak(au, "padat", auJauh);
  const keV = (b: BendaLangit, h: number) => {
    const p = posisiOrbit(b, h);
    return new THREE.Vector3(sk(p.r) * Math.cos(p.bujur), 0, -sk(p.r) * Math.sin(p.bujur));
  };
  const titik = singgah.map((s) => keV(s.b, s.h));
  if (preset?.arahKeluar !== undefined || params.arahKeluar !== undefined) {
    const L = Number(params.arahKeluar ?? preset?.arahKeluar) * rad;
    const last = titik[titik.length - 1];
    titik.push(last.clone().lerp(new THREE.Vector3(RMAX * 1.12 * Math.cos(L), 0, -RMAX * 1.12 * Math.sin(L)), 0.85));
  }
  const kurva = useMemo(() => new THREE.CatmullRomCurve3(titik, false, "centripetal", 0.5), [JSON.stringify(titik.map((v) => v.toArray()))]); // eslint-disable-line react-hooks/exhaustive-deps
  const geos = useMemo(() => planet.map((p) => orbitGeo(p, sk)), [planet.length, auJauh]); // eslint-disable-line react-hooks/exhaustive-deps
  const matP = useMemo(() => planet.map((p) => new THREE.LineBasicMaterial({ color: p.warna, transparent: true, opacity: 0.22, toneMapped: false })), [planet.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const matJejak = useMemo(() => new THREE.LineBasicMaterial({ color: "#3dd6ff", transparent: true, opacity: 0.95, toneMapped: false }), []);
  if (!tex || singgah.length < 2) return null;
  // waktu → posisi pada kurva: linear per ruas waktu antar singgah (ruas terakhir = keluar, 15 % durasi)
  const hs = singgah.map((s) => s.h);
  const hA = hariJ2000(params.dari ?? singgah[0].tanggal);
  const hB = params.sampai ? hariJ2000(params.sampai) : hs[hs.length - 1] + (titik.length > hs.length ? (hs[hs.length - 1] - hs[0]) * 0.15 : 0);
  const nRuas = titik.length - 1;
  const hariPada = (tt: number) => hA + (hB - hA) * easeInOut(clamp01((tt - 0.3) / Math.max(0.6, dur - 0.6)));
  const frPada = (h: number) => {
    let x = 0;
    for (let i = 0; i < hs.length - 1; i++) if (h >= hs[i]) x = (i + Math.min(1, (h - hs[i]) / (hs[i + 1] - hs[i]))) / nRuas;
    if (h > hs[hs.length - 1] && titik.length > hs.length) x = (hs.length - 1 + clamp01((h - hs[hs.length - 1]) / Math.max(1, hB - hs[hs.length - 1]))) / nRuas;
    return Math.min(0.999, x);
  };
  const hari = hariPada(t);
  const fr = frPada(hari);
  const posW = kurva.getPointAt(fr);
  const jejak = new THREE.Line(new THREE.BufferGeometry().setFromPoints(kurva.getSpacedPoints(400).slice(0, Math.max(2, Math.round(fr * 400)))), matJejak);
  const tanggalLabel = new Date(Date.UTC(2000, 0, 1, 12) + hari * 86400000).toISOString().slice(0, 4);
  const arahan: ArahanInti = (tt) => {
    const uu = easeInOut(clamp01(tt / Math.max(0.5, dur)));
    const d = ((RMAX * 1.15) / (Math.tan(17 * rad) * (1080 / 1920))) * (1.06 - 0.06 * uu);
    const el = 0.95 - 0.1 * uu;
    const az = 0.22 * uu - 0.11;
    return { pos: new THREE.Vector3(d * Math.sin(az) * Math.cos(el), d * Math.sin(el), d * Math.cos(az) * Math.cos(el)), look: new THREE.Vector3(0, 0, 0), fov: 34, roll: 0 };
  };
  // planet singgah + wahana sering berdekatan (Uranus–Neptunus–Voyager): sisi label dipilih agar tidak bertumpuk
  const planetSinggah = planet.filter((p) => singgah.some((x) => x.b.id === p.id));
  const sisi = susunLabelAdegan(
    `wahana:${JSON.stringify([params.wahana, params.singgah, params.dari, params.sampai])}`,
    [
      ...planetSinggah.map((p) => ({ nama: p.nama, sub: "0000", tinggiPx: 30, di: (tt: number) => keV(p, hariPada(tt)) })),
      { nama, sub: "0000", tinggiPx: 32, di: (tt: number) => kurva.getPointAt(frPada(hariPada(tt))) },
    ],
    arahan,
    dur,
  );
  return (
    <PanggungLangit
      tex={tex}
      variasi={1}
      dur={dur}
      terangLangit={0.7}
      arahan={arahan}
    >
      <pointLight position={[0, 0, 0]} intensity={4.2} decay={0} distance={0} />
      <Matahari r={0.16} />
      {planet.map((p, i) => {
        const pv = keV(p, hari);
        const singgahIni = singgah.find((s) => s.b.id === p.id);
        const dekat = singgahIni ? Math.max(0, 1 - Math.abs(hari - singgahIni.h) / 260) : 0;
        return (
          <group key={p.id}>
            <primitive object={new THREE.Line(geos[i], matP[i])} />
            <BendaBola b={p} r={0.05 + 0.024 * Math.log10(p.radiusKm / 1000 + 1) * 2} pos={pv.toArray() as [number, number, number]} tex={tex} sun={pv.clone().multiplyScalar(-1).normalize()} fokusBumi={{ lon: 110, lat: 0 }} />
            {singgahIni ? <LabelNegara at={[pv.x, 0, pv.z]} nama={p.nama} warna={p.warna} sub={singgahIni.tanggal.slice(0, 4)} k={Math.max(ramp(t, 0.5, 1) * 0.55, dekat) * (p.id === "bumi" ? clamp01((pv.distanceTo(posW) - 1.6) / 0.4) : 1)} tinggiPx={30} jangkar={sisi[planetSinggah.indexOf(p)]} /> : null}
          </group>
        );
      })}
      <primitive object={jejak} />
      <group position={posW}>
        <ModelWahana s={0.03} />
        <sprite scale={[0.16, 0.16, 1]}>
          <spriteMaterial map={glowTex()} color="#bfe9ff" blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0.6} toneMapped={false} />
        </sprite>
      </group>
      <LabelNegara at={posW} nama={nama} warna="#3dd6ff" sub={tanggalLabel} k={ramp(t, 0.4, 1)} tinggiPx={32} jangkar={sisi[planetSinggah.length]} />
    </PanggungLangit>
  );
};
