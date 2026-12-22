/**
 * Pipeline pasca-proses "fotoreal" untuk adegan sinematik:
 *   render MSAA HDR → GTAO (oklusi ambien: sudut & celah menggelap seperti nyata) → kedalaman ruang tajam
 *   (depth of field: fokus otomatis ke titik bidik kamera, latar & depan kabur seperti lensa makro)
 *   → bloom (cahaya terang memendar) → ACES + sRGB → butir film halus + aberasi kromatik tipis di tepi.
 * Plus bayangan lembut dari lampu kunci. Tanpa useFrame: R3F memanggil gl.render(scene, camera) saat advance();
 * pemanggilan itu dialihkan ke composer. Semua parameter per frame diambil dari frame Remotion (deterministik).
 */
import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect, useMemo } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { GRADE_GELAP, HITAM_GELAP, lookGelap, VIGNET_GELAP } from "../geografi/panggung/look-geo.ts";

export type FxOpts = {
  /** kekuatan bloom (0 = mati) */
  bloom?: number;
  /** kekuatan kedalaman ruang tajam (0 = mati, 1 = normal, 2 = makro dangkal) */
  dof?: number;
  /** kekuatan oklusi ambien (0 = mati) */
  ao?: number;
  /** butir film + aberasi kromatik (0 = mati) */
  grain?: number;
  /** bayangan lembut lampu kunci */
  shadows?: boolean;
  /** pewarnaan gaya film (0 = mati): bayangan biru-toska, sorotan hangat, kontras-S, hitam lebih pekat (Geografi v2) */
  grade?: number;
  /** KABUR GERAK kamera (Geografi 2026-12-17): 0 = mati, 1 = rana 180°. Butuh kamera arahan (camera.userData.prevVP) */
  blur?: number;
  /** BUKU VISUAL Geografi (pemilik 2026-12-17): pewarnaan per kategori — geser bayangan/sorotan, saturasi, kontras-S */
  tema?: { lo: [number, number, number]; hi: [number, number, number]; sat: number; kontras: number } | null;
};
/** pewarnaan bawaan (Geografi v2, disetujui pemilik) — dipakai bila tanpa tema */
const GRADE_ASLI = { lo: [-0.012, 0.01, 0.028] as [number, number, number], hi: [0.03, 0.008, -0.03] as [number, number, number], sat: 1.08, kontras: 0.38 };

/**
 * Kabur gerak dari kecepatan kamera: posisi dunia tiap piksel direkonstruksi dari sinar kamera yang memotong BIDANG peta
 * (y = 0) atau BOLA bumi (radius uR), diproyeksikan dengan matriks kamera setengah frame lalu → vektor gerak per piksel,
 * lalu 12 sampel di sepanjang vektor itu. Murah (satu pass) dan deterministik.
 */
const BlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uInvVP: { value: new THREE.Matrix4() },
    uPrevVP: { value: new THREE.Matrix4() },
    uCam: { value: new THREE.Vector3() },
    uMode: { value: 0 },
    uR: { value: 2 },
    uK: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform mat4 uInvVP; uniform mat4 uPrevVP; uniform vec3 uCam; uniform float uMode; uniform float uR; uniform float uK; varying vec2 vUv;
    void main(){
      vec4 c0 = texture2D(tDiffuse, vUv);
      if (uK <= 0.0) { gl_FragColor = c0; return; }
      vec4 b = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); b /= b.w;
      vec3 d = normalize(b.xyz - uCam);
      float t = 60.0;
      if (uMode < 0.5) { if (d.y < -0.0001) t = min(t, -uCam.y / d.y); }
      else { float bq = dot(uCam, d); float cc = dot(uCam, uCam) - uR * uR; float h = bq * bq - cc; if (h > 0.0) { float tt = -bq - sqrt(h); if (tt > 0.0) t = tt; } }
      vec3 p = uCam + d * t;
      vec4 q = uPrevVP * vec4(p, 1.0);
      vec2 pu = q.xy / q.w * 0.5 + 0.5;
      vec2 v = (vUv - pu) * uK;
      float L = length(v);
      if (L < 0.0008) { gl_FragColor = c0; return; }
      // batas kabur gerak halus (perbaikan anti-buram/kedip 2026-12-20): maks. 1,4 % lebar layar agar peta tetap tajam saat kamera cepat
      if (L > 0.014) v *= 0.014 / L;
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 12; i++) { float f = float(i) / 11.0 - 0.5; acc += texture2D(tDiffuse, vUv - v * f).rgb; }
      gl_FragColor = vec4(acc / 12.0, 1.0);
    }`,
};

const FinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSeed: { value: 0 },
    uGrain: { value: 0.03 },
    uCA: { value: 0.0022 },
    uGrade: { value: 0 },
    uLo: { value: new THREE.Vector3(...GRADE_ASLI.lo) },
    uHi: { value: new THREE.Vector3(...GRADE_ASLI.hi) },
    uSat: { value: GRADE_ASLI.sat },
    uKontras: { value: GRADE_ASLI.kontras },
    uHitam: { value: 0.012 },
    uVig: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSeed; uniform float uGrain; uniform float uCA; uniform float uGrade; uniform vec3 uLo; uniform vec3 uHi; uniform float uSat; uniform float uKontras; uniform float uHitam; uniform float uVig; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5;
      vec2 off = d * uCA * length(d) * 2.0;
      vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      if (uGrade > 0.0) {
        float l0 = dot(c, vec3(0.2126, 0.7152, 0.0722));
        vec3 g = c;
        g += mix(uLo, uHi, smoothstep(0.15, 0.75, l0));
        g = clamp(g, 0.0, 1.0);
        g = mix(g, g * g * (3.0 - 2.0 * g), uKontras);
        g = max(g - uHitam, 0.0) / (1.0 - uHitam);
        float l1 = dot(g, vec3(0.2126, 0.7152, 0.0722));
        g = mix(vec3(l1), g, uSat);
        c = mix(c, g, uGrade);
      }
      // vignette film (look A uji coba): tepi menggelap halus, mata ditarik ke tengah
      if (uVig > 0.0) {
        vec2 q = (vUv - 0.5) * vec2(0.8, 1.0);
        c *= 1.0 - uVig * smoothstep(0.18, 0.72, dot(q, q) * 2.2);
      }
      float n = h(floor(vUv * vec2(1080.0, 1920.0))) - 0.5;
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c += n * uGrain * (0.6 + 0.8 * (1.0 - lum));
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/** buang NaN/Inf & batasi nilai HDR — tanpa ini satu piksel NaN dari shader aditif disebar bloom/DOF jadi kotak hitam */
const SanitizeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 24.0), 1.0);
    }`,
};

/** objek tembus/aditif (cahaya, titik, asap, sprite) tidak boleh ikut pass kedalaman AO/DOF — kalau ikut, quad-nya
 *  dianggap permukaan padat dan menghasilkan kotak hitam / kabur yang salah */
const isNonOpaque = (o: THREE.Object3D) => {
  const any = o as THREE.Mesh & { isPoints?: boolean; isSprite?: boolean; isLine?: boolean };
  if (any.isPoints || any.isSprite || any.isLine) return true;
  if (!any.isMesh) return false;
  const mats = Array.isArray(any.material) ? any.material : [any.material];
  return mats.some((m) => m.transparent || m.blending !== THREE.NormalBlending || m.depthWrite === false);
};
const hideNonOpaqueDuring = <T extends (...a: never[]) => unknown>(scene: THREE.Scene, fn: T): T =>
  ((...args: Parameters<T>) => {
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o.visible && isNonOpaque(o)) {
        o.visible = false;
        hidden.push(o);
      }
    });
    try {
      return fn(...args);
    } finally {
      for (const o of hidden) o.visible = true;
    }
  }) as T;

const isLitMaterial = (m: THREE.Material | THREE.Material[]) => {
  const one = Array.isArray(m) ? m[0] : m;
  return (one as THREE.MeshStandardMaterial).isMeshStandardMaterial === true && !one.transparent && one.blending === THREE.NormalBlending;
};

