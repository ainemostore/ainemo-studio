/**
 * NEGARA BERBENDERA (keputusan pemilik 2026-12-22, contoh video "Prancis"): negara yang dibahas TIDAK lagi diberi nama. Benderanya mengisi
 * bentuk negara di atas foto satelit (medan tetap terbaca) lalu garis tepi KUNING tergambar menyusuri batasnya.
 *  - bahanBendera   : pengganti `bahanNegara3D` untuk keping negara di peta datar (UV = koordinat bentuk)
 *  - GarisTepi      : garis tepi kuning yang tergambar bertahap (k 0..1)
 *  - lapisBola      : lapisan bendera untuk bola Bumi (satu tekstur 4096×2048)
 *  - JagaUtuh       : pengawas per frame — negara wajib UTUH di dalam layar & di tengah
 * Tanpa bendera (benua, kerajaan lama, kelompok) → warna + nama seperti biasa. Bendera & citra dimuat lewat `useBendera` di komponen templat.
 */
import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { siangTermuat } from "../bumi/citra-bumi.ts";
import { detikDisebut } from "./ucap-negara.ts";
import { gambarBendera, LabelNegara } from "./gaya-geo.tsx";
import { bboxOf, intiNegara, poligonUtuh, ringArea, type Box, type Negara } from "../bumi/geo-core.ts";
import { clamp01 } from "../../cinematic/look.ts";
import { useSec } from "../../cinematic/stage.tsx";
import { qaSekali, useSutradara } from "../panggung/sutradara.tsx";

export const BENDERA_NEGARA = true;
export const KUNING_TEPI = "#ffe600";
type NegaraB = Pick<Negara, "a3" | "g"> & { n?: string; lx?: number; ly?: number };
type Proj = (lon: number, lat: number) => [number, number];

/** negara ini bisa diisi bendera? Antartika tidak (bukan negara, benderanya tidak dikenal penonton) */
export const punyaBendera = (a3: string | null | undefined) => BENDERA_NEGARA && !!a3 && a3 !== "ATA" && !!gambarBendera(a3);

// ------------------------------------------------------------------ kanvas bendera + medan satelit
const kanvasCache = new Map<string, HTMLCanvasElement>();
/** bendera menutupi kotak `b` (lon/lat), rasio dijaga (regang maks. 1,7×), terang-gelap medan satelit ikut tercetak */
const kanvasBendera = (a3: string, b: Box, maks = 1024): HTMLCanvasElement => {
  const key = `${a3}|${[b.x0, b.y0, b.x1, b.y1].map((v) => v.toFixed(2)).join()}|${maks}`;
  const hit = kanvasCache.get(key);
  if (hit) return hit;
  const flag = gambarBendera(a3)!;
  const cl = Math.max(0.25, Math.cos((((b.y0 + b.y1) / 2) * Math.PI) / 180));
  const asp = Math.min(6, Math.max(1 / 6, ((b.x1 - b.x0) * cl) / Math.max(1e-6, b.y1 - b.y0)));
  const W = Math.round(asp >= 1 ? maks : maks * asp);
  const H = Math.round(asp >= 1 ? maks / asp : maks);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  const s = Math.max(W / 4, H / 3);
  const fw = Math.max(W, (4 * s) / 1.7);
  const fh = Math.max(H, (3 * s) / 1.7);
  // bendera tak persegi (Nepal): sisanya diisi warna benderanya, bukan lubang gelap
  c.fillStyle = a3 === "NPL" ? "#c8102e" : "#f2f2f2";
  c.fillRect(0, 0, W, H);
  c.drawImage(flag, (W - fw) / 2, (H - fh) / 2, fw, fh);
  const siang = siangTermuat();
  if (siang) {
    const m = document.createElement("canvas");
    m.width = W;
    m.height = H;
    const mc = m.getContext("2d", { willReadFrequently: true })!;
    const iw = siang.naturalWidth;
    const ih = siang.naturalHeight;
    for (const g of [-360, 0, 360]) {
      const x0 = ((b.x0 + g + 180) / 360) * iw;
      const x1 = ((b.x1 + g + 180) / 360) * iw;
      const a = Math.max(0, x0);
      const z = Math.min(iw, x1);
      if (z <= a) continue;
      const y0 = ((90 - b.y1) / 180) * ih;
      const y1 = ((90 - b.y0) / 180) * ih;
      mc.drawImage(siang, a, y0, z - a, Math.max(1, y1 - y0), ((a - x0) / (x1 - x0)) * W, 0, ((z - a) / (x1 - x0)) * W, H);
    }
    const f = c.getImageData(0, 0, W, H);
    const t = mc.getImageData(0, 0, W, H).data;
    const lum = (i: number) => t[i] * 0.3 + t[i + 1] * 0.55 + t[i + 2] * 0.15;
    let rata = 0;
    let n = 0;
    for (let i = 0; i < t.length; i += 64) if (t[i + 3]) {
      rata += lum(i);
      n++;
    }
    rata = Math.max(12, rata / Math.max(1, n));
    for (let i = 0; i < t.length; i += 4) {
      const u = Math.min(1.7, Math.max(0.45, lum(i) / rata));
      const k = 0.4 + 0.5 * u;
      for (let j = 0; j < 3; j++) f.data[i + j] = Math.min(226, f.data[i + j] * 0.74 * k + t[i + j] * 0.42);
    }
    c.putImageData(f, 0, 0);
  }
  kanvasCache.set(key, cv);
  return cv;
};

