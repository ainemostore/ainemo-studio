/**
 * GEOGRAFI v2.1 (permintaan pemilik 2026-12-17, 10 poin) — gaya bersama semua templat studio Geografi 3D Maps:
 *  - setiap negara yang disebut punya WARNA SENDIRI (palet PALET_NEGARA, urut penyebutan; bisa ditimpa params.warna)
 *  - TITIK & GARIS memakai warna lain (TITIK, biru-sian) — tidak pernah kuning negara
 *  - LABEL NEGARA kecil: bendera (flag-icons, MIT) + nama Indonesia + garis warna negara, ukuran tetap di layar
 *  - rute bervariasi: "pesawat" (pesawat kecil + jejak putus-putus), "putus" (putus-putus mengalir), "menyala"
 *  - SEBARAN ikon (orang, pulau, kota, titik) yang muncul menyebar di dalam wilayah negara
 */
import { useThree } from "@react-three/fiber";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { ISO_A2 } from "../bumi/iso-a2.ts";
import { loadSiang } from "../bumi/citra-bumi.ts";
import { lookGelap, warnaTetap } from "../panggung/look-geo.ts";
import { qaSekali, useSutradara } from "../panggung/sutradara.tsx";

/** warna negara berurutan (negara pertama = emas, lalu kontras jelas satu sama lain) */
export const PALET_NEGARA = ["#ffb347", "#ff5c8a", "#4f8bff", "#5fe08a", "#b28dff", "#ff7a45", "#f5e050", "#ff9ad5"];
/** warna titik, pin & garis rute umum (berbeda dari semua warna negara) */
export const TITIK = "#3ee8ff";
export const TITIK_INTI = "#eaffff";
/** warna baku garis pengukur jarak antar kota/negara (`dim-jarak-peta`, keputusan pemilik 2026-12-21): merah terang putus-putus kontras di semua medan */
export const WARNA_GARIS_JARAK = "#ff3b4e";

/** peta warna a3 → warna; urut sesuai daftar; params.warna {"Indonesia":"#hex"} menimpa (kunci nama atau kode) */
export const warnaNegara = (a3s: string[], timpa?: Record<string, string>, cari?: (q: string) => string | null): Record<string, string> => {
  const out: Record<string, string> = {};
  const own: Record<string, string> = {};
  if (timpa && cari) for (const [k, v] of Object.entries(timpa)) {
    const a3 = cari(k);
    if (a3 && /^#[0-9a-f]{6}$/i.test(String(v))) own[a3] = String(v);
  }
  let i = 0;
  for (const a3 of a3s) {
    if (out[a3]) continue;
    // look A (uji coba): satu negara = satu warna TETAP di seluruh video
    out[a3] = own[a3] ?? (lookGelap() ? warnaTetap(a3) : PALET_NEGARA[i % PALET_NEGARA.length]);
    i++;
  }
  return out;
};

// ------------------------------------------------------------------ bendera
const benderaCache = new Map<string, HTMLImageElement>();
/** gambar bendera yang sudah termuat (undefined = belum dimuat / wilayah tanpa bendera) */
export const gambarBendera = (a3: string) => benderaCache.get(a3);
/** kode ISO-3 → nama-nama negaranya (diisi saat data peta dimuat) untuk mengenali "label nama negara" */
const namaResmi = new Map<string, Set<string>>();
const rapikan = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
export const daftarkanNama = (xs: { a3: string; n?: string; id?: string; en?: string }[]) => {
  for (const x of xs) namaResmi.set(x.a3, new Set([...(namaResmi.get(x.a3) ?? []), ...[x.n, x.id, x.en, x.a3].filter(Boolean).map((s) => rapikan(String(s)))]));
};
/** true bila `nama` memang nama negara `a3` (bukan kota/tempat di dalamnya) */
export const adalahNamaNegara = (a3: string | null | undefined, nama: string) => !!a3 && (namaResmi.get(a3)?.has(rapikan(nama)) ?? false);
let daftarBendera: Set<string> | null = null;
const muatDaftar = async () => {
  if (daftarBendera) return daftarBendera;
  const r = await fetch(staticFile("geo/bendera/daftar.json"));
  if (!r.ok) throw new Error("daftar bendera belum ada (public/geo/bendera/daftar.json) — jalankan still/render lewat ainemo agar bendera diunduh");
  daftarBendera = new Set(((await r.json()) as { ada: string[] }).ada);
  return daftarBendera;
};
const muatGambar = (url: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error(`gagal memuat ${url}`));
    im.src = url;
  });
