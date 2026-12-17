/**
 * Templat GEOGRAFI VERSI 2 "terbang-bumi" (2026-12-16): satu tarikan kamera dari angkasa ke medan.
 *   babak 1  globe foto satelit (A) — kamera mendekat ke `fokus`, Bumi berputar pelan, sisi malam menyala lampu kota
 *   babak 2  kamera menembus awan (tanpa potongan terlihat)
 *   babak 3  meluncur rendah di atas medan berelief gurun emas (B) — rute menyala tergambar, berkas cahaya di titik,
 *            label lokasi + koordinat, HUD angka besar yang menghitung naik bersama rute
 * scene.json:
 *   { "cinematic": "terbang-bumi", "params": {
 *       "fokus": {"lon": 32.3, "lat": 30.6},
 *       "wilayah": {"x0": 29.3, "y0": 27.4, "x1": 35.2, "y1": 31.9},
 *       "rute": [[32.30, 31.27], [32.27, 30.59], [32.55, 29.95]],          // [lon, lat]
 *       "titik": [{"nama": "PORT SAID", "lon": 32.30, "lat": 31.27}],      // sub otomatis = koordinat
 *       "hudGlobe": {"kicker": "Jalur pintas dunia", "teks": "TERUSAN SUEZ", "sub": "Mesir"},
 *       "hudMedan": {"kicker": "Panjang terusan", "angka": 193, "satuan": "KM", "bar": {"kiri": "Laut Tengah", "kanan": "Laut Merah"}}
 *       "lamaRute": 3.0                                                      // detik rute digambar (bawaan 3)
 *   } }
 * Data: citra NASA (domain publik) + ketinggian Terrain Tiles + Natural Earth — diunduh otomatis (bumi-data.ts, geo-data.ts).
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { kotakTerbang, type Box } from "./geo-core.ts";
import { BerkasCahaya, BumiNyata, LabelLokasi, MedanEmas, RuteMenyala, useBumiTex, useMedan } from "./bumi.tsx";
import { TITIK } from "./gaya-geo.tsx";
import { HudData, TembusAwan, type HudIsi } from "./hud-geo.tsx";
import { clamp01, glowTex, ramp, rnd } from "./look.ts";
import { Backdrop, CineCanvas, Dots, useSec } from "./stage.tsx";
import type { CineProps } from "./templates.tsx";
import { PengawasGeo } from "./panggung-bumi.tsx";
import { useSutradara } from "./sutradara.tsx";
import { temaById } from "../scene/buku-visual.ts";

const EMAS = "#ffb347";

/** "30,58° LU · 32,27° BT" */
export const koordinat = (lon: number, lat: number) =>
  `${Math.abs(lat).toLocaleString("id-ID", { maximumFractionDigits: 2 })}° ${lat >= 0 ? "LU" : "LS"} · ${Math.abs(lon).toLocaleString("id-ID", { maximumFractionDigits: 2 })}° ${lon >= 0 ? "BT" : "BB"}`;

const num = (v: unknown, d: number) => (Number.isFinite(Number(v)) ? Number(v) : d);
const titikDari = (v: unknown) =>
  (Array.isArray(v) ? v : [])
    .map((x) => x as { nama?: string; sub?: string; lon?: number; lat?: number })
    .filter((x) => Number.isFinite(x.lon) && Number.isFinite(x.lat))
    .map((x) => ({ nama: String(x.nama ?? ""), sub: x.sub ? String(x.sub) : koordinat(x.lon!, x.lat!), lon: x.lon!, lat: x.lat! }));

/** kabut udara (perspektif atmosfer) hanya saat di atas medan */
const Kabut: React.FC<{ on: boolean; color: string; near: number; far: number }> = ({ on, color, near, far }) => {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    scene.fog = on ? new THREE.Fog(color, near, far) : null;
    return () => {
      scene.fog = null;
    };
  }, [scene, on, color, near, far]);
  return null;
};

/** matahari medan: rendah dari barat, bayangan lembut menutup seluruh medan */
const MatahariMedan: React.FC<{ span: number }> = ({ span }) => {
  const light = useMemo(() => {
    const l = new THREE.DirectionalLight("#ffd3a0", 2.7);
    l.position.set(-span * 0.8, span * 0.24, -span * 0.35);
    l.castShadow = true;
    l.shadow.mapSize.set(4096, 4096);
    const c = l.shadow.camera;
    c.left = c.bottom = -span * 0.75;
    c.right = c.top = span * 0.75;
    c.near = 0.1;
    c.far = span * 3;
    c.updateProjectionMatrix();
    l.shadow.bias = -0.0003;
    l.shadow.normalBias = 0.015;
    l.shadow.radius = 3;
    return l;
  }, [span]);
  return <primitive object={light} />;
};