// ------------------------------------------------------------------ keping negara di peta datar
/** kotak bagian utama negara dalam koordinat bentuk (x,y peta) */
export const kotakBentuk = (x: NegaraB, P: Proj): Box => {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const poly of intiNegara(x as Negara))
    for (const [lo, la] of poly[0]) {
      const [px, py] = P(lo, la);
      b.x0 = Math.min(b.x0, px);
      b.x1 = Math.max(b.x1, px);
      b.y0 = Math.min(b.y0, py);
      b.y1 = Math.max(b.y1, py);
    }
  return b;
};
/**
 * Pengganti `bahanNegara3D` [atas, sisi] untuk geometri `extrude(shapesOf(...))` (UV-nya = koordinat bentuk). `kotak` = kotakBentuk.
 * null bila negara tidak punya bendera → pemakai kembali ke warna.
 */
export const bahanBendera = (x: NegaraB, kotak: Box): [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] | null => {
  if (!punyaBendera(x.a3)) return null;
  const tex = new THREE.CanvasTexture(kanvasBendera(x.a3, bboxOf(intiNegara(x as Negara))));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  aturKotak(tex, kotak);
  return [
    new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: "#ffffff", emissiveIntensity: 0.1, color: "#e2e2e2", roughness: 0.92, metalness: 0, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    new THREE.MeshStandardMaterial({ color: "#6d5a10", roughness: 0.7, metalness: 0.05, transparent: true }),
  ];
};
/** pasang ulang letak bendera bila bentuknya berubah (negara diseret di peta Mercator) */
export const aturKotak = (tex: THREE.Texture, k: Box) => {
  const w = Math.max(1e-6, k.x1 - k.x0);
  const h = Math.max(1e-6, k.y1 - k.y0);
  tex.repeat.set(1 / w, 1 / h);
  tex.offset.set(-k.x0 / w, -k.y0 / h);
};

