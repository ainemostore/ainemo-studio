/**
 * TEMPLAT STUDIO ANATOMI 3D — TAHAP 3 (2026-12-19, ide pemilik: dua templat dulu, dinilai lewat gambar diam).
 *
 *  "jalur-tubuh"     sebutir "penumpang" bercahaya (gumpalan makanan, molekul oksigen, sel darah, tablet obat) melaju di
 *                    rute anatomi ASLI (anatomi-jalur.ts) dan kamera mengikutinya dari dekat; organ yang dilewati disorot &
 *                    disimulasikan otomatis (peristaltik, napas, detak, aliran, saring, sinyal).
 *                    params: jalur (makanan | oksigen | darah | obat), dari / sampai (nama perhentian, mis. "lambung"),
 *                    bentuk ("nasi" = gumpalan butir nasi asli; kosong = partikel cahaya), fokus (opsional, ganti organ sorot), warna (hex penumpang, mis. "#ffd36b" glukosa), jarak (kamera, bawaan 0,2 m), palette (bawaan teal).
 *                    beats: mulai (penumpang mulai bergerak, bawaan 1,0 — sebelumnya kamera menukik dari tubuh utuh).
 *  "sehat-vs-rusak"  dua organ ASLI berdampingan di laboratorium hologram: kiri/atas sehat (cincin tosca), kanan/bawah
 *                    rusak (cincin merah). Kerusakan MENJALAR pelan di organ rusak; keduanya tetap disimulasikan
 *                    (organ rusak bergerak lebih lemah).
 *                    params: organ (kunci ORGAN_TUBUH), rusak (tar | lemak | keras | radang | susut | bengkak; bawaan per
 *                    organ), tata (auto | samping | atas-bawah), palette. beats: rusak (mulai menjalar, bawaan 1,2).
 * Di layar tetap hanya logo + subtitle (aturan pemilik): sehat/rusak dibedakan lewat warna cincin & tampilan organ.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { random } from "remotion";
import { PanggungLab } from "./latar-studio.tsx";
import { geoOrgan, kontraksi, kunciOrgan, napasIsi, ORGAN_TUBUH, PERIODE_DETAK, TubuhNyata, useAnatomi } from "./anatomi-nyata.tsx";
import { bangunRute, fokusJalur, JALUR, jadwalRute, titikDi } from "./anatomi-jalur.ts";
import { JENIS_RUSAK, RUSAK_BAWAAN, simulasiDipakai, type JenisRusak } from "../scene/simulasi-anatomi.ts";
import { clamp01, GLSL_NOISE, glowTex, ramp } from "./look.ts";
import { useSec, type CamKey } from "./stage.tsx";
import { PALETTES, type CineProps, type PaletteName } from "./templates.tsx";

const pal = (p: Record<string, unknown> | undefined) => PALETTES[(p?.palette as PaletteName) ?? "teal"] ?? PALETTES.teal;
const str = (p: Record<string, unknown> | undefined, k: string, d = "") => (typeof p?.[k] === "string" ? (p[k] as string) : d);
const num = (p: Record<string, unknown> | undefined, k: string, d = 0) => (typeof p?.[k] === "number" ? (p[k] as number) : d);
const bt = (beats: Record<string, number>, k: string, d: number) => beats[k] ?? d;
const ease = (u: number) => u * u * (3 - 2 * u);

// =====================================================================================================
// TEMPLAT: jalur-tubuh
// =====================================================================================================
const JEJAK = 14;
/**
 * Bentuk asli penumpang (CLAUDE.md no. 12c, 2026-12-19): benda yang diikuti di dalam tubuh tetap berbentuk aslinya, bukan bola.
 * params.bentuk: "nasi" = gumpalan butir nasi putih. Bawaan (kosong) = partikel bercahaya (oksigen, sel darah, glukosa).
 */
