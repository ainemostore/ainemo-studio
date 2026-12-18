/**
 * STUDIO 3D EXPLAINER DOCUMENTARY — DUNIA 3D "MEJA INVESTIGASI" (keputusan pemilik 2026-12-18 no. 1, tahap 2).
 *
 * Satu dunia 3D untuk seluruh video: meja kerja panjang penuh bukti (kertas bertulisan, polaroid, map arsip, peta, pena,
 * klip kertas, paku tekan + benang merah, cangkir kopi, kaca pembesar, catatan tempel) di bawah cahaya lampu meja.
 * Setiap adegan punya STASIUN di meja; kamera TIDAK PERNAH melompat: adegan ke-i dimulai tepat di stasiun adegan i-1 lalu
 * meluncur ke stasiunnya sendiri (transisi = gerak kamera), kemudian terus melayang pelan + getar genggam halus.
 * Benda di sekitar stasiun dibuat deterministik dari nomor stasiun, sehingga adegan yang bersebelahan melihat benda yang sama.
 *
 * Isi 2D adegan (foto, kartu bukti, grafik) "tergeletak di meja": lapisannya digeser mengikuti kamera (`geserKonten`).
 * Semua gerak diturunkan dari frame Remotion (tanpa useFrame / Math.random).
 */
import { useThree } from "@react-three/fiber";
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { CineCanvas } from "../cinematic/stage.tsx";

export type Suasana = "terang" | "gelap";
const TINGGI = 9.5; // tinggi kamera di atas meja
const FOV = 40;
const DATANG = 0.85; // detik kamera meluncur dari stasiun lalu

/** posisi stasiun adegan ke-i di meja (x kiri-kanan, z menjauh) */
export const stasiun = (i: number): [number, number] => {
  if (i < 0) return [0.8, 5.2];
  const x = (random(`stasiun-x${i}`) - 0.5) * 6;
  return [x, -i * 5.2];
};

