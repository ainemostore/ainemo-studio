/**
 * STUDIO 3D EXPLAINER DOCUMENTARY (studio ke-5, keputusan pemilik 2026-12-18) — komponen "adegan tanpa footage" (ide 2),
 * foto hidup 3D (ide 3), dan unsur meja investigasi. Semua animasi diturunkan dari frame (tanpa Math.random/useFrame).
 *  - <Meja>         latar meja investigasi (terang abu / gelap untuk kriminal-misteri) + tekstur
 *  - <GrafikPena>   angka → grafik batang yang "digambar pena" di kertas, nilai tulisan tangan, lingkaran tinta merah
 *  - <LiniMasa>     tanggal → papan bukti: kartu bertanggal dipaku, benang merah ditarik dari satu kartu ke kartu berikutnya
 *  - <PetaPolaroid> tempat → peta kertas tua di polaroid, wilayah disorot spidol merah + catatan tangan
 *  - <FotoHidup>    foto diam + peta kedalaman → bidang 3D bergeser (parallax) seperti adegan film
 */
import { loadFont as loadCaveat } from "@remotion/google-fonts/Caveat";
import { loadFont as loadElite } from "@remotion/google-fonts/SpecialElite";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, Easing, interpolate, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { useGeo, type Negara } from "../cinematic/geo.tsx";
import { SANS } from "../kolase/komponen.tsx";

export const { fontFamily: TANGAN } = loadCaveat("normal", { weights: ["400", "700"], subsets: ["latin"] });
export const { fontFamily: KETIK } = loadElite("normal", { weights: ["400"], subsets: ["latin"] });

const W = 1080;
const H = 1920;
const TINTA = "#1d2433";
const MERAH = "#d1302a";
const jalan = (f: number, a: number, b: number, ease = Easing.out(Easing.cubic)) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

/** garis "tangan": titik-titik diberi goyangan kecil tetap (seed) */
const garisTangan = (pts: [number, number][], seed: string, goyang = 2.2) =>
  pts.map(([x, y], i) => `${i ? "L" : "M"}${(x + (random(`${seed}${i}x`) - 0.5) * goyang).toFixed(1)},${(y + (random(`${seed}${i}y`) - 0.5) * goyang).toFixed(1)}`).join(" ");
/** lingkaran tinta: elips sedikit tidak menutup, dimulai miring */
const lingkaranTinta = (cx: number, cy: number, rx: number, ry: number, seed: string) => {
  const p: [number, number][] = [];
  for (let i = 0; i <= 46; i++) {
    const a = -2.4 + (i / 40) * Math.PI * 2;
    const k = 1 + (random(`${seed}${i}`) - 0.5) * 0.05 + (i / 46) * 0.08;
    p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return garisTangan(p, seed, 1.5);
};

// ------------------------------------------------------------------ latar meja investigasi
export const Meja: React.FC<{ gelap?: boolean }> = ({ gelap }) => (
  <AbsoluteFill
    style={{
      background: gelap ? "radial-gradient(ellipse at 50% 42%, #3d3832 0%, #1c1a17 62%, #0b0a09 100%)" : "radial-gradient(ellipse at 50% 42%, #dedbd5 0%, #bdb9b2 58%, #8c8881 100%)",
    }}
  >
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, mixBlendMode: "multiply", opacity: gelap ? 0.5 : 0.32 }}>
      <filter id="beton">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves={4} seed={3} />
        <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .48  0 0 0 0 .45  0 0 0 1.4 -.35" />
      </filter>
      <rect width="100%" height="100%" filter="url(#beton)" />
    </svg>
  </AbsoluteFill>
);

const Kertas: React.FC<{ x: number; y: number; w: number; h: number; rot: number; masuk: number; children: React.ReactNode; warna?: string }> = ({ x, y, w, h, rot, masuk, children, warna = "#f4f1ea" }) => {
  const f = useCurrentFrame();
  const t = jalan(f, masuk, masuk + 9, Easing.out(Easing.back(1.3)));
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        background: warna,
        transform: `translateY(${(1 - t) * 260}px) rotate(${rot + (1 - t) * 6}deg) scale(${1.08 - 0.08 * t})`,
        opacity: Math.min(1, t * 3),
        boxShadow: "0 22px 40px rgba(0,0,0,.42), 0 3px 6px rgba(0,0,0,.25)",
      }}
    >
      <svg width={w} height={h} style={{ position: "absolute", inset: 0, mixBlendMode: "multiply", opacity: 0.18 }}>
        <filter id={`serat${x}${y}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={7} />
          <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .5  0 0 0 0 .42  0 0 0 .9 0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#serat${x}${y})`} />
      </svg>
      {children}
    </div>
  );
};