/**
 * Bendera untuk daftar kode ISO-3 + font label siap. delayRender DIBUKA SAAT MOUNT (sebelum data peta selesai) supaya tidak
 * ada celah tempat Remotion memotret kanvas kosong; `dataSiap` = daftar negara sudah final (data peta termuat).
 * Wilayah tanpa bendera → label tanpa gambar.
 */
export const useBendera = (a3s: string[], dataSiap = true) => {
  const key = [...new Set(a3s)].sort().join(",");
  const [h] = useState(() => delayRender("memuat bendera & font label", { timeoutInMilliseconds: 60000 }));
  const [siap, setSiap] = useState(false);
  useEffect(() => {
    if (!dataSiap || siap) return;
    let batal = false;
    (async () => {
      const ada = await muatDaftar();
      await Promise.all(
        [...new Set(a3s)].map(async (a3) => {
          const a2 = ISO_A2[a3];
          if (!a2 || !ada.has(a2) || benderaCache.has(a3)) return;
          benderaCache.set(a3, await muatGambar(staticFile(`geo/bendera/${a2}.svg`)));
        }),
      );
      await siapkanFont();
      await loadSiang(); // medan satelit ikut tercetak di bendera (bendera-negara.tsx)
      if (batal) return;
      setSiap(true);
      continueRender(h);
    })().catch((e) => cancelRender(e));
    return () => {
      batal = true;
    };
  }, [key, dataSiap]); // eslint-disable-line react-hooks/exhaustive-deps
  return siap;
};
let fontSiap = false;
const siapkanFont = async () => {
  if (fontSiap) return;
  try {
    await Promise.all([document.fonts.load('800 60px "Plus Jakarta Sans"'), document.fonts.load('700 30px "JetBrains Mono"')]);
  } catch {
    /* font cadangan */
  }
  fontSiap = true;
};

