/**
 * Templat GEOGRAFI (scene.json, tanpa menulis kode adegan):
 *   { "cinematic": "peta-dunia",  "params": { "sorot": ["Jepang","Korea Selatan"], "fokus": "Jepang", "palet": "blue" } }
 *   { "cinematic": "globe",       "params": { "fokus": "Brasil", "sorot": ["Brasil"], "ibukota": true, "titik": [{"lat":-3.1,"lon":-60}], "putar": 4 } }
 *   { "cinematic": "peta-negara", "params": { "negara": "Indonesia", "relief": 0.6, "sungai": true, "danau": true, "tetangga": true, "ibukota": true, "kamera": "serong" } }
 * Nama negara: Indonesia / Inggris / ISO-3. Relief medan = data ketinggian asli (Terrain Tiles AWS, kredit otomatis di paket
 * unggah); garis pantai, sungai, danau, ibu kota = Natural Earth (domain publik). Di layar tidak ada teks (aturan pemilik): yang tampil hanya peta, sorotan, pin, dan latar.
 */
import React, { useEffect, useMemo, useState } from "react";
import { cancelRender, continueRender, delayRender } from "remotion";
import { cariNegara, GlobeNegara, load, loadDem, PetaDunia, PetaNegara, projNegara, useGeo, worldXZ, type Danau, type Dem, type Kota, type Negara, type Sungai } from "./geo.tsx";
import { Hud } from "./labels.tsx";
import { ramp } from "./look.ts";
import { Backdrop, Bokeh, Camera, CineCanvas, GridWall, useSec, type CamKey, type V3 } from "./stage.tsx";
import { PALETTES, type CineProps } from "./templates.tsx";

type Pal = keyof typeof PALETTES;
export const palOf = (v: unknown): Pal => (Object.keys(PALETTES).includes(String(v)) ? (v as Pal) : "blue");
export const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === "string" && v ? [v] : []);
export const wajib = (all: Negara[], q: string) => {
  const x = cariNegara(all, q);
  if (!x) throw new Error(`negara "${q}" tidak ditemukan di data peta (pakai nama Indonesia, Inggris, atau kode ISO-3)`);
  return x;
};

export const GeoPanggung: React.FC<{ shots: CamKey[][]; pal: Pal; children: React.ReactNode; floor?: number; extra?: React.ReactNode }> = ({ shots, pal, children, floor, extra }) => {
  const p = PALETTES[pal];
  return (
    <CineCanvas bg="#03060d" exposure={1.05} overlay={<><Hud opacity={0.3} color={p.hud} />{extra}</>}>
      <Camera shots={shots} shake={0.4} />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#bfe3ff", "#0a1424", 0.45]} />
      <directionalLight position={[4, 8, 5]} intensity={2.1} color="#fff4e8" castShadow />
      <directionalLight position={[-5, 3, -4]} intensity={1.0} color={p.accent} />
      <Backdrop top={p.top} bottom={p.bottom} glow={p.glow} />
      <GridWall at={[0, 3, -12]} size={40} color={p.grid} />
      {floor !== undefined ? <GridWall at={[0, floor, 0]} rot={[-Math.PI / 2, 0, 0]} size={40} color={p.grid} /> : null}
      <Bokeh color={p.bokeh} center={[0, 3, -9]} radius={5} count={420} alpha={0.42} size={0.13} />
      {children}
    </CineCanvas>
  );
};

// ------------------------------------------------------------------ peta-dunia
export const TemplatPetaDunia: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const data = useGeo("negara-50m");
  const negara = (data?.[0] ?? []) as Negara[];
  const sorot = useMemo(() => (negara.length ? list(params.sorot).map((q) => wajib(negara, q)) : []), [negara, params.sorot]); // eslint-disable-line react-hooks/exhaustive-deps
  const fokus = useMemo(() => (negara.length && params.fokus ? wajib(negara, String(params.fokus)) : (sorot[0] ?? null)), [negara, params.fokus, sorot]);
  const shots = useMemo<CamKey[][]>(() => {
    const [fx, fz] = fokus ? worldXZ(fokus.lx, fokus.ly) : [0, -0.6];
    const far: CamKey = { t: 0, pos: [fx * 0.6, 8.5, fz * 0.6 + 6.5], look: [fx * 0.6, 0, fz * 0.6 - 0.4], fov: 38 };
    const near: CamKey = { t: dur, pos: [fx + 0.3, 2.6, fz + 2.6], look: [fx, 0, fz - 0.1], fov: 34 };
    return [fokus ? [far, { ...near, t: Math.max(1.2, dur * 0.75) }, { ...near, t: dur, pos: [near.pos[0] - 0.25, near.pos[1] - 0.1, near.pos[2] - 0.15] as V3 }] : [far, { ...far, t: dur, pos: [far.pos[0] + 1.2, 8.2, far.pos[2]] as V3, look: [1.2, 0, -0.4] as V3 }]];
  }, [fokus, dur]);
  if (!data) return null;
  return (
    <GeoPanggung shots={shots} pal={pal} floor={-0.005}>
      <PetaDunia negara={negara} sorot={sorot} naik={ramp(t, 0.5, 1.6)} accent={PALETTES[pal].accent} />
    </GeoPanggung>
  );
};