/** pose kamera adegan (detik t dalam adegan) */
export const poseKamera = (index: number, t: number, dur: number) => {
  const [ax, az] = stasiun(index - 1);
  const [bx, bz] = stasiun(index);
  const u = interpolate(t, [0, DATANG], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  // melayang pelan setelah tiba (arah bergantian per adegan) + dorong masuk tipis
  const arah = index % 2 ? 1 : -1;
  const lay = Math.max(0, t - DATANG) / Math.max(1, dur);
  const x = ax + (bx - ax) * u + arah * lay * 0.55 + Math.sin(t * 1.3 + index) * 0.018;
  const z = az + (bz - az) * u - lay * 0.35 + Math.cos(t * 1.1 + index * 2) * 0.014;
  // ketinggian: sedikit naik di tengah perjalanan (rasa "terbang di atas meja"), lalu turun mendekat selama adegan
  const naik = Math.sin(Math.PI * u) * (Math.hypot(bx - ax, bz - az) > 0.1 ? 0.9 : 0);
  const h = TINGGI + naik - lay * 0.5;
  return { x, z, h, miring: arah * 0.02 * Math.sin(Math.PI * u) };
};

/** piksel layar per satuan dunia di bidang meja (kamera lurus ke bawah, FOV vertikal) */
const pxPerUnit = (h: number) => 1920 / (2 * h * Math.tan(((FOV / 2) * Math.PI) / 180));

/** geseran lapisan 2D agar isi adegan "menempel" di meja: px relatif terhadap posisi akhir kamera di stasiun */
export const geserKonten = (index: number, t: number, dur: number) => {
  const p = poseKamera(index, t, dur);
  const [bx, bz] = stasiun(index);
  const k = pxPerUnit(p.h);
  const skala = TINGGI / p.h;
  return { dx: -(p.x - bx) * k, dy: -(p.z - bz) * k, skala };
};

// ------------------------------------------------------------------ tekstur prosedural (kanvas 2D, deterministik)
const kanvas = (w: number, h: number, gambar: (c: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d");
  if (!c) throw new Error("Canvas 2D tidak tersedia untuk tekstur meja");
  gambar(c);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
};

const teksturMeja = (gelap: boolean) => {
  const t = kanvas(1024, 1024, (c) => {
    c.fillStyle = gelap ? "#3a2c22" : "#c9c2b6";
    c.fillRect(0, 0, 1024, 1024);
    if (gelap) {
      // serat kayu gelap
      for (let i = 0; i < 260; i++) {
        const y = random(`kayu${i}`) * 1024;
        c.strokeStyle = `rgba(${20 + random(`kr${i}`) * 30},${12 + random(`kg${i}`) * 16},8,${0.18 + random(`ka${i}`) * 0.25})`;
        c.lineWidth = 1 + random(`kw${i}`) * 3;
        c.beginPath();
        c.moveTo(0, y);
        for (let x = 0; x <= 1024; x += 64) c.lineTo(x, y + Math.sin(x / 140 + i) * 6 + (random(`kj${i}${x}`) - 0.5) * 3);
        c.stroke();
      }
      // simpul kayu + goresan lebar (fitur besar agar meja tidak terbaca polos)
      for (let i = 0; i < 26; i++) {
        c.strokeStyle = `rgba(14,8,4,${0.25 + random(`ks${i}`) * 0.25})`;
        c.lineWidth = 2 + random(`ksw${i}`) * 3;
        c.beginPath();
        c.ellipse(random(`ksx${i}`) * 1024, random(`ksy${i}`) * 1024, 14 + random(`ksr${i}`) * 26, 6 + random(`kss${i}`) * 10, 0, 0, Math.PI * 2);
        c.stroke();
      }
    } else {
      // beton/kertas abu hangat: noda besar, retak rambut, goresan — terbaca bertekstur dari jauh
      for (let i = 0; i < 140; i++) {
        const v = random(`bb${i}`);
        c.fillStyle = v > 0.5 ? `rgba(255,250,240,${0.07 + v * 0.07})` : `rgba(70,60,48,${0.06 + v * 0.08})`;
        c.beginPath();
        c.ellipse(random(`bbx${i}`) * 1024, random(`bby${i}`) * 1024, 10 + random(`bbr${i}`) * 34, 8 + random(`bbs${i}`) * 26, random(`bbt${i}`) * 3, 0, Math.PI * 2);
        c.fill();
      }
      for (let i = 0; i < 70; i++) {
        c.strokeStyle = `rgba(55,46,36,${0.16 + random(`gr${i}`) * 0.2})`;
        c.lineWidth = 1.5 + random(`grw${i}`) * 2;
        c.beginPath();
        let x = random(`grx${i}`) * 1024;
        let y = random(`gry${i}`) * 1024;
        c.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += (random(`grdx${i}${k}`) - 0.5) * 70;
          y += (random(`grdy${i}${k}`) - 0.5) * 70;
          c.lineTo(x, y);
        }
        c.stroke();
      }
      for (let i = 0; i < 9000; i++) {
        const v = random(`bt${i}`);
        c.fillStyle = v > 0.5 ? `rgba(255,255,255,${0.05 + v * 0.06})` : `rgba(60,52,44,${0.04 + v * 0.08})`;
        c.fillRect(random(`bx${i}`) * 1024, random(`by${i}`) * 1024, 2 + v * 3, 2 + v * 3);
      }
      for (let i = 0; i < 40; i++) {
        c.fillStyle = `rgba(90,80,66,${0.04 + random(`noda${i}`) * 0.05})`;
        c.beginPath();
        c.ellipse(random(`nx${i}`) * 1024, random(`ny${i}`) * 1024, 30 + random(`nr${i}`) * 90, 20 + random(`ns${i}`) * 60, random(`nt${i}`) * 3, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 18);
  return t;
};

/** kertas bertulisan: baris "teks" abu, kadang judul tebal, coretan stabilo, lingkaran tinta merah */
const teksturKertas = (seed: string, warna = "#f4f1ea") =>
  kanvas(256, 340, (c) => {
    c.fillStyle = warna;
    c.fillRect(0, 0, 256, 340);
    c.fillStyle = "rgba(30,34,48,.85)";
    c.fillRect(22, 24, 120 + random(`${seed}j`) * 80, 14);
    for (let i = 0; i < 16; i++) {
      const y = 58 + i * 16;
      const w = 150 + random(`${seed}b${i}`) * 70;
      c.fillStyle = "rgba(60,64,80,.55)";
      c.fillRect(22, y, w, 5);
      if (random(`${seed}s${i}`) > 0.88) {
        c.fillStyle = "rgba(255,213,30,.55)";
        c.fillRect(20, y - 4, w * 0.6, 12);
      }
    }
    if (random(`${seed}m`) > 0.5) {
      c.strokeStyle = "rgba(209,48,42,.85)";
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(90 + random(`${seed}mx`) * 80, 120 + random(`${seed}my`) * 120, 46, 20, -0.15, 0.3, Math.PI * 2.05);
      c.stroke();
    }
  });

const teksturFoto = (seed: string) =>
  kanvas(200, 200, (c) => {
    // foto "arsip" buram: gradasi teal-oranye + bentuk gelap (tanpa gambar nyata)
    const g = c.createLinearGradient(0, 0, 200, 200);
    g.addColorStop(0, `hsl(${180 + random(`${seed}h`) * 30},25%,${30 + random(`${seed}l`) * 15}%)`);
    g.addColorStop(1, `hsl(${25 + random(`${seed}h2`) * 15},35%,${35 + random(`${seed}l2`) * 15}%)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 200, 200);
    c.fillStyle = "rgba(10,14,18,.55)";
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.ellipse(30 + random(`${seed}e${i}`) * 140, 90 + random(`${seed}f${i}`) * 90, 18 + random(`${seed}g${i}`) * 40, 30 + random(`${seed}k${i}`) * 50, 0, 0, Math.PI * 2);
      c.fill();
    }
  });

const teksturPeta = () =>
  kanvas(512, 380, (c) => {
    c.fillStyle = "#e6dcc3";
    c.fillRect(0, 0, 512, 380);
    c.fillStyle = "#b8c9c2";
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      const cx = 40 + random(`pt${i}`) * 440;
      const cy = 40 + random(`pu${i}`) * 300;
      for (let a = 0; a <= 20; a++) {
        const r = 30 + random(`pr${i}${a}`) * 50;
        const ang = (a / 20) * Math.PI * 2;
        if (a) c.lineTo(cx + Math.cos(ang) * r * 1.4, cy + Math.sin(ang) * r);
        else c.moveTo(cx + Math.cos(ang) * r * 1.4, cy + Math.sin(ang) * r);
      }
      c.fill();
    }
    c.strokeStyle = "rgba(80,70,50,.35)";
    c.lineWidth = 1;
    for (let x = 0; x < 512; x += 48) c.strokeRect(x, 0, 48, 380);
    c.strokeStyle = "rgba(209,48,42,.9)";
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(300, 190, 60, 36, 0.2, 0.2, Math.PI * 2.1);
    c.stroke();
  });

// ------------------------------------------------------------------ benda di meja (semua gabungan, bukan primitif tunggal)
type V3 = [number, number, number];
const Kertas: React.FC<{ at: V3; rot: number; seed: string; besar?: number; warna?: string }> = ({ at, rot, seed, besar = 1, warna }) => {
  const tex = useMemo(() => teksturKertas(seed, warna), [seed, warna]);
  return (
    <group position={at} rotation={[0, rot, 0]} scale={besar}>
      <mesh position={[0, 0.004, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.006, 2]} />
        <meshStandardMaterial map={tex} roughness={0.92} />
      </mesh>
      {/* lipatan/bayangan sudut terangkat */}
      <mesh position={[0.6, 0.0085, -0.85]} rotation={[0, 0.7, 0]}>
        <boxGeometry args={[0.32, 0.002, 0.32]} />
        <meshStandardMaterial color={warna ?? "#ece8de"} roughness={0.95} />
      </mesh>
    </group>
  );
};

const Polaroid: React.FC<{ at: V3; rot: number; seed: string }> = ({ at, rot, seed }) => {
  const tex = useMemo(() => teksturFoto(seed), [seed]);
  return (
    <group position={at} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.006, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 0.012, 1.08]} />
        <meshStandardMaterial color="#f7f5ef" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.0131, -0.08]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.78, 0.78]} />
        <meshStandardMaterial map={tex} roughness={0.35} />
      </mesh>
      {/* selotip */}
      <mesh position={[0, 0.016, -0.56]} rotation={[0, 0.2, 0]}>
        <boxGeometry args={[0.36, 0.003, 0.12]} />
        <meshStandardMaterial color="#efe6b8" transparent opacity={0.7} roughness={0.4} />
      </mesh>
    </group>
  );
};

const MapArsip: React.FC<{ at: V3; rot: number; seed: string }> = ({ at, rot, seed }) => (
  <group position={at} rotation={[0, rot, 0]}>
    <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
      <boxGeometry args={[2.1, 0.04, 1.6]} />
      <meshStandardMaterial color="#c9a86a" roughness={0.85} />
    </mesh>
    {/* tab map + kertas menyembul */}
    <mesh position={[-0.55, 0.017, -0.87]} castShadow>
      <boxGeometry args={[0.7, 0.034, 0.18]} />
      <meshStandardMaterial color="#c4a263" roughness={0.85} />
    </mesh>
    {/* kertas di atas map (bukan di dalamnya): 0,042–0,048 di atas permukaan map 0,040 */}
    <mesh position={[0.12, 0.045, 0.1]} rotation={[0, 0.06 * (random(seed) - 0.5), 0]}>
      <boxGeometry args={[1.9, 0.006, 1.4]} />
      <meshStandardMaterial color="#f1ede2" roughness={0.95} />
    </mesh>
    <mesh position={[0, 0.0505, 0.2]}>
      <boxGeometry args={[0.9, 0.003, 0.16]} />
      <meshStandardMaterial color="#d1302a" roughness={0.6} />
    </mesh>
  </group>
);

const Pena: React.FC<{ at: V3; rot: number }> = ({ at, rot }) => (
  <group position={at} rotation={[0, rot, Math.PI / 2]}>
    <mesh castShadow>
      <cylinderGeometry args={[0.045, 0.045, 1.2, 16]} />
      <meshStandardMaterial color="#1b2340" metalness={0.3} roughness={0.35} />
    </mesh>
    <mesh position={[0, -0.68, 0]} castShadow>
      <coneGeometry args={[0.045, 0.16, 16]} />
      <meshStandardMaterial color="#c8c8c8" metalness={0.9} roughness={0.2} />
    </mesh>
    <mesh position={[0.05, 0.35, 0]}>
      <boxGeometry args={[0.02, 0.4, 0.03]} />
      <meshStandardMaterial color="#c8c8c8" metalness={0.9} roughness={0.2} />
    </mesh>
  </group>
);

const Cangkir: React.FC<{ at: V3; gelap: boolean }> = ({ at, gelap }) => (
  <group position={at}>
    <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.36, 0.32, 0.56, 32, 1, true]} />
      <meshStandardMaterial color={gelap ? "#e9e4d8" : "#2b2f3a"} roughness={0.35} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, 0.02, 0]}>
      <cylinderGeometry args={[0.32, 0.32, 0.04, 32]} />
      <meshStandardMaterial color={gelap ? "#e9e4d8" : "#2b2f3a"} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.33, 32]} />
      <meshStandardMaterial color="#3b2416" roughness={0.15} />
    </mesh>
    <mesh position={[0.42, 0.3, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <torusGeometry args={[0.13, 0.04, 12, 24, Math.PI]} />
      <meshStandardMaterial color={gelap ? "#e9e4d8" : "#2b2f3a"} roughness={0.35} />
    </mesh>
    {/* noda lingkar kopi di meja */}
    <mesh position={[0.7, 0.004, 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.28, 0.32, 40]} />
      <meshStandardMaterial color="#6b4a2c" transparent opacity={0.28} />
    </mesh>
  </group>
);

const KacaPembesar: React.FC<{ at: V3; rot: number }> = ({ at, rot }) => (
  <group position={at} rotation={[0, rot, 0]}>
    <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <torusGeometry args={[0.42, 0.05, 16, 48]} />
      <meshStandardMaterial color="#20232b" metalness={0.6} roughness={0.3} />
    </mesh>
    <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.4, 40]} />
      <meshPhysicalMaterial color="#dfeef2" transmission={0.9} roughness={0.05} thickness={0.1} transparent opacity={0.35} />
    </mesh>
    <mesh position={[0.78, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.06, 0.07, 0.75, 16]} />
      <meshStandardMaterial color="#5a3a22" roughness={0.6} />
    </mesh>
  </group>
);

const KlipKertas: React.FC<{ at: V3; rot: number }> = ({ at, rot }) => (
  <group position={at} rotation={[-Math.PI / 2, 0, rot]}>
    {[0.1, 0.065].map((r, i) => (
      <mesh key={i} position={[i * 0.03, 0, 0.005]}>
        <torusGeometry args={[r, 0.008, 8, 24, Math.PI]} />
        <meshStandardMaterial color="#b8bcc4" metalness={0.95} roughness={0.25} />
      </mesh>
    ))}
    <mesh position={[0.1, -0.16, 0.005]}>
      <boxGeometry args={[0.016, 0.32, 0.016]} />
      <meshStandardMaterial color="#b8bcc4" metalness={0.95} roughness={0.25} />
    </mesh>
  </group>
);

const CatatanTempel: React.FC<{ at: V3; rot: number; warna: string }> = ({ at, rot, warna }) => (
  <group position={at} rotation={[0, rot, 0]}>
    <mesh position={[0, 0.006, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.7, 0.008, 0.7]} />
      <meshStandardMaterial color={warna} roughness={0.8} />
    </mesh>
    {[0, 1, 2].map((i) => (
      <mesh key={i} position={[-0.05, 0.0115, -0.15 + i * 0.13]}>
        <boxGeometry args={[0.45 - i * 0.08, 0.001, 0.03]} />
        <meshStandardMaterial color="#2a2a40" roughness={0.9} />
      </mesh>
    ))}
  </group>
);

const PakuBenang: React.FC<{ titik: V3[] }> = ({ titik }) => {
  const tabung = useMemo(() => {
    const pts = titik.map((p) => new THREE.Vector3(p[0], 0.1, p[2]));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.1), 64, 0.014, 6, false);
  }, [titik]);
  return (
    <group>
      <mesh geometry={tabung} castShadow>
        <meshStandardMaterial color="#c4161c" roughness={0.6} />
      </mesh>
      {titik.map((p, i) => (
        <group key={i} position={[p[0], 0, p[2]]}>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.12, 8]} />
            <meshStandardMaterial color="#c8c8c8" metalness={0.9} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.14, 0]} castShadow>
            <sphereGeometry args={[0.07, 16, 12]} />
            <meshStandardMaterial color="#d1302a" roughness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const PetaMeja: React.FC<{ at: V3; rot: number }> = ({ at, rot }) => {
  const tex = useMemo(() => teksturPeta(), []);
  return (
    <group position={at} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.004, 0]} receiveShadow castShadow>
        <boxGeometry args={[3, 0.006, 2.2]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
      {/* lipatan peta */}
      {[-0.75, 0.75].map((x) => (
        <mesh key={x} position={[x, 0.008, 0]}>
          <boxGeometry args={[0.02, 0.001, 2.2]} />
          <meshStandardMaterial color="#b9ae94" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
};

/** benda di sekitar satu stasiun (deterministik dari nomor stasiun) */
/**
 * Benda di sekitar satu stasiun (deterministik dari nomor stasiun).
 * ANTI KEDIP (z-fighting, temuan pemilik 2026-12-18): setiap benda pipih punya LAPISAN KETINGGIAN SENDIRI (selisih 0,02 unit,
 * + geser 0,007 per stasiun) sehingga tidak ada dua permukaan yang sejajar di ketinggian sama atau saling menembus.
 * Map/peta (tebal) di lapisan dasar; kertas, polaroid, catatan, klip di atasnya; pena & cangkir di puncak tumpukan.
 */
const BendaStasiun: React.FC<{ i: number; gelap: boolean }> = ({ i, gelap }) => {
  const [sx, sz] = stasiun(i);
  const r = (k: string) => random(`st${i}-${k}`);
  const tepi = (k: string, lebar = 1.7) => (r(k) > 0.5 ? 1 : -1) * (lebar + r(`${k}d`) * 0.9);
  const warnaTempel = ["#ffd51e", "#ff9cc4", "#9fe3c2"][Math.floor(r("wt") * 3)];
  const L = (n: number) => 0.055 + n * 0.02 + (i % 3) * 0.007; // lapisan benda pipih (di atas map setebal 0,045)
  const PUNCAK = L(12) + 0.02;
  return (
    <group position={[sx, 0, sz]}>
      {/* lapisan dasar: map arsip / peta lipat */}
      {r("map") > 0.35 ? <MapArsip at={[tepi("m", 2.2), 0.001 + (i % 3) * 0.002, (r("mz") - 0.5) * 5]} rot={(r("mr") - 0.5) * 0.7} seed={`m${i}`} /> : <PetaMeja at={[tepi("m", 2.4), 0.001, (r("mz") - 0.5) * 5]} rot={(r("mr") - 0.5) * 0.4} />}
      <MapArsip at={[(r("at1") > 0.5 ? 1 : -1) * (1.3 + r("at1d") * 0.7), 0.002 + (i % 3) * 0.002, -3.2 - r("at1z") * 0.4]} rot={(r("at1r") - 0.5) * 0.6} seed={`ma${i}`} />
      {/* tumpukan kertas tepat di bawah isi adegan (alas "bukti") */}
      <Kertas at={[0.1, L(0), 0]} rot={(r("k0") - 0.5) * 0.3} seed={`k${i}a`} besar={1.5} />
      <Kertas at={[-0.4, L(1), 0.4]} rot={(r("k1") - 0.5) * 0.5} seed={`k${i}b`} besar={1.3} warna="#ebe5d6" />
      {/* tepi kiri/kanan stasiun */}
      <Kertas at={[tepi("k2", 1.9), L(2), (r("k2z") - 0.5) * 6]} rot={(r("k2r") - 0.5) * 1.2} seed={`k${i}c`} />
      <Kertas at={[(r("at0") - 0.5) * 2.6, L(3), -3.0 - r("at0z") * 0.5]} rot={(r("at0r") - 0.5) * 1.2} seed={`ka${i}a`} warna="#ece5d4" />
      <Kertas at={[(r("bw0") - 0.5) * 2.4, L(4), 2.7 + r("bw0z") * 0.6]} rot={(r("bw0r") - 0.5) * 1.4} seed={`kb${i}a`} />
      <Polaroid at={[tepi("p", 1.6), L(5), (r("pz") - 0.5) * 6]} rot={(r("pr") - 0.5) * 0.8} seed={`p${i}`} />
      <Polaroid at={[(r("bw1") > 0.5 ? 1 : -1) * (1.2 + r("bw1d") * 0.6), L(6), 2.9 + r("bw1z") * 0.5]} rot={(r("bw1r") - 0.5) * 0.9} seed={`pb${i}`} />
      <CatatanTempel at={[tepi("t", 1.5), L(8), (r("tz") - 0.5) * 6.4]} rot={(r("tr") - 0.5) * 0.6} warna={warnaTempel} />
      <CatatanTempel at={[(r("bw2") > 0.5 ? -1 : 1) * (0.9 + r("bw2d") * 0.8), L(9), 2.4 + r("bw2z") * 0.7]} rot={(r("bw2r") - 0.5) * 0.8} warna={["#ffd51e", "#ff9cc4", "#9fe3c2"][(i + 1) % 3]} />
      <KlipKertas at={[tepi("kl", 1.4), L(10), (r("klz") - 0.5) * 6]} rot={r("klr") * 3} />
      <KlipKertas at={[(r("bw4") - 0.5) * 2.6, L(11), 2.5 + r("bw4z") * 0.8]} rot={r("bw4r") * 3} />
      {/* puncak tumpukan: benda 3D tebal */}
      {i % 3 === 0 ? <Cangkir at={[tepi("c", 2.0), PUNCAK, (r("cz") - 0.5) * 5]} gelap={gelap} /> : null}
      {i % 3 === 1 ? <KacaPembesar at={[tepi("kp", 1.9), PUNCAK, (r("kpz") - 0.5) * 5]} rot={r("kpr") * 3} /> : null}
      <Pena at={[tepi("pn", 1.6), PUNCAK + 0.05, (r("pnz") - 0.5) * 6.4]} rot={r("pnr") * 3} />
      <Pena at={[(r("bw3") - 0.5) * 1.6, PUNCAK + 0.05, 3.2 + r("bw3z") * 0.4]} rot={r("bw3r") * 3} />
      {/* benang merah menghubungkan bukti di tepi stasiun dengan stasiun berikutnya (di atas tumpukan) */}
      <group position={[0, PUNCAK, 0]}>
        <PakuBenang titik={[[tepi("b1", 1.8), 0, -2.4], [tepi("b2", 1.7), 0, 1.2], [stasiun(i + 1)[0] - sx + tepi("b3", 2.5) * 0.4, 0, stasiun(i + 1)[1] - sz + 1.4]]} />
      </group>
    </group>
  );
};


/** lampu sorot meja; target ikut dimasukkan ke adegan agar arah sorot benar */
const LampuMeja: React.FC<{ at: V3; gelap: boolean }> = ({ at, gelap }) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.set(at[0], at[1], at[2]);
  target.updateMatrixWorld();
  return (
    <>
      <primitive object={target} />
      <spotLight position={[at[0] - 2.5, 7, at[2] + 2]} target={target} angle={0.62} penumbra={0.85} intensity={gelap ? 90 : 45} distance={30} decay={1.6} color="#ffe2b8" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} />
    </>
  );
};

const KameraMeja: React.FC<{ index: number; dur: number }> = ({ index, dur }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const p = poseKamera(index, frame / fps, dur);
  camera.fov = FOV;
  camera.near = 1;
  camera.far = 40;
  camera.position.set(p.x, p.h, p.z + 0.35);
  camera.up.set(Math.sin(p.miring), 0, -Math.cos(p.miring));
  camera.lookAt(p.x, 0, p.z);
  camera.updateProjectionMatrix();
  camera.userData.focus = p.h;
  return null;
};

/** latar 3D adegan studio 3D Explainer Documentary (dunia meja investigasi menerus) */
export const DuniaMeja: React.FC<{ index: number; dur: number; suasana: Suasana }> = ({ index, dur, suasana }) => {
  const gelap = suasana === "gelap";
  const tex = useMemo(() => teksturMeja(gelap), [gelap]);
  const [sx, sz] = stasiun(index);
  const bg = gelap ? "#0d0b09" : "#8f897f";
  return (
    <CineCanvas bg={bg} exposure={gelap ? 0.95 : 0.92} env={gelap ? 0.2 : 0.4} fx={{ bloom: gelap ? 0.5 : 0.25, dof: 0.6, grain: 0.5, shadows: true, grade: gelap ? 0.6 : 0.35 }}>
      <KameraMeja index={index} dur={dur} />
      <hemisphereLight args={[gelap ? "#8a7a66" : "#f3e7d2", gelap ? "#0a0806" : "#4a443b", gelap ? 0.3 : 0.55]} />
      {/* lampu meja: kolam cahaya hangat mengikuti stasiun */}
      <LampuMeja at={[sx, 0, sz]} gelap={gelap} />
      <directionalLight position={[4, 10, 6]} intensity={gelap ? 0.15 : 0.45} color="#dfe8ff" />
      {/* meja panjang */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -30]} receiveShadow>
        <planeGeometry args={[30, 90]} />
        <meshStandardMaterial map={tex} roughness={gelap ? 0.55 : 0.85} metalness={0} />
      </mesh>
      {[index - 1, index, index + 1].filter((i) => i >= 0).map((i) => (
        <BendaStasiun key={i} i={i} gelap={gelap} />
      ))}
    </CineCanvas>
  );
};

/** vinyet + cahaya lampu (lapisan DOM di atas dunia 3D, tanpa filter pada kanvas) */
export const CahayaMeja: React.FC<{ suasana: Suasana }> = ({ suasana }) => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      background:
        suasana === "gelap"
          ? "radial-gradient(ellipse 80% 60% at 45% 40%, rgba(255,200,140,.10) 0%, rgba(0,0,0,0) 45%, rgba(0,0,0,.72) 100%)"
          : "radial-gradient(ellipse 85% 65% at 45% 40%, rgba(255,226,180,.06) 0%, rgba(0,0,0,0) 50%, rgba(40,30,20,.5) 100%)",
    }}
  />
);
