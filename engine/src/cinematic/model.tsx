/**
 * Model 3D nyata (glTF CC0 dari Poly Haven, diunduh dengan `npm run ainemo -- asset <id>`).
 *
 *   <Model src="assets/models/circuit_board/circuit_board.gltf" size={1.4} />
 *   <Model src={...} size={1.4} explode={ramp(t, 2, 4)} />        // tampilan meledak (exploded view)
 *   <Model src={...} anim={0} time={t} />                           // animasi bawaan model, disampel per frame
 *
 * - Dimuat dengan delayRender; gagal muat = error render (bukan fallback diam-diam).
 * - Ukuran dinormalkan: sisi terpanjang = `size` satuan dunia, alas di y=0 (anchor "bottom") atau pusat di 0.
 * - `explode` 0..1 menggeser setiap mesh menjauh dari pusat model (arah radial × `explodeAxis`), deterministik.
 * - Semua perubahan dihitung di render body dari prop (turunan useCurrentFrame), tidak ada useFrame/clock.
 */
import { useThree } from "@react-three/fiber";
import React, { useEffect, useMemo, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { applyXray } from "./xray.tsx";

const cache = new Map<string, Promise<GLTF>>();
const loadGltf = (src: string) => {
  let p = cache.get(src);
  if (!p) {
    p = new GLTFLoader().loadAsync(staticFile(src));
    cache.set(src, p);
  }
  return p;
};

/**
 * Memuat glTF dan menahan render sampai model sudah TERGAMBAR: ThreeCanvas Remotion hanya menggambar ulang saat
 * frame berganti, jadi setelah model terpasang kita panggil advance() sekali, baru continueRender.
 */
export const useGltf = (src: string) => {
  const [gltf, setGltf] = useState<GLTF | null>(null);
  const [handle] = useState(() => delayRender(`memuat model ${src}`, { timeoutInMilliseconds: 120000 }));
  const advance = useThree((st) => st.advance);
  useEffect(() => {
    if (!gltf) return;
    advance(0);
    continueRender(handle);
  }, [gltf, advance, handle]);
  useEffect(() => {
    let alive = true;
    loadGltf(src)
      .then((g) => {
        if (alive) setGltf(g);
        else continueRender(handle);
      })
      .catch((e: unknown) => cancelRender(new Error(`model gagal dimuat: ${src} — ${(e as Error).message}`)));
    return () => {
      alive = false;
    };
  }, [src, handle]);
  return gltf;
};

type Part = { mesh: THREE.Object3D; base: THREE.Vector3; dir: THREE.Vector3 };

export type ModelProps = {
  src: string;
  size?: number;
  anchor?: "bottom" | "center";
  explode?: number;
  explodeAxis?: [number, number, number];
  anim?: number | string;
  time?: number;
  /** sinar-X 0..1: cangkang tembus pandang bertepi cahaya (lihat xray.tsx) */
  xray?: number;
  xrayColor?: string;
  /** ubah material sekali setelah dimuat (mis. tambah emisif, ganti warna) */
  tweak?: (m: THREE.MeshStandardMaterial, mesh: THREE.Mesh) => void;
} & Omit<React.ComponentProps<"group">, "children">;

export const Model: React.FC<ModelProps> = ({ src, size = 1, anchor = "bottom", explode = 0, explodeAxis = [1, 1, 1], anim, time = 0, tweak, xray, xrayColor, ...group }) => {
  const gltf = useGltf(src);

  const prep = useMemo(() => {
    if (!gltf) return null;
    const root = cloneSkinned(gltf.scene);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const dim = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(dim.x, dim.y, dim.z) || 1;
    const parts: Part[] = [];
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (tweak) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mesh.material = mats.length > 1 ? mats.map((m) => m.clone()) : mats[0].clone();
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) tweak(m as THREE.MeshStandardMaterial, mesh);
      }
      // arah ledakan: dari pusat model ke pusat mesh, diubah ke ruang induk mesh (skala/rotasi induk ikut dihitung)
      const c = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3());
      const d = c.clone().sub(center);
      d.set(d.x * explodeAxis[0], d.y * explodeAxis[1], d.z * explodeAxis[2]);
      const len = d.length();
      if (len < 1e-6) d.set(0, explodeAxis[1] ? 1 : 0, 0);
      d.normalize().multiplyScalar(maxDim * (0.35 + len / maxDim));
      const inv = mesh.parent ? mesh.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
      const p0 = c.clone().applyMatrix4(inv);
      const p1 = c.clone().add(d).applyMatrix4(inv);
      parts.push({ mesh, base: mesh.position.clone(), dir: p1.sub(p0) });
    });
    const mixer = gltf.animations.length ? new THREE.AnimationMixer(root) : null;
    return { root, parts, mixer, s: size / maxDim, offset: new THREE.Vector3(-center.x, anchor === "bottom" ? -box.min.y : -center.y, -center.z) };
    // tweak/explodeAxis sengaja hanya dibaca saat model pertama disiapkan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, size, anchor]);

  if (!prep || !gltf) return null;
  for (const p of prep.parts) p.mesh.position.copy(p.base).addScaledVector(p.dir, explode);
  if (xray !== undefined) applyXray(prep.root, xray, xrayColor);
  if (prep.mixer && anim !== undefined) {
    const clip = typeof anim === "number" ? gltf.animations[anim] : THREE.AnimationClip.findByName(gltf.animations, anim);
    if (clip) {
      prep.mixer.clipAction(clip).play();
      prep.mixer.setTime(time % clip.duration);
    }
  }
  return (
    <group {...group}>
      <group scale={prep.s}>
        <primitive object={prep.root} position={prep.offset} />
      </group>
    </group>
  );
};
