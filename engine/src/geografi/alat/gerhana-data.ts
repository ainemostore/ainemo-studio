/**
 * MESIN LANGIT · data jalur GERHANA MATAHARI (tahap 2, ACC pemilik 2026-12-22).
 * `npm run ainemo -- gerhana-data <YYYY-MM-DD>` menghitung SENDIRI jalur bayangan inti (umbra) dari posisi Matahari & Bulan
 * (pustaka MIT `astronomy-engine`, akurasi setara elemen Bessel NASA: puncak 2027-08-02 = 10:06:35 UT 25,49°LU 33,19°BT,
 * NASA 10:06:38 UT 25,51°LU 33,18°BT) lalu menyimpannya ke engine/public/antariksa/gerhana/<tanggal>.json:
 *   puncak {t, lat, lon, durasiDtk, lebarKm} + titik per 30 dtk {t, lat, lon, utara[lat,lon], selatan[lat,lon], lebarKm,
 *   durasiDtk, rPenumbraKm}. Templat `gerhana-jalur` membaca file ini (tanpa internet, tanpa AI, deterministik).
 * Geometri: kerucut umbra/penumbra dari jari-jari Matahari & Bulan, Bumi elipsoid WGS84, sumbu bayangan Matahari→Bulan
 * diputar ke kerangka Bumi-tetap dengan waktu sideris semu Greenwich.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLIC } from "../../../scripts/lib/paths.ts";

type V = [number, number, number];
const AU = 149597870.7;
const A_BUMI = 6378.137;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const B_BUMI = A_BUMI * (1 - F);
const R_BULAN = 0.272281 * A_BUMI; // jari-jari umbra NASA (k2)
const R_MATAHARI = 696000;

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V) => Math.sqrt(dot(a, a));
const rad = Math.PI / 180;

const ecef = (lat: number, lon: number): V => {
  const s = Math.sin(lat * rad);
  const n = A_BUMI / Math.sqrt(1 - E2 * s * s);
  return [n * Math.cos(lat * rad) * Math.cos(lon * rad), n * Math.cos(lat * rad) * Math.sin(lon * rad), n * (1 - E2) * s];
};
const geodetik = (p: V): [number, number] => {
  const lon = Math.atan2(p[1], p[0]);
  const r = Math.hypot(p[0], p[1]);
  let lat = Math.atan2(p[2], r * (1 - E2));
  for (let i = 0; i < 6; i++) {
    const s = Math.sin(lat);
    const n = A_BUMI / Math.sqrt(1 - E2 * s * s);
    lat = Math.atan2(p[2] + E2 * n * s, r);
  }
  return [lat / rad, lon / rad];
};
/** titik tujuan di bola dari (lat,lon) sejauh d km dengan arah b derajat */
const tujuan = (lat: number, lon: number, b: number, d: number): [number, number] => {
  const dr = d / 6371.0;
  const la1 = lat * rad;
  const la2 = Math.asin(Math.sin(la1) * Math.cos(dr) + Math.cos(la1) * Math.sin(dr) * Math.cos(b * rad));
  const lo2 = lon * rad + Math.atan2(Math.sin(b * rad) * Math.sin(dr) * Math.cos(la1), Math.cos(dr) - Math.sin(la1) * Math.sin(la2));
  return [la2 / rad, ((((lo2 / rad + 180) % 360) + 360) % 360) - 180];
};
const arah = (a: [number, number], b: [number, number]) => {
  const [la1, lo1, la2, lo2] = [a[0] * rad, a[1] * rad, b[0] * rad, b[1] * rad];
  return Math.atan2(Math.sin(lo2 - lo1) * Math.cos(la2), Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(lo2 - lo1)) / rad;
};

