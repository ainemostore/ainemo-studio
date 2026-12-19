/**
 * BENDA DASAR untuk perakit gerak (Pabrik Adegan tahap 1, 2026-12-19): benda prosedural yang dipegang & dipakai tokoh.
 * Bentuk ASLI, bukan simbol (CLAUDE.md cara kerja no. 12a): nasi = ratusan butir lonjong putih, bukan bola.
 *
 * Konvensi "di tangan" (prop `held` Kapsul): sumbu +y = arah tangan (pergelangan → jari), +z = normal telapak,
 * +x = y × z. Benda tegak yang digenggam dari samping (gelas, botol) bersumbu tegak di sepanjang ±x (tangan kanan +x).
 * Konvensi "di dunia": titik asal di dasar benda, tegak +y.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { random } from "remotion";

const gc = new Map<string, THREE.BufferGeometry>();
const G = <T extends THREE.BufferGeometry>(k: string, f: () => T): T => {
  let g = gc.get(k) as T | undefined;
  if (!g) {
    g = f();
    gc.set(k, g);
  }
  return g;
};
const mc = new Map<string, THREE.Material>();
const Mt = <T extends THREE.Material>(k: string, f: () => T): T => {
  let m = mc.get(k) as T | undefined;
  if (!m) {
    m = f();
    mc.set(k, m);
  }
  return m;
};
const keramik = () => Mt("keramik", () => new THREE.MeshPhysicalMaterial({ color: "#f4f1ea", roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
const logam = () => Mt("logam", () => new THREE.MeshStandardMaterial({ color: "#d9dde2", roughness: 0.22, metalness: 0.95 }));
const kaca = () => Mt("kaca", () => new THREE.MeshPhysicalMaterial({ color: "#eaf4f8", roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.5, clearcoat: 1, side: THREE.DoubleSide }));
const air = () => Mt("air", () => new THREE.MeshPhysicalMaterial({ color: "#d7eef7", roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.6 }));
const butirMat = () => Mt("butir", () => new THREE.MeshStandardMaterial({ color: "#fbfaf4", roughness: 0.55, emissive: "#2a2a26", emissiveIntensity: 0.05 }));

// ------------------------------------------------------------------ NASI: butir lonjong asli
/** satu butir nasi matang: ±6,5 × 2,2 mm, lonjong agak pipih */
const butirGeo = () => G("butir", () => {
  const g = new THREE.SphereGeometry(1, 8, 6);
  g.scale(0.0011, 0.0033, 0.0011);
  return g;
});
/**
 * Gundukan butir nasi (instanced). `n` butir di dalam kubah berjari-jari `r` & tinggi `h`; `ambil` 0..1 = bagian yang sudah
 * disendok (butir di sisi depan hilang lebih dulu). Seed tetap → bentuk sama tiap frame.
 */
export const GundukanNasi: React.FC<{ r: number; h: number; n?: number; seed?: string; ambil?: number }> = ({ r, h, n = 900, seed = "nasi", ambil = 0 }) => {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(butirGeo(), butirMat(), n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      // sebar seragam dalam kubah: jari-jari ~ sqrt, tinggi mengikuti profil kubah
      const a = random(`${seed}a${i}`) * Math.PI * 2;
      const rr = Math.sqrt(random(`${seed}r${i}`)) * r;
      const prof = Math.sqrt(Math.max(0, 1 - (rr / r) ** 2));
      const y = prof * h * random(`${seed}y${i}`) ** 0.6;
      o.position.set(Math.cos(a) * rr, y + 0.0012, Math.sin(a) * rr);
      o.rotation.set(random(`${seed}p${i}`) * Math.PI, random(`${seed}q${i}`) * Math.PI, random(`${seed}s${i}`) * Math.PI);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }, [n, r, h, seed]);
  mesh.count = Math.max(0, Math.round(n * (1 - 0.35 * ambil)));
  return <primitive object={mesh} />;
};

// ------------------------------------------------------------------ PIRING
export const Piring: React.FC<{ r?: number; nasi?: number; ambil?: number }> = ({ r = 0.12, nasi = 1, ambil = 0 }) => {
  const geo = useMemo(
    () =>
      G(`piring${r}`, () => {
        // profil piring: dasar rata, tepi melengkung naik
        const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r * 0.62, 0), new THREE.Vector2(r * 0.7, 0.006), new THREE.Vector2(r * 0.92, 0.016), new THREE.Vector2(r, 0.02), new THREE.Vector2(r * 0.99, 0.024), new THREE.Vector2(r * 0.9, 0.019), new THREE.Vector2(r * 0.66, 0.009), new THREE.Vector2(0, 0.006)];
        return new THREE.LatheGeometry(pts, 64);
      }),
    [r],
  );
  return (
    <group>
      <mesh geometry={geo} material={keramik()} castShadow receiveShadow />
      {nasi > 0 ? (
        <group position={[0, 0.006, 0]}>
          <GundukanNasi r={r * 0.55} h={0.045 * nasi} seed={`piring${r}`} ambil={ambil} />
        </group>
      ) : null}
    </group>
  );
};