// ------------------------------------------------------------------ label negara (bendera + nama)
const labelCache = new Map<string, { tex: THREE.CanvasTexture; w: number; h: number }>();
const FONT_NAMA = `800 60px "Plus Jakarta Sans", Inter, Arial, sans-serif`;
const labelTex = (nama: string, warna: string, a3: string | null, sub: string) => {
  const flag = a3 ? benderaCache.get(a3) : undefined;
  const key = `${nama}|${warna}|${a3}|${sub}|${flag ? 1 : 0}|${fontSiap ? 1 : 0}`;
  const hit = labelCache.get(key);
  if (hit) return hit;
  const H = sub ? 132 : 100;
  const meas = document.createElement("canvas").getContext("2d")!;
  meas.font = FONT_NAMA;
  const fw = flag ? 64 : 0;
  const tw = meas.measureText(nama).width;
  meas.font = `700 30px "JetBrains Mono", monospace`;
  const sw = sub ? meas.measureText(sub).width : 0;
  const isi = Math.max(tw, sw);
  // tanpa nama = lencana bendera saja
  const W = Math.ceil(isi ? 24 + fw + (flag ? 20 : 0) + isi + 30 : 22 + fw + 22);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  // pelat gelap tipis membulat agar terbaca di atas citra satelit
  c.fillStyle = "rgba(6,10,18,0.62)";
  c.beginPath();
  c.roundRect(2, 2, W - 4, H - 4, 18);
  c.fill();
  c.fillStyle = warna;
  c.fillRect(2, H - 10, W - 4, 8);
  let x = 22;
  if (flag) {
    const fh = 48;
    const fy = sub ? 22 : (H - 10 - fh) / 2;
    c.save();
    c.beginPath();
    c.roundRect(x, fy, fw, fh, 6);
    c.clip();
    c.drawImage(flag, x, fy, fw, fh);
    c.restore();
    c.strokeStyle = "rgba(255,255,255,0.35)";
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(x, fy, fw, fh, 6);
    c.stroke();
    x += fw + 20;
  }
  c.fillStyle = "#ffffff";
  c.font = FONT_NAMA;
  c.textBaseline = "alphabetic";
  c.fillText(nama, x, sub ? 66 : 70);
  if (sub) {
    c.fillStyle = warna;
    c.font = `700 30px "JetBrains Mono", monospace`;
    c.fillText(sub, x + 2, 106);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const out = { tex, w: W, h: H };
  labelCache.set(key, out);
  return out;
};

/** ukuran label di layar 1080×1920 (dipakai penyusun label anti-tumpuk) */
export const ukuranLabel = (nama: string, a3: string | null, sub: string, tinggiPx: number) => {
  const L = labelTex(adalahNamaNegara(a3, nama) && a3 && benderaCache.has(a3) ? "" : nama, "#ffffff", a3, sub);
  const h = tinggiPx * (sub ? 1.32 : 1) * (lookGelap() ? 1.7 : 1);
  return { w: h * (L.w / L.h), h };
};

/**
 * Label negara (bendera + nama) TEPAT DI TENGAH negara (titik label Natural Earth), ukuran tetap di layar.
 * Aturan pemilik 2026-12-17: label negara hanya tampil saat negaranya DIAM; bila negara digeser/dipindah, label
 * menghilang (tidak ikut terseret) dan baru muncul lagi di tengah negara setelah berhenti. Dilarang di kiri/kanan/atas/bawah.
 * `jangkar` selain tengah hanya untuk label TITIK/kota (Sabang, Lisbon), bukan negara.
 * PENTING: bendera dimuat dengan `useBendera` di komponen TEMPLAT (di luar kanvas 3D) — kanvas tidak menggambar ulang
 * sendiri bila state di dalamnya berubah.
 * `k` 0..1 = muncul (pudar + naik sedikit). `tinggiPx` = tinggi label di layar 1080×1920.
 */
export const LabelNegara: React.FC<{ at: THREE.Vector3 | [number, number, number]; nama: string; warna: string; a3?: string | null; sub?: string; k: number; tinggiPx?: number; jangkar?: [number, number] }> = ({
  at,
  nama,
  warna,
  a3 = null,
  sub = "",
  k,
  tinggiPx = 46,
  jangkar = [0.5, 0.5],
}) => {
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  // pemilik 2026-12-22: nama negara tidak ditulis lagi, cukup benderanya (nama kota, benua, kerajaan, benda langit tetap tampil)
  let teks = adalahNamaNegara(a3, nama) && a3 && benderaCache.has(a3) ? "" : nama;
  if (!teks && sub) [teks, sub] = [sub, ""]; // bendera + keterangannya saja (mis. "17,1 JUTA KM²")
  const kosong = !teks && !sub && !(a3 && benderaCache.has(a3));
  const L = labelTex(teks, warna, a3, sub);
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: L.tex, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, toneMapped: false }), [L]);
  const ref = useRef<THREE.Sprite>(null);
  // look A: label 1,7× lebih besar agar terbaca di layar HP
  const hPx = tinggiPx * (sub ? 1.32 : 1) * (size.height / 1920) * (lookGelap() ? 1.7 : 1);
  const wPx = hPx * (L.w / L.h);
  useZonaLabel(ref, { w: wPx, h: hPx, jangkar, k: kosong ? 0 : k, nama: teks || sub || `bendera ${a3 ?? ""}`, mat });
  if (k <= 0.001 || kosong) return null;
  const p5 = camera.projectionMatrix.elements[5] || 1;
  const p0 = camera.projectionMatrix.elements[0] || 1;
  // muncul: pudar + membesar sedikit DI TEMPAT (tidak bergeser)
  const pop = 0.92 + 0.08 * Math.min(1, k);
  return <sprite ref={ref} material={mat} position={at as THREE.Vector3} center={new THREE.Vector2(jangkar[0], jangkar[1])} scale={[((2 * wPx) / size.width / p0) * pop, ((2 * hPx) / size.height / p5) * pop, 1]} renderOrder={40} />;
};