/**
 * Kamera terbang TANPA HENTI (permintaan pemilik 2026-12-17: "terlalu pelan & kurang lancar"):
 *  - fase globe: jarak ke Bumi turun eksponensial dan makin cepat (menukik), sedikit berayun ke samping
 *  - fase medan: lintasan spline berparameter PANJANG BUSUR (kecepatan tetap), tanpa ease di titik tengah;
 *    hanya awal sedikit lebih cepat (meneruskan momentum tukikan) dan ujung melandai halus.
 */
const KameraTerbang: React.FC<{
  t: number;
  cut: number;
  jalur: { pos: THREE.CatmullRomCurve3; look: THREE.CatmullRomCurve3; fov: [number, number]; sDari: (t: number) => number } | null;
}> = ({ t, cut, jalur }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  let p: THREE.Vector3;
  let l: THREE.Vector3;
  let fov: number;
  if (t < cut || !jalur) {
    const u = clamp01(t / cut);
    const k = Math.pow(u, 1.7); // makin cepat
    // globe besar sejak frame pertama (pemeriksa nomor 2: ≥ 80 % tinggi layar): mulai 9,0 → menukik ke 2,75
    const d = Math.exp(Math.log(9.0) + (Math.log(2.75) - Math.log(9.0)) * k);
    p = new THREE.Vector3(0.35 * (1 - k), 0.25 * (1 - k) + 0.08, d);
    l = new THREE.Vector3(0, 0, Math.max(0, d - 3.2) * 0.0 + (d < 4 ? (4 - d) * 0.95 : 0));
    fov = 30 + 6 * k;
  } else {
    const f = jalur.sDari(t);
    p = jalur.pos.getPointAt(f);
    l = jalur.look.getPointAt(f);
    fov = jalur.fov[0] + (jalur.fov[1] - jalur.fov[0]) * f;
  }
  const dist = p.distanceTo(l);
  camera.userData.focus = dist;
  const sh = 0.0035 * dist;
  p.x += Math.sin(t * 1.1) * sh;
  p.y += Math.sin(t * 1.45 + 2) * sh * 0.7;
  camera.position.copy(p);
  camera.up.set(0, 1, 0);
  camera.lookAt(l);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

const Bintang: React.FC = () => (
  <Dots
    count={2200}
    color="#ffffff"
    order={0}
    fn={(i, t) => {
      const th = rnd(i, 141) * Math.PI * 2;
      const ph = Math.acos(2 * rnd(i, 142) - 1);
      return {
        p: [70 * Math.sin(ph) * Math.cos(th), 70 * Math.cos(ph), 70 * Math.sin(ph) * Math.sin(th)],
        size: 0.16 + 0.55 * rnd(i, 143) ** 5,
        alpha: (0.25 + 0.6 * rnd(i, 144)) * (0.8 + 0.2 * Math.sin(t * (0.5 + rnd(i, 145)) + i)),
      };
    }}
  />
);

export const TerbangBumi: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useBumiTex();
  const fokus = useMemo(() => {
    const f = (params.fokus ?? {}) as { lon?: number; lat?: number };
    return { lon: num(f.lon, 0), lat: num(f.lat, 0) };
  }, [params.fokus]);
  const box = useMemo<Box>(() => kotakTerbang(params), [params.wilayah, params.fokus]); // eslint-disable-line react-hooks/exhaustive-deps
  const UK = 8;
  const medan = useMedan(box, { ukuran: UK, zoomMaks: num(params.demZoom, 11), lebihkan: num(params.relief, 1) });
  const rute = useMemo(() => (Array.isArray(params.rute) ? (params.rute as number[][]).filter((p) => p.length >= 2) : []), [params.rute]);
  const titik = useMemo(() => titikDari(params.titik), [params.titik]);

  // waktu babak
  const cut = Math.min(dur * 0.35, num(params.potong, Math.min(3.0, dur * 0.22)));
  const awanK = ramp(t, cut - 0.55, cut) * (1 - ramp(t, cut, cut + 0.6));
  const diMedan = t >= cut;
  // rute digambar dengan kecepatan normal (permintaan pemilik 2026-12-17): bawaan ±3 dtk, lalu kamera naik memperlihatkan semuanya
  const r0 = cut + 0.3;
  const r1 = Math.min(dur - 1.5, r0 + num(params.lamaRute, 3.0));
  const reveal = ramp(t, r0, r1, (x) => x * x * (3 - 2 * x) * 0.35 + x * 0.65);
  const head = (((t - r0) * 0.8) % 1.0 + 1.0) % 1.0;

  // rute & titik dalam koordinat medan
  const geoRute = useMemo(() => {
    if (!medan) return null;
    const pts = rute.map(([lon, lat]) => {
      const [x, z] = medan.P(lon, lat);
      return new THREE.Vector3(x, medan.tinggi(lon, lat) + 0.04, z);
    });
    // haluskan + tambah titik antara agar lengkung tidak menembus medan
    const fine: THREE.Vector3[] = [];
    for (let i = 0; i < pts.length - 1; i++)
      for (let k = 0; k < 8; k++) {
        const p = pts[i].clone().lerp(pts[i + 1], k / 8);
        fine.push(p);
      }
    if (pts.length) fine.push(pts[pts.length - 1]);
    return fine;
  }, [medan, rute]);

  const jalur = useMemo(() => {
    if (!medan || !geoRute || geoRute.length < 2) return null;
    const a = geoRute[0];
    const b = geoRute[geoRute.length - 1];
    const dir = b.clone().sub(a).setY(0).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const L = a.distanceTo(b);
    const mid = a.clone().lerp(b, 0.5);
    const at = (p: THREE.Vector3, maju: number, up: number, lat: number) => p.clone().addScaledVector(dir, maju).addScaledVector(side, lat).setY(up);
    // ikut rute (menyusul ujung rute) → naik tinggi di selatan tujuan & menoleh balik: seluruh rute terlihat memanjang
    const pos = new THREE.CatmullRomCurve3(
      [
        at(a, -L * 0.42, L * 1.25, L * 0.04),
        at(mid, -L * 0.5, L * 0.82, L * 0.24),
        at(b, -L * 0.45, L * 0.62, L * 0.4),
        at(b, L * 0.12, L * 1.15, L * 0.5),
        at(b, L * 0.45, L * 1.6, L * 0.2),
      ],
      false,
      "centripetal",
    );
    const look = new THREE.CatmullRomCurve3(
      [at(a, L * 0.3, 0, 0), at(mid, L * 0.22, 0, 0), at(b, L * 0.06, 0, 0), at(b, -L * 0.2, 0, 0), at(mid, -L * 0.05, 0, 0)],
      false,
      "centripetal",
    );
    // kecepatan kamera: penuh selama rute digambar, lalu melambat lembut (tidak pernah berhenti) — tabel waktu → panjang busur
    const N = 400;
    const tA = r1;
    const v = (tt: number) => (tt <= tA ? 1 + 0.25 * Math.exp(-(tt - cut) / 0.5) : 0.32 + 0.68 * Math.exp(-(tt - tA) / 1.1));
    const acc = new Float32Array(N + 1);
    for (let i = 1; i <= N; i++) {
      const t0 = cut + ((dur - cut) * (i - 1)) / N;
      const t1 = cut + ((dur - cut) * i) / N;
      acc[i] = acc[i - 1] + (v(t0) + v(t1)) * 0.5 * (t1 - t0);
    }
    const sDari = (tt: number) => {
      const x = clamp01((tt - cut) / (dur - cut)) * N;
      const i = Math.min(N - 1, Math.floor(x));
      return (acc[i] + (acc[i + 1] - acc[i]) * (x - i)) / acc[N];
    };
    return { pos, look, fov: [42, 38] as [number, number], sDari };
  }, [medan, geoRute, cut, dur, r1]);

  const sunGlobe = useMemo(() => new THREE.Vector3(-0.9, 0.3, 0.32).normalize(), []);
  const glareMat = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color: "#ffd9a0", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }), []);

  // BUKU VISUAL: tema kategori + angka HUD penuh tepat saat diucapkan narasi
  const { rencana } = useSutradara();
  const tema = temaById(rencana?.tema);
  const penuh = rencana?.hudPenuh ?? null;
  const hitungMedan = penuh === null ? reveal : penuh < cut + 0.6 ? Math.max(reveal, ramp(t, cut + 0.3, cut + 0.6)) : Math.max(reveal, ramp(t, Math.max(cut + 0.3, penuh - 2.2), penuh));
  const aksen = tema?.aksen ?? EMAS;
  const hudGlobe = (params.hudGlobe ?? null) as HudIsi | null;
  const hudMedan = (params.hudMedan ?? null) as HudIsi | null;
  const span = Math.max(medan?.W ?? UK, medan?.H ?? UK);

  if (!tex) return null;
  return (
    <CineCanvas
      bg="#010205"
      exposure={(diMedan ? 0.92 : 1.0) * (tema?.eksposur ?? 1)}
      env={diMedan ? 0.22 : 0.4}
      fx={{ dof: diMedan ? 0.4 : 0.3, bloom: 0.6, ao: diMedan ? 0.7 : 0, grain: 1, grade: 1, shadows: false, tema: tema?.grade ?? null }}
      overlay={
        <>
          {hudGlobe ? <HudData isi={{ ...hudGlobe, sub: hudGlobe.sub ? `${hudGlobe.sub} · ${koordinat(fokus.lon, fokus.lat)}` : koordinat(fokus.lon, fokus.lat) }} muncul={ramp(t, 0.15, 0.7) * (1 - ramp(t, cut - 0.75, cut - 0.35))} hitung={1} accent={aksen} /> : null}
          {hudMedan ? <HudData isi={hudMedan} muncul={ramp(t, cut + 0.45, cut + 1.0) * (1 - ramp(t, Math.min(dur - 0.6, r1 + 2.0), Math.min(dur, r1 + 2.6)))} hitung={hitungMedan} accent={aksen} /> : null}
          <TembusAwan k={awanK} t={t} />
        </>
      }
    >
      <KameraTerbang t={t} cut={cut} jalur={jalur} />
      {/* fase globe: bola ≥ 80 % tinggi layar; fase medan = terbang rendah berkabut (tampilan yang disetujui pemilik 2026-12-17) */}
      {!diMedan ? <PengawasGeo globe r={2} /> : null}
      {/* kabut lebih tipis (galeri uji 2026-12-17): laut jauh tetap bertekstur, tidak terbaca sebagai layar kosong */}
      <Kabut on={diMedan} color="#5e4a3a" near={span * 1.2} far={span * 4.2} />
      {!diMedan ? (
        <group>
          <Backdrop top="#02040a" bottom="#010205" glow="#0a1830" />
          <Bintang />
          <sprite material={glareMat} position={[-6.5, 6.8, -12]} scale={[16, 16, 16]} renderOrder={-4} />
          <ambientLight intensity={0.05} />
          <BumiNyata tex={tex} fokus={fokus} sun={sunGlobe} radius={2} putar={(t - cut) * 0.07} awanGeser={t * 0.0015} />
        </group>
      ) : medan ? (
        <group>
          <Backdrop top="#0b111c" bottom="#6e5238" glow="#d8955a" />
          <ambientLight intensity={0.05} />
          <hemisphereLight args={["#9db7d8", "#2a1c10", 0.32]} />
          <MatahariMedan span={span} />
          <MedanEmas data={medan} siang={tex.siang} />
          {geoRute && geoRute.length > 1 ? <RuteMenyala pts={geoRute} color={TITIK} width={0.016 * (span / UK)} reveal={reveal} head={head} /> : null}
          {titik.map((p, i) => {
            const [x, z] = medan.P(p.lon, p.lat);
            const y = medan.tinggi(p.lon, p.lat);
            // titik muncul saat rute mencapainya (urutan sesuai daftar)
            const muncul = clamp01(ramp(t, r0 + (r1 - r0) * (i / Math.max(1, titik.length - 1)) - 0.4, r0 + (r1 - r0) * (i / Math.max(1, titik.length - 1)) + 0.4));
            return (
              <group key={i}>
                <BerkasCahaya at={new THREE.Vector3(x, y, z)} tinggi={span * 0.06} k={muncul} t={t} size={0.03 * (span / UK)} color="#8ff4ff" />
                <LabelLokasi at={new THREE.Vector3(x, y + span * 0.012, z)} nama={p.nama} sub={p.sub} accent={TITIK} k={muncul} tinggiPx={120} />
              </group>
            );
          })}
        </group>
      ) : null}
    </CineCanvas>
  );
};
