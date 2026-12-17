/**
 * Bahan visual gaya "infografik medis sinematik": noise deterministik (JS & GLSL), material hologram kaca,
 * material organ (SSS palsu, urat, bercak tar), titik-titik bercahaya, dan tekstur glow/asap.
 * Semua deterministik — tidak ada Math.random / jam; animasi lewat uniform yang diisi dari frame.
 */
import * as THREE from "three";

// ---------------------------------------------------------------- noise JS (untuk geometri, sekali saat dibuat)
const hash3 = (x: number, y: number, z: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
const smooth = (t: number) => t * t * (3 - 2 * t);
export const vnoise = (x: number, y: number, z: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const zf = smooth(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
    l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf,
  );
};
export const fbm = (x: number, y: number, z: number, oct = 4) => {
  let a = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    a += amp * vnoise(x * f, y * f, z * f);
    f *= 2.03;
    amp *= 0.5;
  }
  return a / (1 - Math.pow(0.5, oct));
};
/** bilangan semu deterministik 0..1 dari indeks + benih */
export const rnd = (i: number, seed = 0) => hash3(i * 0.731 + seed * 17.13, seed * 3.7 + i * 0.113, 0.5 + i * 0.0137);

// ---------------------------------------------------------------- GLSL
export const GLSL_NOISE = /* glsl */ `
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
float vn(vec3 p){
  vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){ float a=0., m=.5; for(int i=0;i<4;i++){ a+=m*vn(p); p*=2.03; m*=.5; } return a/.9375; }
`;

const col = (c: string) => new THREE.Color(c);

