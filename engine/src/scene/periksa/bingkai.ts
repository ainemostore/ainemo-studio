/**
 * PEMERIKSA GEOGRAFI · bagian BINGKAI (dipecah Gelombang 0B, 2026-12-22): hitungan apakah wilayah muat di globe besar / peta datar
 * 9:16 dan berapa detik globe tampil. Angkanya harus sama dengan Sutradara. Murni (tanpa React/three/fs).
 */
import { intiNegara, type Negara } from "../../cinematic/geo-core.ts";

/** batas: globe maks. 25 % video; templat sama maks. 2× berturut-turut */
export const BATAS_GLOBE = 0.25;
export const MAKS_BERUNTUN = 2;
/**
 * globe besar: bola mengisi 84–90 % tinggi layar sehingga lebih lebar dari layar 9:16. Titik negara/rute diproyeksikan dengan
 * kamera globe terbesar (isi 90 %, fov 32°, perspektif) setelah ditambah putaran globe & ayunan kamera ±4°:
 * harus berada di x 2–98 % dan y 3–97 % layar (sama dengan pengawas per frame).
 */
export const BATAS_X_GLOBE = 0.54; // setengah lebar layar (dalam satuan setengah tinggi) × 0,96
export const BATAS_Y_GLOBE = 0.94;
export const TAN16 = Math.tan((16 * Math.PI) / 180);
export const D_GLOBE = 1 / Math.sin(Math.atan(0.9 * TAN16)); // jarak kamera dalam jari-jari bola
/** proyeksi titik (lon/lat) di globe yang diputar ke `pusat` → koordinat layar (satuan setengah tinggi), null = di belakang */
export const layarGlobe = (pusat: { lon: number; lat: number }, q: { lon: number; lat: number }) => {
  const r = Math.PI / 180;
  const dl = (((q.lon - pusat.lon + 540) % 360) - 180) * r;
  const x = Math.cos(q.lat * r) * Math.sin(dl);
  const y = Math.cos(pusat.lat * r) * Math.sin(q.lat * r) - Math.sin(pusat.lat * r) * Math.cos(q.lat * r) * Math.cos(dl);
  const z = Math.sin(pusat.lat * r) * Math.sin(q.lat * r) + Math.cos(pusat.lat * r) * Math.cos(q.lat * r) * Math.cos(dl);
  if (z <= 0.05) return null;
  const k = 1 / (D_GLOBE - z) / TAN16;
  return { x: x * k, y: y * k };
};

export const titikNegara = (x: Negara) => intiNegara(x).flatMap((p) => p[0]).map(([lon, lat]) => ({ lon, lat }));
export const pusatBola = (pts: { lon: number; lat: number }[]) => {
  const r = Math.PI / 180;
  let X = 0;
  let Y = 0;
  let Z = 0;
  for (const p of pts) {
    X += Math.cos(p.lat * r) * Math.cos(p.lon * r);
    Y += Math.cos(p.lat * r) * Math.sin(p.lon * r);
    Z += Math.sin(p.lat * r);
  }
  return { lon: Math.atan2(Y, X) / r, lat: Math.atan2(Z, Math.hypot(X, Y)) / r };
};

/** pusat wilayah yang TEPAT di tengah rentangnya (bukan rata-rata titik garis pantai yang condong ke negara berpantai rumit) */
export const pusatKotakBola = (pts: { lon: number; lat: number }[]) => {
  if (!pts.length) return { lon: 0, lat: 0 };
  const c = pusatBola(pts);
  const lon = pts.map((p) => c.lon + ((((p.lon - c.lon + 540) % 360) + 360) % 360) - 180);
  const lat = pts.map((p) => p.lat);
  const t = (a: number[]) => (Math.min(...a) + Math.max(...a)) / 2;
  return { lon: t(lon), lat: t(lat) };
};

export const mercY = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (Math.max(-88, Math.min(88, lat)) * Math.PI) / 360)) * 180) / Math.PI;
/**
 * apakah wilayah (lon/lat) muat di peta datar 9:16 tanpa melihat lewat kutub (kamera tegak dari atas, isi 95 % area aman). `y` = fungsi lintang → koordinat peta (ekuirektangular / Mercator), `batasY` = tepi peta.
 */
