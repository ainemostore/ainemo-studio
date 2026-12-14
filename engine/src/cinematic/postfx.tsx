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
};

const FinishShader = {
  uniforms: { tDiffuse: { value: null }, uSeed: { value: 0 }, uGrain: { value: 0.03 }, uCA: { value: 0.0022 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSeed; uniform float uGrain; uniform float uCA; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5;
      vec2 off = d * uCA * length(d) * 2.0;
      vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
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

export const PostFX: React.FC<FxOpts> = ({ bloom = 0.3, dof = 1, ao = 1, grain = 1, shadows = true }) => {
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
    if (bloom > 0) composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), bloom, 0.5, 1.25));
    composer.addPass(new OutputPass());
    const finish = new ShaderPass(FinishShader);
    finish.uniforms.uGrain.value = 0.03 * grain;
    finish.uniforms.uCA.value = 0.0022 * grain;
    composer.addPass(finish);
    return { composer, bokeh, finish, rt, gtao };
  }, [gl, scene, camera, bloom, dof, ao, grain, shadows]);

  // per frame (render body, sebelum advance()): fokus lensa & butir film
  const focus = typeof camera.userData.focus === "number" ? (camera.userData.focus as number) : 5;
  if (fx.bokeh) {
    const u = (fx.bokeh as unknown as { uniforms: Record<string, THREE.IUniform> }).uniforms;
    u.focus.value = focus;
    u.aperture.value = (0.009 * dof) / Math.max(0.6, focus);
    u.maxblur.value = 0.007 * Math.min(1.6, dof);
  }
  fx.finish.uniforms.uSeed.value = (frame % 997) * 1.618;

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
