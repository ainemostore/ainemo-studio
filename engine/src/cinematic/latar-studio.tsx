/**
 * Latar & palet khusus studio (keputusan pemilik 2026-12-16 — tiga studio; revisi: DNA SINEMATIK MODERN sama di semua studio,
 * pembeda hanya warna & elemen set; revisi 2026-12-20: tanpa efek salju/bokeh/butiran debu melayang).
 * DNA: latar gelap bergradien bersih, kamera bergerak + getar genggam, DOF, bloom, vignette, bingkai HUD tipis tanpa tulisan, benda realistis.
 *  - `PanggungBengkel` → studio Bedah Mekanisme: "bengkel teknik" (biru-baja + oranye, lantai grid ukur, landasan logam,
 *    rak komponen samar, cahaya studio dingin dari atas).
 *  - `PanggungLab`     → studio Anatomi 3D (2026-12-17): "laboratorium hologram medis" (biru-hitam + tosca, dinding sel
 *    heksagon, meja pindai bercincin hologram, garis pindai naik-turun).
 *  - `PanggungAtlas`   → studio Geografi 3D: "angkasa & atlas" (biru laut tua, bintang, kabut/awan tipis, laut bergaris
 *    lintang-bujur emas di bawah peta).
 * Latar Sinematik (Backdrop + GridWall pemindai + HUD) TIDAK dipakai di sini.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { canvasTex, glowTex, rnd, smokeTex } from "./look.ts";
import { Hud } from "./labels.tsx";
import { Backdrop, Camera, CineCanvas, Dots, Glow, useSec, type CamKey, type V3 } from "./stage.tsx";
import { SinarDebu } from "./templat.tsx";

export const PALET_STUDIO = {
  bengkel: { accent: "#ff7a1a", baja: "#8fb3cc", putih: "#eef4f8", cyan: "#6fd3ff", merah: "#ff3b4f", top: "#13202d", bottom: "#04070b", glow: "#1d3a52", garis: "#2a4258" },
  atlas: { accent: "#e8b84a", hijau: "#5fae6e", coklat: "#a87a4a", salju: "#f2f2ee", laut: "#1d4f7a", putih: "#eef4f8", top: "#0b1d36", bottom: "#02060d", glow: "#16406e" },
  lab: { accent: "#2fe0c0", merah: "#ff3b4f", amber: "#ffb547", putih: "#eafffb", top: "#071a24", bottom: "#010508", glow: "#0d3b40" },
} as const;

// ===================================================================================== BENGKEL TEKNIK
const gridUkurTex = () => {
  const t = canvasTex("studio-grid-ukur", 1024, (ctx, s) => {
    ctx.fillStyle = "#0f1b27";
    ctx.fillRect(0, 0, s, s);
    // noise halus permukaan lantai epoksi
    for (let i = 0; i < 9000; i++) {
      const x = rnd(i, 3) * s;
      const y = rnd(i, 4) * s;
      ctx.fillStyle = `rgba(160,190,215,${0.015 + 0.03 * rnd(i, 5)})`;
      ctx.fillRect(x, y, 2, 2);
    }
    const step = s / 20;
    for (let k = 0; k <= 20; k++) {
      const major = k % 5 === 0;
      ctx.strokeStyle = major ? "rgba(110,160,200,.55)" : "rgba(70,110,145,.32)";
      ctx.lineWidth = major ? 3 : 1.2;
      ctx.beginPath();
      ctx.moveTo(k * step, 0);
      ctx.lineTo(k * step, s);
      ctx.moveTo(0, k * step);
      ctx.lineTo(s, k * step);
      ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  t.anisotropy = 8;
  return t;
};

/** tekstur permukaan meja kerja bengkel: baja brushed + grid ukur & lingkaran bidik teknik (anti polos & anti kedip) */
const landasanTex = () => {
  const t = canvasTex("studio-landasan-meja", 1024, (ctx, s) => {
    ctx.fillStyle = "#1d2b38";
    ctx.fillRect(0, 0, s, s);
    // guratan baja brushed lembut (lebar 2–3 px agar bebas kedip sub-piksel)
    for (let i = 0; i < 650; i++) {
      const y = rnd(i, 81) * s;
      const x = rnd(i, 82) * s;
      const w = 80 + rnd(i, 83) * 280;
      const terang = rnd(i, 84) > 0.5;
      ctx.fillStyle = terang ? `rgba(180,210,235,${0.03 + 0.04 * rnd(i, 85)})` : `rgba(8,14,20,${0.05 + 0.05 * rnd(i, 85)})`;
      ctx.fillRect(x, y, w, 2.5);
    }
    // grid ukur teknik (garis mayor tiap 4 petak)
    const step = s / 16;
    for (let k = 0; k <= 16; k++) {
      const major = k % 4 === 0;
      ctx.strokeStyle = major ? "rgba(148,188,218,.48)" : "rgba(102,146,182,.26)";
      ctx.lineWidth = major ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(k * step, 0);
      ctx.lineTo(k * step, s);
      ctx.moveTo(0, k * step);
      ctx.lineTo(s, k * step);
      ctx.stroke();
    }
    // tanda silang kecil di tiap persimpangan mayor
    ctx.strokeStyle = "rgba(190,224,248,.62)";
    ctx.lineWidth = 3;
    for (let y = 0; y <= 16; y += 4)
      for (let x = 0; x <= 16; x += 4) {
        const cx = x * step;
        const cy = y * step;
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy);
        ctx.lineTo(cx + 10, cy);
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx, cy + 10);
        ctx.stroke();
      }
    // lingkaran kalibrasi pusat meja + skala tepi oranye halus
    ctx.strokeStyle = "rgba(143,179,204,.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,122,26,.45)";
    ctx.lineWidth = 3;
    for (let k = 1; k < 32; k++) {
      const x = (k / 32) * s;
      const len = k % 4 === 0 ? 22 : 11;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, len);
      ctx.moveTo(x, s);
      ctx.lineTo(x, s - len);
      ctx.stroke();
    }
  });
  t.anisotropy = 8;
  return t;
};

