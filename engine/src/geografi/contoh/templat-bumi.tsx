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
import { kotakTerbang, type Box } from "../bumi/geo-core.ts";
import { BerkasCahaya, BumiNyata, LabelLokasi, MedanEmas, RuteMenyala, useBumiTex, useMedan } from "../bumi/bumi.tsx";
import { ATMO_BIOMA_MEDAN, deteksiBiomaMedan } from "../bumi/citra-bumi.ts";
import { TITIK } from "../negara/gaya-geo.tsx";
import { HudData, TembusAwan, type HudIsi } from "../panggung/hud-geo.tsx";
import { clamp01, glowTex, ramp, rnd } from "../../cinematic/look.ts";
import { Backdrop, CineCanvas, Dots, useSec } from "../../cinematic/stage.tsx";
import type { CineProps } from "../../cinematic/templates.tsx";
import { PengawasGeo } from "../panggung/panggung-bumi.tsx";
import { periksaLonjakanKamera, qaSekali, skalaKamera, useSutradara } from "../panggung/sutradara.tsx";
import { temaById } from "../aturan/buku-visual.ts";
import { narasiButuhGarisRute } from "../aturan/periksa-geo.ts";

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

/** matahari medan: rendah dari barat, warna & intensitas mengikuti bioma (es tidak silau putih polos!) */
const MatahariMedan: React.FC<{ span: number; color?: string; intensity?: number }> = ({ span, color = "#ffd3a0", intensity = 2.35 }) => {
  const light = useMemo(() => {
    const l = new THREE.DirectionalLight(color, intensity);
    l.position.set(-span * 0.85, span * 0.28, -span * 0.35);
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
  }, [span, color, intensity]);
  return <primitive object={light} />;
};

/**
 * Kamera terbang TANPA HENTI (permintaan pemilik 2026-12-17: "terlalu pelan & kurang lancar"):
 *  - fase globe: jarak ke Bumi turun eksponensial dan makin cepat (menukik), sedikit berayun ke samping
 *  - fase medan: lintasan spline berparameter PANJANG BUSUR (kecepatan tetap), tanpa ease di titik tengah;
 *    hanya awal sedikit lebih cepat (meneruskan momentum tukikan) dan ujung melandai halus.
 */
type JalurTerbang = { pos: THREE.CatmullRomCurve3; look: THREE.CatmullRomCurve3; fov: [number, number]; sDari: (t: number) => number } | null;
/** pose kamera terbang-bumi sebagai fungsi waktu murni (dipakai kamera & pengawas anti-patah) */
const poseTerbang = (t: number, cut: number, jalur: JalurTerbang): { p: THREE.Vector3; l: THREE.Vector3; fov: number } => {
  if (t < cut || !jalur) {
    const u = clamp01(t / cut);
    const k = Math.pow(u, 1.7); // makin cepat
    // globe besar sejak frame pertama (pemeriksa nomor 2: ≥ 80 % tinggi layar): mulai 9,0 → menukik ke 2,75
    const d = Math.exp(Math.log(9.0) + (Math.log(2.75) - Math.log(9.0)) * k);
    return { p: new THREE.Vector3(0.35 * (1 - k), 0.25 * (1 - k) + 0.08, d), l: new THREE.Vector3(0, 0, d < 4 ? (4 - d) * 0.95 : 0), fov: 30 + 6 * k };
  }
  const f = jalur.sDari(t);
  return { p: jalur.pos.getPointAt(f), l: jalur.look.getPointAt(f), fov: jalur.fov[0] + (jalur.fov[1] - jalur.fov[0]) * f };
};
/**
 * PENGAWAS KAMERA terbang-bumi (Gelombang 0A, 2026-12-22): fase globe & fase medan diperiksa TERPISAH — perpindahan di `cut`
 * memang potongan yang tertutup awan, bukan sentakan.
 */