// ------------------------------------------------------------------ SENDOK (geometri sepanjang +y; mangkuk di ujung +y)
export const Sendok: React.FC<{ isi?: boolean }> = ({ isi = false }) => {
  const gagang = G("sendok-gagang", () => {
    const g = new THREE.BoxGeometry(0.012, 0.13, 0.003);
    g.translate(0, 0.01, 0);
    return g;
  });
  const mangkuk = G("sendok-mangkuk", () => {
    const g = new THREE.SphereGeometry(0.02, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(0.8, 1.2, 0.35);
    g.rotateX(Math.PI / 2);
    return g;
  });
  return (
    <group>
      <mesh geometry={gagang} material={logam()} castShadow />
      <mesh geometry={mangkuk} material={logam()} position={[0, 0.098, 0]} castShadow />
      {isi ? (
        <group position={[0, 0.098, 0.004]} rotation={[-Math.PI / 2, 0, 0]}>
          <GundukanNasi r={0.014} h={0.012} n={70} seed="suapan" />
        </group>
      ) : null}
    </group>
  );
};

// ------------------------------------------------------------------ GELAS (dunia: tegak +y) + air
export const Gelas: React.FC<{ isi?: number; miring?: number }> = ({ isi = 0.75 }) => {
  const dinding = G("gelas", () => new THREE.CylinderGeometry(0.036, 0.031, 0.11, 40, 1, true));
  const dasar = G("gelas-dasar", () => new THREE.CylinderGeometry(0.031, 0.031, 0.008, 40));
  return (
    <group>
      <mesh geometry={dinding} material={kaca()} position={[0, 0.055, 0]} />
      {/* bibir gelas: cincin terang agar bentuk gelas terbaca */}
      <mesh position={[0, 0.11, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.036, 0.0018, 8, 40]} />
        <meshStandardMaterial color="#ffffff" roughness={0.1} metalness={0.2} />
      </mesh>
      <mesh geometry={dasar} material={kaca()} position={[0, 0.004, 0]} />
      {isi > 0.01 ? (
        <mesh material={air()} position={[0, 0.008 + (0.095 * isi) / 2, 0]}>
          <cylinderGeometry args={[0.031 + 0.004 * isi, 0.03, 0.095 * isi, 32]} />
        </mesh>
      ) : null}
    </group>
  );
};

// ------------------------------------------------------------------ BOTOL (dunia: tegak +y)
export const Botol: React.FC<{ warna?: string }> = ({ warna = "#3a8fd9" }) => {
  const badan = G("botol", () => {
    const pts = [0, 0.03, 0.032, 0.032, 0.03, 0.02, 0.013, 0.013, 0.014].map((x, i) => new THREE.Vector2(x, [0, 0.002, 0.02, 0.13, 0.15, 0.175, 0.19, 0.205, 0.21][i]));
    return new THREE.LatheGeometry(pts, 40);
  });
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ color: warna, roughness: 0.1, transmission: 0.5, transparent: true, opacity: 0.85 }), [warna]);
  return (
    <group>
      <mesh geometry={badan} material={m} castShadow />
      <mesh position={[0, 0.215, 0]} castShadow>
        <cylinderGeometry args={[0.015, 0.015, 0.014, 20]} />
        <meshStandardMaterial color="#eaeaea" roughness={0.4} />
      </mesh>
    </group>
  );
};

// ------------------------------------------------------------------ BOLA
export const Bola: React.FC<{ r?: number; warna?: string }> = ({ r = 0.045, warna = "#e8572a" }) => (
  <mesh castShadow position={[0, r, 0]}>
    <sphereGeometry args={[r, 32, 20]} />
    <meshStandardMaterial color={warna} roughness={0.45} />
  </mesh>
);