/** Kulit hologram kaca: hanya tepi (fresnel) yang bercahaya + garis pindai halus. Additive, tanpa depth write. */
export const makeHolo = (color: string, opts: { power?: number; base?: number } = {}) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: col(color) },
      uOpacity: { value: 1 },
      uPow: { value: opts.power ?? 2.4 },
      uBase: { value: opts.base ?? 0.035 },
      uTime: { value: 0 },
      // garis pindai (studio Anatomi 3D, 2026-12-17): bagian di bawah y dunia ini dibuang; bawaan mati
      uPotong: { value: -1e6 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        vec4 mv = modelViewMatrix*vec4(position,1.);
        vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz);
        vW = (modelMatrix*vec4(position,1.)).xyz;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; uniform float uPow; uniform float uBase; uniform float uTime; uniform float uPotong;
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        if (vW.y < uPotong) discard;
        float f = pow(1.-abs(dot(normalize(vN), normalize(vV))), uPow);
        float scan = .82 + .18*sin(vW.y*90. - uTime*4.);
        float a = (uBase + f*.95)*uOpacity*scan;
        gl_FragColor = vec4(uColor*(.55+f*1.5), a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

export type OrganOpts = {
  color: string;
  deep: string;
  rim: string;
  scale?: number;
  vein?: number;
  side?: THREE.Side;
  fog?: { color: string; near: number; far: number };
  /** kilap basah */
  spec?: number;
};

/**
 * Organ: warna berlapis noise (jaringan), urat gelap, sub-surface palsu di tepi, kilap basah,
 * uTar = bercak tar menghitam (0..1), uGlow = cahaya dari dalam, uDesat = layu/kelabu.
 */
export const makeOrgan = (o: OrganOpts) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: col(o.color) },
      uDeep: { value: col(o.deep) },
      uRim: { value: col(o.rim) },
      uScale: { value: o.scale ?? 3 },
      uVein: { value: o.vein ?? 0.6 },
      uSpec: { value: o.spec ?? 0.45 },
      uTar: { value: 0 },
      uGlow: { value: 0 },
      uDesat: { value: 0 },
      uOpacity: { value: 1 },
      uFog: { value: col(o.fog?.color ?? "#000000") },
      uFogNear: { value: o.fog?.near ?? 1e4 },
      uFogFar: { value: o.fog?.far ?? 2e4 },
      uPotong: { value: -1e6 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vD; varying float vWy;
      void main(){
        vec4 mv = modelViewMatrix*vec4(position,1.);
        vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vP = position; vD = -mv.z;
        vWy = (modelMatrix*vec4(position,1.)).y;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform vec3 uColor, uDeep, uRim, uFog; uniform float uScale, uVein, uSpec, uTar, uGlow, uDesat, uOpacity, uFogNear, uFogFar, uPotong;
      varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vD; varying float vWy;
      void main(){
        if (vWy < uPotong) discard;
        vec3 n = normalize(vN); vec3 v = normalize(vV);
        if (!gl_FrontFacing) n = -n;
        float t = fbm(vP*uScale);
        vec3 base = mix(uDeep, uColor, smoothstep(.25,.75,t));
        float vein = 1. - smoothstep(0., .045, abs(fbm(vP*uScale*1.6 + 3.1) - .5));
        base = mix(base, uDeep*.55, vein*uVein);
        float tn = fbm(vP*uScale*2.2 + 9.7);
        float tar = smoothstep(1.02 - uTar, 1.1 - uTar, tn) * step(.001, uTar);
        base = mix(base, vec3(.045,.04,.038), tar*.94);
        float g = dot(base, vec3(.299,.587,.114));
        base = mix(base, vec3(g)*vec3(.85,.86,.9), uDesat);
        vec3 L = normalize(vec3(.45,.7,.55));
        float diff = .32 + .68*max(dot(n,L),0.);
        float sp = pow(max(dot(reflect(-L,n), v), 0.), 28.)*uSpec*(1.-tar);
        float fr = pow(1.-max(dot(n,v),0.), 2.4);
        vec3 c = base*diff + sp + uRim*fr*.85 + uColor*uGlow;
        c = mix(c, uFog, smoothstep(uFogNear, uFogFar, vD));
        gl_FragColor = vec4(c, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    side: o.side ?? THREE.FrontSide,
  });

/** latar: bola besar dalam, gradien radial gelap + kabut warna */
export const makeBackdrop = (top: string, bottom: string, glow: string) =>
  new THREE.ShaderMaterial({
    uniforms: { uTop: { value: col(top) }, uBottom: { value: col(bottom) }, uGlow: { value: col(glow) }, uGlowDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() } },
    vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform vec3 uTop, uBottom, uGlow, uGlowDir; varying vec3 vDir;
      void main(){
        vec3 c = mix(uBottom, uTop, smoothstep(-.6,.8,vDir.y));
        float g = pow(max(dot(vDir, uGlowDir),0.), 3.);
        c += uGlow*g*.55;
        c += (fbm(vDir*4.) - .5)*.035;
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });

/** titik bercahaya lembut (bokeh, partikel nikotin, sel jauh): atribut posisi/warna/ukuran/alpha per titik */
export const makeDots = () =>
  new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 900 } },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
      varying float vA; varying vec3 vC;
      uniform float uScale;
      void main(){
        vec4 mv = modelViewMatrix*vec4(position,1.);
        gl_PointSize = aSize*uScale/max(.1,-mv.z);
        vA = aAlpha; vC = aColor;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying vec3 vC;
      void main(){
        vec2 d = gl_PointCoord-.5; float r = length(d)*2.;
        float core = smoothstep(1.,.0,r); float a = core*core*vA;
        if (a < .003) discard;
        gl_FragColor = vec4(vC, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

const texCache = new Map<string, THREE.Texture>();
/** tekstur kanvas prosedural (di-cache per kunci); `h` opsional untuk tekstur non-persegi */
export const canvasTex = (key: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number, h: number) => void, h = size) => {
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D tidak tersedia untuk tekstur");
  draw(ctx, size, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
};

/** halo bulat lembut (untuk cahaya bara, inti organ, molekul) */
export const glowTex = () =>
  canvasTex("glow", 128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.18, "rgba(255,255,255,.55)");
    g.addColorStop(0.5, "rgba(255,255,255,.12)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

/** gumpalan asap bertekstur (noise berlapis, tepi lembut) */
export const smokeTex = () =>
  canvasTex("smoke", 256, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const dx = x / s - 0.5;
        const dy = y / s - 0.5;
        const r = Math.sqrt(dx * dx + dy * dy) * 2;
        const n = fbm(x / 38, y / 38, 1.7, 5);
        const a = Math.max(0, 1 - r) ** 1.6 * Math.max(0, n * 1.6 - 0.35);
        const i = (y * s + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
        img.data[i + 3] = Math.min(255, a * 255);
      }
    ctx.putImageData(img, 0, 0);
  });

export const easeInOut = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOut = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0→1 antara detik a dan b (dengan easing) */
export const ramp = (t: number, a: number, b: number, ease: (x: number) => number = easeInOut) => ease(clamp01((t - a) / (b - a)));

/** grid pemindai: garis tipis tiap 0.25, garis tebal tiap 1, pita pindai bergerak, memudar radial */
export const makeGrid = (color: string) =>
  new THREE.ShaderMaterial({
    uniforms: { uColor: { value: col(color) }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying vec3 vP;
      float line(float x, float w){ float d = abs(fract(x - .5) - .5); return 1. - smoothstep(0., w, d); }
      void main(){
        vec2 p = vP.xy;
        float fine = max(line(p.x*4., .04), line(p.y*4., .04))*.35;
        float major = max(line(p.x, .012), line(p.y, .012));
        float dots = line(p.x, .03)*line(p.y, .03);
        float scan = exp(-pow((p.y - mod(uTime*1.4, 14.) + 7.)*1.6, 2.))*.8;
        float fade = 1. - smoothstep(2.5, 7.5, length(p*vec2(1., .7)));
        float a = (fine + major*.55 + dots*1.2 + scan*.35)*fade*.55;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