export const PostFX: React.FC<FxOpts> = ({ bloom = 0.3, dof = 1, ao = 1, grain = 1, shadows = true, grade = 0, blur = 0, tema = null }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const frame = useCurrentFrame();

  const fx = useMemo(() => {
    const size = gl.getDrawingBufferSize(new THREE.Vector2());
    const w = Math.max(2, Math.round(size.x));
    const h = Math.max(2, Math.round(size.y));
    if (shadows) {
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(gl, rt);
    composer.setPixelRatio(1);
    composer.setSize(w, h);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new ShaderPass(SanitizeShader));
    let gtao: GTAOPass | null = null;
    if (ao > 0) {
      gtao = new GTAOPass(scene, camera, w, h);
      gtao.output = GTAOPass.OUTPUT.Default;
      gtao.blendIntensity = Math.min(1, ao);
      gtao.updateGtaoMaterial({ radius: 0.18, distanceExponent: 1.5, thickness: 1, scale: 1, samples: 16 });
      gtao.render = hideNonOpaqueDuring(scene, gtao.render.bind(gtao));
      composer.addPass(gtao);
    }
    let bokeh: BokehPass | null = null;
    if (dof > 0) {
      bokeh = new BokehPass(scene, camera, { focus: 5, aperture: 0.002, maxblur: 0.006 });
      bokeh.render = hideNonOpaqueDuring(scene, bokeh.render.bind(bokeh));
      composer.addPass(bokeh);
    }
    composer.addPass(new ShaderPass(SanitizeShader));
    const gerak = blur > 0 ? new ShaderPass(BlurShader) : null;
    if (gerak) composer.addPass(gerak);
    if (bloom > 0) composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), bloom, 0.5, 1.25));
    composer.addPass(new OutputPass());
    const finish = new ShaderPass(FinishShader);
    finish.uniforms.uGrain.value = 0.03 * grain;
    finish.uniforms.uCA.value = 0.0022 * grain;
    finish.uniforms.uGrade.value = grade;
    composer.addPass(finish);
    return { composer, bokeh, finish, rt, gtao, gerak };
  }, [gl, scene, camera, bloom, dof, ao, grain, shadows, grade, blur]);

  // per frame — DIHITUNG SAAT GAMBAR (perbaikan kedip 2026-12-19): PostFX dirender SEBELUM <Camera> di pohon React, jadi
  // membaca camera.userData (fokus, prevVP) di badan render = data frame SEBELUMNYA di tab itu → tajam/buram bolak-balik
  // antar-frame saat render paralel. Kini dipasang di gl.render, setelah semua komponen memperbarui kamera frame ini.
  const perFrameRef = React.useRef<() => void>(() => {});
  perFrameRef.current = () => {
    const focus = typeof camera.userData.focus === "number" ? (camera.userData.focus as number) : 5;
    if (fx.bokeh) {
      const u = (fx.bokeh as unknown as { uniforms: Record<string, THREE.IUniform> }).uniforms;
      u.focus.value = focus;
      u.aperture.value = (0.009 * dof) / Math.max(0.6, focus);
      u.maxblur.value = 0.007 * Math.min(1.6, dof);
    }
    fx.finish.uniforms.uSeed.value = (frame % 997) * 1.618;
    {
      const gelap = lookGelap();
      const g = gelap ? GRADE_GELAP : (tema ?? GRADE_ASLI);
      fx.finish.uniforms.uHitam.value = gelap ? HITAM_GELAP : 0.012;
      fx.finish.uniforms.uVig.value = gelap ? VIGNET_GELAP : 0;
      (fx.finish.uniforms.uLo.value as THREE.Vector3).set(...g.lo);
      (fx.finish.uniforms.uHi.value as THREE.Vector3).set(...g.hi);
      fx.finish.uniforms.uSat.value = g.sat;
      fx.finish.uniforms.uKontras.value = g.kontras;
    }
    if (fx.gerak) {
      const u = fx.gerak.uniforms;
      const prev = camera.userData.prevVP as THREE.Matrix4 | undefined;
      const bid = (camera.userData.bidang ?? { mode: 0, r: 2 }) as { mode: number; r: number };
      if (prev) {
        camera.updateMatrixWorld(true);
        (u.uInvVP.value as THREE.Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
        (u.uPrevVP.value as THREE.Matrix4).copy(prev);
        (u.uCam.value as THREE.Vector3).copy(camera.position);
        u.uMode.value = bid.mode;
        u.uR.value = bid.r;
        u.uK.value = blur;
      } else u.uK.value = 0;
    }
  };

  useLayoutEffect(() => {
    const orig = gl.render.bind(gl);
    let busy = false;
    const prepare = () => {
      if (!shadows) return;
      let key: THREE.DirectionalLight | null = null;
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const lit = isLitMaterial(m.material);
          m.castShadow = lit;
          m.receiveShadow = lit;
        }
        const l = o as THREE.DirectionalLight;
        if (l.isDirectionalLight && (!key || l.intensity > key.intensity)) key = l;
      });
      const k = key as THREE.DirectionalLight | null;
      if (k && !k.castShadow) {
        k.castShadow = true;
        k.shadow.mapSize.set(2048, 2048);
        const c = k.shadow.camera;
        c.left = c.bottom = -4;
        c.right = c.top = 4;
        c.near = 0.1;
        c.far = 40;
        c.updateProjectionMatrix();
        k.shadow.bias = -0.0004;
        k.shadow.normalBias = 0.02;
        k.shadow.radius = 4;
      }
    };
    gl.render = (s: THREE.Object3D, c: THREE.Camera) => {
      if (busy || s !== scene) {
        orig(s, c);
        return;
      }
      busy = true;
      try {
        prepare();
        perFrameRef.current();
        fx.composer.render();
      } finally {
        busy = false;
      }
    };
    return () => {
      gl.render = orig;
      fx.composer.dispose();
      fx.rt.dispose();
    };
  }, [gl, scene, fx, shadows]);
  return null;
};