/** landasan kerja logam: daun meja brushed bergrid ukur + bibir tepi + kaki + baut (gabungan, bukan primitif tunggal) */
const Landasan: React.FC<{ w: number; d: number; y: number }> = ({ w, d, y }) => {
  const P = PALET_STUDIO.bengkel;
  const matMeja = useMemo(() => new THREE.MeshStandardMaterial({ map: landasanTex(), color: "#b6cadb", roughness: 0.44, metalness: 0.62 }), []);
  const legX = w / 2 - 0.12;
  const legZ = d / 2 - 0.12;
  return (
    <group position={[0, y, 0]}>
      <mesh position={[0, -0.05, 0]} material={matMeja} receiveShadow castShadow>
        <boxGeometry args={[w, 0.1, d]} />
      </mesh>
      {/* bibir tepi oranye tipis */}
      {([[0, d / 2], [0, -d / 2]] as const).map(([x, z], i) => (
        <mesh key={`r${i}`} position={[x, -0.02, z]}>
          <boxGeometry args={[w + 0.02, 0.04, 0.03]} />
          <meshStandardMaterial color={P.accent} emissive={P.accent} emissiveIntensity={0.35} roughness={0.4} metalness={0.5} />
        </mesh>
      ))}
      {[[-legX, -legZ], [legX, -legZ], [-legX, legZ], [legX, legZ]].map(([x, z], i) => (
        <group key={`k${i}`} position={[x, -0.1, z]}>
          <mesh position={[0, -0.9, 0]} castShadow>
            <boxGeometry args={[0.08, 1.8, 0.08]} />
            <meshStandardMaterial color="#1c2833" roughness={0.5} metalness={0.8} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.03, 12]} />
            <meshStandardMaterial color="#c9d6e0" roughness={0.25} metalness={1} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** rak komponen di latar belakang (samar oleh DOF): rangka + kotak suku cadang bersih tanpa titik LED berpendar */
const Rak: React.FC<{ at: V3; seed: number }> = ({ at, seed }) => {
  const rows = [0.4, 1.3, 2.2, 3.1];
  return (
    <group position={at}>
      {[-1.1, 1.1].map((x) => (
        <mesh key={x} position={[x, 1.8, 0]}>
          <boxGeometry args={[0.06, 3.6, 0.5]} />
          <meshStandardMaterial color="#1d2b38" roughness={0.6} metalness={0.7} />
        </mesh>
      ))}
      {rows.map((y, r) => (
        <group key={r} position={[0, y, 0]}>
          <mesh>
            <boxGeometry args={[2.3, 0.05, 0.5]} />
            <meshStandardMaterial color="#26384a" roughness={0.5} metalness={0.7} />
          </mesh>
          {Array.from({ length: 4 }, (_, i) => {
            const k = rnd(i + r * 7, seed);
            const w = 0.3 + 0.25 * k;
            const h = 0.22 + 0.35 * rnd(i + r * 7, seed + 1);
            return (
              <group key={i} position={[-0.85 + i * 0.56, 0.03 + h / 2, 0]}>
                <mesh>
                  <boxGeometry args={[w, h, 0.36]} />
                  <meshStandardMaterial color={i % 2 ? "#253545" : "#2d3e4f"} roughness={0.45} metalness={0.6} />
                </mesh>
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
};

/** dinding pegboard logam berlubang (tekstur rapat agar latar atas tidak polos) */
const pegboardTex = () => {
  const t = canvasTex("studio-pegboard", 512, (ctx, s) => {
    ctx.fillStyle = "#141f2a";
    ctx.fillRect(0, 0, s, s);
    const step = s / 16;
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const cx = x * step + step / 2;
        const cy = y * step + step / 2;
        ctx.fillStyle = "#05090d";
        ctx.beginPath();
        ctx.arc(cx, cy, step * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(150,185,215,.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy + 1, step * 0.18, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 5);
  t.anisotropy = 8;
  return t;
};

/** lampu gantung industri (kap logam + bohlam menyala + kabel ke atas) */
const LampuGantung: React.FC<{ at: V3; s?: number }> = ({ at, s = 1 }) => (
  <group position={at} scale={s}>
    <mesh position={[0, 1.6, 0]}>
      <cylinderGeometry args={[0.012, 0.012, 3.2, 6]} />
      <meshStandardMaterial color="#0d1218" roughness={0.7} />
    </mesh>
    <mesh>
      <coneGeometry args={[0.42, 0.32, 32, 1, true]} />
      <meshStandardMaterial color="#2b3a48" roughness={0.35} metalness={0.9} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, 0.17, 0]}>
      <cylinderGeometry args={[0.08, 0.12, 0.08, 16]} />
      <meshStandardMaterial color="#1b2530" roughness={0.4} metalness={0.9} />
    </mesh>
    <mesh position={[0, -0.12, 0]}>
      <sphereGeometry args={[0.1, 16, 12]} />
      <meshBasicMaterial color="#fff3df" toneMapped={false} />
    </mesh>
  </group>
);

/** kabel menjuntai di latar (tabung lengkung) */
const Kabel: React.FC<{ from: V3; to: V3; sag: number; color: string }> = ({ from, to, sag, color }) => {
  const geo = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const m = a.clone().lerp(b, 0.5);
    m.y -= sag;
    return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 48, 0.025, 8, false);
  }, [from, to, sag]);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color={color} roughness={0.6} metalness={0.2} />
    </mesh>
  );
};

/**
 * Panggung studio Bedah Mekanisme. `alas` = tinggi permukaan landasan (benda diletakkan di atasnya); `lebar` = skala set.
 */
export const PanggungBengkel: React.FC<{ shots: CamKey[][]; children: React.ReactNode; alas?: number; lebar?: number; overlay?: React.ReactNode; landasan?: boolean }> = ({
  shots,
  children,
  alas = -1,
  lebar = 1,
  overlay,
  landasan = true,
}) => {
  const t = useSec();
  const P = PALET_STUDIO.bengkel;
  const lantai = useMemo(() => new THREE.MeshStandardMaterial({ map: gridUkurTex(), roughness: 0.42, metalness: 0.35 }), []);
  const peg = useMemo(() => new THREE.MeshStandardMaterial({ map: pegboardTex(), roughness: 0.55, metalness: 0.6 }), []);
  const L = lebar;
  const lantaiY = alas - 1.9 * L;
  return (
    <CineCanvas
      bg={P.bottom}
      exposure={1.08}
      fx={{ dof: 1.0, bloom: 0.45 }}
      overlay={
        <>
          <Hud opacity={0.32} color={P.baja} />
          {overlay}
        </>
      }
    >
      <Camera shots={shots} shake={0.6} />
      <ambientLight intensity={0.26} color="#b8cde0" />
      <hemisphereLight args={["#d6e8f6", "#04070b", 0.3]} />
      {/* kunci putih-dingin dari lampu gantung + rim biru-baja + isi oranye lemah */}
      <spotLight position={[0.4 * L, alas + 4.6 * L, 0.6 * L]} angle={0.6} penumbra={0.7} intensity={55 * L * L} distance={30 * L} color="#eef6ff" castShadow />
      <directionalLight position={[-5 * L, 2 * L, -4 * L]} intensity={1.4} color={P.baja} />
      <directionalLight position={[4 * L, 1 * L, 3 * L]} intensity={0.35} color={P.accent} />
      <Backdrop top={P.top} bottom={P.bottom} glow={P.glow} />
      {/* lantai kerja berpola grid ukur */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, lantaiY, 0]} material={lantai} receiveShadow>
        <planeGeometry args={[40 * L, 40 * L]} />
      </mesh>
      {landasan ? <Landasan w={3.2 * L} d={1.8 * L} y={alas} /> : null}
      <group scale={L}>
        {/* dinding belakang pegboard + rak komponen + kabel (samar oleh DOF) */}
        <mesh position={[0, lantaiY / L + 4, -6.6]} material={peg}>
          <planeGeometry args={[22, 9]} />
        </mesh>
        <Rak at={[-2.6, lantaiY / L, -5.2]} seed={11} />
        <Rak at={[0.2, lantaiY / L, -6.0]} seed={23} />
        <Rak at={[3.0, lantaiY / L, -5.4]} seed={37} />
        <Kabel from={[-3.6, 3.4, -4.6]} to={[-0.6, 3.6, -5.3]} sag={0.9} color="#1a242e" />
        <Kabel from={[0.8, 3.7, -5.6]} to={[3.9, 3.3, -4.9]} sag={0.7} color="#3a2a1c" />
      </group>
      <LampuGantung at={[0.4 * L, alas + 4.6 * L, 0.6 * L]} s={L} />
      <Glow at={[0.4 * L, alas + 4.45 * L, 0.6 * L]} size={1.6 * L} color="#fff1dc" opacity={0.55} />
      {/* berkas cahaya lampu studio bersih (tanpa butiran debu/salju melayang) */}
      <SinarDebu from={[0.4 * L, alas + 4.4 * L, 0.6 * L]} to={[0, alas, 0]} radius={1.2 * L} color="#e6f1ff" count={0} t={t} opacity={0.55} />
      <Glow at={[0, alas + 0.6 * L, -2.2 * L]} size={4 * L} color={P.accent} opacity={0.06} />
      {children}
    </CineCanvas>
  );
};

// ===================================================================================== ANGKASA & ATLAS
const lautAtlasTex = () => {
  const t = canvasTex("studio-laut-atlas", 1024, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.05, s / 2, s / 2, s * 0.72);
    g.addColorStop(0, "#1d4f7a");
    g.addColorStop(1, "#0a2440");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // riak laut halus
    for (let i = 0; i < 2600; i++) {
      const x = rnd(i, 8) * s;
      const y = rnd(i, 9) * s;
      ctx.strokeStyle = `rgba(150,200,240,${0.04 + 0.06 * rnd(i, 10)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 6, y - 2, x + 12 + 8 * rnd(i, 11), y);
      ctx.stroke();
    }
    // garis lintang-bujur emas tipis (graticule atlas)
    const step = s / 16;
    for (let k = 0; k <= 16; k++) {
      ctx.strokeStyle = k % 4 === 0 ? "rgba(232,184,74,.55)" : "rgba(232,184,74,.28)";
      ctx.lineWidth = k % 4 === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(k * step, 0);
      ctx.lineTo(k * step, s);
      ctx.moveTo(0, k * step);
      ctx.lineTo(s, k * step);
      ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  t.anisotropy = 8;
  return t;
};

/** garis lintang-bujur emas transparan — dipasang tipis di atas laut peta (di bawah daratan) agar laut tidak polos */
const graticuleTex = () => {
  const t = canvasTex("studio-graticule", 512, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const step = s / 8;
    for (let k = 0; k <= 8; k++) {
      ctx.strokeStyle = k % 4 === 0 ? "rgba(232,184,74,.8)" : "rgba(232,184,74,.5)";
      ctx.lineWidth = k % 4 === 0 ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(k * step, 0);
      ctx.lineTo(k * step, s);
      ctx.moveTo(0, k * step);
      ctx.lineTo(s, k * step);
      ctx.stroke();
    }
    // titik silang kecil di tiap simpul (ciri peta atlas)
    ctx.fillStyle = "rgba(255,226,150,.85)";
    for (let y = 0; y <= 8; y += 4) for (let x = 0; x <= 8; x += 4) ctx.fillRect(x * step - 3, y * step - 3, 6, 6);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(110, 110);
  t.anisotropy = 8;
  return t;
};

/** kubah langit atlas: ribuan bintang + kabut nebula + garis lintang-bujur samar (tekstur, agar langit tidak polos) */
const langitTex = () =>
  canvasTex(
    "studio-langit-atlas",
    4096,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      // kabut nebula lembut
      for (let i = 0; i < 26; i++) {
        const x = rnd(i, 61) * w;
        const y = (0.15 + 0.7 * rnd(i, 62)) * h;
        const r = (0.05 + 0.1 * rnd(i, 63)) * w;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${rnd(i, 64) > 0.6 ? "232,184,74" : "90,150,220"},${0.05 + 0.06 * rnd(i, 65)})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // garis lintang-bujur tiap 10° (samar)
      ctx.strokeStyle = "rgba(232,184,74,.10)";
      ctx.lineWidth = 2;
      for (let k = 0; k <= 36; k++) {
        ctx.beginPath();
        ctx.moveTo((k / 36) * w, 0);
        ctx.lineTo((k / 36) * w, h);
        ctx.stroke();
      }
      for (let k = 0; k <= 18; k++) {
        ctx.beginPath();
        ctx.moveTo(0, (k / 18) * h);
        ctx.lineTo(w, (k / 18) * h);
        ctx.stroke();
      }
      // bintang
      for (let i = 0; i < 16000; i++) {
        const x = rnd(i, 71) * w;
        const y = rnd(i, 72) * h;
        const b = rnd(i, 73);
        const r = 0.7 + 1.8 * b * b;
        ctx.fillStyle = `rgba(${b > 0.85 ? "255,236,200" : "230,240,255"},${0.35 + 0.65 * b})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    2048,
  );

/** bintang halus di bola langit jauh (berkelip pelan) */
const Bintang: React.FC = () => (
  <Dots
    count={2600}
    color="#ffffff"
    order={0}
    fn={(i, t) => {
      const th = rnd(i, 41) * Math.PI * 2;
      const ph = Math.acos(2 * rnd(i, 42) - 1);
      const r = 70;
      return {
        p: [r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)],
        size: 0.28 + 0.9 * rnd(i, 43) ** 4,
        alpha: (0.35 + 0.65 * rnd(i, 44)) * (0.7 + 0.3 * Math.sin(t * (0.6 + rnd(i, 45)) + i)),
      };
    }}
  />
);

/** awan/kabut tipis yang melayang pelan di atas peta (sprite bertekstur) */
const Awan: React.FC<{ y: number; spread: number; count?: number; opacity?: number }> = ({ y, spread, count = 14, opacity = 0.14 }) => {
  const t = useSec();
  const mats = useMemo(() => Array.from({ length: count }, () => new THREE.SpriteMaterial({ map: smokeTex(), color: "#e8f1fb", depthWrite: false, transparent: true })), [count]);
  return (
    <group>
      {mats.map((m, i) => {
        const x = (rnd(i, 51) - 0.5) * spread * 2 + t * 0.06 * spread * (0.5 + rnd(i, 52));
        const z = (rnd(i, 53) - 0.5) * spread * 1.6;
        const sc = spread * (0.35 + 0.5 * rnd(i, 54));
        m.opacity = opacity * (0.5 + 0.5 * rnd(i, 55));
        m.rotation = i * 1.7 + t * 0.02;
        return <sprite key={i} material={m} position={[x, y + rnd(i, 56) * spread * 0.15, z]} scale={[sc, sc * 0.6, sc]} renderOrder={9} />;
      })}
    </group>
  );
};

/**
 * Panggung studio Geografi 3D. `floor` = tinggi laut atlas di bawah peta/globe (undefined = tanpa laut).
 * `awan` = tinggi lapisan awan tipis (undefined = tanpa awan), `skala` = lebar sebaran awan/laut.
 */
export const PanggungAtlas: React.FC<{ shots: CamKey[][]; children: React.ReactNode; floor?: number; extra?: React.ReactNode; awan?: number; skala?: number }> = ({
  shots,
  children,
  floor,
  extra,
  awan,
  skala = 6,
}) => {
  const P = PALET_STUDIO.atlas;
  const laut = useMemo(() => new THREE.MeshStandardMaterial({ map: lautAtlasTex(), roughness: 0.55, metalness: 0.15 }), []);
  const halo = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color: P.glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }), [P.glow]);
  const langit = useMemo(() => new THREE.MeshBasicMaterial({ map: langitTex(), transparent: true, depthWrite: false, side: THREE.BackSide, toneMapped: false }), []);
  const grat = useMemo(() => new THREE.MeshBasicMaterial({ map: graticuleTex(), transparent: true, depthWrite: false, opacity: 0.42, polygonOffset: true, polygonOffsetFactor: -1 }), []);
  return (
    <CineCanvas
      bg={P.bottom}
      exposure={1.05}
      fx={{ dof: 0.6, bloom: 0.4 }}
      overlay={
        <>
          <Hud opacity={0.3} color={P.accent} />
          {extra}
        </>
      }
    >
      <Camera shots={shots} shake={0.45} />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#cfe6ff", "#0a1a30", 0.5]} />
      {/* matahari hangat + rim biru angkasa */}
      <directionalLight position={[5, 9, 4]} intensity={2.2} color="#fff1d6" castShadow />
      <directionalLight position={[-5, 3, -4]} intensity={1.0} color="#7fb2e6" />
      <Backdrop top={P.top} bottom={P.bottom} glow={P.glow} />
      <Bintang />
      <mesh material={langit} renderOrder={-8}>
        <sphereGeometry args={[80, 64, 32]} />
      </mesh>
      {/* nebula/halo atmosfer jauh agar langit tidak polos */}
      <sprite material={halo} position={[-14, 10, -40]} scale={[44, 44, 44]} renderOrder={-6} />
      <sprite material={halo} position={[16, -6, -46]} scale={[38, 38, 38]} renderOrder={-6} />
      {floor !== undefined ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floor - 0.01, 0]} material={laut} receiveShadow>
          <planeGeometry args={[skala * 8, skala * 8]} />
        </mesh>
      ) : null}
      {/* garis atlas di atas laut peta (laut peta ada di y≈-0,01; daratan di y≥0) */}
      {floor !== undefined && floor > -1 ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.003, 0]} material={grat} renderOrder={1}>
          <planeGeometry args={[200, 200]} />
        </mesh>
      ) : null}
      {awan !== undefined ? <Awan y={awan} spread={skala} opacity={0.08} /> : null}
      {children}
    </CineCanvas>
  );
};

