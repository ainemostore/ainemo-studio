/**
 * BUKU GERAK KAMERA studio Geografi (di-ACC pemilik 2026-12-22): 12 gerakan sinematik. Tiap adegan memilih satu gerakan + lensa + arah,
 * dan tidak boleh mengulang pola video lama. Ilmunya (kecepatan tetap, potong saat masih bergerak, goyangan tangan operator, dolly-zoom, pindah
 * fokus dalam dioptri) dipelajari dari "threejs-cinematic-skill-for-agents" karya Michael Heina (MIT); kode ini ditulis sendiri untuk mesin kita.
 *
 *   scene.json : "kamera": { "gerak": "derek-naik", "lensa": 35, "arah": 140, "kuat": 1 }     (di dalam params)
 *   adegan     : const arahan = useGerakKamera(params.kamera, { pusat, ukuran, lantai });      (panggung/gerak-kamera.ts)
 * Murni (tanpa React/three) agar pemeriksa Node dan browser memakai lintasan yang sama.
 */
export type V3 = [number, number, number];
/** keadaan kamera relatif subjek pada kemajuan u (0..1) */
type Keadaan = { /** putaran dari arah dasar (°) */ az: number; /** ketinggian pandang (°) */ el: number; /** × jarak pas-bingkai */ jarak: number; /** geser kamera & bidikan bersama ke kanan (× ukuran) */ geser?: number; /** geser bidikan saja: [kanan, atas] (× ukuran) */ bidik?: [number, number]; /** × lensa (sudut pandang) */ fov?: number; roll?: number };
export type GerakKamera = { nama: string; rasa: string; cocok: string; /** lensa bawaan (mm) */ lensa: number; /** subjek selalu utuh sepanjang gerakan (wajib untuk negara berbendera) */ utuh: boolean; f: (u: number) => Keadaan };
const L = (a: number, b: number, u: number) => a + (b - a) * u;
export const GERAK_KAMERA = {
  "dorong-pelan": { nama: "Dorong pelan", rasa: "penasaran makin dalam", cocok: "fakta kunci, objek tunggal", lensa: 50, utuh: true, f: (u) => ({ az: L(-3, 3, u), el: L(15, 11, u), jarak: L(1.34, 1.0, u) }) },
  "tarik-ungkap": { nama: "Tarik & ungkap", rasa: "ternyata jauh lebih besar", cocok: "skala, kejutan ukuran", lensa: 35, utuh: false, f: (u) => ({ az: L(6, -4, u), el: L(9, 21, u), jarak: L(0.5, 1.35, u) }) },
  "derek-naik": { nama: "Derek naik", rasa: "megah, terbuka", cocok: "bentang luas, awal cerita", lensa: 35, utuh: true, f: (u) => ({ az: L(-4, 4, u), el: L(5, 36, u), jarak: L(1.05, 1.2, u) }) },
  "derek-turun": { nama: "Derek turun", rasa: "mendarat ke lokasi", cocok: "dari peta ke tempat nyata", lensa: 35, utuh: true, f: (u) => ({ az: L(5, -5, u), el: L(54, 13, u), jarak: L(1.3, 1.02, u) }) },
  "orbit-lambat": { nama: "Orbit lambat", rasa: "mengamati dari segala sisi", cocok: "gunung, pulau, bangunan", lensa: 50, utuh: true, f: (u) => ({ az: L(-19, 19, u), el: 18, jarak: 1.08 }) },
  "spiral-puncak": { nama: "Spiral ke puncak", rasa: "klimaks", cocok: "momen paling dahsyat (maks. 1×)", lensa: 28, utuh: true, f: (u) => ({ az: L(-42, 40, u), el: L(8, 33, u), jarak: L(1.35, 1.02, u), roll: L(-2, 1.5, u) }) },
  "geser-samping": { nama: "Geser samping", rasa: "berjalan melewati", cocok: "pegunungan panjang, pantai, sungai", lensa: 35, utuh: false, f: (u) => ({ az: 0, el: 12, jarak: 0.92, geser: L(-0.55, 0.55, u) }) },
  "terbang-rendah": { nama: "Terbang rendah maju", rasa: "seperti di dalam pesawat", cocok: "lembah, laut, mendekati gunung", lensa: 24, utuh: true, f: (u) => ({ az: L(4, -3, u), el: L(4.5, 7, u), jarak: L(2.1, 1.02, u) }) },
  menukik: { nama: "Menukik", rasa: "jatuh ke titiknya", cocok: "kawah, jurang, titik lokasi", lensa: 28, utuh: true, f: (u) => ({ az: L(-14, 6, u), el: L(80, 26, u), jarak: L(1.75, 1.0, u) }) },
  "dolly-zoom": { nama: "Dolly-zoom", rasa: "dunia membesar, tegang", cocok: "bahaya, titik balik (maks. 1×)", lensa: 24, utuh: true, f: (u) => { const j = L(1.02, 2.3, u); return { az: 0, el: L(10, 8, u), jarak: j, fov: 1.02 / j }; } },
  "sisir-tele": { nama: "Sisir telefoto", rasa: "mengintai dari jauh", cocok: "puncak berlapis, kabut, kota di kejauhan", lensa: 85, utuh: false, f: (u) => ({ az: 0, el: 6, jarak: 1.0, bidik: [L(-0.5, 0.06, u), 0] }) },
  "lintas-atas": { nama: "Melintas di atas", rasa: "satelit / burung", cocok: "sungai, kota, jejak bencana", lensa: 28, utuh: false, f: (u) => ({ az: L(0, 5, u), el: L(38, 74, u), jarak: L(1.35, 1.0, u), bidik: [0, L(-0.35, 0.28, u)], roll: L(1.5, -1.5, u) }) },
} as const satisfies Record<string, GerakKamera>;
export type IdGerak = keyof typeof GERAK_KAMERA;
export const ID_GERAK = Object.keys(GERAK_KAMERA) as IdGerak[];
/** gerakan klimaks: cukup sekali per video */
export const SEKALI: IdGerak[] = ["spiral-puncak", "dolly-zoom"];
export const LENSA_MIN = 18;
export const LENSA_MAKS = 135;
/** lensa (mm) → sudut pandang tegak (°) */
export const fovLensa = (mm: number) => (2 * Math.atan(12 / Math.min(LENSA_MAKS, Math.max(LENSA_MIN, mm))) * 180) / Math.PI;