// ------------------------------------------------------------------ globe
export const TemplatGlobe: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const data = useGeo("negara-50m", "kota");
  const negara = (data?.[0] ?? []) as Negara[];
  const kota = (data?.[1] ?? []) as Kota[];
  const sorot = useMemo(() => (negara.length ? list(params.sorot).map((q) => wajib(negara, q)) : []), [negara, params.sorot]); // eslint-disable-line react-hooks/exhaustive-deps
  const fk = useMemo(() => (negara.length && params.fokus ? wajib(negara, String(params.fokus)) : (sorot[0] ?? null)), [negara, params.fokus, sorot]);
  const titik = useMemo(() => {
    const own = (Array.isArray(params.titik) ? params.titik : []) as { lat: number; lon: number }[];
    const caps = params.ibukota ? kota.filter((c) => c.cap && sorot.some((s) => s.a3 === c.a3)).map((c) => ({ lat: c.lat, lon: c.lon })) : [];
    return [...own.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon)), ...caps];
  }, [params.titik, params.ibukota, kota, sorot]);
  const putar = (Number(params.putar ?? 4) * Math.PI) / 180;
  const shots = useMemo<CamKey[][]>(() => [[{ t: 0, pos: [0, 0.8, 14.5], look: [0, 0.1, 0], fov: 32 }, { t: dur, pos: [0, 0.6, 12.6], look: [0, 0.1, 0], fov: 32 }]], [dur]);
  if (!data) return null;
  return (
    <GeoPanggung shots={shots} pal={pal} floor={-3.2}>
      <group scale={0.94 + 0.06 * ramp(t, 0, 1.2)}>
        <GlobeNegara negara={negara} sorot={sorot} fokus={fk ? { lon: fk.lx, lat: fk.ly } : null} putar={(t - dur / 2) * putar} titik={titik} accent={PALETTES[pal].accent} radius={2.1} />
      </group>
    </GeoPanggung>
  );
};

// ------------------------------------------------------------------ peta-negara
export const TemplatPetaNegara: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  // data peta + tile ketinggian dimuat dalam SATU delayRender (bila dipisah, Remotion bisa memotret di sela keduanya)
  const [st, setSt] = useState<{ d: unknown[]; target: Negara; dem: Dem } | null>(null);
  const [h] = useState(() => delayRender("memuat peta negara & ketinggian", { timeoutInMilliseconds: 120000 }));
  useEffect(() => {
    Promise.all((["negara-10m", "sungai-50m", "danau-50m", "kota"] as const).map(load))
      .then(async (d) => {
        const target = wajib(d[0] as Negara[], String(params.negara ?? "Indonesia"));
        const dem = await loadDem(target);
        setSt({ d, target, dem });
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const data = st?.d ?? null;
  const target = st?.target ?? null;
  const kamera = String(params.kamera ?? "serong");
  const shots = useMemo<CamKey[][]>(() => {
    if (!target) return [[{ t: 0, pos: [0, 5, 6], look: [0, 0, 0] }]];
    const { P, inner: b } = projNegara(target, 6);
    const [x0, y0] = P(b.x0, b.y0);
    const [x1, y1] = P(b.x1, b.y1);
    const W = x1 - x0;
    const H = y1 - y0;
    const cx = (x0 + x1) / 2;
    const cz = -(y0 + y1) / 2;
    // layar tegak 9:16: jarak kamera agar lebar negara muat (lebar pandang horizontal ±0,37 × jarak)
    const d = Math.max(W * 2.7, H * 1.35) + 1.2;
    const ang = kamera === "atas" ? 1.25 : kamera === "rendah" ? 0.55 : 0.92;
    const sw = kamera === "atas" ? 0.04 : 0.12;
    const key = (tk: number, k: number, side: number): CamKey => ({
      t: tk,
      pos: [cx + Math.sin(side) * d * Math.cos(ang) * k, d * Math.sin(ang) * k, cz + Math.cos(side) * d * Math.cos(ang) * k] as V3,
      look: [cx, 0, cz + (kamera === "rendah" ? -H * 0.15 : 0)] as V3,
      fov: 36,
    });
    return [[key(0, 1.06, -sw), key(dur, 0.94, sw)]];
  }, [target, dur, kamera]);
  if (!data || !target || !st) return null;
  return (
    <GeoPanggung shots={shots} pal={pal} floor={-0.004}>
      <PetaNegara
        negara={data[0] as Negara[]}
        target={target}
        sungai={data[1] as Sungai[]}
        danau={data[2] as Danau[]}
        kota={data[3] as Kota[]}
        opt={{
          relief: Math.min(1, Math.max(0, Number(params.relief ?? 0.6))),
          sungai: params.sungai !== false,
          danau: params.danau !== false,
          tetangga: params.tetangga !== false,
          ibukota: params.ibukota !== false,
        }}
        naik={ramp(t, 0.3, 1.7)}
        accent={PALETTES[pal].accent}
        t={t}
        dem={st!.dem}
      />
    </GeoPanggung>
  );
};