// ===================================================================================== LAB MEDIS (studio Anatomi 3D)
// keputusan pemilik 2026-12-17 (studio ke-4, docs/rencana-studio-tubuh.md): laboratorium hologram medis — biru-hitam,
// dinding sel heksagon tosca, cincin meja hologram di kaki, garis pindai naik-turun, bokeh tosca + merah darah lemah.
const selLabTex = () => {
  const t = canvasTex("studio-sel-lab", 1024, (ctx, s) => {
    ctx.fillStyle = "#04141c";
    ctx.fillRect(0, 0, s, s);
    const r = s / 22;
    const h = Math.sqrt(3) * r;
    for (let col = -1; col < s / (1.5 * r) + 1; col++)
      for (let row = -1; row < s / h + 1; row++) {
        const x = col * 1.5 * r;
        const y = row * h + (col % 2 ? h / 2 : 0);
        const k = col * 31 + row * 7;
        ctx.strokeStyle = `rgba(47,224,192,${0.1 + 0.14 * rnd(k, 3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let a = 0; a < 6; a++) {
          const px = x + r * 0.9 * Math.cos((Math.PI / 3) * a);
          const py = y + r * 0.9 * Math.sin((Math.PI / 3) * a);
          if (a) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        // sebagian sel "menyala" samar
        if (rnd(k, 5) > 0.9) {
          ctx.fillStyle = `rgba(47,224,192,${0.05 + 0.08 * rnd(k, 6)})`;
          ctx.fill();
        }
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
};
const lantaiLabTex = () => {
  const t = canvasTex("studio-lantai-lab", 1024, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.02, s / 2, s / 2, s * 0.7);
    g.addColorStop(0, "#0b2a33");
    g.addColorStop(1, "#02090d");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // lingkaran ukur konsentris + jari-jari (meja pindai)
    for (let k = 1; k <= 12; k++) {
      ctx.strokeStyle = `rgba(47,224,192,${k % 3 === 0 ? 0.32 : 0.14})`;
      ctx.lineWidth = k % 3 === 0 ? 3 : 1.4;
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, (k / 12) * s * 0.48, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * Math.PI * 2;
      ctx.strokeStyle = "rgba(47,224,192,0.1)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s / 2 + Math.cos(a) * s * 0.08, s / 2 + Math.sin(a) * s * 0.08);
      ctx.lineTo(s / 2 + Math.cos(a) * s * 0.48, s / 2 + Math.sin(a) * s * 0.48);
      ctx.stroke();
    }
  });
  t.anisotropy = 8;
  return t;
};

/**
 * Panggung studio Anatomi 3D. `kaki` = tinggi alas tubuh (lantai meja hologram); `lebar` = skala set; `pindai` = garis pindai
 * naik-turun (0 = mati). Pembeda dari studio lain hanya warna & elemen set — DNA sinematik tetap.
 */
export const PanggungLab: React.FC<{
  shots: CamKey[][];
  children: React.ReactNode;
  kaki?: number;
  lebar?: number;
  tinggi?: number;
  pindai?: number;
  pindaiY?: number | null;
  overlay?: React.ReactNode;
  /** kamera per frame (templat jalur-tubuh: kamera mengikuti "penumpang" di dalam tubuh) */
  arahan?: ((t: number) => { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number }) | null;
  /** kamera sangat dekat / di dalam tubuh (jalur-tubuh): butiran bokeh di sekitar tubuh tidak digambar (tampak sebesar lampu) */
  dekat?: boolean;
}> = ({
  shots,
  arahan = null,
  dekat = false,
  children,
  kaki = -1,
  lebar = 1,
  tinggi = 2,
  pindai = 1,
  pindaiY = null,
  overlay,
}) => {
  const t = useSec();
  const P = PALET_STUDIO.lab;
  // pindaiY = posisi cincin pindai yang dikendalikan templat (transisi tokoh kapsul → bedah): terang & lebih lebar
  const dinding = useMemo(() => new THREE.MeshBasicMaterial({ map: selLabTex(), transparent: true, opacity: 0.85, depthWrite: false }), []);
  const lantai = useMemo(() => new THREE.MeshStandardMaterial({ map: lantaiLabTex(), roughness: 0.3, metalness: 0.55 }), []);
  const cincin = useMemo(() => new THREE.MeshBasicMaterial({ color: P.accent, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), [P.accent]);
  const garis = useMemo(() => new THREE.MeshBasicMaterial({ color: P.accent, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [P.accent]);
  // mode dekat (kamera di dalam tubuh melihat ke bawah → lantai mengisi layar): lantai doff, tanpa kilap — kilap lampu
  // di lantai logam tampak sebagai bercak tosca-putih besar (diuji 2026-12-19)
  lantai.envMapIntensity = dekat ? 0.06 : 1;
  lantai.roughness = dekat ? 0.9 : 0.3;
  lantai.metalness = dekat ? 0.15 : 0.55;
  const L = lebar;
  // garis pindai: naik-turun pelan sepanjang tinggi tubuh (diturunkan dari waktu frame)
  const fase = (Math.sin(t * 0.9) + 1) / 2;
  const yPindai = pindaiY ?? kaki + 0.05 + fase * tinggi;
  garis.opacity = pindaiY !== null ? 1 : 0.5 * pindai;
  return (
    <CineCanvas
      bg={P.bottom}
      exposure={1.05}
      fx={{ dof: 0.9, bloom: 0.55 }}
      overlay={
        <>
          <Hud opacity={0.32} color={P.accent} />
          {overlay}
        </>
      }
    >
      <Camera shots={shots} shake={0.55} arahan={arahan} />
      <ambientLight intensity={0.3} color="#bfeee6" />
      <hemisphereLight args={["#cdf6ee", "#02080b", 0.28]} />
      {/* lampu atas lembut (tidak menyilaukan wajah tokoh kapsul saat transisi pindai) */}
      <spotLight position={[0, kaki + 5 * L, 2.2 * L]} angle={0.6} penumbra={0.9} intensity={dekat ? 0 : 10 * L * L} distance={30 * L} color="#e8fffb" />
      <directionalLight position={[-4 * L, 2 * L, -4 * L]} intensity={1.2} color={P.accent} />
      <directionalLight position={[4 * L, 1 * L, 2 * L]} intensity={0.35} color={P.merah} />
      <Backdrop top={P.top} bottom={P.bottom} glow={P.glow} />
      {/* dinding sel heksagon (samar oleh DOF) */}
      <mesh position={[0, kaki + 3 * L, -5.5 * L]} material={dinding} renderOrder={-5}>
        <planeGeometry args={[18 * L, 12 * L]} />
      </mesh>
      {/* lantai meja pindai */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, kaki, 0]} material={lantai} receiveShadow>
        <circleGeometry args={[9 * L, 96]} />
      </mesh>
      {/* cincin hologram di kaki (berputar pelan) */}
      {[0.75, 1.05, 1.4].map((rr, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, t * (0.3 - 0.12 * i)]} position={[0, kaki + 0.01 + 0.005 * i, 0]} material={cincin}>
          <ringGeometry args={[rr * L, (rr + 0.015 + 0.01 * (2 - i)) * L, 96, 1, 0, Math.PI * (1.4 + 0.25 * i)]} />
        </mesh>
      ))}
      {/* garis pindai horizontal */}
      {pindai > 0 ? (
        <>
          {/* cincin pindai tipis (bukan cakram) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, yPindai, 0]} material={garis}>
            <ringGeometry args={pindaiY !== null ? [0.62 * L, 0.67 * L, 128] : [1.02 * L, 1.05 * L, 128]} />
          </mesh>
          {pindaiY !== null ? (
            <>
              <Glow at={[0, yPindai, 0.25]} size={1.4 * L} color={P.accent} opacity={0.6} />
            </>
          ) : null}
        </>
      ) : null}
      {/* mode dekat: cahaya lantai tidak digambar — dari dalam tubuh tampak sebagai bercak putih besar */}
      {dekat ? null : <Glow at={[0, kaki + 0.05, 0]} size={3.2 * L} color={P.accent} opacity={0.22} />}
      <Glow at={[0, kaki + 1.4 * L, -3 * L]} size={6 * L} color={P.accent} opacity={0.12} />
      {children}
    </CineCanvas>
  );
};