export const buatDataGerhana = async (tanggal: string) => {
  let Ast: typeof import("astronomy-engine");
  try {
    Ast = await import("astronomy-engine");
  } catch {
    throw new Error('pustaka "astronomy-engine" belum terpasang — jalankan: npm install (di folder engine)');
  }
  const cari = Ast.SearchGlobalSolarEclipse(Ast.MakeTime(new Date(`${tanggal}T00:00:00Z`)).AddDays(-1));
  if (cari.peak.date.toISOString().slice(0, 10) !== tanggal) throw new Error(`tidak ada gerhana matahari pada ${tanggal} (gerhana terdekat: ${cari.peak.date.toISOString().slice(0, 10)})`);
  if (!["total", "annular", "hybrid"].includes(String(cari.kind))) throw new Error(`gerhana ${tanggal} berjenis ${cari.kind} (tidak punya jalur inti)`);

  /** posisi Matahari & Bulan (km) di kerangka Bumi-tetap */
  const posisi = (ms: number) => {
    const t = Ast.MakeTime(new Date(ms));
    const rot = Ast.Rotation_EQJ_EQD(t);
    const sJ = Ast.GeoVector(Ast.Body.Sun, t, true);
    const mJ = Ast.GeoMoon(t);
    const s = Ast.RotateVector(rot, sJ);
    const m = Ast.RotateVector(rot, mJ);
    const g = Ast.SiderealTime(t) * 15 * rad;
    const ke = (v: { x: number; y: number; z: number }): V => [(Math.cos(g) * v.x + Math.sin(g) * v.y) * AU, (-Math.sin(g) * v.x + Math.cos(g) * v.y) * AU, v.z * AU];
    const S = ke(s);
    const M = ke(m);
    const dSM = len(sub(M, S));
    return { S, M, u: mul(sub(M, S), 1 / dSM), dSM };
  };
  type Pos = ReturnType<typeof posisi>;
  /** >0 = di dalam umbra (km di dalam tepi) */
  const dalamUmbra = (p: Pos, q: V) => {
    const w = sub(q, p.M);
    const k = dot(w, p.u);
    const r = len(sub(w, mul(p.u, k)));
    const ru = R_BULAN - (k * (R_MATAHARI - R_BULAN)) / p.dSM;
    return Math.abs(ru) - r; // total (ru>0) & cincin (ru<0) sama-sama memakai |ru|
  };
  /** titik pusat bayangan: perpotongan sumbu dengan elipsoid */
  const pusat = (p: Pos): { lat: number; lon: number; q: V } | null => {
    const sc: V = [1, 1, A_BUMI / B_BUMI];
    const M: V = [p.M[0], p.M[1], p.M[2] * sc[2]];
    const u: V = [p.u[0], p.u[1], p.u[2] * sc[2]];
    const a = dot(u, u);
    const b = 2 * dot(M, u);
    const c = dot(M, M) - A_BUMI * A_BUMI;
    const disk = b * b - 4 * a * c;
    if (disk < 0) return null;
    const k = (-b - Math.sqrt(disk)) / (2 * a);
    const q = add(p.M, mul(p.u, k));
    const [lat, lon] = geodetik(q);
    return { lat, lon, q };
  };
  const durasiDi = (lat: number, lon: number, ms: number) => {
    const q = ecef(lat, lon);
    const di = (x: number) => dalamUmbra(posisi(x), q) > 0;
    if (!di(ms)) return 0;
    const tepi = (dir: number) => {
      let a = ms;
      let b = ms + dir * 9 * 60000;
      for (let i = 0; i < 30; i++) {
        const m = (a + b) / 2;
        if (di(m)) a = m;
        else b = m;
      }
      return a;
    };
    return (tepi(1) - tepi(-1)) / 1000;
  };
  const batas = (p: Pos, lat: number, lon: number, b: number): [number, number] | null => {
    let lo = 0;
    let hi = 450;
    if (dalamUmbra(p, ecef(...tujuan(lat, lon, b, hi))) > 0) return null;
    for (let i = 0; i < 26; i++) {
      const m = (lo + hi) / 2;
      if (dalamUmbra(p, ecef(...tujuan(lat, lon, b, m))) > 0) lo = m;
      else hi = m;
    }
    return tujuan(lat, lon, b, lo);
  };

  const t0 = cari.peak.date.getTime();
  const pusatList: { t: number; lat: number; lon: number; p: Pos }[] = [];
  for (let ms = t0 - 5 * 3600000; ms <= t0 + 5 * 3600000; ms += 30000) {
    const p = posisi(ms);
    const c = pusat(p);
    if (!c) continue;
    if (dalamUmbra(p, c.q) <= 0) continue; // sumbu menyentuh Bumi tetapi umbra tidak (sebagian)
    pusatList.push({ t: ms, lat: c.lat, lon: c.lon, p });
  }
  if (pusatList.length < 3) throw new Error("jalur inti tidak ditemukan");
  const titik = pusatList.map((c, i) => {
    const a = pusatList[Math.max(0, i - 1)];
    const b = pusatList[Math.min(pusatList.length - 1, i + 1)];
    const br = arah([a.lat, a.lon], [b.lat, b.lon]);
    const ut = batas(c.p, c.lat, c.lon, br - 90);
    const sl = batas(c.p, c.lat, c.lon, br + 90);
    const jarak = (x: [number, number] | null) => (x ? len(sub(ecef(x[0], x[1]), ecef(c.lat, c.lon))) : 0);
    const w = sub(ecef(c.lat, c.lon), c.p.M);
    const k = dot(w, c.p.u);
    const rp = R_BULAN + (k * (R_MATAHARI + R_BULAN)) / c.p.dSM;
    return {
      t: c.t,
      lat: +c.lat.toFixed(4),
      lon: +c.lon.toFixed(4),
      utara: ut ? [+ut[0].toFixed(4), +ut[1].toFixed(4)] : null,
      selatan: sl ? [+sl[0].toFixed(4), +sl[1].toFixed(4)] : null,
      lebarKm: Math.round(jarak(ut) + jarak(sl)),
      durasiDtk: i % 2 === 0 ? Math.round(durasiDi(c.lat, c.lon, c.t) * 10) / 10 : null,
      rPenumbraKm: Math.round(rp),
    };
  });
  const pk = pusat(posisi(t0))!;
  const out = {
    tanggal,
    jenis: cari.kind,
    sumber: "dihitung dengan astronomy-engine (MIT) — kerucut umbra Bulan k2=0.272281, Bumi WGS84",
    puncak: { t: t0, lat: +pk.lat.toFixed(4), lon: +pk.lon.toFixed(4), durasiDtk: Math.round(durasiDi(pk.lat, pk.lon, t0) * 10) / 10 },
    lebarMaksKm: Math.max(...titik.map((x) => x.lebarKm)),
    durasiMaksDtk: Math.max(...titik.map((x) => x.durasiDtk ?? 0)),
    titik,
  };
  const dir = join(PUBLIC, "antariksa", "gerhana");
  mkdirSync(dir, { recursive: true });
  const f = join(dir, `${tanggal}.json`);
  writeFileSync(f, JSON.stringify(out));
  return { file: f, ...out, titik: titik.length };
};