/** garis atas daerah subtitle (pecahan tinggi layar): label tidak boleh melewatinya */
export const BATAS_BAWAH_LABEL = 0.765;
type KotakLabel = { nama: string; x0: number; x1: number; y0: number; y1: number };
/**
 * ZONA LABEL (pemilik 2026-12-22 "teks terlalu nempel dan susah dibaca"): tiap frame, dari kamera sebenarnya —
 *  1. label di tepi kiri/kanan digeser masuk; label yang turun ke daerah subtitle diangkat ke atasnya; bila titiknya sendiri di luar layar,
 *     label dipudarkan (bukan terpotong);
 *  2. dua label yang bertumpuk dicatat [QA] → still/storyboard/render ditolak sampai diperbaiki (`susunLabelAdegan`).
 */
const useZonaLabel = (ref: React.RefObject<THREE.Sprite | null>, o: { w: number; h: number; jangkar: [number, number]; k: number; nama: string; mat: THREE.SpriteMaterial }) => {
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const frame = useCurrentFrame();
  const { id = "?" } = useSutradara();
  // penanda ronde gambar: daftar kotak dikosongkan sebelum label pertama frame ini terdaftar
  camera.userData._labelMulai = true;
  useLayoutEffect(() => {
    const s = ref.current;
    if (camera.userData._labelMulai) {
      camera.userData._labelMulai = false;
      camera.userData._label = [] as KotakLabel[];
    }
    if (!s || o.k <= 0.001) return;
    s.updateWorldMatrix(true, false);
    camera.updateMatrixWorld(true);
    const v = new THREE.Vector3().setFromMatrixPosition(s.matrixWorld).project(camera);
    const px = ((v.x + 1) / 2) * size.width;
    const py = ((1 - v.y) / 2) * size.height;
    const tepi = size.width * 0.03;
    let [cx, cy] = o.jangkar;
    const luar = Math.max(-px, px - size.width, py - size.height * (BATAS_BAWAH_LABEL + 0.05), -py);
    const pudar = luar <= 0 ? 1 : Math.max(0, 1 - luar / (size.width * 0.05));
    const x0 = px - cx * o.w;
    if (x0 < tepi) cx -= (tepi - x0) / o.w;
    else if (x0 + o.w > size.width - tepi) cx += (x0 + o.w - size.width + tepi) / o.w;
    const bawah = py + cy * o.h;
    const batas = size.height * BATAS_BAWAH_LABEL;
    if (bawah > batas) cy -= (bawah - batas) / o.h;
    s.center.set(cx, cy);
    o.mat.opacity = Math.min(1, o.k) * pudar;
    if (o.mat.opacity < 0.35 || v.z > 1) return;
    catatLabel(camera, id, frame, { nama: o.nama, x0: px - cx * o.w, x1: px + (1 - cx) * o.w, y0: py - (1 - cy) * o.h, y1: py + cy * o.h });
  });
};
/** daftarkan kotak label (piksel layar) dan laporkan bila menumpuk label lain di frame yang sama */
export const catatLabel = (camera: THREE.Camera, adegan: string, frame: number, b: KotakLabel) => {
  const daftar = ((camera.userData._label as KotakLabel[] | undefined) ??= []);
  for (const q of daftar) {
    const ix = Math.min(b.x1, q.x1) - Math.max(b.x0, q.x0);
    const iy = Math.min(b.y1, q.y1) - Math.max(b.y0, q.y0);
    const kecil = Math.min((b.x1 - b.x0) * (b.y1 - b.y0), (q.x1 - q.x0) * (q.y1 - q.y0));
    if (ix > 0 && iy > 0 && ix * iy > kecil * 0.06) qaSekali(`label:${adegan}:${[b.nama, q.nama].sort().join("+")}`, `adegan "${adegan}": teks "${b.nama}" bertumpuk dengan "${q.nama}" (frame ${frame}) — pisahkan sisinya (susunLabelAdegan) atau tampilkan bergantian`);
  }
  daftar.push(b);
};