export const muatPetaDatar = (pts: { lon: number; lat: number }[], hud: boolean, y: (lat: number) => number = (l) => l, batasY = 90) => {
  if (!pts.length) return { muat: true, perlu: 0 };
  const lons = pts.map((p) => p.lon).sort((a, b) => a - b);
  // rentang bujur terkecil (perhitungkan lewat antimeridian)
  let celah = 360 - (lons[lons.length - 1] - lons[0]);
  for (let i = 1; i < lons.length; i++) celah = Math.max(celah, lons[i] - lons[i - 1]);
  const lebar = 360 - celah;
  const ys = pts.map((p) => y(p.lat));
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const ah = hud ? 0.49 : 0.545;
  const atasAman = hud ? 0.255 : 0.2;
  const S = Math.max((y1 - y0) / ah, lebar / (0.83 * 0.5625));
  // jarak aman tepi peta SAMA dengan Sutradara (0,05 + 1,6 % jarak kamera, K = 0,036) → wilayah yang lolos di sini pasti muat saat render
  const tepi = 1.39 + 0.0262 * S;
  const ok = y1 + atasAman * S <= batasY - tepi && y0 - 0.255 * S >= -batasY + tepi && S <= 2 * batasY - 2;
  return { muat: ok, perlu: S };
};

/** titik tujuan benua (sama dengan templat ukuran-asli) */
export const BENUA_KOTA: Record<string, { lon: number; lat: number }> = {
  afrika: { lat: 2, lon: 20 },
  eropa: { lat: 50, lon: 15 },
  asia: { lat: 40, lon: 90 },
  amerikaselatan: { lat: -15, lon: -60 },
  amerikautara: { lat: 45, lon: -100 },
  australia: { lat: -25, lon: 134 },
  antartika: { lat: -80, lon: 0 },
};
/** putar titik-titik di bola dari `dari` ke `ke` (sama dengan siluet yang diseret di templat ukuran-asli) */
export const putarKe = (pts: { lon: number; lat: number }[], dari: { lon: number; lat: number }, ke: { lon: number; lat: number }) => {
  const r = Math.PI / 180;
  const v = (p: { lon: number; lat: number }) => [Math.cos(p.lat * r) * Math.cos(p.lon * r), Math.sin(p.lat * r), Math.cos(p.lat * r) * Math.sin(p.lon * r)];
  const a = v(dari);
  const b = v(ke);
  const k = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sn = Math.hypot(k[0], k[1], k[2]);
  const cs = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (sn < 1e-9) return pts;
  const u = k.map((x) => x / sn);
  return pts.map((p) => {
    const x = v(p);
    const d = u[0] * x[0] + u[1] * x[1] + u[2] * x[2];
    const c = [u[1] * x[2] - u[2] * x[1], u[2] * x[0] - u[0] * x[2], u[0] * x[1] - u[1] * x[0]];
    const y = [0, 1, 2].map((i) => x[i] * cs + c[i] * sn + u[i] * d * (1 - cs));
    return { lon: Math.atan2(y[2], y[0]) / r, lat: Math.asin(Math.max(-1, Math.min(1, y[1]))) / r };
  });
};

/** detik globe di sebuah adegan (andalan globe = seluruh adegan; menukik/terbang = fase globe pembukanya) */
export const detikGlobe = (cinematic: string, jenis: string | null, params: Record<string, unknown>, dur: number) => {
  if (jenis === "globe") return dur;
  if (cinematic === "zoom-angkasa") return Math.min(dur - 0.8, Math.max(0.8, Number(params.lamaGlobe ?? Math.min(dur * 0.5, 2.6))));
  if (cinematic === "terbang-bumi") return Math.min(dur * 0.35, Number.isFinite(Number(params.potong)) ? Number(params.potong) : Math.min(3.0, dur * 0.22));
  return 0;
};