export type SpekKamera = { gerak: IdGerak; lensa: number; arah: number; kuat: number; tangan: number; terbalik: boolean; naik: number; fokus: { dari: number; ke: number; buram: number } | null };
const angka = (v: unknown, d: number) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : d);
/** baca params.kamera; null = kosong / gerakan tidak dikenal */
export const bacaKamera = (v: unknown): SpekKamera | null => {
  const o = v as Record<string, unknown> | null;
  if (!o || typeof o !== "object" || !(String(o.gerak) in GERAK_KAMERA)) return null;
  const gerak = String(o.gerak) as IdGerak;
  const f = o.fokus as Record<string, unknown> | undefined;
  return {
    gerak,
    lensa: Math.min(LENSA_MAKS, Math.max(LENSA_MIN, angka(o.lensa, GERAK_KAMERA[gerak].lensa))),
    arah: angka(o.arah, 0),
    kuat: Math.min(1.3, Math.max(0.15, angka(o.kuat, 1))),
    tangan: Math.min(1.5, Math.max(0, angka(o.tangan, 0.6))),
    terbalik: o.terbalik === true,
    naik: angka(o.naik, 0),
    fokus: f && typeof f === "object" ? { dari: angka(f.dari, 0.45), ke: angka(f.ke, 1), buram: Math.min(1, Math.max(0, angka(f.buram, 0.5))) } : null,
  };
};
export type Subjek = { /** titik tengah subjek (dunia) */ pusat: V3; /** jari-jari subjek (satuan dunia) yang harus terlihat */ ukuran: number; /** tinggi permukaan di x,z: kamera tidak pernah menembusnya */ lantai?: (x: number, z: number) => number; /** ruang aman di atas permukaan */ jagaan?: number; /** batas atas (mis. muka laut saat menyelam) */ langitLangit?: number };
export type PoseMurni = { pos: V3; look: V3; fov: number; roll: number; fokus: number };
const ASPEK = 9 / 16;
/**
 * lintasan kamera: fungsi murni dari detik. Kecepatan tetap dari awal sampai akhir (tidak mengerem) dan terus melaju saat larut-silang ke adegan
 * berikutnya, jadi potongannya jatuh ketika kamera masih bergerak.
 */
