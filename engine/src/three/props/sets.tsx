/**
 * Objek pembentuk "set" lingkungan (lihat src/scene/sets.ts): tanah luas, lantai studio, dekor dinding,
 * lampu, burung, pagar. Dipakai otomatis oleh set agar layar selalu penuh, dan bisa juga dipakai manual.
 */
import { random } from "remotion";
import { useT } from "../anim.ts";
import { P, PI, useKit } from "../kit.tsx";
import { patternTexture, shade } from "../textures.ts";
import { Terrain, col, type PropFC } from "./nature.tsx";

// ---------- lantai studio bertekstur papan ----------
export const StudioFloor: PropFC = ({ o }) => {
  const { g } = useKit();
  const base = col(o, 0, "#e9c99b");
  const tex = patternTexture(o.variant === "tiles" ? "tiles" : "planks", [base, col(o, 1, shade(base, 0.9)), col(o, 2, shade(base, 0.72))], [14, 14]);
  return (
    <group>
      <mesh geometry={g.plane(44, 44)} rotation={[-PI / 2, 0, 0]} position={[0, -0.012, 0]} receiveShadow>
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
    </group>
  );
};

// ---------- bingkai lukisan dinding (tanpa teks) ----------
export const WallFrame: PropFC = ({ o }) => {
  const { g, m } = useKit("prop");
  // cetakan seni minimalis: bingkai tipis, passe-partout putih, komposisi bentuk kalem
  const frame = m(col(o, 0, "#2f2b28"));
  const paper = m("#f3f0ea", "flat");
  const bg = m(col(o, 1, "#e6d8c3"), "flat");
  const a = m(col(o, 2, "#c9764f"), "flat");
  const b = m(col(o, 3, "#7f9a7a"), "flat");
  const abstract = o.variant === "abstract";
  return (
    <group>
      <P g={g.rbox(1.14, 1.44, 0.05, 0.012)} m={frame} />
      <P g={g.plane(1.08, 1.38)} m={paper} p={[0, 0, 0.027]} shadow={false} />
      <P g={g.plane(0.78, 1.04)} m={bg} p={[0, 0, 0.029]} shadow={false} />
      {abstract ? (
        <>
          {/* lengkung + lingkaran (gaya cetak modern) */}
          <P g={g.ring(0.2, 0.34)} m={b} p={[0, -0.22, 0.031]} shadow={false} />
          <P g={g.plane(0.68, 0.3)} m={bg} p={[0, -0.39, 0.032]} shadow={false} />
          <P g={g.circle(0.13)} m={a} p={[0.14, 0.25, 0.031]} shadow={false} />
          <P g={g.plane(0.5, 0.012)} m={frame} p={[0, -0.24, 0.033]} shadow={false} />
        </>
      ) : (
        <>
          {/* lanskap berlapis kalem */}
          <P g={g.circle(0.11)} m={a} p={[0.18, 0.24, 0.031]} shadow={false} />
          <P g={g.cone(0.42, 0.5, 3)} m={b} p={[-0.14, -0.27, 0.031]} s={[1, 1, 0.02]} shadow={false} />
          <P g={g.cone(0.34, 0.38, 3)} m={m(shade(col(o, 3, "#7f9a7a"), 0.78), "flat")} p={[0.2, -0.33, 0.032]} s={[1, 1, 0.02]} shadow={false} />
          <P g={g.plane(0.78, 0.18)} m={m(shade(col(o, 1, "#e6d8c3"), 0.88), "flat")} p={[0, -0.43, 0.033]} shadow={false} />
        </>
      )}
    </group>
  );
};

