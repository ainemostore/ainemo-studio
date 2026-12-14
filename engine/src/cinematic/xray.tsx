/**
 * Transisi "sinar-X": cangkang luar benda perlahan tembus pandang dengan tepi bercahaya (fresnel), memperlihatkan
 * isi di dalamnya — dari luar ke dalam tanpa potongan.
 *
 *   <XRay amount={ramp(t, 2.0, 3.2)} color="#7fe3ff">
 *     <Model src="assets/models/<kulkas>/<kulkas>.gltf" size={2.4} />     // cangkang (luar)
 *   </XRay>
 *   <Isi … />                                                             // isi (di luar XRay, tetap padat)
 *
 * amount 0 = padat seperti asli, 1 = kaca hologram tipis (tepi tetap terlihat agar bentuk terbaca).
 * Material anak di-clone sekali lalu ditambal (onBeforeCompile); nilai diperbarui tiap render dari prop.
 */
import React, { useLayoutEffect, useRef } from "react";
import * as THREE from "three";

type XU = { uX: { value: number }; uRim: { value: THREE.Color } };
const PATCHED = "__xray";

const patch = (m: THREE.Material): XU => {
  const u: XU = { uX: { value: 0 }, uRim: { value: new THREE.Color("#7fe3ff") } };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uX = u.uX;
    sh.uniforms.uRim = u.uRim;
    sh.fragmentShader = `uniform float uX;\nuniform vec3 uRim;\n${sh.fragmentShader}`.replace(
      "#include <opaque_fragment>",
      `{
        float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
        outgoingLight = mix(outgoingLight, uRim * (0.18 + 1.8 * fr), uX * 0.9);
        diffuseColor.a *= mix(1.0, 0.06 + 0.8 * fr, uX);
      }
      #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => "xray";
  m.needsUpdate = true;
  return u;
};

/** terapkan sinar-X ke semua mesh di bawah `root` (dipanggil tiap render; aman diulang) */
export const applyXray = (root: THREE.Object3D, amount: number, color = "#7fe3ff") => {
  const k = Math.min(1, Math.max(0, amount));
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = list.map((m) => {
      if ((m.userData as Record<string, unknown>)[PATCHED]) return m;
      const c = m.clone();
      c.userData[PATCHED] = patch(c);
      return c;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
    for (const m of next) {
      const u = m.userData[PATCHED] as XU;
      u.uX.value = k;
      u.uRim.value.set(color);
      const tr = k > 0.01;
      if (m.transparent !== tr) {
        m.transparent = tr;
        m.needsUpdate = true;
      }
      m.depthWrite = k < 0.5;
      const side = k > 0.3 ? THREE.DoubleSide : THREE.FrontSide;
      if (m.side !== side) {
        m.side = side;
        m.needsUpdate = true;
      }
    }
    mesh.castShadow = k < 0.5;
  });
};

/** untuk isi prosedural (dipasang sinkron). Untuk <Model> yang dimuat async pakai prop `xray` milik Model. */
export const XRay: React.FC<{ amount: number; color?: string; children: React.ReactNode }> = ({ amount, color = "#7fe3ff", children }) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    if (ref.current) applyXray(ref.current, amount, color);
  });
  return <group ref={ref}>{children}</group>;
};