// ------------------------------------------------------------------ IDE 2a: grafik yang digambar pena
export type Batang = { label: string; nilai: number; teks?: string; sorot?: boolean };
export const GrafikPena: React.FC<{ judul: string; sub?: string; batang: Batang[]; mulai: number }> = ({ judul, sub, batang, mulai }) => {
  const f = useCurrentFrame() - mulai;
  const KW = 880;
  const KH = 1180;
  const x0 = 120;
  const y0 = 960;
  const tinggiMaks = 560;
  const maks = Math.max(...batang.map((b) => b.nilai));
  const lebarB = Math.min(240, (KW - 220) / batang.length - 60);
  const tulis = jalan(f, 8, 34, Easing.inOut(Easing.quad));
  const sumbu = jalan(f, 14, 32);
  return (
    <Kertas x={(W - KW) / 2} y={(H - KH) / 2 + 40} w={KW} h={KH} rot={-1.6} masuk={mulai - 12}>
      {/* kertas grafik: kotak-kotak biru pudar (kertas tidak pernah putih polos sebelum pena menggambar) */}
      <svg width={KW} height={KH} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="kotak-grafik" width={44} height={44} patternUnits="userSpaceOnUse">
            <path d="M44 0 H0 V44" fill="none" stroke="#7fa3c9" strokeOpacity={0.4} strokeWidth={1.6} />
          </pattern>
          <pattern id="kotak-grafik-besar" width={220} height={220} patternUnits="userSpaceOnUse">
            <path d="M220 0 H0 V220" fill="none" stroke="#5f86b3" strokeOpacity={0.5} strokeWidth={2.6} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#kotak-grafik)" />
        <rect width="100%" height="100%" fill="url(#kotak-grafik-besar)" />
        <line x1={78} y1={0} x2={78} y2={KH} stroke="#d1302a" strokeOpacity={0.45} strokeWidth={2.4} />
      </svg>
      <svg width={KW} height={KH} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="tulisJudul">
            <rect x={0} y={0} width={KW * tulis} height={300} />
          </clipPath>
          {batang.map((b, i) => (
            <pattern key={i} id={`arsir${i}`} width={14} height={14} patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
              <rect width={14} height={14} fill={b.sorot ? "rgba(209,48,42,.16)" : "rgba(47,90,160,.12)"} />
              <line x1={0} y1={0} x2={0} y2={14} stroke={b.sorot ? MERAH : "#2f5aa0"} strokeWidth={5} opacity={0.75} />
            </pattern>
          ))}
        </defs>
        <g clipPath="url(#tulisJudul)" fontFamily={TANGAN} fill={TINTA}>
          <text x={70} y={150} fontSize={84} fontWeight={700}>
            {judul}
          </text>
          {sub ? (
            <text x={72} y={225} fontSize={52} opacity={0.8}>
              {sub}
            </text>
          ) : null}
        </g>
        <path d={garisTangan([[x0, y0 - tinggiMaks - 40], [x0, y0], [KW - 70, y0]], "sumbu")} stroke={TINTA} strokeWidth={6} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - sumbu} />
        {batang.map((b, i) => {
          const t = jalan(f, 26 + i * 9, 48 + i * 9, Easing.out(Easing.quad));
          const h = (b.nilai / maks) * tinggiMaks * t;
          const bx = x0 + 70 + i * (lebarB + 70);
          const label = jalan(f, 44 + i * 9, 54 + i * 9);
          const lingkar = jalan(f, 64, 84, Easing.inOut(Easing.quad));
          return (
            <g key={i}>
              <rect x={bx} y={y0 - h} width={lebarB} height={h} fill={`url(#arsir${i})`} />
              <path d={garisTangan([[bx, y0], [bx, y0 - h], [bx + lebarB, y0 - h], [bx + lebarB, y0]], `b${i}`, 3)} stroke={b.sorot ? MERAH : TINTA} strokeWidth={5} fill="none" strokeLinejoin="round" />
              <text x={bx + lebarB / 2} y={y0 - h - 26} textAnchor="middle" fontFamily={TANGAN} fontWeight={700} fontSize={b.sorot ? 88 : 70} fill={b.sorot ? MERAH : TINTA} opacity={label}>
                {b.teks ?? String(b.nilai)}
              </text>
              <text x={bx + lebarB / 2} y={y0 + 70} textAnchor="middle" fontFamily={TANGAN} fontSize={50} fill={TINTA} opacity={label}>
                {b.label}
              </text>
              {b.sorot ? (
                <path d={lingkaranTinta(bx + lebarB / 2, y0 - h - 54, lebarB * 0.72, 66, `l${i}`)} stroke={MERAH} strokeWidth={6} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - lingkar} />
              ) : null}
            </g>
          );
        })}
      </svg>
    </Kertas>
  );
};