export const lintasanKamera = (k: SpekKamera, s: Subjek, dur: number, benih = 0): ((t: number) => PoseMurni) => {
  const g: GerakKamera = GERAK_KAMERA[k.gerak];
  const fov0 = fovLensa(k.lensa);
  const tanH = (fov: number) => Math.tan((fov * Math.PI) / 360) * ASPEK;
  // subjek mengisi ±82 % lebar layar pada jarak 1×
  const pas = s.ukuran / (tanH(fov0) * 0.82);
  const tengah = g.f(0.5);
  const kasar = (t: number): PoseMurni => {
    let u = t / Math.max(0.5, dur);
    if (k.terbalik) u = 1 - u;
    const a = g.f(u);
    const campur = (x: number, m: number) => m + (x - m) * k.kuat;
    const arahKebalik = k.terbalik ? -1 : 1;
    const az = ((k.arah + campur(a.az, 0) * arahKebalik) * Math.PI) / 180;
    const el = (Math.min(86, campur(a.el, tengah.el) + k.naik) * Math.PI) / 180;
    const jarak = pas * (g.utuh ? Math.max(1, campur(a.jarak, tengah.jarak)) : campur(a.jarak, tengah.jarak));
    // dolly-zoom: lensa mengikat ukuran subjek ke jaraknya sendiri
    const fov = a.fov === undefined ? fov0 : (2 * Math.atan((Math.tan((fov0 * Math.PI) / 360) * pas * 1.02) / jarak) * 180) / Math.PI;
    const kanan: V3 = [Math.cos(az), 0, -Math.sin(az)];
    const gx = (a.geser ?? 0) * k.kuat * s.ukuran;
    const [bx, by] = [(a.bidik?.[0] ?? 0) * k.kuat * s.ukuran, (a.bidik?.[1] ?? 0) * k.kuat * s.ukuran];
    const depan: V3 = [-Math.sin(az), 0, -Math.cos(az)];
    const pos: V3 = [s.pusat[0] + Math.sin(az) * Math.cos(el) * jarak + kanan[0] * gx, s.pusat[1] + Math.sin(el) * jarak, s.pusat[2] + Math.cos(az) * Math.cos(el) * jarak + kanan[2] * gx];
    // "atas" bidikan: menjauh di tanah bila dilihat dari atas, naik bila dilihat mendatar
    const datar = Math.sin(el);
    const look: V3 = [s.pusat[0] + kanan[0] * (gx + bx) + depan[0] * by * datar, s.pusat[1] + by * (1 - datar), s.pusat[2] + kanan[2] * (gx + bx) + depan[2] * by * datar];
    // tangan operator: gelombang pelan yang tidak seirama + getar halus, sebanding jarak
    const w = benih * 1.7;
    const h = 0.0032 * jarak * k.tangan * Math.min(1, fov / 30);
    pos[0] += h * (Math.sin(t * 0.83 + w) + 0.4 * Math.sin(t * 2.17 + w * 2));
    pos[1] += h * 0.8 * (Math.sin(t * 1.07 + 2 + w) + 0.3 * Math.sin(t * 2.63 + w));
    look[0] += h * 0.7 * Math.sin(t * 0.71 + 1 + w);
    look[1] += h * 0.6 * Math.sin(t * 0.97 + 4 + w);
    const roll = (a.roll ?? 0) * k.kuat * arahKebalik + 0.18 * k.tangan * Math.sin(t * 0.61 + w);
    const d = Math.hypot(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]);
    // pindah fokus lurus dalam dioptri (1/jarak), seperti lensa sungguhan
    const fokus = k.fokus ? 1 / L(1 / (d * k.fokus.dari), 1 / (d * k.fokus.ke), Math.min(1, Math.max(0, (t / Math.max(0.5, dur) - 0.15) / 0.55))) : d;
    return { pos, look, fov, roll, fokus };
  };
  // medan: seluruh lintasan diangkat setinggi kebutuhan terbesarnya (bukan per frame) supaya gerakan tetap mulus
  let angkat = 0;
  let turun = 0;
  for (let i = 0; i <= 40; i++) {
    const p = kasar((i / 40) * (dur + 0.6)).pos;
    if (s.lantai) angkat = Math.max(angkat, s.lantai(p[0], p[2]) + (s.jagaan ?? s.ukuran * 0.06) - p[1]);
    if (s.langitLangit !== undefined) turun = Math.max(turun, p[1] + angkat - s.langitLangit);
  }
  return (t) => {
    const p = kasar(t);
    return { ...p, pos: [p.pos[0], p.pos[1] + angkat - turun, p.pos[2]] };
  };
};