export const BENTUK_PENUMPANG = ["nasi"] as const;
const BUTIR = 26;
const GumpalanNasi: React.FC<{ pos: THREE.Vector3; r: number; waktu: number }> = ({ pos, r, waktu }) => {
  const butir = useMemo(
    () =>
      Array.from({ length: BUTIR }, (_, i) => {
        const u = random(`nasi-u-${i}`) * 2 - 1;
        const a = random(`nasi-a-${i}`) * Math.PI * 2;
        const rr = Math.cbrt(random(`nasi-r-${i}`)) * r * 0.95;
        const s = Math.sqrt(1 - u * u);
        return {
          p: new THREE.Vector3(Math.cos(a) * s * rr, u * rr * 0.85, Math.sin(a) * s * rr),
          rot: new THREE.Euler(random(`nasi-x-${i}`) * 3.14, random(`nasi-y-${i}`) * 3.14, random(`nasi-z-${i}`) * 3.14),
        };
      }),
    [r],
  );
  const bahan = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f6f1e4", roughness: 0.45, emissive: "#fff6df", emissiveIntensity: 0.14 }), []);
  const halo = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color: "#fff2d0", transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }), []);
  const g = r * 0.3;
  return (
    <group position={pos} rotation={[waktu * 0.6, waktu * 0.9, 0]} renderOrder={20}>
      {butir.map((b, i) => (
        <mesh key={i} position={b.p} rotation={b.rot} scale={[g, g, g * 2.4]} material={bahan} renderOrder={20}>
          <sphereGeometry args={[1, 10, 8]} />
        </mesh>
      ))}
      <sprite scale={[r * 5, r * 5, 1]} material={halo} renderOrder={21} />
    </group>
  );
};

const Penumpang: React.FC<{ pos: THREE.Vector3; jejak: THREE.Vector3[]; warna: string; r: number }> = ({ pos, jejak, warna, r }) => {
  const halo = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color: warna, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }), [warna]);
  const inti = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(warna).multiplyScalar(1.6), toneMapped: false }), [warna]);
  const ekor = useMemo(() => new THREE.MeshBasicMaterial({ color: warna, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), [warna]);
  return (
    <group renderOrder={20}>
      <mesh position={pos} material={inti} renderOrder={20}>
        <sphereGeometry args={[r, 24, 16]} />
      </mesh>
      <sprite position={pos} scale={[r * 9, r * 9, 1]} material={halo} renderOrder={21} />
      {jejak.map((p, i) => (
        <mesh key={i} position={p} material={ekor} scale={1 - i / (JEJAK + 2)} renderOrder={19}>
          <sphereGeometry args={[r * 0.55, 10, 8]} />
        </mesh>
      ))}
    </group>
  );
};

