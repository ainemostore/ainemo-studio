/**
 * Langit angkasa Geografi v2: bola langit (shader, deterministik) berisi pita Bima Sakti berkabut + bintang rapat
 * beragam terang, ditambah debu halus melayang di depan kamera (DNA sinematik: bokeh/debu). Mengisi ruang gelap di
 * sekitar globe & peta supaya tidak ada wilayah layar yang kosong polos.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { rnd } from "../../cinematic/look.ts";
import { Dots, EFEK_SALJU_DEBU, useSec } from "../../cinematic/stage.tsx";

const VS = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FS = /* glsl */ `
varying vec3 vDir;
uniform float uKuat;
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
float vn(vec3 p){
  vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p*=2.03; a*=.5; } return s; }
float bintang(vec3 d, float skala, float ambang){
  vec3 q = d * skala; vec3 c = floor(q); float r = h3(c);
  if (r < ambang) return 0.;
  vec3 pos = c + vec3(h3(c+7.1), h3(c+3.3), h3(c+5.9));
  float dist = length(q - pos);
  return smoothstep(.55, 0., dist) * pow((r-ambang)/(1.-ambang), 1.6);
}
void main(){
  vec3 d = normalize(vDir);
  // pita Bima Sakti miring
  vec3 n = normalize(vec3(.35, .82, .45));
  float x = dot(d, n);
  float pita = exp(-x*x/0.055);
  float awan = fbm(d*3.2 + 1.7);
  float halus = fbm(d*9. + 4.1);
  float gelap = smoothstep(.45, .75, fbm(d*6.5 + 9.3)); // jalur debu gelap di tengah pita
  float k = pita * (.35 + .9*awan) * (1. - .55*gelap*pita);
  vec3 col = mix(vec3(.05,.08,.2), vec3(.32,.24,.36), awan) * k * .55;
  col += vec3(.55,.42,.3) * pow(pita,3.) * halus * .22;               // inti hangat
  col += vec3(.04,.07,.14) * fbm(d*2.1+3.) * .6;                     // kabut biru tipis di seluruh langit
  // bintang: rapat di dalam pita, tetap ada di luar
  float s = bintang(d, 260., .86 - .1*pita) * .9 + bintang(d, 520., .9 - .12*pita) * .55 + bintang(d, 120., .965) * 1.6;
  col += vec3(.92,.95,1.) * s;
  gl_FragColor = vec4(col * uKuat, 1.);
}`;

export const LangitBumi: React.FC<{ kuat?: number }> = ({ kuat = 1 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VS,
        fragmentShader: FS,
        uniforms: { uKuat: { value: kuat } },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [kuat],
  );
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[78, 64, 32]} />
    </mesh>
  );
};

/** debu halus melayang — DIMATIKAN permanen lewat EFEK_SALJU_DEBU (keputusan pemilik 2026-12-20) */
export const DebuMelayang: React.FC<{ jumlah?: number; radius?: number; pusat?: [number, number, number] }> = ({ jumlah = 260, radius = 7, pusat = [0, 1.2, 0] }) => {
  const t0 = useSec();
  void t0;
  if (!EFEK_SALJU_DEBU) return null;
  return (
    <Dots
      count={jumlah}
      color="#ffe6c2"
      order={8}
      fn={(i, t) => {
        const a = rnd(i, 501) * Math.PI * 2 + t * 0.04 * (rnd(i, 502) - 0.5);
        const r = radius * Math.sqrt(rnd(i, 503));
        const y = pusat[1] + (rnd(i, 504) - 0.5) * radius * 0.9 + Math.sin(t * 0.3 + i) * 0.08;
        return {
          p: [pusat[0] + r * Math.cos(a), y, pusat[2] + r * Math.sin(a)],
          size: 0.02 + 0.06 * rnd(i, 505) ** 3,
          alpha: (0.12 + 0.3 * rnd(i, 506)) * (0.7 + 0.3 * Math.sin(t * (0.6 + rnd(i, 507)) + i * 1.7)),
        };
      }}
    />
  );
};