// ------------------------------------------------------------------ lencana jarak berjangkar dunia (lengket di tengah busur!)
const jarakCache = new Map<string, { tex: THREE.CanvasTexture; w: number; h: number }>();
const jarakTex = (teks: string, sub: string, warna: string) => {
  const key = `j:${teks}|${sub}|${warna}|${fontSiap ? 1 : 0}`;
  const hit = jarakCache.get(key);
  if (hit) return hit;
  const H = sub ? 132 : 92;
  const meas = document.createElement("canvas").getContext("2d")!;
  meas.font = `800 54px "Plus Jakarta Sans", Inter, Arial, sans-serif`;
  const tw = meas.measureText(teks).width;
  meas.font = `700 28px "JetBrains Mono", monospace`;
  const sw = sub ? meas.measureText(sub).width : 0;
  const W = Math.ceil(36 + Math.max(tw, sw) + 34);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  // pelat gelap tegas beraksen warna garis jarak (merah putus-putus) — tajam & bebas kedip
  c.fillStyle = "rgba(8, 13, 24, 0.88)";
  c.beginPath();
  c.roundRect(3, 3, W - 6, H - 6, 18);
  c.fill();
  c.strokeStyle = warna;
  c.globalAlpha = 0.65;
  c.lineWidth = 3;
  c.stroke();
  c.globalAlpha = 1;
  // pita aksen kiri
  c.fillStyle = warna;
  c.beginPath();
  c.roundRect(14, 16, 8, H - 32, 4);
  c.fill();
  c.fillStyle = "#ffffff";
  c.font = `800 54px "Plus Jakarta Sans", Inter, Arial, sans-serif`;
  c.textBaseline = "alphabetic";
  c.fillText(teks, 34, sub ? 66 : 64);
  if (sub) {
    c.fillStyle = "#e6eef8";
    c.font = `700 28px "JetBrains Mono", monospace`;
    c.fillText(sub, 34, 106);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const out = { tex, w: W, h: H };
  jarakCache.set(key, out);
  return out;
};

/**
 * Lencana angka jarak 3D (`↔ 5.200 KM`, `↔ 2.500 KM`) yang MENEMPEL LENGKET langsung di titik 3D tengah busur jarak:
 * ukuran piksel layar tetap konstan, anti-potong tepi kiri/kanan, `depthTest: false` anti-tertutup, dan TIDAK PERNAH
 * lepas atau berpindah menjauh ke negara lain saat kamera bergerak!
 */
export const LabelJarak3D: React.FC<{
  at: THREE.Vector3 | [number, number, number];
  teks: string;
  sub?: string;
  warna?: string;
  k: number;
  tinggiPx?: number;
  /** jangkar vertikal: default -0.18 = duduk sedikit di atas titik busur (positif = lebih turun) */
  jangkarY?: number;
}> = ({ at, teks, sub = "", warna = WARNA_GARIS_JARAK, k, tinggiPx = 44, jangkarY = -0.22 }) => {
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const L = jarakTex(teks, sub, warna);
  const mat = useMemo(
    () => new THREE.SpriteMaterial({ map: L.tex, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, toneMapped: false }),
    [L],
  );
  const refJ = useRef<THREE.Sprite>(null);
  const hJ = tinggiPx * (sub ? 1.38 : 1) * (size.height / 1920) * (lookGelap() ? 1.6 : 1);
  useZonaLabel(refJ, { w: hJ * (L.w / L.h), h: hJ, jangkar: [0.5, jangkarY], k, nama: teks, mat });
  if (k <= 0.001) return null;
  mat.opacity = Math.min(1, k);
  const p5 = camera.projectionMatrix.elements[5] || 1;
  const p0 = camera.projectionMatrix.elements[0] || 1;
  const skala = size.height / 1920;
  const hPx = tinggiPx * (sub ? 1.38 : 1) * skala * (lookGelap() ? 1.6 : 1);
  const sy = (2 * hPx) / size.height / p5;
  const sx = (2 * hPx * (L.w / L.h)) / size.width / p0;
  // penjaga tepi kiri/kanan matematis eksak: LabelJarak3D MUSTAHIL terpotong tepi 9:16 meski berada di ujung layar!
  const v = Array.isArray(at) ? new THREE.Vector3(at[0], at[1], at[2]) : at.clone();
  const ndc = v.project(camera);
  const wNdc = Math.max(0.05, (2 * hPx * (L.w / L.h)) / Math.max(1, size.width));
  let cx = 0.5;
  const kanan = ndc.x + (1 - cx) * wNdc;
  if (kanan > 0.93) cx = Math.min(0.98, 1 - (0.93 - ndc.x) / wNdc);
  const kiri = ndc.x - cx * wNdc;
  if (kiri < -0.93) cx = Math.max(0.02, (ndc.x + 0.93) / wNdc);
  const pop = 0.92 + 0.08 * Math.min(1, k);
  return <sprite ref={refJ} material={mat} position={at as THREE.Vector3} center={new THREE.Vector2(cx, jangkarY)} scale={[sx * pop, sy * pop, 1]} renderOrder={48} />;
};

// ------------------------------------------------------------------ titik (pin) gaya baru
const cincinTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const S = 128;
    const cv = document.createElement("canvas");
    cv.width = S;
    cv.height = S;
    const c = cv.getContext("2d")!;
    c.strokeStyle = "#ffffff";
    c.lineWidth = 7;
    c.beginPath();
    c.arc(S / 2, S / 2, S / 2 - 8, 0, Math.PI * 2);
    c.stroke();
    t = new THREE.CanvasTexture(cv);
    return t;
  };
})();
const intiTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const S = 128;
    const cv = document.createElement("canvas");
    cv.width = S;
    cv.height = S;
    const c = cv.getContext("2d")!;
    const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.28, "rgba(255,255,255,1)");
    g.addColorStop(0.34, "rgba(255,255,255,.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
    t = new THREE.CanvasTexture(cv);
    return t;
  };
})();
/** titik penanda: inti putih bercahaya sian + dua cincin denyut (ukuran tetap di layar, `px` = diameter inti) */
export const TitikPin: React.FC<{ at: THREE.Vector3 | [number, number, number]; k: number; t: number; px?: number; warna?: string }> = ({ at, k, t, px = 30, warna = TITIK }) => {
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const mats = useMemo(
    () => ({
      inti: new THREE.SpriteMaterial({ map: intiTex(), color: warna, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, toneMapped: false, blending: THREE.AdditiveBlending }),
      putih: new THREE.SpriteMaterial({ map: intiTex(), color: TITIK_INTI, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, toneMapped: false }),
      c1: new THREE.SpriteMaterial({ map: cincinTex(), color: warna, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, toneMapped: false }),
      c2: new THREE.SpriteMaterial({ map: cincinTex(), color: warna, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, toneMapped: false }),
    }),
    [warna],
  );
  if (k <= 0.001) return null;
  const p5 = camera.projectionMatrix.elements[5] || 1;
  const skala = size.height / 1920;
  const s = (d: number) => (2 * d * skala) / size.height / p5;
  const pop = Math.min(1, k) * (1 + 0.25 * Math.sin(Math.min(1, k) * Math.PI));
  const f1 = (t * 0.8) % 1;
  const f2 = (t * 0.8 + 0.5) % 1;
  mats.inti.opacity = 0.9 * Math.min(1, k);
  mats.putih.opacity = Math.min(1, k);
  mats.c1.opacity = 0.85 * (1 - f1) * Math.min(1, k);
  mats.c2.opacity = 0.85 * (1 - f2) * Math.min(1, k);
  return (
    <group position={at as THREE.Vector3}>
      <sprite material={mats.inti} scale={[s(px * 2.2 * pop), s(px * 2.2 * pop), 1]} renderOrder={36} />
      <sprite material={mats.putih} scale={[s(px * 0.9 * pop), s(px * 0.9 * pop), 1]} renderOrder={37} />
      <sprite material={mats.c1} scale={[s(px * (1 + 2.4 * f1)), s(px * (1 + 2.4 * f1)), 1]} renderOrder={35} />
      <sprite material={mats.c2} scale={[s(px * (1 + 2.4 * f2)), s(px * (1 + 2.4 * f2)), 1]} renderOrder={35} />
    </group>
  );
};