export const JalurTubuh: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal(params);
  const d = useAnatomi();
  const nama = JALUR[str(params, "jalur")] ? str(params, "jalur") : "makanan";
  const def = JALUR[nama];
  const fokus = useMemo(
    () => (Array.isArray(params?.fokus) ? (params.fokus as string[]) : fokusJalur(nama, str(params, "dari") || undefined)).map((k) => kunciOrgan(k)).filter(Boolean) as string[],
    [nama, JSON.stringify(params?.fokus), str(params, "dari")], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // simulasi WAJIB organ yang disorot (aturan pemilik 2026-12-18)
  const simulasi = simulasiDipakai({ ...params, fokus });
  const mulai = bt(beats, "mulai", Math.min(1.0, dur * 0.2));
  const rute = useMemo(() => (d ? bangunRute(d, nama) : null), [d, nama]);
  const jadwal = useMemo(
    () => (rute ? jadwalRute(rute, str(params, "dari") || undefined, str(params, "sampai") || undefined, mulai, Math.max(mulai + 1, dur - 0.35)) : null),
    [rute, mulai, dur, str(params, "dari"), str(params, "sampai")], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // pusat & ukuran bagian rute yang dilalui (gambar pembuka: kamera menukik dari tubuh ke penumpang)
  const lingkup = useMemo(() => {
    if (!rute || !jadwal) return null;
    const a = Math.floor(jadwal(0));
    const b = Math.ceil(jadwal(dur + 5));
    const box = new THREE.Box3();
    for (let i = a; i <= b; i += 4) box.expandByPoint(rute.pts[i]);
    return { pusat: box.getCenter(new THREE.Vector3()), ukuran: Math.max(0.25, box.getSize(new THREE.Vector3()).length()) };
  }, [rute, jadwal, dur]);
  const R = num(params, "jarak", 0.42);
  const arahan = useMemo(() => {
    if (!rute || !jadwal || !lingkup) return null;
    return (s: number) => {
      const posAt = (x: number) => titikDi(rute, jadwal(x));
      const pp = posAt(s);
      const depan = posAt(s + 0.35);
      const look = pp.clone().lerp(depan, 0.35);
      // kamera di depan-samping-atas penumpang, mengitari pelan (tidak pernah diam membeku saat berhenti)
      const a = 0.55 + 0.32 * Math.sin(s * 0.33) + 0.12 * s / Math.max(1, dur);
      const dekat = new THREE.Vector3(Math.sin(a), 0.42 + 0.08 * Math.sin(s * 0.5), Math.cos(a)).normalize().multiplyScalar(R).add(look);
      // pembuka: dari tubuh utuh (sedikit dari samping) menukik ke penumpang
      const jauhLook = lingkup.pusat.clone();
      const jauhPos = jauhLook.clone().add(new THREE.Vector3(0.35, 0.18, 1).normalize().multiplyScalar(Math.min(2.6, lingkup.ukuran * 2.4 + 0.5)));
      const w = ease(clamp01(s / Math.max(0.4, mulai + 0.5)));
      return {
        pos: jauhPos.lerp(dekat, w),
        look: jauhLook.lerp(look, w),
        fov: 32 + 4 * (1 - w),
        roll: 1.2 * Math.sin(s * 0.4),
      };
    };
  }, [rute, jadwal, lingkup, R, mulai, dur]);
  if (!d || !rute || !jadwal || !arahan) return null;
  const f = jadwal(t);
  const pos = titikDi(rute, f);
  const jejak = Array.from({ length: JEJAK }, (_, i) => titikDi(rute, jadwal(t - (i + 1) * 0.03)));
  // warna berubah setelah perhentian tertentu (oksigen masuk ke darah di paru → merah)
  const hUbah = def.ubah ? rute.henti.find((h) => h.nama === def.ubah!.setelah) : undefined;
  // params.warna (hex) = warna penumpang sendiri, mis. emas untuk glukosa (2026-12-19); bila diisi, warna tidak berubah di jalan
  const warnaP = /^#[0-9a-f]{6}$/i.test(str(params, "warna")) ? str(params, "warna") : "";
  const warna = warnaP || (def.ubah && hUbah && f > hUbah.i + 2 ? def.ubah.warna : def.warna);
  const nyala = ramp(t, 0.1, 0.9);
  return (
    <PanggungLab kaki={0} tinggi={1.75} lebar={0.55} pindai={0} dekat shots={[[{ t: 0, pos: [0, 1, 3], look: [0, 1, 0] }]]} arahan={arahan}>
      <TubuhNyata fokus={fokus} nyala={nyala} redup={ramp(t, 0, mulai + 0.6)} waktu={t} kulit={p.accent} simulasi={simulasi} kulitOp={1 - 0.8 * ramp(t, mulai * 0.4, mulai + 0.6)} konteksOp={1 - 0.6 * ramp(t, mulai * 0.4, mulai + 0.6)} />
      {str(params, "bentuk") === "nasi" ? (
        <GumpalanNasi pos={pos} r={0.0085} waktu={t} />
      ) : (
        <Penumpang pos={pos} jejak={jejak} warna={warna} r={nama === "oksigen" ? 0.0042 : nama === "darah" ? 0.0048 : 0.0068} />
      )}
    </PanggungLab>
  );
};

// =====================================================================================================
// TEMPLAT: sehat-vs-rusak
// =====================================================================================================
const ID_RUSAK: Record<JenisRusak, number> = { tar: 0, lemak: 1, keras: 2, radang: 3, susut: 4, bengkak: 5 };
const WARNA_RUSAK: Record<JenisRusak, [string, string]> = {
  tar: ["#2a2420", "#0d0b0a"], // paru perokok: bercak tar hitam kecokelatan
  lemak: ["#f0d27a", "#c9a24a"], // hati berlemak: pucat kekuningan
  keras: ["#8a5a2c", "#4a2c14"], // sirosis / pengerasan: benjol-benjol cokelat
  radang: ["#ff3a24", "#8a0d06"], // radang: merah menyala berdenyut
  susut: ["#6d6260", "#2b2524"], // menyusut / layu: kelabu, berkerut
  bengkak: ["#c42a2a", "#5a0b0b"], // membesar: merah gelap tegang
};

/** material organ dengan kerusakan yang menjalar (uRusak 0..1); organ sehat memakai material yang sama dengan uRusak = 0 */
const makeRusak = (w: { color: string; deep: string; rim: string }, jenis: JenisRusak) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(w.color) },
      uDeep: { value: new THREE.Color(w.deep) },
      uRim: { value: new THREE.Color(w.rim) },
      uR1: { value: new THREE.Color(WARNA_RUSAK[jenis][0]) },
      uR2: { value: new THREE.Color(WARNA_RUSAK[jenis][1]) },
      uJenis: { value: ID_RUSAK[jenis] },
      uRusak: { value: 0 },
      uTime: { value: 0 },
      uScale: { value: 55 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform float uRusak, uJenis, uScale;
      varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        vec3 p = position;
        float m = uRusak;
        // bentuk ikut rusak: benjol (keras), membesar (lemak/bengkak), mengerut (susut)
        if (uJenis > 1.5 && uJenis < 2.5) p += normal * (fbm(position * uScale * .45) - .45) * .006 * m;
        if (uJenis > .5 && uJenis < 1.5) p += normal * .0025 * m;
        if (uJenis > 4.5) p += normal * .004 * m;
        if (uJenis > 3.5 && uJenis < 4.5) p -= normal * (.0025 + .004 * fbm(position * uScale * .6)) * m;
        vP = position;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform vec3 uColor, uDeep, uRim, uR1, uR2; uniform float uJenis, uRusak, uTime, uScale, uOpacity;
      varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        vec3 n = normalize(vN); vec3 v = normalize(vV);
        if (!gl_FrontFacing) n = -n;
        float t = fbm(vP * uScale);
        vec3 base = mix(uDeep, uColor, smoothstep(.25, .75, t));
        float vein = 1. - smoothstep(0., .045, abs(fbm(vP * uScale * 1.6 + 3.1) - .5));
        base = mix(base, uDeep * .55, vein * .45);
        // kerusakan menjalar: batas bercak bergerak seiring uRusak (bercak organik, bukan sapuan rata)
        float nz = fbm(vP * uScale * .35 + 7.3);
        float a = 1.05 - 1.2 * uRusak;
        float m = smoothstep(a, a + .09, nz) * step(.001, uRusak);
        float bintik = smoothstep(.62, .7, fbm(vP * uScale * 2.4 + 1.7));
        vec3 rusak = mix(uR2, uR1, smoothstep(.3, .8, fbm(vP * uScale * 1.2 + 5.)));
        float glow = 0.;
        if (uJenis < .5) rusak = mix(rusak, vec3(.02), bintik * .8);                       // tar: bintik hitam pekat
        else if (uJenis < 1.5) rusak = mix(rusak, rusak * 1.18, bintik);                    // lemak: gumpal pucat
        else if (uJenis < 2.5) rusak *= .75 + .45 * smoothstep(.35, .7, fbm(vP * uScale * .45)); // keras: nodul terang-gelap
        else if (uJenis < 3.5) glow = (.35 + .35 * sin(uTime * 4.2)) * m;                  // radang: berdenyut
        else if (uJenis < 4.5) rusak = mix(rusak, vec3(dot(rusak, vec3(.3,.59,.11))), .5);  // susut: layu
        base = mix(base, rusak, m * .92);
        vec3 L = normalize(vec3(.45, .7, .55));
        float diff = .32 + .68 * max(dot(n, L), 0.);
        float sp = pow(max(dot(reflect(-L, n), v), 0.), 28.) * .5 * (1. - m * (uJenis < .5 ? .9 : .4));
        float fr = pow(1. - max(dot(n, v), 0.), 2.4);
        vec3 c = base * diff + sp + mix(uRim, uR1, m) * fr * .8 + uR1 * glow;
        gl_FragColor = vec4(c, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    side: THREE.DoubleSide,
  });