// ------------------------------------------------------------------ PANEL: tombol merah & kenop putar (di dunia)
export const PanelTombol: React.FC<{ tekan?: number; putar?: number }> = ({ tekan = 0, putar = 0 }) => (
  <group>
    <mesh castShadow receiveShadow position={[0, 0.06, 0]}>
      <boxGeometry args={[0.22, 0.12, 0.12]} />
      <meshStandardMaterial color="#3b4048" roughness={0.5} metalness={0.3} />
    </mesh>
    {/* tombol merah (kiri panel) */}
    <mesh position={[0.05, 0.125 - 0.006 * tekan, 0]} castShadow>
      <cylinderGeometry args={[0.022, 0.022, 0.016, 28]} />
      <meshStandardMaterial color="#e23a3a" roughness={0.35} emissive="#ff2a2a" emissiveIntensity={0.25 + 0.9 * tekan} />
    </mesh>
    {/* kenop putar (kanan panel) */}
    <group position={[-0.055, 0.13, 0]} rotation={[0, putar, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.022, 0.025, 0.024, 24]} />
        <meshStandardMaterial color="#d8dbe0" roughness={0.3} metalness={0.8} />
      </mesh>
      <mesh position={[0, 0.013, 0.014]}>
        <boxGeometry args={[0.005, 0.004, 0.016]} />
        <meshStandardMaterial color="#e23a3a" />
      </mesh>
    </group>
  </group>
);

// ------------------------------------------------------------------ WADAH NASI SISA (Pabrik Adegan lapis 2, 2026-12-19)
// kotak makan plastik bening berembun + tutup biru, berisi butir nasi asli (GundukanNasi). Titik asal = dasar tengah.
export const WadahNasi: React.FC<{ dingin?: number }> = ({ dingin = 1 }) => {
  const plastik = Mt("wadah-plastik", () => new THREE.MeshPhysicalMaterial({ color: "#eef6fb", roughness: 0.35, transmission: 0.35, transparent: true, opacity: 0.55, clearcoat: 0.5, side: THREE.DoubleSide }));
  const tutup = Mt("wadah-tutup", () => new THREE.MeshStandardMaterial({ color: "#2f7fd6", roughness: 0.4 }));
  const W = 0.15;
  const D = 0.11;
  const H = 0.055;
  return (
    <group>
      {/* dinding & dasar (5 sisi) */}
      <mesh material={plastik} position={[0, 0.002, 0]} receiveShadow>
        <boxGeometry args={[W, 0.004, D]} />
      </mesh>
      {[
        [0, H / 2, D / 2, W, H, 0.003],
        [0, H / 2, -D / 2, W, H, 0.003],
        [W / 2, H / 2, 0, 0.003, H, D],
        [-W / 2, H / 2, 0, 0.003, H, D],
      ].map(([x, y, z, w, h, d], i) => (
        <mesh key={i} material={plastik} position={[x, y, z]}>
          <boxGeometry args={[w, h, d]} />
        </mesh>
      ))}
      {/* nasi di dalam (padat rata, seperti nasi sisa yang disimpan) */}
      <group position={[0, 0.004, 0]} scale={[1, 1, D / W]}>
        <GundukanNasi r={W * 0.47} h={H * 0.7} n={700} seed="wadah" />
      </group>
      {/* tutup biru dengan bibir & klip */}
      <mesh material={tutup} position={[0, H + 0.005, 0]} castShadow>
        <boxGeometry args={[W + 0.01, 0.01, D + 0.01]} />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} material={tutup} position={[(sx * (W + 0.012)) / 2, H - 0.008, 0]}>
          <boxGeometry args={[0.006, 0.022, 0.05]} />
        </mesh>
      ))}
      {/* embun dingin di tutup */}
      {dingin > 0 ? (
        <mesh position={[0, H + 0.0106, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W, D]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.18 * dingin} roughness={1} />
        </mesh>
      ) : null}
    </group>
  );
};