// ------------------------------------------------------------------ garis rute bergaya
export type GayaRute = "pesawat" | "putus" | "menyala";
export const gayaRute = (v: unknown, bawaan: GayaRute = "pesawat"): GayaRute => (v === "putus" || v === "menyala" || v === "pesawat" ? v : bawaan);

/** garis tebal bertahap (`k` 0..1); `putus` = putus-putus mengalir (geser `alir`) */
export const GarisRute: React.FC<{ pts: number[]; k: number; color?: string; width?: number; opacity?: number; putus?: boolean; alir?: number; dash?: number; additive?: boolean }> = ({
  pts,
  k,
  color = TITIK,
  width = 5,
  opacity = 0.95,
  putus = false,
  alir = 0,
  dash = 0.06,
  additive = false,
}) => {
  const size = useThree((x) => x.size);
  const obj = useMemo(() => {
    const g = new LineGeometry();
    g.setPositions(pts);
    const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false, dashed: putus, dashSize: dash, gapSize: dash * 0.75, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false });
    const l = new Line2(g, m);
    if (putus) l.computeLineDistances();
    return l;
  }, [pts, color, width, opacity, putus, dash, additive]);
  const segs = pts.length / 3 - 1;
  (obj.geometry as LineGeometry & { instanceCount: number }).instanceCount = Math.max(0, Math.round(segs * Math.min(1, Math.max(0, k))));
  const m = obj.material as LineMaterial;
  m.resolution.set(size.width, size.height);
  if (putus) m.dashOffset = -alir;
  return <primitive object={obj} />;
};