/** cincin nampan hologram di bawah organ: tosca = sehat, merah = rusak (pengganti tulisan) */
const Nampan: React.FC<{ y: number; x: number; z?: number; r: number; warna: string; t: number }> = ({ y, x, z = 0, r, warna, t }) => {
  const m = useMemo(() => new THREE.MeshBasicMaterial({ color: warna, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), [warna]);
  const sinar = useMemo(() => new THREE.MeshBasicMaterial({ color: warna, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [warna]);
  return (
    <group position={[x, y, z]}>
      {[1, 0.78, 1.18].map((k, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, t * (0.4 - 0.25 * i)]} material={m}>
          <ringGeometry args={[r * k, r * k + 0.006 + 0.003 * i, 96, 1, 0, Math.PI * (1.5 + 0.2 * i)]} />
        </mesh>
      ))}
      {/* tabung cahaya tipis ke atas (organ "melayang" di atas nampan) */}
      <mesh position={[0, r * 0.55, 0]} material={sinar}>
        <cylinderGeometry args={[r * 0.95, r * 1.02, r * 1.1, 48, 1, true]} />
      </mesh>
    </group>
  );
};

export const SehatRusak: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const d = useAnatomi();
  const organ = kunciOrgan(str(params, "organ", "paru")) ?? "paru";
  const jenis: JenisRusak = (JENIS_RUSAK as readonly string[]).includes(str(params, "rusak")) ? (str(params, "rusak") as JenisRusak) : RUSAK_BAWAAN[organ] ?? "radang";
  const rusakAt = bt(beats, "rusak", Math.min(1.2, dur * 0.25));
  const geo = useMemo(() => (d ? geoOrgan(d, organ) : null), [d, organ]);
  const w = ORGAN_TUBUH[organ].warna;
  const mats = useMemo(
    () => ({
      sehat: makeRusak(w, jenis),
      rusak: makeRusak(w, jenis),
      sehatSel: makeRusak({ color: "#e9b0ab", deep: "#9a5a5a", rim: "#ffe3de" }, jenis),
      rusakSel: makeRusak({ color: "#e9b0ab", deep: "#9a5a5a", rim: "#ffe3de" }, jenis),
    }),
    [organ, jenis], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // ukuran & tata letak dari bentuk organ asli: organ lebar (paru, hati) disusun atas-bawah agar besar di layar 9:16
  const tataLetak = useMemo(() => {
    if (!geo) return null;
    const box = new THREE.Box3();
    for (const g of [geo.utama, geo.selubung]) {
      if (!g) continue;
      g.computeBoundingBox();
      box.union(g.boundingBox!);
    }
    const ukuran = box.getSize(new THREE.Vector3());
    const pusat = box.getCenter(new THREE.Vector3());
    const skala = 0.42 / Math.max(ukuran.x, ukuran.y, ukuran.z * 0.8);
    const tataP = str(params, "tata", "auto");
    const atasBawah = tataP === "atas-bawah" || (tataP !== "samping" && ukuran.x / ukuran.y > 0.8);
    const L = { x: ukuran.x * skala, y: ukuran.y * skala };
    const jarakAntar = atasBawah ? L.y * 0.5 + 0.12 : L.x * 0.5 + 0.08;
    return { pusat, skala, atasBawah, L, jarakAntar };
  }, [geo, str(params, "tata")]); // eslint-disable-line react-hooks/exhaustive-deps
  const shots = useMemo<CamKey[][]>(() => {
    if (!tataLetak) return [[{ t: 0, pos: [0, 1.2, 2], look: [0, 1.2, 0] }]];
    const { atasBawah, L, jarakAntar } = tataLetak;
    const tinggi = atasBawah ? jarakAntar * 2 + L.y : L.y;
    const lebarT = atasBawah ? L.x : jarakAntar * 2 + L.x;
    const tan = Math.tan((15 * Math.PI) / 180);
    // isi dinaikkan: organ bawah & nampannya berada di atas wilayah subtitle (±72–88 % tinggi layar)
    const D = Math.max((tinggi * 0.5) / tan, (lebarT * 0.5) / (tan * (9 / 16))) * 1.6;
    const c: [number, number, number] = [0, 1.2 - 0.11 * D * tan * 2, 0];
    return [
      [
        { t: 0, pos: [0.55 * D, 1.2 + 0.25 * D, 1.15 * D], look: c, fov: 30 },
        { t: dur * 0.5, pos: [0.12 * D, 1.2 + 0.12 * D, 1.0 * D], look: c, fov: 30 },
        { t: dur, pos: [-0.3 * D, 1.2 + 0.1 * D, 0.93 * D], look: c, fov: 30 },
      ],
    ];
  }, [tataLetak, dur]);
  if (!d || !geo || !tataLetak) return null;
  const { pusat, skala, atasBawah, L, jarakAntar } = tataLetak;
  const r = ease(clamp01((t - rusakAt) / 3.2));
  for (const k of ["sehat", "rusak", "sehatSel", "rusakSel"] as const) {
    mats[k].uniforms.uTime.value = t;
    mats[k].uniforms.uRusak.value = k.startsWith("rusak") ? r : 0;
  }
  mats.sehatSel.uniforms.uOpacity.value = 0.55;
  mats.rusakSel.uniforms.uOpacity.value = 0.55 + 0.35 * r;
  // simulasi tetap jalan (aturan pemilik): organ rusak bergerak lebih lemah
  const gerak = (lemah: number) => {
    if (organ === "paru") return [1 + 0.07 * napasIsi(t) * lemah, 1 + 0.05 * napasIsi(t) * lemah, 1 + 0.05 * napasIsi(t) * lemah] as const;
    if (organ === "jantung") {
      const k = Math.max(kontraksi(t, PERIODE_DETAK, 0) * 0.6, kontraksi(t, PERIODE_DETAK, 0.14));
      const s = 1 - 0.08 * k * lemah;
      return [s, s, s] as const;
    }
    const s = 1 + 0.012 * Math.sin(t * 1.6) * lemah;
    return [s, s, s] as const;
  };
  const posisi = (i: 0 | 1): [number, number, number] =>
    atasBawah ? [0, 1.2 + (i === 0 ? 1 : -1) * jarakAntar, 0] : [(i === 0 ? -1 : 1) * jarakAntar, 1.2, 0];
  const putar = 0.35 * Math.sin(t * 0.45);
  const Organ = (i: 0 | 1) => {
    const sk = gerak(i === 0 ? 1 : 0.35);
    const m = i === 0 ? mats.sehat : mats.rusak;
    const ms = i === 0 ? mats.sehatSel : mats.rusakSel;
    return (
      <group key={i} position={posisi(i)} rotation={[0, putar + (i === 0 ? 0.12 : -0.12), 0]}>
        <group scale={[skala * sk[0], skala * sk[1], skala * sk[2]]}>
          <group position={[-pusat.x, -pusat.y, -pusat.z]}>
            {geo.utama ? <mesh geometry={geo.utama} material={m} renderOrder={9} /> : null}
            {geo.selubung ? <mesh geometry={geo.selubung} material={ms} renderOrder={10} /> : null}
          </group>
        </group>
      </group>
    );
  };
  return (
    <PanggungLab kaki={0} tinggi={1.75} lebar={0.55} shots={shots} pindai={0.3}>
      {Organ(0)}
      {Organ(1)}
      <Nampan x={posisi(0)[0]} y={posisi(0)[1] - L.y * 0.55} r={Math.max(L.x, 0.2) * 0.42} warna="#2fe0c0" t={t} />
      <Nampan x={posisi(1)[0]} y={posisi(1)[1] - L.y * 0.55} r={Math.max(L.x, 0.2) * 0.42} warna="#ff4a3d" t={t} />
    </PanggungLab>
  );
};
