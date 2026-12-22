/**
 * KARTU FOTO — jaring pengaman terakhir Pabrik Adegan (lapis 3, di-ACC pemilik 2026-12-19; CLAUDE.md cara kerja no. 12d).
 * Benda yang disebut naskah tetapi belum punya model 3D / benda prosedural tetap tampil dalam BENTUK ASLINYA lewat foto nyata
 * berlisensi bebas (CC0 / CC BY, diunduh `npm run ainemo -- cari-foto <slug> "<benda>"`, kredit otomatis di paket unggah).
 *  - foto PNG yang latarnya sudah dipotong (bawaan `cari-foto`): tampil sebagai potongan benda berdiri, dengan bayangan lembut
 *  - foto JPG utuh: tampil sebagai foto berbingkai putih (gaya polaroid) yang berdiri di permukaan
 * Titik asal = dasar tengah kartu (berdiri di +y, menghadap +z). Ukuran nyata lewat `lebar` (m); tinggi mengikuti rasio foto.
 */
import React, { useLayoutEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import { useSutradara } from "../geografi/panggung/sutradara.tsx";

/** "aset/x.png" → file proyek (public/projects/<slug>/aset/x.png, disalin `prepare` dari projects/<slug>/aset/.pakai) */
export const useAsetProyek = () => {
  const { slug } = useSutradara();
  return (p: string) => (p.startsWith("aset/") && slug ? `projects/${slug}/${p}` : p);
};

const cache = new Map<string, THREE.Texture>();
const muat = (path: string) =>
  new Promise<THREE.Texture>((ok, bad) => {
    const hit = cache.get(path);
    if (hit) return ok(hit);
    new THREE.TextureLoader().load(
      staticFile(path),
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        cache.set(path, t);
        ok(t);
      },
      undefined,
      () => bad(new Error(`kartu foto gagal dimuat: ${path} (jalankan cari-foto / periksa aset/.pakai)`)),
    );
  });

/** semua file kartu foto yang dirujuk params adegan ("src": "aset/…") → path staging proyek */
export const fotoDiParams = (params: unknown, slug?: string) =>
  slug ? [...new Set([...JSON.stringify(params ?? {}).matchAll(/"src"\s*:\s*"(aset\/[^"]+\.(?:png|jpe?g|webp))"/gi)].map((m) => `projects/${slug}/${m[1]}`))] : [];

/**
 * PRAMUAT (wajib): kanvas 3D Remotion tidak menggambar ulang sendiri setelah tekstur tiba, jadi adegan yang memakai kartu
 * foto baru DIPASANG setelah semua fotonya termuat (pola yang sama dengan citra Bumi). Dipakai SceneCanvas.
 */
export const PramuatFoto: React.FC<{ paths: string[]; children: React.ReactNode }> = ({ paths, children }) => {
  const [siap, setSiap] = useState(() => paths.every((p) => cache.has(p)));
  const [h] = useState(() => (siap ? null : delayRender(`pramuat kartu foto (${paths.length})`, { timeoutInMilliseconds: 60000 })));
  useLayoutEffect(() => {
    if (h === null) return;
    Promise.all(paths.map(muat))
      .then(() => {
        setSiap(true);
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return siap ? <>{children}</> : null;
};
/** tekstur dari cache pramuat (PramuatFoto di SceneCanvas memuatnya SEBELUM kanvas dipasang); tanpa pramuat = error jelas */
const useTeksturFoto = (src: string) => {
  const tex = cache.get(src);
  if (!tex) throw new Error(`kartu foto ${src} belum dipramuat — rujuk lewat params "src": "aset/…" agar SceneCanvas memuatnya`);
  return tex;
};

export const KartuFoto: React.FC<{ src: string; lebar?: number; potong?: boolean; bayangan?: boolean }> = ({ src, lebar = 0.16, potong, bayangan = true }) => {
  const aset = useAsetProyek();
  const path = aset(src);
  const tex = useTeksturFoto(path);
  const terpotong = potong ?? /\.png$/i.test(src);
  const mat = useMemo(
    () =>
      tex
        ? new THREE.MeshStandardMaterial({ map: tex, transparent: terpotong, alphaTest: terpotong ? 0.4 : 0, roughness: 0.6, side: THREE.DoubleSide })
        : null,
    [tex, terpotong],
  );
  if (!mat) return null;
  const img = tex.image as { width: number; height: number };
  const aspek = img.height / Math.max(1, img.width);
  const w = lebar;
  const h = lebar * aspek;
  if (terpotong) {
    return (
      <group>
        <mesh material={mat} position={[0, h / 2, 0]} castShadow>
          <planeGeometry args={[w, h]} />
        </mesh>
        {bayangan ? (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
            <circleGeometry args={[w * 0.42, 32]} />
            <meshBasicMaterial color="#000000" transparent opacity={0.22} depthWrite={false} />
          </mesh>
        ) : null}
      </group>
    );
  }
  // foto utuh: bingkai putih tebal tipis + sandaran kecil di belakang (berdiri di permukaan)
  const b = w * 0.06;
  return (
    <group rotation={[-0.12, 0, 0]}>
      <mesh position={[0, (h + b * 2) / 2, -0.002]} castShadow>
        <boxGeometry args={[w + b * 2, h + b * 3, 0.003]} />
        <meshStandardMaterial color="#f6f4ef" roughness={0.7} />
      </mesh>
      <mesh material={mat} position={[0, b * 2 + h / 2, 0.0002]}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  );
};