/** pesawat kecil (badan, sayap, ekor) — sumbu +Z = arah terbang, +Y = atas */
export const Pesawat: React.FC<{ position: THREE.Vector3; arah: THREE.Vector3; atas: THREE.Vector3; ukuran: number; warna?: string }> = ({ position, arah, atas, ukuran, warna = "#ffffff" }) => {
  const mats = useMemo(
    () => ({
      badan: new THREE.MeshStandardMaterial({ color: warna, roughness: 0.35, metalness: 0.2, emissive: "#9fdfff", emissiveIntensity: 0.35 }),
      aksen: new THREE.MeshStandardMaterial({ color: TITIK, emissive: TITIK, emissiveIntensity: 0.8, roughness: 0.4 }),
    }),
    [warna],
  );
  const z = arah.clone().normalize();
  const x = new THREE.Vector3().crossVectors(atas, z).normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return (
    <group position={position} quaternion={q} scale={ukuran}>
      <mesh material={mats.badan} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.09, 0.62, 6, 12]} />
      </mesh>
      <mesh material={mats.badan} position={[0, 0, 0.04]}>
        <boxGeometry args={[0.95, 0.03, 0.2]} />
      </mesh>
      <mesh material={mats.badan} position={[0, 0.02, -0.36]}>
        <boxGeometry args={[0.36, 0.025, 0.1]} />
      </mesh>
      <mesh material={mats.aksen} position={[0, 0.12, -0.36]}>
        <boxGeometry args={[0.025, 0.2, 0.12]} />
      </mesh>
    </group>
  );
};