const PengawasTerbang: React.FC<{ cut: number; dur: number; jalur: JalurTerbang }> = ({ cut, dur, jalur }) => {
  const { id = "?" } = useSutradara();
  useMemo(() => {
    const cek = (mulai: number, lama: number) => {
      const arahan = (tt: number) => {
        const x = poseTerbang(mulai + tt, cut, jalur);
        return { pos: x.p, look: x.l };
      };
      return periksaLonjakanKamera(arahan, lama, 30, skalaKamera(arahan, lama));
    };
    const err = cek(0, cut - 0.02) ?? (jalur ? cek(cut, dur - cut) : null);
    if (err) qaSekali(`cam-patah:${id}`, `adegan "${id}": ${err}`);
  }, [cut, dur, jalur, id]);
  return null;
};
const KameraTerbang: React.FC<{ t: number; cut: number; jalur: JalurTerbang }> = ({ t, cut, jalur }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { p, l, fov } = poseTerbang(t, cut, jalur);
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

export const TerbangBumi: React.FC<CineProps> = ({ dur, params = {}, say }) => {
  const t = useSec();
  const tex = useBumiTex();
  const fokus = useMemo(() => {
    const f = (params.fokus ?? {}) as { lon?: number; lat?: number };
    return { lon: num(f.lon, 0), lat: num(f.lat, 0) };
  }, [params.fokus]);
  const box = useMemo<Box>(() => kotakTerbang(params), [params.wilayah, params.fokus]); // eslint-disable-line react-hooks/exhaustive-deps
  const { rencana } = useSutradara();
  const tema = temaById(rencana?.tema);
  const hudGlobe = (params.hudGlobe ?? null) as HudIsi | null;
  const hudMedan = (params.hudMedan ?? null) as HudIsi | null;
  const konteksBioma = `${hudGlobe?.teks ?? ""} ${hudGlobe?.sub ?? ""} ${hudMedan?.teks ?? ""} ${hudMedan?.sub ?? ""} ${String(params.lokasi ?? "")}`;
  const biomaMedan = useMemo(
    () => deteksiBiomaMedan(fokus, params.bioma, konteksBioma, tema?.id),
    [fokus, params.bioma, konteksBioma, tema?.id],
  );
  const atmo = ATMO_BIOMA_MEDAN[biomaMedan];
  const UK = 12;
  const medan = useMedan(box, { ukuran: UK, zoomMaks: num(params.demZoom, 11), lebihkan: num(params.relief, 1), bioma: biomaMedan });
  const rute = useMemo(() => (Array.isArray(params.rute) ? (params.rute as number[][]).filter((p) => p.length >= 2) : []), [params.rute]);
  const titik = useMemo(() => titikDari(params.titik), [params.titik]);
  // DETEKSI NASKAH + PEMISAHAN REL KAMERA vs GARIS RUTE (keputusan pemilik 2026-12-21):
  // Garis panjang `RuteMenyala` HANYA boleh muncul jika kalimat narasi (`say`) benar-benar membahas
  // jarak, rute, batas, jalur, terusan, jalan, lintasan, koridor, selat, sungai, atau pelayaran/penerbangan!
  // Bila narasi tidak membahas itu, garis OTOMATIS MATI di mesin meskipun memakai `rt-terbang-rendah` atau `tampilRute: true`.
  const andalanId = String(params.andalan ?? "");
  const adaSay = typeof say === "string" && say.trim().length > 0;
  const teksFallback = [hudGlobe?.kicker, hudGlobe?.teks, hudMedan?.kicker, hudMedan?.teks].filter(Boolean).join(" ");
  const narasiCocokGaris = adaSay ? narasiButuhGarisRute(say) : narasiButuhGarisRute(teksFallback);
  const tampilRute = adaSay
    ? narasiCocokGaris && (typeof params.tampilRute === "boolean" ? params.tampilRute : andalanId !== "ek-flyover")
    : typeof params.tampilRute === "boolean"
      ? params.tampilRute
      : andalanId === "ek-flyover"
        ? false
        : andalanId === "rt-terbang-rendah" || narasiCocokGaris;

  // waktu babak
  const cut = Math.min(dur * 0.35, num(params.potong, Math.min(3.0, dur * 0.22)));
  const awanK = ramp(t, cut - 0.55, cut) * (1 - ramp(t, cut, cut + 0.6));
  const diMedan = t >= cut;
  // rute digambar dengan kecepatan normal (permintaan pemilik 2026-12-17): bawaan ±3 dtk, lalu kamera naik memperlihatkan semuanya
  const r0 = cut + 0.3;
  const r1 = Math.min(dur - 1.5, r0 + num(params.lamaRute, 3.0));
  const reveal = ramp(t, r0, r1, (x) => x * x * (3 - 2 * x) * 0.35 + x * 0.65);
  const head = (((t - r0) * 0.8) % 1.0 + 1.0) % 1.0;

  // rel kamera (& garis rute bila tampilRute=true) dalam koordinat medan — bila `rute` kosong, buat koridor flyover diagonal otomatis
  const geoRute = useMemo(() => {
    if (!medan) return null;
    const pts =
      rute.length >= 2
        ? rute.map(([lon, lat]) => {
            const [x, z] = medan.P(lon, lat);
            return new THREE.Vector3(x, medan.tinggi(lon, lat) + 0.04, z);
          })
        : [
            new THREE.Vector3(-medan.W * 0.26, 0.08, medan.H * 0.24),
            new THREE.Vector3(0, 0.1, 0),
            new THREE.Vector3(medan.W * 0.26, 0.08, -medan.H * 0.24),
          ];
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

  // KAMERA GIMBAL PRO DRONE-TRACKING (keputusan pemilik 2026-12-21):
  // meluncur mulus mengikuti arah rute dari belakang-atas seperti kamera drone dokumenter — TANPA putar balik 180°,
  // TANPA menyimpang dari objek, dan posisi dikunci di zona dalam medan agar tepi kotak MUSTAHIL terlihat!
  const jalur = useMemo(() => {
    if (!medan || !geoRute || geoRute.length < 2) return null;
    const curveRute = new THREE.CatmullRomCurve3(geoRute, false, "centripetal");
    const a = geoRute[0];
    const b = geoRute[geoRute.length - 1];
    const dirUtama = b.clone().sub(a).setY(0).normalize();
    const L = Math.max(0.8, curveRute.getLength());
    const maxX = medan.W * 0.34;
    const maxZ = medan.H * 0.34;
    const clampIn = (v: THREE.Vector3) =>
      new THREE.Vector3(Math.max(-maxX, Math.min(maxX, v.x)), v.y, Math.max(-maxZ, Math.min(maxZ, v.z)));

    // 7 titik spline Gimbal Pro sejajar koridor rute: meluncur di belakang pusat lanskap (uCam 0.05→0.50, uLook 0.28→0.72)
    // sehingga kedua sisi pantai/pegunungan & titik fokus SELALU terbingkai utuh dari awal sampai akhir (tidak pernah lewat ke laut kosong!)
    const posPts: THREE.Vector3[] = [];
    const lookPts: THREE.Vector3[] = [];
    const tinggiDasar = Math.max(1.6, Math.min(2.45, L * 0.46));
    const mundurDasar = Math.max(1.55, Math.min(2.45, L * 0.46));
    const STEPS = 6;
    for (let i = 0; i <= STEPS; i++) {
      const f = i / STEPS;
      const uCam = 0.05 + 0.45 * f;
      const uLook = 0.28 + 0.44 * f;
      const ptCam = curveRute.getPointAt(uCam);
      const ptLook = curveRute.getPointAt(uLook);
      const tan = curveRute.getTangentAt(uLook).setY(0).normalize();
      // gabungkan tangen lokal + arah utama agar belokan tajam tetap sehalus gimbal profesional
      const dir = tan.clone().lerp(dirUtama, 0.5).normalize();
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      // ayunan sisi lembut ±7° (bukan orbit 180° yang memotong medan!) + angkat halus di 25 % terakhir
      const naikAkhir = f > 0.7 ? ((f - 0.7) / 0.3) * 0.32 : 0;
      const hCam = tinggiDasar * (0.95 + 0.16 * f + naikAkhir) + Math.max(ptCam.y, ptLook.y) * 0.7;
      const back = mundurDasar * (1.02 - 0.04 * f + naikAkhir * 0.3);
      const latShift = Math.sin(f * Math.PI) * Math.min(0.45, L * 0.09);
      const pCam = clampIn(ptCam.clone().addScaledVector(dir, -back).addScaledVector(side, latShift).setY(hCam));
      const pLook = ptLook.clone().setY(ptLook.y * 0.48);
      posPts.push(pCam);
      lookPts.push(pLook);
    }
    const pos = new THREE.CatmullRomCurve3(posPts, false, "centripetal");
    const look = new THREE.CatmullRomCurve3(lookPts, false, "centripetal");

    // kecepatan gimbal konstan-mulus sepanjang rute (tanpa sentakan, melandai lembut di ujung)
    const N = 400;
    const tA = r1;
    const v = (tt: number) => (tt <= tA ? 1.0 + 0.12 * Math.exp(-(tt - cut) / 0.6) : 0.45 + 0.55 * Math.exp(-(tt - tA) / 1.2));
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
    return { pos, look, fov: [40, 38] as [number, number], sDari };
  }, [medan, geoRute, cut, dur, r1]);

  const sunGlobe = useMemo(() => new THREE.Vector3(-0.9, 0.3, 0.32).normalize(), []);
  const glareMat = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color: "#ffd9a0", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }), []);

  // BUKU VISUAL: tema kategori + angka HUD penuh tepat saat diucapkan narasi
  const penuh = rencana?.hudPenuh ?? null;
  const hitungMedan = penuh === null ? reveal : penuh < cut + 0.6 ? Math.max(reveal, ramp(t, cut + 0.3, cut + 0.6)) : Math.max(reveal, ramp(t, Math.max(cut + 0.3, penuh - 2.2), penuh));
  const aksen = tema?.aksen ?? EMAS;
  const span = Math.max(medan?.W ?? UK, medan?.H ?? UK);

  // medan dimuat SEBELUM kanvas dipasang (2026-12-22): dulu kanvas terpasang kosong dulu → potret still kadang hitam total di fase medan
  if (!tex || !medan) return null;
  return (
    <CineCanvas
      bg="#010205"
      exposure={(diMedan ? 1.02 : 1.0) * (tema?.eksposur ?? 1)}
      env={diMedan ? 0.32 : 0.4}
      fx={{ dof: 0, bloom: diMedan ? 0.32 : 0.45, ao: diMedan ? 0.25 : 0, grain: 0, grade: 1, shadows: false, tema: tema?.grade ?? null }}
      overlay={
        <>
          {hudGlobe ? <HudData isi={{ ...hudGlobe, sub: hudGlobe.sub ? `${hudGlobe.sub} · ${koordinat(fokus.lon, fokus.lat)}` : koordinat(fokus.lon, fokus.lat) }} muncul={ramp(t, 0.15, 0.65) * (1 - ramp(t, cut - 0.7, cut - 0.3))} hitung={1} accent={aksen} /> : null}
          {hudMedan ? <HudData isi={hudMedan} muncul={ramp(t, cut + 0.35, cut + 0.85) * (1 - ramp(t, dur - 0.55, dur - 0.1))} hitung={hitungMedan} accent={aksen} /> : null}
          <TembusAwan k={awanK} t={t} />
        </>
      }
    >
      <KameraTerbang t={t} cut={cut} jalur={jalur} />
      <PengawasTerbang cut={cut} dur={dur} jalur={jalur} />
      {/* fase globe: bola ≥ 80 % tinggi layar; fase medan = terbang rendah mengikuti rute dengan bioma alam asli */}
      {!diMedan ? <PengawasGeo globe r={2} /> : null}
      {/* kabut cakrawala lembut sesuai bioma (melarutkan tepi jauh ke langit secara alami) */}
      <Kabut on={diMedan} color={atmo.kabut} near={span * 0.68} far={span * 2.45} />
      {!diMedan ? (
        <group>
          <Backdrop top="#02040a" bottom="#010205" glow="#0a1830" />
          <Bintang />
          <sprite material={glareMat} position={[-6.5, 6.8, -12]} scale={[16, 16, 16]} renderOrder={-4} />
          <ambientLight intensity={0.05} />
          <BumiNyata tex={tex} fokus={fokus} sun={sunGlobe} radius={2} putar={(t - cut) * 0.05} awanGeser={t * 0.0015} />
        </group>
      ) : medan ? (
        <group>
          <Backdrop top={atmo.langitAtas} bottom={atmo.langitBawah} glow={atmo.langitGlow} />
          <ambientLight intensity={biomaMedan === "es" ? 0.2 : 0.28} color={atmo.hemiAtas} />
          <hemisphereLight args={[atmo.hemiAtas, atmo.hemiBawah, biomaMedan === "es" ? 0.55 : 0.65]} />
          <MatahariMedan span={span} color={atmo.sunColor} intensity={biomaMedan === "es" ? 1.65 : 2.35} />
          <MedanEmas data={medan} siang={tex.siang} />
          {tampilRute && geoRute && geoRute.length > 1 ? <RuteMenyala pts={geoRute} color={TITIK} width={0.015 * (span / UK)} reveal={reveal} head={head} /> : null}
          {titik.map((p, i) => {
            const [x, z] = medan.P(p.lon, p.lat);
            const y = medan.tinggi(p.lon, p.lat);
            // titik muncul saat rute mencapainya (urutan sesuai daftar)
            const muncul = clamp01(ramp(t, r0 + (r1 - r0) * (i / Math.max(1, titik.length - 1)) - 0.4, r0 + (r1 - r0) * (i / Math.max(1, titik.length - 1)) + 0.4));
            return (
              <group key={i}>
                <BerkasCahaya at={new THREE.Vector3(x, y, z)} tinggi={tampilRute ? span * 0.06 : span * 0.032} k={muncul} t={t} size={(tampilRute ? 0.03 : 0.024) * (span / UK)} color="#8ff4ff" />
                <LabelLokasi at={new THREE.Vector3(x, y + span * 0.012, z)} nama={p.nama} sub={p.sub} accent={TITIK} k={muncul} tinggiPx={110} />
              </group>
            );
          })}
        </group>
      ) : null}
    </CineCanvas>
  );
};
