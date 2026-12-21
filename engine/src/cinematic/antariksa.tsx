/**
 * MESIN LANGIT · templat Geografi kategori ke-7 "Antariksa & Tata Surya" (keputusan pemilik 2026-12-22, TAHAP 1).
 * Satu mesin bersama untuk semua andalan antariksa:
 *  - tekstur asli NASA (public/antariksa, NASA 3D Resources — bebas hak cipta), Bumi memakai <BumiNyata> yang sudah ada;
 *  - posisi planet dari persamaan Kepler (antariksa-data.ts) → deterministik, tanpa internet, jalan di ketiga mesin AI;
 *  - skala jujur: ukuran planet asli di `deret-planet` & `planet-dekat`; jarak orbit "padat" (akar) di `orbit-tatasurya`;
 *  - "tempel negara" (params.tempel): siluet negara ASLI dipindah ke permukaan planet lain dengan ukuran sebenarnya
 *    (proyeksi azimut berjarak sama: jarak di permukaan dipertahankan) — contoh: Rusia di atas Pluto.
 * Templat: planet-dekat · deret-planet · orbit-tatasurya · zoom-kosmik. Semua animasi dari frame (useSec).
 * Di layar hanya logo + subtitle + label nama benda/negara (pengecualian label studio Geografi).
 */