// ------------------------------------------------------------------ sebaran ikon
export type IkonSebaran = "orang" | "pulau" | "kota" | "titik";
const ikonCache = new Map<string, THREE.CanvasTexture>();
export const ikonTex = (ikon: IkonSebaran, warna: string) => {
  const key = `${ikon}|${warna}`;
  const hit = ikonCache.get(key);
  if (hit) return hit;
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const c = cv.getContext("2d")!;
  c.shadowColor = "rgba(0,0,0,0.6)";
  c.shadowBlur = 8;
  // lingkaran dasar warna sebaran + ikon putih
  c.fillStyle = warna;
  c.beginPath();
  c.arc(64, 64, 52, 0, Math.PI * 2);
  c.fill();
  c.shadowBlur = 0;
  c.strokeStyle = "rgba(255,255,255,0.9)";
  c.lineWidth = 5;
  c.stroke();
  c.fillStyle = "#ffffff";
  if (ikon === "orang") {
    c.beginPath();
    c.arc(64, 44, 14, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(38, 96);
    c.quadraticCurveTo(38, 64, 64, 64);
    c.quadraticCurveTo(90, 64, 90, 96);
    c.closePath();
    c.fill();
  } else if (ikon === "pulau") {
    c.beginPath();
    c.ellipse(64, 88, 34, 12, 0, Math.PI, 0);
    c.fill();
    c.strokeStyle = "#ffffff";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(66, 84);
    c.quadraticCurveTo(60, 60, 68, 40);
    c.stroke();
    c.beginPath();
    c.ellipse(56, 42, 16, 6, -0.4, 0, Math.PI * 2);
    c.ellipse(80, 42, 16, 6, 0.4, 0, Math.PI * 2);
    c.fill();
  } else if (ikon === "kota") {
    c.fillRect(36, 56, 16, 38);
    c.fillRect(56, 36, 18, 58);
    c.fillRect(78, 50, 14, 44);
  } else {
    c.beginPath();
    c.arc(64, 64, 16, 0, Math.PI * 2);
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  ikonCache.set(key, t);
  return t;
};
export type SebaranOpt = { ikon?: IkonSebaran; jumlah?: number; dari?: "barat" | "timur" | "pusat" | "utara" | "selatan"; warna?: string; mulai?: number; selesai?: number };
export const bacaSebaran = (v: unknown, dur: number): Required<SebaranOpt> | null => {
  if (!v || typeof v !== "object") return null;
  const o = v as SebaranOpt;
  const ikon = (["orang", "pulau", "kota", "titik"] as const).includes(o.ikon as IkonSebaran) ? (o.ikon as IkonSebaran) : "titik";
  return {
    ikon,
    jumlah: Math.max(5, Math.min(260, Math.round(Number(o.jumlah ?? 90)))),
    dari: (["barat", "timur", "pusat", "utara", "selatan"] as const).includes(o.dari as never) ? (o.dari as Required<SebaranOpt>["dari"]) : "barat",
    warna: typeof o.warna === "string" && /^#[0-9a-f]{6}$/i.test(o.warna) ? o.warna : TITIK,
    mulai: Number.isFinite(Number(o.mulai)) ? Number(o.mulai) : 0.8,
    selesai: Number.isFinite(Number(o.selesai)) ? Number(o.selesai) : Math.max(1.6, dur * 0.8),
  };
};
/** pilih `n` titik tersebar merata dari kandidat (x, y, z) — deterministik, jarak minimum adaptif */
export const pilihTersebar = (kand: [number, number, number][], n: number, urut: (p: [number, number, number]) => number) => {
  if (!kand.length) return [];
  let xs0 = Infinity,
    xs1 = -Infinity,
    zs0 = Infinity,
    zs1 = -Infinity;
  for (const [x, , z] of kand) {
    xs0 = Math.min(xs0, x);
    xs1 = Math.max(xs1, x);
    zs0 = Math.min(zs0, z);
    zs1 = Math.max(zs1, z);
  }
  // acak deterministik
  const idx = kand.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(((Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1 + 1) % 1 * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  let rmin = Math.sqrt(((xs1 - xs0) * (zs1 - zs0) || 1) / n) * 0.8;
  let out: [number, number, number][] = [];
  for (let tries = 0; tries < 6; tries++) {
    out = [];
    for (const i of idx) {
      const p = kand[i];
      if (out.every((q) => (q[0] - p[0]) ** 2 + (q[2] - p[2]) ** 2 > rmin * rmin)) out.push(p);
      if (out.length >= n) break;
    }
    if (out.length >= n * 0.9) break;
    rmin *= 0.75;
  }
  return out.sort((a, b) => urut(a) - urut(b));
};
/** ikon-ikon yang muncul berurutan (pop) di posisi `pts`; ukuran ikon di dunia = `ukuran` */
export const SebaranIkon: React.FC<{ pts: [number, number, number][]; opt: Required<SebaranOpt>; t: number; ukuran: number }> = ({ pts, opt, t, ukuran }) => {
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: ikonTex(opt.ikon, opt.warna), transparent: true, depthWrite: false, toneMapped: false }), [opt.ikon, opt.warna]);
  const n = pts.length;
  return (
    <group>
      {pts.map((p, i) => {
        const t0 = opt.mulai + ((opt.selesai - opt.mulai) * i) / Math.max(1, n - 1);
        const u = Math.min(1, Math.max(0, (t - t0) / 0.35));
        if (u <= 0) return null;
        const s = ukuran * (u < 1 ? Math.sin(u * Math.PI * 0.5) * (1 + 0.35 * Math.sin(u * Math.PI)) : 1);
        return <sprite key={i} material={mat} position={[p[0], p[1] + ukuran * 0.6, p[2]]} scale={[s, s, 1]} renderOrder={20} />;
      })}
    </group>
  );
};