// ------------------------------------------------------------------ pemeriksa keragaman
export type AdeganKamera = { id: string; kamera: unknown; adaNegara: boolean };
/** tanda satu adegan: gerakan + kelas lensa + seperempat arah */
export const tandaKamera = (k: SpekKamera) => `${k.gerak}${k.terbalik ? "-balik" : ""}/${k.lensa < 30 ? "lebar" : k.lensa < 60 ? "normal" : "tele"}/${Math.round((((k.arah % 360) + 360) % 360) / 90) % 4}`;
const lcs = (a: string[], b: string[]) => {
  const d = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]);
  return d[a.length][b.length] / Math.max(1, a.length, b.length);
};
/** `lama` = urutan tanda kamera video sebelumnya (terlama → terbaru) */
export const periksaKamera = (xs: AdeganKamera[], lama: { slug: string; kamera: string[] }[]): string[] => {
  const err: string[] = [];
  const saran = (pakai: Set<string>) => ID_GERAK.filter((g) => !pakai.has(g)).slice(0, 5).join(", ");
  const sp = xs.map((x) => ({ ...x, k: bacaKamera(x.kamera) }));
  const pakai = new Set(sp.flatMap((x) => (x.k ? [x.k.gerak] : [])));
  for (const x of sp) {
    if (!x.k) err.push(`adegan "${x.id}": params.kamera ${x.kamera === undefined ? "belum diisi" : `${JSON.stringify(x.kamera)} tidak dikenal`} — pilih dari Buku Gerak Kamera: { "gerak": "${ID_GERAK.join(" | ")}", "lensa": 18–135, "arah": 0–360 }`);
    else if (x.adaNegara && !GERAK_KAMERA[x.k.gerak].utuh) err.push(`adegan "${x.id}": gerakan "${x.k.gerak}" memotong subjek, padahal negara berbendera wajib utuh — pakai ${ID_GERAK.filter((g) => GERAK_KAMERA[g].utuh).join(", ")}`);
  }
  for (let i = 1; i < sp.length; i++) if (sp[i].k && sp[i].k!.gerak === sp[i - 1].k?.gerak) err.push(`adegan "${sp[i].id}": gerakan "${sp[i].k!.gerak}" sama dengan adegan sebelumnya — ganti (belum dipakai: ${saran(pakai)})`);
  for (const g of pakai) {
    const ids = sp.filter((x) => x.k?.gerak === g).map((x) => x.id);
    const maks = SEKALI.includes(g as IdGerak) ? 1 : 2;
    if (ids.length > maks) err.push(`gerakan "${g}" dipakai ${ids.length}× (${ids.join(", ")}), maks. ${maks}× per video — ganti dengan ${saran(pakai) || "gerakan lain"}`);
  }
  const tanda = sp.flatMap((x) => (x.k ? [tandaKamera(x.k)] : []));
  const dobel = tanda.filter((t, i) => tanda.indexOf(t) !== i);
  if (dobel.length) err.push(`gerakan, lensa, dan arah yang sama dipakai dua kali (${[...new Set(dobel)].join(", ")}) — ubah lensa atau arahnya`);
  if (tanda.length && tanda.length === sp.length) {
    for (const v of lama.slice(-3)) if (v.kamera[0]?.split("/")[0] === tanda[0].split("/")[0]) err.push(`gerakan pembuka "${tanda[0].split("/")[0]}" sama dengan video ${v.slug} — buka dengan gerakan lain`);
    for (const v of lama.slice(-10)) {
      const m = lcs(tanda.map((t) => t.split("/")[0]), v.kamera.map((t) => t.split("/")[0]));
      if (tanda.length >= 5 && m >= 0.6) err.push(`urutan gerakan kamera ${Math.round(m * 100)} % sama dengan video ${v.slug} — susun ulang`);
    }
  }
  return err;
};
/** tabel ringkas untuk panduan & prompt AI */
export const ringkasanGerak = () => ID_GERAK.map((g) => `${g} (${GERAK_KAMERA[g].rasa}; ${GERAK_KAMERA[g].cocok}; ${GERAK_KAMERA[g].lensa} mm${GERAK_KAMERA[g].utuh ? "" : "; subjek boleh terpotong, bukan untuk negara"})`).join("; ");