import React, { useEffect, useMemo, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { BENDA_LANGIT, cariBenda, hariJ2000, posisiOrbit, R_BUMI_KM, skalaJarak, URUTAN_PLANET, type BendaLangit, type IdBenda } from "../scene/antariksa-data.ts";
import { temaById } from "../scene/buku-visual.ts";
import { BumiNyata, hadapkan, useBumiTex } from "./bumi.tsx";
import { LabelNegara } from "./gaya-geo.tsx";
import { cariNegara, tengahNegara, type Negara } from "./geo-core.ts";
import { useGeo } from "./geo.tsx";
import { clamp01, easeInOut, glowTex, ramp, rnd } from "./look.ts";
import { perdalamWarna, warnaTetap } from "./look-geo.ts";
import { Camera, CineCanvas, Dots, useSec } from "./stage.tsx";
import { periksaLonjakanKamera, qaSekali, skalaKamera, useSutradara } from "./sutradara.tsx";
import type { CineProps } from "./templates.tsx";

// ------------------------------------------------------------------ tekstur (dimuat SEBELUM kanvas dipasang)
export type TexLangit = Record<string, THREE.Texture>;
let janji: Promise<TexLangit> | null = null;
let siap: TexLangit | null = null;
const FILE_LANGIT = ["antariksa/langit-bintang.jpg", ...Object.values(BENDA_LANGIT).map((b) => b.tex).filter((x): x is string => !!x && x !== "bumi")];
const muatLangit = () => {
  if (!janji) {
    const loader = new THREE.TextureLoader();
    janji = Promise.all(
      FILE_LANGIT.map(
        (f) =>
          new Promise<[string, THREE.Texture]>((ok, bad) =>
            loader.load(
              staticFile(f),
              (t) => {
                t.colorSpace = THREE.SRGBColorSpace;
                t.anisotropy = 8;
                t.wrapS = THREE.RepeatWrapping;
                ok([f, t]);
              },
              undefined,
              () => bad(new Error(`tekstur antariksa ${f} tidak ada (paket gaya Geografi belum lengkap)`)),
            ),
          ),
      ),
    )
      .then((xs) => (siap = Object.fromEntries(xs)))
      .catch((e) => {
        janji = null;
        throw e;
      });
  }
  return janji;
};
export const useTexLangit = () => {
  const [tex, setTex] = useState<TexLangit | null>(() => siap);
  const [h] = useState(() => (siap ? null : delayRender("memuat tekstur antariksa", { timeoutInMilliseconds: 120000 })));
  useEffect(() => {
    if (h === null) return;
    muatLangit()
      .then((t) => {
        setTex(t);
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return tex;
};

// ------------------------------------------------------------------ tempel negara ke planet (ukuran asli)
const topengCache = new Map<string, { data: Uint8ClampedArray; w: number; h: number; pusat: { lon: number; lat: number } }>();
const topengNegara = (n: Negara) => {
  const hit = topengCache.get(n.a3 + n.n);
  if (hit) return hit;
  const w = 2048;
  const h = 1024;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  for (const poly of n.g)
    for (const ring of poly)
      ring.forEach(([lon, lat], i) => {
        const x = ((lon + 180) / 360) * w;
        const y = ((90 - lat) / 180) * h;
        if (i === 0 || Math.abs(lon - ring[i - 1][0]) > 180) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
  ctx.fill("evenodd");
  const out = { data: ctx.getImageData(0, 0, w, h).data, w, h, pusat: tengahNegara(n.g) };
  topengCache.set(n.a3 + n.n, out);
  return out;
};

/**
 * tekstur lapisan (equirect, bujur 0 di tengah) berisi siluet negara yang dipindah ke benda berjari-jari `radiusKm`:
 * tiap titik planet (jarak sudut δp & arah θ dari titik tengah) ↔ titik Bumi dengan jarak permukaan yang SAMA (km) dan
 * arah sama dari pusat negara. Bagian negara yang lebih jauh dari setengah keliling planet tidak muat (terpotong jujur).
 */
const texTempel = (n: Negara, radiusKm: number, warna: string) => {
  const kunci = `${n.a3}${n.n}|${radiusKm}|${warna}`;
  const hit = tempelCache.get(kunci);
  if (hit) return hit;
  const m = topengNegara(n);
  const W = 1024;
  const H = 512;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const c = new THREE.Color(warna);
  const rad = Math.PI / 180;
  const la0 = m.pusat.lat * rad;
  const lo0 = m.pusat.lon * rad;
  const k = radiusKm / R_BUMI_KM;
  let jml = 0;
  for (let y = 0; y < H; y++) {
    const phi = (90 - ((y + 0.5) / H) * 180) * rad;
    for (let x = 0; x < W; x++) {
      const lam = (((x + 0.5) / W) * 360 - 180) * rad;
      // jarak sudut & arah dari titik tengah (0,0) planet
      const cosd = Math.cos(phi) * Math.cos(lam);
      const dp = Math.acos(Math.max(-1, Math.min(1, cosd)));
      const th = Math.atan2(Math.cos(phi) * Math.sin(lam), Math.sin(phi));
      const de = dp * k; // sudut di Bumi dengan jarak permukaan sama
      if (de > Math.PI) continue;
      const la = Math.asin(Math.sin(la0) * Math.cos(de) + Math.cos(la0) * Math.sin(de) * Math.cos(th));
      const lo = lo0 + Math.atan2(Math.sin(th) * Math.sin(de) * Math.cos(la0), Math.cos(de) - Math.sin(la0) * Math.sin(la));
      let lon = lo / rad;
      lon = ((((lon + 180) % 360) + 360) % 360) - 180;
      const mx = Math.min(m.w - 1, Math.floor(((lon + 180) / 360) * m.w));
      const my = Math.min(m.h - 1, Math.floor(((90 - la / rad) / 180) * m.h));
      if (m.data[(my * m.w + mx) * 4] > 127) {
        const i = (y * W + x) * 4;
        img.data[i] = c.r * 255;
        img.data[i + 1] = c.g * 255;
        img.data[i + 2] = c.b * 255;
        img.data[i + 3] = 225;
        jml++;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  const out = { tex: t, jml };
  tempelCache.set(kunci, out);
  return out;
};
const tempelCache = new Map<string, { tex: THREE.CanvasTexture; jml: number }>();

// ------------------------------------------------------------------ komponen benda
const ROT_TEX = -Math.PI / 2; // bujur 0 tekstur menghadap +z (kamera)

const cincinGeo = (r: number) => {
  const g = new THREE.RingGeometry(r * 1.24, r * 2.27, 160, 1);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const d = Math.hypot(p.getX(i), p.getY(i));
    uv.setXY(i, (d - r * 1.24) / (r * 1.03), 0.5);
  }
  return g;
};
let texCincin: THREE.CanvasTexture | null = null;
const cincinTex = () => {
  if (texCincin) return texCincin;
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 4;
  const ctx = cv.getContext("2d")!;
  for (let x = 0; x < 1024; x++) {
    const u = x / 1024;
    // pita C (redup) · B (terang) · celah Cassini · A · celah Encke
    let a = u < 0.2 ? 0.18 + 0.1 * rnd(x, 3) : u < 0.52 ? 0.75 + 0.2 * rnd(x, 4) : u < 0.57 ? 0.06 : u < 0.93 ? 0.55 + 0.18 * rnd(x, 5) : 0.25;
    if (u > 0.86 && u < 0.875) a = 0.08;
    const col = `rgba(${Math.round(220 + 25 * rnd(x, 6))},${Math.round(200 + 20 * rnd(x, 7))},${Math.round(165 + 20 * rnd(x, 8))},${a})`;
    ctx.fillStyle = col;
    ctx.fillRect(x, 0, 1, 4);
  }
  texCincin = new THREE.CanvasTexture(cv);
  texCincin.colorSpace = THREE.SRGBColorSpace;
  return texCincin;
};

const VERT_SURYA = `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix*normal); vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const FRAG_SURYA = `
  uniform float uT; varying vec3 vN; varying vec3 vP;
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
  float n3(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
  void main(){
    vec3 p = normalize(vP)*6.0;
    float g = n3(p*2.2 + uT*0.15)*0.55 + n3(p*5.0 - uT*0.22)*0.3 + n3(p*11.0 + uT*0.4)*0.15;
    float limb = pow(max(dot(vN, vec3(0.0,0.0,1.0)), 0.0), 0.45);
    vec3 c = mix(vec3(1.0,0.38,0.05), vec3(1.0,0.86,0.45), g);
    c *= 0.55 + 0.75*limb;
    gl_FragColor = vec4(c*1.6, 1.0);
  }`;

export const Matahari: React.FC<{ r: number; pos?: [number, number, number]; cahaya?: number }> = ({ r, pos = [0, 0, 0], cahaya = 1 }) => {
  const t = useSec();
  const mats = useMemo(
    () => ({
      bola: new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: VERT_SURYA, fragmentShader: FRAG_SURYA, toneMapped: false }),
      glow: new THREE.SpriteMaterial({ map: glowTex(), color: "#ffb347", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }),
      glow2: new THREE.SpriteMaterial({ map: glowTex(), color: "#ff7a1a", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }),
    }),
    [],
  );
  mats.bola.uniforms.uT.value = t;
  mats.glow.opacity = 0.85 * cahaya;
  mats.glow2.opacity = 0.45 * cahaya;
  return (
    <group position={pos}>
      <mesh material={mats.bola}>
        <sphereGeometry args={[r, 96, 64]} />
      </mesh>
      <sprite material={mats.glow} scale={[r * 4.2, r * 4.2, 1]} renderOrder={6} />
      <sprite material={mats.glow2} scale={[r * 9, r * 9, 1]} renderOrder={5} />
    </group>
  );
};

/** satu benda langit bertekstur (Bumi = <BumiNyata>, Matahari = shader). `tempel` = tekstur siluet negara. */
export const BendaBola: React.FC<{
  b: BendaLangit;
  r: number;
  pos?: [number, number, number];
  putar?: number;
  tex: TexLangit;
  sun: THREE.Vector3;
  tempel?: THREE.Texture | null;
  tempelK?: number;
  fokusBumi?: { lon: number; lat: number };
}> = ({ b, r, pos = [0, 0, 0], putar = 0, tex, sun, tempel = null, tempelK = 1, fokusBumi = { lon: 95, lat: 45 } }) => {
  const bumiTex = useBumiTex();
  const mat = useMemo(() => (b.tex && b.tex !== "bumi" ? new THREE.MeshStandardMaterial({ map: tex[b.tex], roughness: 1, metalness: 0 }) : null), [b, tex]);
  const matTempel = useMemo(() => (tempel ? new THREE.MeshBasicMaterial({ map: tempel, transparent: true, depthWrite: false, toneMapped: false }) : null), [tempel]);
  const matCincin = useMemo(() => (b.cincin ? new THREE.MeshStandardMaterial({ map: cincinTex(), transparent: true, side: THREE.DoubleSide, roughness: 1, depthWrite: false }) : null), [b]);
  const geoCincin = useMemo(() => (b.cincin ? cincinGeo(r) : null), [b, r]);
  if (matTempel) matTempel.opacity = 0.78 * tempelK;
  if (b.id === "matahari") return <Matahari r={r} pos={pos} />;
  const miring = ((b.sumbu ?? 0) > 90 ? 180 - (b.sumbu ?? 0) : b.sumbu ?? 0) * (Math.PI / 180) * 0.35;
  if (b.id === "bumi") {
    if (!bumiTex) return null;
    return (
      <group position={pos}>
        <BumiNyata tex={bumiTex} fokus={fokusBumi} rot={hadapkan(fokusBumi.lon, fokusBumi.lat, putar * 0.6, 0)} sun={sun} radius={r} malam={0.5}>
          {null}
        </BumiNyata>
        {matTempel ? (
          <mesh material={matTempel} rotation={[0, ROT_TEX, 0]} renderOrder={6}>
            <sphereGeometry args={[r * 1.006, 128, 96]} />
          </mesh>
        ) : null}
      </group>
    );
  }
  return (
    <group position={pos} rotation={[0, 0, miring]}>
      <group rotation={[0, ROT_TEX + putar, 0]}>
        <mesh material={mat!}>
          <sphereGeometry args={[r, 128, 96]} />
        </mesh>
        {matTempel ? (
          <mesh material={matTempel} renderOrder={6}>
            <sphereGeometry args={[r * 1.006, 128, 96]} />
          </mesh>
        ) : null}
      </group>
      {geoCincin && matCincin ? <mesh geometry={geoCincin} material={matCincin} rotation={[-Math.PI / 2 + 0.42, 0, 0]} renderOrder={7} /> : null}
    </group>
  );
};

// ------------------------------------------------------------------ panggung antariksa
const LangitBintang: React.FC<{ tex: TexLangit; putar?: number; terang?: number }> = ({ tex, putar = 0, terang = 1 }) => {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex["antariksa/langit-bintang.jpg"], side: THREE.BackSide, depthWrite: false, transparent: true }), [tex]);
  mat.opacity = terang;
  mat.color.setScalar(1.25);
  return (
    <mesh material={mat} rotation={[0.45, putar, 0.2]} renderOrder={-10}>
      <sphereGeometry args={[150, 64, 48]} />
    </mesh>
  );
};

type Pose = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number; up?: THREE.Vector3 };
/**
 * PENGAWAS KAMERA MESIN LANGIT (Gelombang 0A, 2026-12-22): lintasan kamera diperiksa 1× per adegan pada 30 fps. Bila yang
 * bergerak bolanya (gerhana, siang–malam, ISS, terbang di planet), `putarPada` mengubahnya menjadi gerak kamera setara
 * (kamera relatif terhadap permukaan bola) sehingga sentakan putaran bola juga tertangkap. `arahan`/`putarPada` WAJIB fungsi
 * murni dari `t` (tidak memakai nilai frame saat ini).
 */
export const useJagaKamera = (arahan: (t: number) => Pose, dur: number, putarPada?: ((t: number) => THREE.Quaternion) | null) => {
  const { id = "?" } = useSutradara();
  useMemo(() => {
    const setara = (tt: number) => {
      const p = arahan(tt);
      if (!putarPada) return p;
      const q = putarPada(tt).clone().invert();
      return { ...p, pos: p.pos.clone().applyQuaternion(q), look: p.look.clone().applyQuaternion(q) };
    };
    const err = periksaLonjakanKamera(setara, dur, 30, skalaKamera(arahan, dur));
    if (err) qaSekali(`cam-patah:${id}`, `adegan "${id}": ${err}`);
  }, [id, dur]); // eslint-disable-line react-hooks/exhaustive-deps
};
export const PanggungLangit: React.FC<{ tex: TexLangit; arahan: (t: number) => Pose; dur: number; children: React.ReactNode; terangLangit?: number; sun?: THREE.Vector3; putarPada?: (t: number) => THREE.Quaternion }> = ({ tex, arahan, dur, children, terangLangit = 1, sun, putarPada }) => {
  const t = useSec();
  useJagaKamera(arahan, dur, putarPada);
  const { rencana, renderAman } = useSutradara();
  const tema = temaById(rencana?.tema);
  // citra Bumi dimuat SEBELUM kanvas dipasang (kanvas tidak menggambar ulang setelah tekstur async selesai)
  const bumiTex = useBumiTex();
  const arah = sun ?? new THREE.Vector3(-0.62, 0.32, 0.72).normalize();
  const fx = renderAman ? { dof: 0, bloom: 0.45, ao: 0, grain: 0, grade: 1, blur: 0, tema: tema?.grade ?? null } : { dof: 0, bloom: 0.62, ao: 0, grain: 0, grade: 1, blur: 0.1, tema: tema?.grade ?? null };
  if (!bumiTex) return null;
  return (
    <CineCanvas bg="#000000" exposure={1.0} env={0.05} fx={fx}>
      <Camera shots={[[{ t: 0, pos: [0, 0, 10], look: [0, 0, 0], fov: 34 }]]} shake={renderAman ? 0.03 : 0.07} halus dur={dur} arahan={arahan} />
      <ambientLight intensity={0.05} />
      <directionalLight position={arah.clone().multiplyScalar(20).toArray()} intensity={3.2} color="#fff4e6" />
      <LangitBintang tex={tex} putar={t * 0.004} terang={terangLangit} />
      {children}
    </CineCanvas>
  );
};

// ------------------------------------------------------------------ util params
const daftarBenda = (v: unknown): BendaLangit[] => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []).map(cariBenda).filter((x): x is BendaLangit => !!x);
const mapTempel = (v: unknown): Record<string, string> => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: Record<string, string> = {};
  for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
    const b = cariBenda(k);
    if (b && typeof n === "string") out[b.id] = n;
  }
  return out;
};
const useNegara = (perlu: boolean) => {
  const d = useGeo("negara-50m");
  return perlu ? ((d?.[0] as Negara[] | undefined) ?? null) : [];
};
const pakaiTempel = (negara: Negara[] | null, b: BendaLangit, nama: string | undefined) => {
  if (!nama || !negara) return null;
  const n = cariNegara(negara, nama);
  if (!n) throw new Error(`tempel: negara "${nama}" tidak ditemukan di data peta`);
  const warna = perdalamWarna(warnaTetap(n.a3));
  return { ...texTempel(n, b.radiusKm, warna), pusat: tengahNegara(n.g), nama: (n as Negara & { id?: string }).id || n.n, a3: n.a3, warna };
};
const ASPEK = 1080 / 1920;
const TAN = Math.tan((34 / 2) * (Math.PI / 180));

// ================================================================== 1. planet-dekat
/** satu benda besar memenuhi layar, berputar pelan (params: benda, tempel {Pluto:"Rusia"}, label) */
export const PlanetDekat: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const b = daftarBenda(params.benda)[0] ?? BENDA_LANGIT.bulan;
  const tempelNama = mapTempel(params.tempel)[b.id];
  const negara = useNegara(!!tempelNama);
  const tp = useMemo(() => (negara ? pakaiTempel(negara, b, tempelNama) : null), [negara, b, tempelNama]);
  const r = 1;
  const lebar = b.cincin ? 2.35 : b.id === "matahari" ? 1.25 : 1.05;
  const d0 = (r * lebar) / (TAN * ASPEK);
  const arahan = useMemo(
    () => (tt: number) => {
      const u = easeInOut(clamp01(tt / Math.max(0.5, dur)));
      const d = d0 * (1.12 - 0.12 * u);
      const az = -0.12 + 0.24 * u;
      const el = 0.1 + 0.06 * Math.sin(u * Math.PI);
      return { pos: new THREE.Vector3(d * Math.sin(az) * Math.cos(el), d * Math.sin(el), d * Math.cos(az) * Math.cos(el)), look: new THREE.Vector3(0, b.cincin ? 0 : -0.04, 0), fov: 34, roll: 0 };
    },
    [dur, d0, b],
  );
  if (!tex || (tempelNama && !tp)) return null;
  const kLabel = params.label === false ? 0 : ramp(t, 0.5, 1.1);
  return (
    <PanggungLangit tex={tex} arahan={arahan} dur={dur}>
      <BendaBola b={b} r={r} tex={tex} sun={new THREE.Vector3(-0.62, 0.32, 0.72).normalize()} putar={b.id === "bumi" && tp ? 0 : t * (Number(params.putar ?? 4) * (Math.PI / 180))} fokusBumi={tp?.pusat} tempel={tp?.tex ?? null} tempelK={ramp(t, 0.4, 1.4)} />
      {tp ? <LabelNegara at={[0, 0.1, r * 1.02]} nama={tp.nama} warna={tp.warna} a3={tp.a3} k={ramp(t, 1.0, 1.6)} tinggiPx={44} /> : null}
      {/* nama benda di ATAS bola (bawah layar milik subtitle) */}
      <LabelNegara at={[0, r * (b.cincin ? 0.75 : 1.08), 0]} nama={b.nama} warna={b.warna} k={kLabel} tinggiPx={48} jangkar={[0.5, 0]} />
    </PanggungLangit>
  );
};

// ================================================================== 2. deret-planet (ukuran asli berdampingan)
export const DeretPlanet: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const bs = daftarBenda(params.benda).slice(0, 5);
  const tm = mapTempel(params.tempel);
  const negara = useNegara(Object.keys(tm).length > 0);
  const tps = useMemo(() => (negara ? bs.map((b) => pakaiTempel(negara, b, tm[b.id])) : null), [negara, bs.map((b) => b.id).join(","), JSON.stringify(tm)]); // eslint-disable-line react-hooks/exhaustive-deps
  // tata letak vertikal (layar 9:16): ukuran ASLI berbanding lurus jari-jari km
  const D = 10;
  const tinggiV = 2 * D * TAN;
  const lebarV = tinggiV * ASPEK;
  const maxR = Math.max(1, ...bs.map((b) => b.radiusKm));
  const totR = bs.reduce((m, b) => m + b.radiusKm, 0) || 1;
  const celah = 0.18;
  const k = Math.min((lebarV * 0.42) / maxR, (tinggiV * 0.66 - celah * (bs.length - 1)) / (2 * totR));
  const rs = bs.map((b) => Math.max(0.012, b.radiusKm * k));
  const total = rs.reduce((m, r) => m + 2 * r, 0) + celah * (bs.length - 1);
  // kolom digeser ke atas: sepertiga bawah layar dipakai subtitle
  let y = total / 2 + tinggiV * 0.07;
  const ys = rs.map((r) => {
    const c = y - r;
    y -= 2 * r + celah;
    return c;
  });
  const geserX = -lebarV * 0.1;
  const arahan = useMemo(
    () => (tt: number) => {
      const u = easeInOut(clamp01(tt / Math.max(0.5, dur)));
      const d = D * (1.06 - 0.06 * u);
      return { pos: new THREE.Vector3(geserX + 0.25 * (u - 0.5), 0.15 * (u - 0.5), d), look: new THREE.Vector3(geserX, 0, 0), fov: 34, roll: 0 };
    },
    [dur, geserX],
  );
  if (!tex || (Object.keys(tm).length && !tps)) return null;
  const sun = new THREE.Vector3(-0.55, 0.25, 0.8).normalize();
  return (
    <PanggungLangit tex={tex} arahan={arahan} dur={dur} sun={sun}>
      {bs.map((b, i) => {
        const muncul = ramp(t, 0.15 + i * 0.35, 0.75 + i * 0.35);
        const tp = tps?.[i] ?? null;
        return (
          <group key={b.id + i}>
            <group scale={0.6 + 0.4 * muncul}>
              <BendaBola b={b} r={rs[i]} pos={[geserX, ys[i], 0]} tex={tex} sun={sun} putar={b.id === "bumi" ? 0 : t * 0.05} fokusBumi={tp?.pusat} tempel={tp?.tex ?? null} tempelK={ramp(t, 0.9 + i * 0.35, 1.6 + i * 0.35)} />
            </group>
            {/* benda besar: label di bawah bola (tetap di dalam layar); benda kecil: label di kanannya */}
            {rs[i] > lebarV * 0.2 ? (
              <LabelNegara at={[geserX, ys[i] - rs[i] * 0.55, rs[i] * 1.02]} nama={b.nama} warna={b.warna} k={muncul} tinggiPx={40} jangkar={[0.5, 0.5]} />
            ) : (
              <LabelNegara at={[geserX + rs[i] + 0.12, ys[i], 0]} nama={b.nama} warna={b.warna} k={muncul} tinggiPx={40} jangkar={[0, 0.5]} />
            )}
            {tp ? (
              <LabelNegara
                at={rs[i] > lebarV * 0.2 ? [geserX, ys[i] + rs[i] * 0.15, rs[i] * 1.02] : [geserX + rs[i] + 0.12, ys[i] - 0.28, 0]}
                nama={tp.nama}
                warna={tp.warna}
                a3={tp.a3}
                k={ramp(t, 1.2 + i * 0.35, 1.8 + i * 0.35)}
                tinggiPx={34}
                jangkar={rs[i] > lebarV * 0.2 ? [0.5, 0.5] : [0, 0.5]}
              />
            ) : null}
          </group>
        );
      })}
    </PanggungLangit>
  );
};

// ================================================================== 3. orbit-tatasurya
export const orbitGeo = (b: BendaLangit, skala: (au: number) => number) => {
  const pts: THREE.Vector3[] = [];
  const o = b.orbit!;
  for (let i = 0; i <= 256; i++) {
    const E = (i / 256) * Math.PI * 2;
    const nu = 2 * Math.atan2(Math.sqrt(1 + o.e) * Math.sin(E / 2), Math.sqrt(1 - o.e) * Math.cos(E / 2));
    const r = o.a * (1 - o.e * Math.cos(E));
    const L = nu + (o.peri * Math.PI) / 180;
    const s = skala(r);
    pts.push(new THREE.Vector3(s * Math.cos(L), 0, -s * Math.sin(L)));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
};

export const OrbitTataSurya: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const sampai = cariBenda(params.sampai)?.id ?? "neptunus";
  const iAkhir = Math.max(2, URUTAN_PLANET.indexOf(sampai as IdBenda));
  const planet = URUTAN_PLANET.slice(0, iAkhir + 1).map((i) => BENDA_LANGIT[i]);
  const sorot = new Set(daftarBenda(params.sorot).map((b) => b.id));
  const mode = params.jarak === "asli" ? "asli" : "padat";
  const auJauh = planet[planet.length - 1].orbit!.a * 1.05;
  const RMAX = 3.0;
  const skala = (au: number) => RMAX * skalaJarak(au, mode, auJauh);
  const hari0 = hariJ2000(params.tanggal);
  const hpd = Number(params.hariPerDetik ?? 25);
  const geos = useMemo(() => planet.map((b) => orbitGeo(b, skala)), [sampai, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const mats = useMemo(() => planet.map((b) => new THREE.LineBasicMaterial({ color: b.warna, transparent: true, opacity: 0.3, toneMapped: false })), [sampai]); // eslint-disable-line react-hooks/exhaustive-deps
  const arahan = useMemo(
    () => (tt: number) => {
      const u = easeInOut(clamp01(tt / Math.max(0.5, dur)));
      const d = (RMAX * 1.12) / (TAN * ASPEK) * (1.08 - 0.1 * u);
      const el = 0.95 - 0.12 * u;
      const az = 0.25 * u - 0.1;
      return { pos: new THREE.Vector3(d * Math.sin(az) * Math.cos(el), d * Math.sin(el), d * Math.cos(az) * Math.cos(el)), look: new THREE.Vector3(0, 0, 0), fov: 34, roll: 0 };
    },
    [dur],
  );
  if (!tex) return null;
  const hari = hari0 + t * hpd;
  return (
    <PanggungLangit tex={tex} arahan={arahan} dur={dur} terangLangit={0.8}>
      <pointLight position={[0, 0, 0]} intensity={4.5} decay={0} distance={0} color="#fff1dd" />
      <Matahari r={0.2} />
      <LabelNegara at={[0, -0.32, 0]} nama="Matahari" warna={BENDA_LANGIT.matahari.warna} k={sorot.has("matahari") ? ramp(t, 0.4, 1) : 0} tinggiPx={36} jangkar={[0.5, 1]} />
      {planet.map((b, i) => {
        const p = posisiOrbit(b, hari);
        const s = skala(p.r);
        const pos: [number, number, number] = [s * Math.cos(p.bujur), 0, -s * Math.sin(p.bujur)];
        const disorot = sorot.size === 0 || sorot.has(b.id);
        mats[i].opacity = (disorot ? 0.55 : 0.18) * ramp(t, 0.1 + i * 0.06, 0.7 + i * 0.06);
        const rv = 0.045 + 0.028 * Math.log10(b.radiusKm / 1000 + 1) * 2.2;
        return (
          <group key={b.id}>
            <primitive object={new THREE.Line(geos[i], mats[i])} />
            <BendaBola b={b} r={rv} pos={pos} tex={tex} sun={new THREE.Vector3(-pos[0], 0.2, -pos[2]).normalize()} putar={t * 0.3} fokusBumi={{ lon: 110, lat: 0 }} />
            {sorot.has(b.id) ? <LabelNegara at={[pos[0], rv + 0.06, pos[2]]} nama={b.nama} warna={b.warna} k={ramp(t, 0.6 + i * 0.08, 1.2 + i * 0.08)} tinggiPx={34} jangkar={[0.5, 0]} /> : null}
          </group>
        );
      })}
    </PanggungLangit>
  );
};

// ================================================================== 4. zoom-kosmik (Bumi → Bulan → Tata Surya → Bima Sakti)
const GalaksiTitik: React.FC<{ skala: number; pusat: THREE.Vector3; alpha: number }> = ({ skala, pusat, alpha }) => (
  <Dots
    count={9000}
    color="#cfe0ff"
    order={4}
    fn={(i) => {
      const lengan = i % 2;
      const inti = i < 1600;
      const rr = inti ? 0.35 * Math.pow(rnd(i, 11), 1.6) : 0.25 + 2.75 * Math.pow(rnd(i, 12), 0.9);
      const th = inti ? rnd(i, 13) * Math.PI * 2 : Math.log(rr / 0.25) * 2.2 + lengan * Math.PI + (rnd(i, 14) - 0.5) * (0.55 + 0.25 * rr);
      const tebal = (rnd(i, 15) - 0.5) * (inti ? 0.22 : 0.06);
      const x = rr * Math.cos(th) * skala + pusat.x;
      const z = rr * Math.sin(th) * skala + pusat.z;
      const kuning = inti || rnd(i, 16) < 0.2;
      return {
        p: [x, tebal * skala + pusat.y, z],
        size: (inti ? 0.16 : 0.1) * (0.6 + 1.6 * rnd(i, 17) ** 3) * Math.min(1.6, 0.5 + skala * 0.4),
        alpha: alpha * (inti ? 0.85 : 0.45 + 0.4 * rnd(i, 18)) * Math.min(1, 1.2 / Math.max(0.3, skala)),
        color: new THREE.Color(kuning ? "#ffe2b0" : rnd(i, 19) < 0.5 ? "#a8c8ff" : "#ffffff"),
      };
    }}
  />
);

export const ZoomKosmik: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const keGalaksi = String(params.sampai ?? "galaksi").toLowerCase() !== "tatasurya";
  const zAkhir = keGalaksi ? 4.25 : 2.75;
  const u = easeInOut(clamp01((t - 0.3) / Math.max(0.6, dur - 0.9)));
  const z = zAkhir * u; // log10 perbesaran keluar
  const RBUMI = 1.15;
  const orbitZoom = useMemo(() => URUTAN_PLANET.slice(0, 8).map((id) => orbitGeo(BENDA_LANGIT[id], (au) => 3.0 * skalaJarak(au, "padat", 31.6))), []);
  const matOrbitZoom = useMemo(() => URUTAN_PLANET.slice(0, 8).map((id) => new THREE.LineBasicMaterial({ color: BENDA_LANGIT[id].warna, transparent: true, opacity: 0.3, toneMapped: false })), []);
  const arahan = useMemo(
    () => (tt: number) => {
      const uu = easeInOut(clamp01((tt - 0.3) / Math.max(0.6, dur - 0.9)));
      const el = 0.12 + 0.85 * uu;
      const d = 10;
      return { pos: new THREE.Vector3(0, d * Math.sin(el), d * Math.cos(el)), look: new THREE.Vector3(0, 0, 0), fov: 34, roll: 0 };
    },
    [dur],
  );
  if (!tex) return null;
  // lapis 1: Bumi + Bulan (jarak Bulan asli = 60,3 jari-jari Bumi)
  const s1 = Math.pow(10, -z);
  const bulanD = 60.3 * RBUMI * s1;
  const sudutBulan = 0.6 + t * 0.03;
  // lapis 2: tata surya (jarak padat), Bumi di titik asal saat serah-terima lalu Matahari bergeser ke tengah
  const s2 = Math.pow(10, 2.4 - z);
  const hari = hariJ2000(params.tanggal);
  const pB = posisiOrbit(BENDA_LANGIT.bumi, hari);
  const RMAX = 3.0;
  const sk = (au: number) => RMAX * skalaJarak(au, "padat", 31.6);
  const bumi2 = new THREE.Vector3(sk(pB.r) * Math.cos(pB.bujur), 0, -sk(pB.r) * Math.sin(pB.bujur));
  const geser2 = clamp01((z - 2.15) / 0.5);
  const off2 = bumi2.clone().multiplyScalar(-s2 * (1 - easeInOut(geser2)));
  const a1 = 1 - clamp01((z - 2.05) / 0.25);
  // tata surya baru tampil setelah Bumi–Bulan mengecil (Matahari tidak boleh muncul raksasa di samping Bumi)
  const a2 = clamp01((z - 2.15) / 0.3) * (1 - clamp01((z - 3.35) / 0.4));
  // lapis 3: Bima Sakti, Matahari ±26.000 tahun cahaya dari pusat (≈ 0,55 jari-jari cakram)
  const s3 = Math.pow(10, 4.0 - z);
  const matahari3 = new THREE.Vector3(1.65, 0, 0);
  const geser3 = clamp01((z - 3.2) / 0.8);
  const off3 = matahari3.clone().multiplyScalar(-s3 * (1 - easeInOut(geser3)));
  const a3 = keGalaksi ? clamp01((z - 3.0) / 0.5) : 0;
  const sun = new THREE.Vector3(-0.7, 0.25, 0.65).normalize();
  for (const m of matOrbitZoom) m.opacity = 0.32 * a2;
  return (
    <PanggungLangit tex={tex} arahan={arahan} dur={dur}>
      {a1 > 0.01 ? (
        <group scale={s1}>
          <BendaBola b={BENDA_LANGIT.bumi} r={RBUMI} tex={tex} sun={sun} putar={t * 0.05} fokusBumi={{ lon: 110, lat: 5 }} />
          <BendaBola b={BENDA_LANGIT.bulan} r={RBUMI * 0.273} pos={[60.3 * RBUMI * Math.cos(sudutBulan), 0, -60.3 * RBUMI * Math.sin(sudutBulan)]} tex={tex} sun={sun} />
        </group>
      ) : null}
      {/* titik penanda saat Bumi & Bulan sudah lebih kecil dari satu piksel */}
      {a1 > 0.01 && RBUMI * s1 < 0.035 ? (
        <>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.028, 16, 12]} />
            <meshBasicMaterial color="#7fb2ff" toneMapped={false} transparent opacity={a1} />
          </mesh>
          {bulanD < 4 ? (
            <mesh position={[bulanD * Math.cos(sudutBulan), 0, -bulanD * Math.sin(sudutBulan)]}>
              <sphereGeometry args={[0.018, 12, 10]} />
              <meshBasicMaterial color="#e6e6e6" toneMapped={false} transparent opacity={a1} />
            </mesh>
          ) : null}
        </>
      ) : null}
      {a1 > 0.01 ? <LabelNegara at={[0, -RBUMI * s1 - 0.05, 0]} nama="Bumi" warna={BENDA_LANGIT.bumi.warna} k={a1 * ramp(t, 0.4, 1)} tinggiPx={40} jangkar={[0.5, 1]} /> : null}
      {a1 > 0.01 && bulanD < 4 ? <LabelNegara at={[bulanD * Math.cos(sudutBulan), -0.12, -bulanD * Math.sin(sudutBulan)]} nama="Bulan" warna={BENDA_LANGIT.bulan.warna} k={a1 * clamp01((4 - bulanD) / 1.5)} tinggiPx={34} jangkar={[0.5, 1]} /> : null}
      {a2 > 0.01 ? (
        <group position={off2}>
          <pointLight position={[0, 0, 0]} intensity={4 * a2} decay={0} distance={0} />
          <Matahari r={0.2 * s2} cahaya={a2} />
          {orbitZoom.map((g, i) => (
            <primitive key={i} object={new THREE.Line(g, matOrbitZoom[i])} scale={s2} />
          ))}
          {URUTAN_PLANET.slice(0, 8).map((id) => {
            const b = BENDA_LANGIT[id];
            const p = posisiOrbit(b, hari);
            const s = sk(p.r) * s2;
            const rv = Math.max(0.03, (0.04 + 0.02 * Math.log10(b.radiusKm / 1000 + 1) * 2.2) * Math.min(1, s2));
            return <BendaBola key={id} b={b} r={rv} pos={[s * Math.cos(p.bujur), 0, -s * Math.sin(p.bujur)]} tex={tex} sun={new THREE.Vector3(-Math.cos(p.bujur), 0.2, Math.sin(p.bujur)).normalize()} fokusBumi={{ lon: 110, lat: 0 }} />;
          })}
        </group>
      ) : null}
      {a2 > 0.2 ? <LabelNegara at={[off2.x, -0.25 * Math.min(1, s2), off2.z]} nama="Matahari" warna={BENDA_LANGIT.matahari.warna} k={clamp01((a2 - 0.2) / 0.5) * clamp01((z - 2.2) / 0.3)} tinggiPx={36} jangkar={[0.5, 1]} /> : null}
      {a3 > 0.01 ? <GalaksiTitik skala={s3} pusat={off3} alpha={a3} /> : null}
      {a3 > 0.3 ? <LabelNegara at={[off3.x + matahari3.x * s3, 0.05, off3.z]} nama="Matahari di sini" warna={BENDA_LANGIT.matahari.warna} k={clamp01((a3 - 0.3) / 0.4)} tinggiPx={32} jangkar={[0.5, 0]} /> : null}
      {a3 > 0.5 ? <LabelNegara at={[off3.x, -0.2, off3.z + 1.6 * s3]} nama="Bima Sakti" warna="#cfe0ff" k={clamp01((z - 3.8) / 0.3)} tinggiPx={40} jangkar={[0.5, 1]} /> : null}
    </PanggungLangit>
  );
};