/** lama gerhana total/cincin (detik) di satu lokasi — untuk memeriksa angka yang diucapkan narasi (mis. Palu, Luxor) */
export const durasiDiLokasi = async (tanggal: string, lat: number, lon: number) => {
  const Ast = await import("astronomy-engine");
  const cari = Ast.SearchGlobalSolarEclipse(Ast.MakeTime(new Date(`${tanggal}T00:00:00Z`)).AddDays(-1));
  const q = ecef(lat, lon);
  const di = (ms: number) => {
    const t = Ast.MakeTime(new Date(ms));
    const rot = Ast.Rotation_EQJ_EQD(t);
    const s = Ast.RotateVector(rot, Ast.GeoVector(Ast.Body.Sun, t, true));
    const m = Ast.RotateVector(rot, Ast.GeoMoon(t));
    const g = Ast.SiderealTime(t) * 15 * rad;
    const ke = (v: { x: number; y: number; z: number }): V => [(Math.cos(g) * v.x + Math.sin(g) * v.y) * AU, (-Math.sin(g) * v.x + Math.cos(g) * v.y) * AU, v.z * AU];
    const S = ke(s);
    const M = ke(m);
    const dSM = len(sub(M, S));
    const u = mul(sub(M, S), 1 / dSM);
    const w = sub(q, M);
    const k = dot(w, u);
    const r = len(sub(w, mul(u, k)));
    return Math.abs(R_BULAN - (k * (R_MATAHARI - R_BULAN)) / dSM) - r > 0;
  };
  // cari detik total di sekitar puncak (langkah 20 dtk, ±4 jam)
  const t0 = cari.peak.date.getTime();
  let hit = -1;
  for (let ms = t0 - 4 * 3600000; ms <= t0 + 4 * 3600000; ms += 20000) if (di(ms)) { hit = ms; break; }
  if (hit < 0) return { durasiDtk: 0, puncakUT: null as string | null };
  const tepi = (dir: number) => {
    let a = hit;
    let b = hit + dir * 9 * 60000;
    for (let i = 0; i < 30; i++) {
      const mm = (a + b) / 2;
      if (di(mm)) a = mm;
      else b = mm;
    }
    return a;
  };
  const a = tepi(-1);
  const b = tepi(1);
  return { durasiDtk: Math.round((b - a) / 100) / 10, puncakUT: new Date((a + b) / 2).toISOString().slice(11, 19) };
};