// ------------------------------------------------------------------ garis tepi kuning
/** ruas garis tepi, diurutkan agar semua cincin tergambar BERSAMAAN (0 % → 100 % keliling) */
export const ruasTepi = (g: number[][][][], ke: (lon: number, lat: number) => [number, number, number], maksCincin = 48): Float32Array => {
  const cincin = g
    .map((p) => p[0])
    .filter((r) => r.length >= 4)
    .map((r) => ({ r, a: Math.abs(ringArea(r)) }))
    .sort((a, b) => b.a - a.a)
    .slice(0, maksCincin);
  const total = cincin.reduce((m, x) => m + x.a, 0) || 1;
  const segs: { u: number; p: number[] }[] = [];
  for (const { r, a } of cincin) {
    if (a < total * 0.00012) continue;
    for (let i = 1; i < r.length; i++) {
      // sambungan buatan di garis tanggal (±180°) bukan batas negara
      if (Math.abs(Math.abs(r[i][0]) - 180) < 0.01 && Math.abs(Math.abs(r[i - 1][0]) - 180) < 0.01) continue;
      const A = ke(r[i - 1][0], r[i - 1][1]);
      const B = ke(r[i][0], r[i][1]);
      segs.push({ u: i / r.length, p: [...A, ...B] });
    }
  }
  segs.sort((a, b) => a.u - b.u);
  return new Float32Array(segs.flatMap((s) => s.p));
};
export const GarisTepi: React.FC<{ ruas: Float32Array; k: number; tebal?: number; opacity?: number; warna?: string; depthTest?: boolean }> = ({ ruas, k, tebal = 5, opacity = 1, warna = KUNING_TEPI, depthTest = true }) => {
  const size = useThree((s) => s.size);
  const obj = useMemo(() => {
    const g = new LineSegmentsGeometry();
    g.setPositions(ruas);
    const l = new LineSegments2(g, new LineMaterial({ color: warna, linewidth: tebal, transparent: true, depthWrite: false, depthTest, toneMapped: false }));
    l.frustumCulled = false;
    l.renderOrder = 12;
    return l;
  }, [ruas, warna, tebal, depthTest]);
  const n = ruas.length / 6;
  (obj.geometry as LineSegmentsGeometry & { instanceCount: number }).instanceCount = Math.round(n * clamp01(k));
  const m = obj.material as LineMaterial;
  m.resolution.set(size.width, size.height);
  m.opacity = opacity;
  if (!n || k <= 0.002) return null;
  return <primitive object={obj} />;
};

/** kemajuan baku dalam adegan: bendera memudar masuk dulu, lalu garis tepi tergambar pelan (seperti video contoh) */
export const useKemajuan = (mulai = 0.35) => {
  const t = useSec();
  const { dur } = useSutradara();
  const halus = (a: number, b: number) => {
    const u = clamp01((t - a) / Math.max(0.05, b - a));
    return u * u * (3 - 2 * u);
  };
  return { bendera: halus(mulai, mulai + 0.8), tepi: halus(mulai + 0.5, Math.max(mulai + 1.3, Math.min(mulai + 3.2, dur * 0.7))) };
};

/** kemajuan per negara: bendera & garis batas mulai TEPAT saat nama negaranya diucapkan (tidak disebut → `mulai`) */
export const useKemajuanUcap = (xs: Negara[], mulai = 0.35) => {
  const t = useSec();
  const { dur, mulaiDtk = 0 } = useSutradara();
  const kapan = useMemo(() => xs.map((x) => detikDisebut(x, mulaiDtk, mulaiDtk + dur)), [xs.map((x) => x.a3).join(), mulaiDtk, dur]); // eslint-disable-line react-hooks/exhaustive-deps
  const halus = (a: number, b: number) => {
    const u = clamp01((t - a) / Math.max(0.05, b - a));
    return u * u * (3 - 2 * u);
  };
  return kapan.map((k) => {
    // garis batas selalu sempat tergambar penuh sebelum adegan selesai
    const m = k === null ? mulai : Math.max(0.1, Math.min(k - mulaiDtk - 0.12, dur - 1.5));
    return { bendera: halus(m, m + 0.45), tepi: halus(m + 0.15, Math.min(m + 1.7, Math.max(m + 1.0, dur - 0.2))) };
  });
};