// ---------- rak dinding berisi buku & tanaman ----------
export const WallShelf: PropFC = ({ o }) => {
  const { g, m } = useKit("prop");
  const wood = m(col(o, 0, "#a8754f"));
  const books = ["#b8654a", "#4f7d8a", "#d3b06e", "#7a8f6b", "#8a7fb0"];
  return (
    <group>
      <P g={g.rbox(1.7, 0.08, 0.36, 0.02)} m={wood} />
      {[-0.65, 0.65].map((x) => (
        <P key={x} g={g.box(0.06, 0.22, 0.3)} m={wood} p={[x, -0.14, -0.02]} />
      ))}
      {books.slice(0, 4).map((c, i) => (
        <P key={c} g={g.rbox(0.1, 0.36 + (i % 2) * 0.06, 0.26, 0.015)} m={m(c)} p={[-0.6 + i * 0.12, 0.22 + (i % 2) * 0.03, 0]} r={[0, 0, i === 3 ? -0.25 : 0]} />
      ))}
      <P g={g.cyl(0.12, 0.09, 0.2, 12)} m={m(col(o, 1, "#e07a5f"))} p={[0.45, 0.14, 0]} />
      <P g={g.sphere(0.17, 10, 8)} m={m(col(o, 2, "#52b788"))} p={[0.45, 0.33, 0]} s={[1, 0.85, 1]} />
      <P g={g.cyl(0.07, 0.1, 0.28, 10)} m={m("#f4f1ea")} p={[0.1, 0.18, 0]} />
    </group>
  );
};

// ---------- lampu lantai ----------
export const FloorLamp: PropFC = ({ o }) => {
  const { g, m } = useKit("prop");
  const metal = m(col(o, 0, "#3d405b"));
  return (
    <group>
      <P g={g.cyl(0.28, 0.32, 0.06, 18)} m={metal} p={[0, 0.03, 0]} />
      <P g={g.cyl(0.03, 0.03, 1.9, 8)} m={metal} p={[0, 1.0, 0]} />
      <P g={g.cyl(0.24, 0.38, 0.42, 18, true)} m={m(col(o, 1, "#ffd8a8"))} p={[0, 2.05, 0]} />
      <P g={g.sphere(0.12, 12, 10)} m={m("#fff3c4", "glow")} p={[0, 1.92, 0]} shadow={false} />
    </group>
  );
};

// ---------- kawanan burung terbang melintas ----------
export const Birds: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("prop");
  const c = m(col(o, 0, "#3d405b"));
  const n = Math.round(o.value ?? 4);
  const seed = o.id ?? `${o.at.join(",")}`;
  return (
    <group>
      {Array.from({ length: n }).map((_, i) => {
        const ph = random(`bd${seed}${i}`) * PI * 2;
        const span = 22;
        const x = ((((t * 1.1 + random(`bx${seed}${i}`) * span) % span) + span) % span) - span / 2;
        const y = Math.sin(t * 0.9 + ph) * 0.25 + (random(`by${seed}${i}`) - 0.5) * 1.6;
        const z = (random(`bz${seed}${i}`) - 0.5) * 1.5;
        const flap = Math.sin(t * 9 + ph) * 0.55;
        return (
          // sayap membentang sejajar layar (siluet "V" terbaca dari kamera), bukan menghadap kamera (jadi noktah)
          <group key={i} position={[x, y, z]} scale={0.9 + random(`bs${seed}${i}`) * 0.6}>
            <P g={g.sphere(0.08, 8, 6)} m={c} s={[1.3, 0.8, 0.9]} shadow={false} />
            {[-1, 1].map((s) => (
              <group key={s} rotation={[0, 0, s * (0.35 + flap)]}>
                <P g={g.box(0.42, 0.03, 0.12)} m={c} p={[s * 0.22, 0, 0]} r={[0, 0, s * -0.25]} shadow={false} />
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
};

// ---------- pagar kayu ----------
export const Fence: PropFC = ({ o }) => {
  const { g, m } = useKit("prop");
  const w = m(col(o, 0, "#f1e3c8"));
  return (
    <group>
      {[-1.2, -0.6, 0, 0.6, 1.2].map((x) => (
        <P key={x} g={g.rbox(0.12, 0.7, 0.08, 0.02)} m={w} p={[x, 0.35, 0]} />
      ))}
      {[0.22, 0.5].map((y) => (
        <P key={y} g={g.box(2.6, 0.08, 0.05)} m={w} p={[0, y, 0.06]} />
      ))}
    </group>
  );
};

export const SET_PROPS = {
  terrain: Terrain,
  studioFloor: StudioFloor,
  wallFrame: WallFrame,
  wallShelf: WallShelf,
  floorLamp: FloorLamp,
  birds: Birds,
  fence: Fence,
};