// ------------------------------------------------------------------ MICROWAVE (Pabrik Adegan lapis 2, 2026-12-19)
// badan logam, pintu kaca gelap (+z depan), panel tombol & layar di sisi +x. `nyala` 0..1 = lampu dalam + piring putar + layar.
export const Microwave: React.FC<{ nyala?: number; waktu?: number }> = ({ nyala = 0, waktu = 0 }) => {
  const W = 0.44;
  const H = 0.26;
  const D = 0.34;
  const badan = Mt("mw-badan", () => new THREE.MeshStandardMaterial({ color: "#e9ebee", roughness: 0.35, metalness: 0.55 }));
  const hitam = Mt("mw-hitam", () => new THREE.MeshStandardMaterial({ color: "#1d2024", roughness: 0.3, metalness: 0.2 }));
  const panelW = 0.11;
  return (
    <group>
      {/* badan berlubang: atas, bawah, belakang, dua sisi */}
      <mesh material={badan} position={[0, H - 0.01, 0]} castShadow>
        <boxGeometry args={[W, 0.02, D]} />
      </mesh>
      <mesh material={badan} position={[0, 0.01, 0]} receiveShadow>
        <boxGeometry args={[W, 0.02, D]} />
      </mesh>
      <mesh material={badan} position={[0, H / 2, -D / 2 + 0.01]}>
        <boxGeometry args={[W, H, 0.02]} />
      </mesh>
      <mesh material={badan} position={[-W / 2 + 0.01, H / 2, 0]}>
        <boxGeometry args={[0.02, H, D]} />
      </mesh>
      <mesh material={badan} position={[W / 2 - panelW / 2, H / 2, 0]}>
        <boxGeometry args={[panelW, H, D]} />
      </mesh>
      {/* ruang dalam + lampu */}
      <mesh position={[-panelW / 2, H / 2, -D / 2 + 0.022]}>
        <planeGeometry args={[W - panelW - 0.04, H - 0.04]} />
        <meshStandardMaterial color="#c9a86a" emissive="#ffcf7a" emissiveIntensity={0.05 + 1.4 * nyala} roughness={0.8} />
      </mesh>
      {nyala > 0.02 ? <pointLight position={[-panelW / 2, H * 0.7, 0]} intensity={0.25 * nyala} distance={0.5} color="#ffd08a" /> : null}
      {/* piring putar kaca */}
      <mesh position={[-panelW / 2, 0.024, 0.01]} rotation={[0, waktu * 1.5 * nyala, 0]} material={kaca()}>
        <cylinderGeometry args={[0.12, 0.12, 0.006, 40]} />
      </mesh>
      {/* pintu: bingkai hitam + kaca gelap tembus pandang + gagang */}
      <group position={[-panelW / 2, H / 2, D / 2]}>
        <mesh material={hitam}>
          <boxGeometry args={[W - panelW, H, 0.012]} />
        </mesh>
        <mesh position={[0, 0, 0.0065]}>
          <planeGeometry args={[W - panelW - 0.05, H - 0.06]} />
          <meshPhysicalMaterial color="#20242a" roughness={0.08} metalness={0.2} transparent opacity={0.55 - 0.25 * nyala} clearcoat={1} />
        </mesh>
        <mesh position={[(W - panelW) / 2 - 0.02, 0, 0.018]} material={badan}>
          <boxGeometry args={[0.012, H * 0.7, 0.012]} />
        </mesh>
      </group>
      {/* panel: layar + tombol */}
      <group position={[W / 2 - panelW / 2, 0, D / 2 + 0.002]}>
        <mesh position={[0, H - 0.05, 0]}>
          <planeGeometry args={[0.075, 0.03]} />
          <meshStandardMaterial color="#0b0f0c" emissive="#46ff8a" emissiveIntensity={0.15 + 1.2 * nyala} />
        </mesh>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[((i % 2) - 0.5) * 0.04, H - 0.095 - Math.floor(i / 2) * 0.03, 0.004]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.009, 0.009, 0.008, 16]} />
            <meshStandardMaterial color="#c9cdd3" roughness={0.3} metalness={0.6} />
          </mesh>
        ))}
        <mesh position={[0, 0.05, 0.004]}>
          <boxGeometry args={[0.07, 0.03, 0.008]} />
          <meshStandardMaterial color="#2f8f5a" roughness={0.35} emissive="#3cff8f" emissiveIntensity={0.1 + 0.6 * nyala} />
        </mesh>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ MEJA MAKAN (kayu, kaki 4) — titik asal di lantai, tengah
export const MejaMakan: React.FC<{ w?: number; d?: number; h?: number }> = ({ w = 1.1, d = 0.7, h = 0.74 }) => {
  const kayu = Mt("meja-kayu", () => new THREE.MeshStandardMaterial({ color: "#8a5a36", roughness: 0.55 }));
  const taplak = Mt("meja-taplak", () => new THREE.MeshStandardMaterial({ color: "#efe6d4", roughness: 0.8 }));
  return (
    <group>
      <mesh castShadow receiveShadow position={[0, h - 0.02, 0]} material={kayu}>
        <boxGeometry args={[w, 0.04, d]} />
      </mesh>
      <mesh receiveShadow position={[0, h + 0.0015, 0]} material={taplak}>
        <boxGeometry args={[w * 0.62, 0.003, d * 0.7]} />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} castShadow position={[sx * (w / 2 - 0.06), (h - 0.04) / 2, sz * (d / 2 - 0.06)]} material={kayu}>
            <boxGeometry args={[0.05, h - 0.04, 0.05]} />
          </mesh>
        )),
      )}
    </group>
  );
};