// ------------------------------------------------------------------ IDE 2b: lini masa benang merah
export type Titik = { tanggal: string; nilai: string; catatan?: string };
export const LiniMasa: React.FC<{ titik: Titik[]; mulai: number; durasi: number; gelap?: boolean; latar?: boolean }> = ({ titik, mulai, durasi, gelap = true, latar = true }) => {
  const f = useCurrentFrame() - mulai;
  const n = titik.length;
  const jarak = Math.min(400, 1500 / n);
  const pos = titik.map((_, i) => ({ x: i % 2 ? 560 : 110, y: 230 + i * jarak, rot: (random(`lm${i}`) - 0.5) * 7 }));
  const pin = pos.map((p) => [p.x + 205, p.y + 26] as [number, number]);
  const muncul = (i: number) => 6 + i * Math.max(12, (durasi - 40) / n);
  // benang: lengkung menggantung antar paku
  let d = "";
  for (let i = 0; i < n - 1; i++) {
    const [ax, ay] = pin[i];
    const [bx, by] = pin[i + 1];
    d += `${i ? "" : `M${ax},${ay} `}Q${(ax + bx) / 2},${Math.max(ay, by) + 70} ${bx},${by} `;
  }
  const tarik = interpolate(f, [muncul(0) + 6, muncul(n - 1) + 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const zoom = interpolate(f, [0, durasi], [1.04, 1.12]);
  return (
    <AbsoluteFill>
      {latar ? <Meja gelap={gelap} /> : null}
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          <path d={d} stroke="#c0161c" strokeWidth={5} fill="none" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - tarik} style={{ filter: "drop-shadow(0 6px 4px rgba(0,0,0,.45))" }} />
        </svg>
        {titik.map((t, i) => {
          const a = jalan(f, muncul(i), muncul(i) + 7, Easing.out(Easing.back(1.4)));
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: pos[i].x,
                top: pos[i].y,
                width: 410,
                padding: "64px 30px 30px",
                background: "#f2eee4",
                transform: `rotate(${pos[i].rot}deg) scale(${1.25 - 0.25 * a})`,
                opacity: a,
                boxShadow: "0 18px 30px rgba(0,0,0,.5)",
              }}
            >
              <div style={{ fontFamily: KETIK, fontSize: 38, color: "#3a332a" }}>{t.tanggal}</div>
              <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 78, color: "#111", lineHeight: 1.05, marginTop: 8 }}>{t.nilai}</div>
              {t.catatan ? <div style={{ fontFamily: TANGAN, fontSize: 44, color: MERAH, marginTop: 6 }}>{t.catatan}</div> : null}
            </div>
          );
        })}
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          {pin.map(([x, y], i) => (
            <g key={i} opacity={jalan(f, muncul(i) + 3, muncul(i) + 6)}>
              <circle cx={x} cy={y + 6} r={17} fill="rgba(0,0,0,.35)" />
              <circle cx={x} cy={y} r={17} fill="#c91f23" />
              <circle cx={x - 5} cy={y - 6} r={5} fill="#ff8a86" />
            </g>
          ))}
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ IDE 2c: peta polaroid
export const PetaPolaroid: React.FC<{ a3: string; sorot?: [number, number, number, number]; catatan: string; angka?: string; mulai: number; latar?: boolean }> = ({ a3, sorot, catatan, angka, mulai, latar = true }) => {
  const f = useCurrentFrame() - mulai;
  const data = useGeo("negara-50m");
  const PW = 960;
  const PH = 1020;
  const MW = 880;
  const MH = 760;
  const peta = useMemo(() => {
    if (!data) return null;
    const ng = (data[0] as Negara[]).find((x) => x.a3 === a3);
    if (!ng) throw new Error(`negara ${a3} tidak ada di data peta`);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const poly of ng.g) for (const [lon, lat] of poly[0]) (x0 = Math.min(x0, lon)), (x1 = Math.max(x1, lon)), (y0 = Math.min(y0, lat)), (y1 = Math.max(y1, lat));
    const kx = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
    const s = Math.min((MW - 80) / ((x1 - x0) * kx), (MH - 80) / (y1 - y0));
    const P = (lon: number, lat: number) => [40 + (lon - x0) * kx * s + (MW - 80 - (x1 - x0) * kx * s) / 2, 40 + (y1 - lat) * s + (MH - 80 - (y1 - y0) * s) / 2] as [number, number];
    const bentuk = ng.g.map((poly) => {
      const ring = poly[0];
      let cx = 0, cy = 0;
      for (const [lon, lat] of ring) (cx += lon), (cy += lat);
      cx /= ring.length;
      cy /= ring.length;
      const masuk = !!sorot && cx >= sorot[0] && cx <= sorot[2] && cy >= sorot[1] && cy <= sorot[3];
      return { d: poly.map((r) => r.map(([lon, lat], i) => `${i ? "L" : "M"}${P(lon, lat).map((v) => v.toFixed(1)).join(",")}`).join(" ") + "Z").join(" "), masuk };
    });
    const tengah = sorot ? P((sorot[0] + sorot[2]) / 2, (sorot[1] + sorot[3]) / 2) : null;
    const lebar = sorot ? P(sorot[2], sorot[1])[0] - P(sorot[0], sorot[1])[0] : 0;
    return { bentuk, tengah, lebar };
  }, [data, a3, sorot]);
  const spidol = jalan(f, 22, 40);
  const lingkar = jalan(f, 34, 56, Easing.inOut(Easing.quad));
  const tulis = jalan(f, 48, 74, Easing.inOut(Easing.quad));
  const zoom = interpolate(f, [0, 110], [1, 1.07], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      {latar ? <Meja /> : null}
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <Kertas x={(W - PW) / 2} y={250} w={PW} h={PH} rot={2.2} masuk={mulai - 12} warna="#f7f5ef">
          <div style={{ position: "absolute", left: 40, top: 40, width: MW, height: MH, background: "#c9d6d3", overflow: "hidden" }}>
            <svg width={MW} height={MH}>
              <defs>
                <pattern id="arsirPeta" width={12} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                  <line x1={0} y1={0} x2={0} y2={12} stroke={MERAH} strokeWidth={6} />
                </pattern>
                {/* garis lintang-bujur peta kertas (laut tidak pernah polos, temuan render pemilik 2026-12-19) */}
                <pattern id="gratikul" width={55} height={55} patternUnits="userSpaceOnUse">
                  <path d="M55 0 H0 V55" fill="none" stroke="#7d9692" strokeOpacity={0.55} strokeWidth={1.6} />
                </pattern>
                <pattern id="gratikulBesar" width={165} height={165} patternUnits="userSpaceOnUse">
                  <path d="M165 0 H0 V165" fill="none" stroke="#5f7a75" strokeOpacity={0.6} strokeWidth={2.6} strokeDasharray="10 6" />
                </pattern>
                <pattern id="ombak" width={46} height={22} patternUnits="userSpaceOnUse">
                  <path d="M2 14 q9 -8 18 0 t18 0" fill="none" stroke="#6f8a86" strokeOpacity={0.45} strokeWidth={1.8} />
                </pattern>
              </defs>
              <rect width={MW} height={MH} fill="url(#ombak)" />
              <rect width={MW} height={MH} fill="url(#gratikul)" />
              <rect width={MW} height={MH} fill="url(#gratikulBesar)" />
              {peta?.bentuk.map((b, i) => (
                <path key={i} d={b.d} fill="#eadfc4" stroke="#6b5a43" strokeWidth={1.4} />
              ))}
              {peta?.bentuk
                .filter((b) => b.masuk)
                .map((b, i) => (
                  <path key={`s${i}`} d={b.d} fill="url(#arsirPeta)" opacity={spidol * 0.9} stroke={MERAH} strokeWidth={2.5} />
                ))}
              {peta?.tengah ? (
                <path d={lingkaranTinta(peta.tengah[0], peta.tengah[1], peta.lebar * 0.75 + 30, peta.lebar * 0.32 + 26, "peta")} stroke={MERAH} strokeWidth={6} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - lingkar} />
              ) : null}
            </svg>
            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(60,40,10,.35) 100%)", mixBlendMode: "multiply" }} />
          </div>
          {/* garis buku di bawah peta (kertas tidak polos sebelum catatan ditulis) */}
          <svg width={PW} height={PH - MH - 60} style={{ position: "absolute", left: 0, top: MH + 60 }}>
            {[0, 1, 2, 3].map((k) => (
              <line key={k} x1={44} x2={PW - 44} y1={58 + k * 48} y2={58 + k * 48} stroke="#8fa7c4" strokeOpacity={0.5} strokeWidth={2} />
            ))}
          </svg>
          <div style={{ position: "absolute", left: 50, right: 40, top: MH + 60, fontFamily: TANGAN, fontSize: 70, color: TINTA, clipPath: `inset(0 ${(1 - tulis) * 100}% 0 0)` }}>
            {catatan} {angka ? <span style={{ color: MERAH, fontWeight: 700 }}>{angka}</span> : null}
          </div>
          {/* selotip */}
          <div style={{ position: "absolute", left: PW / 2 - 110, top: -34, width: 220, height: 70, background: "rgba(235,228,200,.75)", transform: "rotate(-4deg)", boxShadow: "0 2px 4px rgba(0,0,0,.15)" }} />
        </Kertas>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ IDE 3: foto hidup (parallax 3D dari peta kedalaman)