/** satu negara berbendera lengkap (keping + garis tepi + pengawas) untuk peta datar x = P(lon,lat)[0], z = −P(...)[1] */
export const NegaraBendera: React.FC<{ x: Negara; geo: THREE.BufferGeometry; P: Proj; tinggi: number; naik?: number; bendera: number; tepi: number; lencana?: boolean; jaga?: boolean; /** skala tegak geometri (keping satuan tinggi 1) */ skalaGeo?: number }> = ({ x, geo, P, tinggi, skalaGeo, naik = 1, bendera, tepi, lencana = true, jaga = true }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const d = useMemo(() => {
    const k = kotakBentuk(x, P);
    const ke = (lo: number, la: number): [number, number, number] => {
      const [a, b] = P(lo, la);
      return [a, 0, -b];
    };
    return { k, mat: bahanBendera(x, k), ruas: ruasTepi(poligonUtuh(x), ke), titik: titikJaga(x, ke) };
  }, [x, P]);
  if (!d.mat) return null;
  for (const m of d.mat) m.opacity = bendera;
  const y = tinggi * naik;
  // negara mungil di layar (< ±60 px): bendera di dalamnya tak terbaca → lencana bendera kecil (tanpa nama)
  const p0 = new THREE.Vector3(d.k.x0, y, -(d.k.y0 + d.k.y1) / 2).project(camera);
  const p1 = new THREE.Vector3(d.k.x1, y, -(d.k.y0 + d.k.y1) / 2).project(camera);
  const lebar = (Math.abs(p1.x - p0.x) / 2) * 1080;
  void size;
  return (
    <group>
      <mesh geometry={geo} material={d.mat} scale={[1, skalaGeo ?? Math.max(0.02, naik), 1]} castShadow />
      <group position={[0, y + 0.004, 0]}>
        <GarisTepi ruas={d.ruas} k={tepi} />
        {jaga ? <JagaUtuh id={x.a3} titik={d.titik} aktif={bendera > 0.6} /> : null}
      </group>
      {lencana && lebar < 60 ? <LabelNegara at={[(d.k.x0 + d.k.x1) / 2, y + 0.03, -(d.k.y0 + d.k.y1) / 2]} nama="" warna={KUNING_TEPI} a3={x.a3} k={bendera * clamp01((60 - lebar) / 15)} tinggiPx={30} /> : null}
    </group>
  );
};