const useTekstur = (src: string) => {
  const [h] = useState(() => delayRender(`tekstur ${src}`));
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useLayoutEffect(() => {
    new THREE.TextureLoader().load(
      staticFile(src),
      (t) => {
        t.colorSpace = THREE.NoColorSpace;
        t.minFilter = THREE.LinearFilter;
        t.generateMipmaps = false;
        setTex(t);
        continueRender(h);
      },
      undefined,
      () => {
        throw new Error(`gagal memuat ${src}`);
      },
    );
  }, [src, h]);
  return tex;
};

const BidangHidup: React.FC<{ tf: THREE.Texture; td: THREE.Texture; t: number; kuat: number; arah: number; aspek: number }> = ({ tf, td, t, kuat, arah, aspek }) => {
  const { camera } = useThree();
  const D0 = 10;
  const fov = 30;
  const vh = 2 * D0 * Math.tan((fov * Math.PI) / 360);
  const vw = vh * aspek;
  const pa = (tf.image as HTMLImageElement).width / (tf.image as HTMLImageElement).height;
  const [pw, ph] = pa > aspek ? [vh * 1.16 * pa, vh * 1.16] : [vw * 1.16, (vw * 1.16) / pa];
  const e = Easing.inOut(Easing.sin)(t);
  useLayoutEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    c.fov = fov;
    c.position.set(interpolate(e, [0, 1], [-0.32 * arah, 0.32 * arah]), interpolate(e, [0, 1], [0.12, -0.08]), interpolate(e, [0, 1], [D0, D0 * 0.86]));
    c.lookAt(0, 0, 0);
    c.updateProjectionMatrix();
  });
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uF: { value: null }, uD: { value: null }, uK: { value: kuat } },
        vertexShader: "uniform sampler2D uD; uniform float uK; varying vec2 vUv; void main(){ vUv = uv; float d = texture2D(uD, uv).r; vec3 p = position; p.z += d * uK; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
        fragmentShader: "uniform sampler2D uF; varying vec2 vUv; void main(){ gl_FragColor = texture2D(uF, vUv); }",
      }),
    [kuat],
  );
  mat.uniforms.uF.value = tf;
  mat.uniforms.uD.value = td;
  return (
    <mesh material={mat}>
      <planeGeometry args={[pw, ph, 220, 220]} />
    </mesh>
  );
};

/** `foto` & `kedalaman` = path di public (hasil `foto <slug> <kode> --kedalaman`) */
export const FotoHidup: React.FC<{ foto: string; kedalaman: string; mulai: number; durasi: number; lebar: number; tinggi: number; kuat?: number; arah?: 1 | -1 }> = ({ foto, kedalaman, mulai, durasi, lebar, tinggi, kuat = 0.8, arah = 1 }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [mulai, mulai + durasi], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // tekstur dimuat DI LUAR kanvas: kanvas baru dipasang setelah keduanya siap (render pertama sudah lengkap)
  const tf = useTekstur(foto);
  const td = useTekstur(kedalaman);
  if (!tf || !td) return null;
  return (
    <ThreeCanvas width={lebar} height={tinggi} linear flat gl={{ antialias: true }} style={{ position: "absolute", inset: 0 }}>
      <BidangHidup tf={tf} td={td} t={t} kuat={kuat} arah={arah} aspek={lebar / tinggi} />
    </ThreeCanvas>
  );
};