// ------------------------------------------------------------------ lapisan bendera di bola Bumi
const bolaCache = new Map<string, THREE.CanvasTexture>();
/** cincin → jalur kanvas ekuirektangular; bujur > 180 (Chukotka) digambar juga di sisi seberang */
export const jalurBola = (ctx: CanvasRenderingContext2D, g: number[][][][], W: number, H: number, geser: number) => {
  ctx.beginPath();
  for (const poly of g)
    for (const ring of poly)
      ring.forEach(([lon, lat], i) => {
        const X = ((lon + geser + 180) / 360) * W;
        const Y = ((90 - lat) / 180) * H;
        if (i === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      });
};
export const gambarBenderaBola = (ctx: CanvasRenderingContext2D, x: NegaraB, W: number, H: number) => {
  const g = poligonUtuh(x);
  const b = bboxOf(intiNegara(x as Negara));
  const cv = kanvasBendera(x.a3, b);
  for (const s of [-360, 0, 360]) {
    ctx.save();
    jalurBola(ctx, g, W, H, s);
    ctx.clip("evenodd");
    // wilayah di luar kotak utama (pulau seberang) memakai warna tepi bendera
    const X0 = ((b.x0 + s + 180) / 360) * W;
    const Y0 = ((90 - b.y1) / 180) * H;
    const w = ((b.x1 - b.x0) / 360) * W;
    const h = ((b.y1 - b.y0) / 180) * H;
    ctx.drawImage(cv, 0, 0, cv.width, 2, X0 - W, Y0 - H, w + 2 * W, H + 1);
    ctx.drawImage(cv, 0, cv.height - 2, cv.width, 2, X0 - W, Y0 + h - 1, w + 2 * W, H);
    ctx.drawImage(cv, 0, 0, 2, cv.height, X0 - W, Y0, W + 1, h);
    ctx.drawImage(cv, cv.width - 2, 0, 2, cv.height, X0 + w - 1, Y0, W, h);
    ctx.drawImage(cv, X0, Y0, w, h);
    ctx.restore();
  }
};
/** tekstur bola: bendera tiap negara (yang tidak berbendera diisi `warna`) */
export const lapisBola = (xs: { x: NegaraB; warna: string }[]): THREE.CanvasTexture => {
  const key = xs.map((q) => `${q.x.a3}:${punyaBendera(q.x.a3) ? 1 : q.warna}`).join("|");
  const hit = bolaCache.get(key);
  if (hit) return hit;
  const W = 4096;
  const H = 2048;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  for (const { x, warna } of xs) {
    if (punyaBendera(x.a3)) gambarBenderaBola(ctx, x, W, H);
    else {
      ctx.fillStyle = warna;
      ctx.globalAlpha = 0.68;
      for (const s of [-360, 0, 360]) {
        jalurBola(ctx, poligonUtuh(x), W, H, s);
        ctx.fill("evenodd");
      }
      ctx.globalAlpha = 1;
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  bolaCache.set(key, t);
  return t;
};
const titikBolaLL = (lon: number, lat: number, r: number): [number, number, number] => {
  const phi = ((lon + 180) * Math.PI) / 180;
  const th = ((90 - lat) * Math.PI) / 180;
  return [-r * Math.cos(phi) * Math.sin(th), r * Math.cos(th), r * Math.sin(phi) * Math.sin(th)];
};
/** bendera + garis tepi + pengawas untuk beberapa negara di bola (dipasang DI DALAM grup bola yang berputar) */
export const BenderaBola: React.FC<{ xs: { x: Negara; warna: string }[]; R: number; bendera: number; tepi: number; jaga?: boolean }> = ({ xs, R, bendera, tepi, jaga = true }) => {
  const kunci = xs.map((q) => q.x.a3).join();
  const d = useMemo(
    () => ({
      mat: new THREE.MeshBasicMaterial({ map: lapisBola(xs), transparent: true, depthWrite: false, toneMapped: true }),
      ruas: xs.map((q) => ruasTepi(poligonUtuh(q.x), (lo, la) => titikBolaLL(lo, la, R * 1.0055))),
      titik: xs.map((q) => titikJaga(q.x, (lo, la) => titikBolaLL(lo, la, R))),
    }),
    [kunci, R], // eslint-disable-line react-hooks/exhaustive-deps
  );
  d.mat.opacity = 0.9 * bendera;
  return (
    <group>
      <mesh material={d.mat} renderOrder={6}>
        <sphereGeometry args={[R * 1.0045, 192, 128]} />
      </mesh>
      {d.ruas.map((r, i) => (
        <GarisTepi key={i} ruas={r} k={tepi} tebal={4.5} />
      ))}
      {jaga ? d.titik.map((p, i) => <JagaUtuh key={i} id={xs[i].x.a3} titik={p} aktif={bendera > 0.6} bola />) : null}
    </group>
  );
};

/** beberapa negara di bola, masing-masing berbendera + bergaris batas saat namanya disebut (dipasang DI DALAM grup bola) */
export const BenderaBolaUcap: React.FC<{ xs: Negara[]; R: number; mulai?: number; jaga?: boolean }> = ({ xs, R, mulai, jaga = true }) => {
  const maju = useKemajuanUcap(xs, mulai);
  return (
    <>
      {xs.map((x, i) => (
        <BenderaBola key={x.a3} xs={[{ x, warna: KUNING_TEPI }]} R={R} bendera={maju[i].bendera} tepi={maju[i].tepi} jaga={jaga} />
      ))}
    </>
  );
};
/** beberapa negara di bidang tegak x–y (peta datar menghadap kamera); `P` = lon/lat → x,y */
export const BenderaBidangUcap: React.FC<{ xs: Negara[]; P: Proj; z?: number; mulai?: number; jaga?: boolean }> = ({ xs, P, z = 0.002, mulai, jaga = true }) => {
  const maju = useKemajuanUcap(xs, mulai);
  const kunci = xs.map((x) => x.a3).join();
  const d = useMemo(
    () =>
      xs.map((x) => {
        const g = poligonUtuh(x);
        const bentuk = g
          .filter((p) => p[0]?.length >= 4)
          .map((p) => {
            const s = new THREE.Shape(p[0].map(([lo, la]) => new THREE.Vector2(...P(lo, la))));
            for (const h of p.slice(1)) if (h.length >= 4) s.holes.push(new THREE.Path(h.map(([lo, la]) => new THREE.Vector2(...P(lo, la)))));
            return s;
          });
        const map = bahanBendera(x, kotakBentuk(x, P))?.[0].map ?? null;
        const ke = (lo: number, la: number): [number, number, number] => [...P(lo, la), z * 3];
        return { geo: new THREE.ShapeGeometry(bentuk, 1), mat: map ? new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }) : null, ruas: ruasTepi(g, ke), titik: titikJaga(x, ke) };
      }),
    [kunci], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <>
      {d.map((q, i) => {
        if (!q.mat) return null;
        q.mat.opacity = 0.9 * maju[i].bendera;
        return (
          <group key={xs[i].a3}>
            <mesh geometry={q.geo} material={q.mat} position={[0, 0, z]} renderOrder={6} />
            <GarisTepi ruas={q.ruas} k={maju[i].tepi} tebal={4.5} />
            {jaga ? <JagaUtuh id={xs[i].a3} titik={q.titik} aktif={maju[i].bendera > 0.6} tengah={false} /> : null}
          </group>
        );
      })}
    </>
  );
};

// ------------------------------------------------------------------ pengawas "negara utuh & di tengah"
/** ± 160 titik tepi bagian utama negara + titik ekstremnya */
export const titikJaga = (x: Negara, ke: (lon: number, lat: number) => [number, number, number]) => {
  const semua = intiNegara(x).flatMap((p) => p[0]);
  const n = Math.max(1, Math.floor(semua.length / 160));
  const pilih = semua.filter((_, i) => i % n === 0);
  for (const ax of [0, 1]) pilih.push(semua.reduce((a, b) => (b[ax] < a[ax] ? b : a)), semua.reduce((a, b) => (b[ax] > a[ax] ? b : a)));
  return pilih.map(([lo, la]) => new THREE.Vector3(...ke(lo, la)));
};
const NAMA_SISI = ["kiri", "kanan", "atas", "bawah"];
/**
 * ATURAN PEMILIK 2026-12-22 "gambar objek tidak boleh terpotong, wajib penuh di dalam layar, dan di tengah": diperiksa tiap frame dari
 * kamera sebenarnya. Temuan → [QA] → still/storyboard/render ditolak. `titik` = koordinat lokal grup induknya; `bola` = abaikan sisi belakang.
 * Pakai juga di adegan kustom untuk objek utama apa pun.
 */
export const JagaUtuh: React.FC<{ id: string; titik: THREE.Vector3[]; aktif?: boolean; bola?: boolean; tengah?: boolean }> = ({ id, titik, aktif = true, bola = false, tengah = true }) => {
  const ref = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const t = useSec();
  const { dur, id: adegan = "?" } = useSutradara();
  useLayoutEffect(() => {
    const o = ref.current;
    if (!o || !aktif || t < 0.8 || t > dur - 0.05) return;
    o.updateWorldMatrix(true, false);
    camera.updateMatrixWorld(true);
    const pusat = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    const q = new THREE.Vector3();
    let [x0, x1, y0, y1] = [9, -9, 9, -9];
    for (const p of titik) {
      q.copy(p).applyMatrix4(o.matrixWorld);
      if (bola && q.clone().sub(pusat).dot(camera.position.clone().sub(q)) < 0) continue;
      q.project(camera);
      x0 = Math.min(x0, q.x);
      x1 = Math.max(x1, q.x);
      y0 = Math.min(y0, q.y);
      y1 = Math.max(y1, q.y);
    }
    if (x1 < x0) return;
    const lewat = [-1 - x0, x1 - 1, y1 - 1, -1 - y0];
    const i = lewat.indexOf(Math.max(...lewat));
    if (lewat[i] > 0.01) qaSekali(`utuh:${adegan}:${id}`, `adegan "${adegan}": ${id} terpotong di sisi ${NAMA_SISI[i]} layar (${Math.round(lewat[i] * 50)} %) di detik ${t.toFixed(2)} — objek utama wajib utuh di layar: jauhkan kamera atau geser bidikannya`);
    // titik tengah gabungan semua objek yang dijaga di kamera & frame yang sama
    if (!tengah) return;
    const u = camera.userData as { _utuh?: { t: number; x0: number; x1: number } };
    if (!u._utuh || u._utuh.t !== t) u._utuh = { t, x0, x1 };
    else u._utuh = { t, x0: Math.min(u._utuh.x0, x0), x1: Math.max(u._utuh.x1, x1) };
    const c = (u._utuh.x0 + u._utuh.x1) / 2;
    const now = u._utuh;
    // dinilai setelah semua objek adegan terdaftar
    queueMicrotask(() => {
      if (u._utuh === now && Math.abs(c) > 0.3) qaSekali(`tengah:${adegan}`, `adegan "${adegan}": objek utama tidak di tengah layar (melenceng ${Math.round(c * 50)} % lebar layar) di detik ${t.toFixed(2)}`);
    });
  });
  return <group ref={ref} />;
};
