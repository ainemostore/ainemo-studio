/**
 * PEMERIKSA WAJIB studio Geografi 3D Maps (keputusan pemilik 2026-12-17; diperbarui v7 Hibrida Kustom 2026-12-21).
 * Dipanggil validator (validate, storyboard, render): setiap temuan di sini = ERROR → render ditolak. Murni (tanpa React/three/fs).
 *  1. Arsitektur Hibrida v7: setiap adegan WAJIB memakai andalan kategori Buku Visual / dimensi lintas-kategori, ATAU
 *     adegan 3D kustom unik per topik (`params.andalan: "kustom"` di `src/cinematic/pribadi/<slug>.tsx`, otomatis terhapus saat `clean`).
 *  2a. Negara yang tampil (sorot, fokus, negara, data, tujuan, bendera titik) WAJIB disebut di narasi adegan itu
 *      (nama negaranya atau nama benuanya untuk data satu benua).
 *  2b. Globe besar: negara/rute di adegan globe harus muat di belahan depan bola (perkiraan sudut) — bila tidak, pakai
 *      andalan peta. (Ukuran globe ≥ 80 % tinggi layar dan negara terpotong diperiksa lagi per frame saat still/render.)
 *  2d. Templat sama maks. 2× berturut-turut; templat dimensi sama maks. 2× per video (`MAKS_DIMENSI_PER_VIDEO = 2`); globe maks. 25 % durasi video.
 *  2e. Angka HUD WAJIB diucapkan narasi di adegannya; mesin membuat hitungannya penuh tepat saat angka diucapkan.
 *  Dipecah Gelombang 0B (2026-12-22): periksa/{narasi,dimensi,bingkai}.ts + modul per mesin di periksa/modul.ts (langit, sejarah).
 */
import { narasiAntariksa } from "../data/antariksa-data.ts";
import { ANDALAN_ANTARIKSA, ANDALAN_DIMENSI, bukuKategori, cariAndalan, kotakUmumLL, paramsAndalan } from "./buku-visual.ts";
import { angkaHud, waktuUcapAngka } from "../../scene/angka-ucap.ts";
import { cariKerajaan, kerajaanDisebut } from "../data/kerajaan.ts";
import type { CaptionWord, ProjectSpec } from "../../scene/schema.ts";
import type { ResolvedScene } from "../../scene/timing.ts";
import { cariNegara, intiNegara, pusatNegara, type Negara } from "../bumi/geo-core.ts";
import { STUDIOS } from "../../scene/studios.ts";
import { BATAS_GLOBE, BATAS_X_GLOBE, BATAS_Y_GLOBE, BENUA_KOTA, detikGlobe, layarGlobe, MAKS_BERUNTUN, mercY, muatPetaDatar, pusatBola, pusatKotakBola, putarKe, titikNegara } from "./periksa/bingkai.ts";
import { ATURAN_DIMENSI, deteksiDimensiNarasi, isJarakKotaNegara, narasiButuhGarisRute, salahLempeng } from "./periksa/dimensi.ts";
import { a3DiParams, negaraDiucapkan } from "../negara/ucap-negara.ts";
import { TEMPLAT_LANGIT } from "./periksa/langit.ts";
import { MODUL_PERIKSA, type KonteksAdegan } from "./periksa/modul.ts";
import { BENUA_ID, kalimatCaption, list, muncul, NAMA_BENUA, namaNegara, norm, tokenNarasi, type KotaRingkas } from "./periksa/narasi.ts";

// bagian yang dipecah (Gelombang 0B) tetap bisa diimpor dari file ini
export { BATAS_GLOBE, BATAS_X_GLOBE, BATAS_Y_GLOBE, detikGlobe, layarGlobe, MAKS_BERUNTUN, muatPetaDatar } from "./periksa/bingkai.ts";
export { ATURAN_DIMENSI, deteksiDimensiNarasi, isJarakKotaNegara, narasiButuhGarisRute, POLA_GARIS_RUTE, type DimensiGeo } from "./periksa/dimensi.ts";
export { kalimatCaption, type KotaRingkas } from "./periksa/narasi.ts";
export type HasilPeriksa = { errors: string[]; warnings: string[]; info: string[] };

/** templat bentang alam & langit tanpa lapisan negara */
const TANPA_BENDERA = new Set(["terbang-bumi", "potongan-vertikal", "ukur-bentang", "dinamika-peta", "gerhana-langit", "zoom-kosmik", "orbit-tatasurya", "siang-malam", "musim-sumbu", "fase-bulan", "jejak-iss", "terbang-planet", "kawah-tumbukan", "lintasan-komet", "lintasan-wahana"]);

export const periksaGeo = (o: { project: ProjectSpec; scenes: ResolvedScene[]; captions: CaptionWord[]; negara: Negara[] | null; kota: KotaRingkas[] | null; pribadiKeys?: Set<string>; /** kode pribadi memasang komponen bendera? */ kodeBerbendera?: boolean; /** pemilik 2026-12-22: templat hanya rujukan (edisi pribadi, video baru) */ tanpaTemplat?: boolean }): HasilPeriksa => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const info: string[] = [];
  const kat = o.project.category;
  const buku = bukuKategori(kat);
  const templatGeo = STUDIOS["geografi-3d"].templat;
  if (!buku) {
    errors.push(`kategori "${kat}" belum punya Buku Visual Geografi`);
    return { errors, warnings, info };
  }
  const daftarAndalan = `${buku.andalan.map((a) => `${a.id} (${a.templat})`).join(", ")} + dimensi lintas-kategori (${ANDALAN_DIMENSI.map((a) => a.id).join(", ")}) + antariksa lintas-kategori (${ANDALAN_ANTARIKSA.map((a) => a.id).join(", ")}) + "kustom" (adegan 3D unik di pribadi/<slug>.tsx)`;
  info.push(`Buku Visual ${kat}: tema ${buku.tema.nama}`);
  const isKustomSah = (cinematic: string | undefined, params: Record<string, unknown>) =>
    Boolean(
      cinematic &&
        !templatGeo.includes(cinematic) &&
        params.andalan === "kustom" &&
        (!o.pribadiKeys || o.pribadiKeys.has(cinematic)),
    );

  // ---------- 1 & 3: Arsitektur Hibrida Kustom per Topik (v7, pemilik 2026-12-21)
  // Adegan kustom unik per topik (`pribadi/<slug>.tsx` dengan `params.andalan: "kustom"`) DIIZINKAN & DIANJURKAN
  // agar setiap video 100% unik (tidak berulang seperti cetakan templat), dan otomatis dihapus saat `clean` final!
  let jmlKustom = 0;
  for (const sc of o.scenes) {
    const s = sc.spec;
    const id = `adegan "${s.id}"`;
    if (!s.cinematic) {
      errors.push(`${id}: studio Geografi wajib memakai adegan andalan Buku Visual atau adegan 3D kustom ("andalan": "kustom" di pribadi/<slug>.tsx). Andalan ${kat}: ${daftarAndalan}`);
      continue;
    }
    if (!templatGeo.includes(s.cinematic)) {
      if (isKustomSah(s.cinematic, s.params)) {
        jmlKustom++;
        continue;
      }
      if (s.params.andalan === "kustom" && o.pribadiKeys && !o.pribadiKeys.has(s.cinematic)) {
        errors.push(`${id}: adegan kustom "${s.cinematic}" belum didaftarkan di src/cinematic/pribadi/index.tsx`);
        continue;
      }
      errors.push(`${id}: "${s.cinematic}" adalah kode adegan khusus tanpa penanda "andalan": "kustom" — pakai andalan Buku Visual (${daftarAndalan}) atau bangun adegan kustom sah di pribadi/<slug>.tsx dengan "andalan": "kustom"`);
      continue;
    }
    if (o.tanpaTemplat) {
      errors.push(`${id}: "${s.cinematic}" adalah templat contoh — DILARANG ditempel (pemilik 2026-12-22). Pelajari caranya di src/geografi/ (KATALOG.md), lalu rakit adegan baru di pribadi/${o.project.slug}.tsx dengan "andalan": "kustom"; tempat nyata memakai <MedanAsli> + params.medan { lat, lon, lebarKm }`);
      continue;
    }
    const a = cariAndalan(kat, s.params.andalan);
    if (!a) {
      errors.push(`${id}: params.andalan ${s.params.andalan === undefined ? "belum diisi" : `"${String(s.params.andalan)}" tidak ada di Buku Visual ${kat}`} — pilih salah satu: ${daftarAndalan}`);
      continue;
    }
    if (a.templat !== s.cinematic) errors.push(`${id}: andalan "${a.id}" memakai templat "${a.templat}", bukan "${s.cinematic}"`);
    for (const k of a.perlu) if (s.params[k] === undefined || s.params[k] === null || s.params[k] === "") errors.push(`${id}: andalan "${a.id}" wajib mengisi params.${k}`);
    if (s.params.bentuk === "batang" && s.params.data && typeof s.params.data === "object" && Object.keys(s.params.data).length > 8)
      errors.push(`${id}: batang 3D maks. 8 negara (label & bingkai) — pakai andalan peta warna untuk data banyak negara`);
  }
  if (jmlKustom > 0) info.push(`adegan 3D kustom unik topik ini: ${jmlKustom} adegan (pribadi/<slug>.tsx)`);

  // ---------- 2d: templat beruntun, batas anti-monoton templat dimensi (maks. 2×/video), & kuota globe
  const MAKS_DIMENSI_PER_VIDEO = 2;
  const hitDimensi = new Map<string, string[]>();
  const TEMPLAT_DIM = new Set(["potongan-vertikal", "ukur-bentang", "dinamika-peta"]);
  for (const sc of o.scenes) {
    const c = sc.spec.cinematic ?? "";
    if (!TEMPLAT_DIM.has(c)) continue;
    const pFinal = paramsAndalan(kat, sc.spec.params);
    const mode = String(pFinal.mode ?? "umum");
    const kunci = `${c}:${mode}`;
    const arr = hitDimensi.get(kunci) ?? [];
    arr.push(sc.spec.id);
    hitDimensi.set(kunci, arr);
  }
  for (const [kunci, ids] of hitDimensi) {
    if (ids.length > MAKS_DIMENSI_PER_VIDEO) {
      errors.push(
        `templat dimensi "${kunci}" dipakai ${ids.length}× dalam 1 video (${ids.join(", ")}) — MAKSIMAL ${MAKS_DIMENSI_PER_VIDEO}× per video agar tidak membosankan/terlihat seperti cetakan sama! Variasikan sebagian dengan adegan 3D kustom unik ("andalan": "kustom" di pribadi/<slug>.tsx), flyover DEM asli (terbang-bumi), atau sudut perspektif lain`,
      );
    }
  }
  let run = 1;
  for (let i = 1; i < o.scenes.length; i++) {
    const a = o.scenes[i - 1].spec.cinematic;
    const b = o.scenes[i].spec.cinematic;
    run = a && a === b ? run + 1 : 1;
    if (run === MAKS_BERUNTUN + 1) errors.push(`templat "${b}" dipakai lebih dari ${MAKS_BERUNTUN}× berturut-turut (mulai adegan "${o.scenes[i - MAKS_BERUNTUN].spec.id}") — selingi dengan andalan lain`);
    const aa = o.scenes[i - 1].spec.params.andalan;
    if (aa && (aa !== "kustom" || a === b) && aa === o.scenes[i].spec.params.andalan)
      warnings.push(`adegan "${o.scenes[i].spec.id}": andalan "${String(aa)}" sama dengan adegan sebelumnya — variasikan bila bisa`);
  }
  const total = o.scenes.reduce((m, s) => Math.max(m, s.endSec), 0) || o.project.durationSec;
  let gl = 0;
  for (const sc of o.scenes) {
    const a = cariAndalan(kat, sc.spec.params.andalan);
    gl += detikGlobe(sc.spec.cinematic ?? "", a?.jenis ?? null, sc.spec.params, sc.endSec - sc.startSec);
  }
  const porsi = total > 0 ? gl / total : 0;
  if (porsi > BATAS_GLOBE) errors.push(`globe tampil ${gl.toFixed(1)} dtk = ${Math.round(porsi * 100)} % video (maks. ${BATAS_GLOBE * 100} %) — ganti sebagian adegan globe dengan andalan peta`);
  else info.push(`globe ${gl.toFixed(1)} dtk = ${Math.round(porsi * 100)} % video (maks. ${BATAS_GLOBE * 100} %)`);

  // ---------- 2a, 2b, 2e: per adegan (butuh data peta & caption)
  const kalimat = kalimatCaption(o.captions);
  if (!o.captions.length) warnings.push("belum ada caption: negara-disebut & angka HUD belum bisa diperiksa (diperiksa lagi saat render)");
  if (!o.negara) warnings.push("data peta (public/geo/negara-50m.json) tidak ada: pemeriksaan negara dilewati");
  for (const sc of o.scenes) {
    const s = sc.spec;
    const p = s.params;
    const id = `adegan "${s.id}"`;
    // 2j: NEGARA DISEBUT → WAJIB bendera + animasi garis batas di negaranya (pemilik 2026-12-22, ditegaskan ulang; berlaku untuk SEMUA adegan)
    if (o.negara && o.captions.length) {
      const punya = a3DiParams(o.negara, paramsAndalan(kat, p));
      const kurang = negaraDiucapkan(o.negara, o.captions, sc.startSec, sc.endSec).filter((q) => !punya.has(q.x.a3));
      const berbendera = isKustomSah(s.cinematic, p) ? o.kodeBerbendera !== false : !TANPA_BENDERA.has(s.cinematic ?? "");
      // video baru: ditolak. Video lama yang sudah di-ACC & edisi jual: diingatkan (adegan lama bisa menggambar bendera tanpa menulis params.sorot)
      const lapor = o.tanpaTemplat ? errors : warnings;
      if (kurang.length)
        lapor.push(`${id}: ${kurang.map((q) => `"${q.kata}" diucapkan di detik ${q.detik.toFixed(1)}`).join(", ")} tetapi benderanya tidak ditempel di negaranya — tambahkan ke params.sorot${berbendera ? "" : ` dan ganti templat "${s.cinematic}" (tidak bisa menampilkan negara)`}. Aturan pemilik: setiap nama negara yang disebut wajib tampil dengan bendera + animasi garis batas (adegan kustom: <BenderaBolaUcap>/<BenderaBidangUcap>/<NegaraBendera> dari bendera-negara.tsx)`);
      else if (o.tanpaTemplat && punya.size && !berbendera) lapor.push(`${id}: ${isKustomSah(s.cinematic, p) ? "adegan kustom belum memasang <BenderaBolaUcap>/<BenderaBidangUcap>/<NegaraBendera>/<BenderaBola>" : `templat "${s.cinematic}" tidak bisa menampilkan bendera`} padahal ada negara yang disebut`);
    }
    // adegan 3D kustom: isi kodenya bebas, tetapi negara yang ditulis di params baku tetap wajib disebut (aturan 2a, Gelombang 0A)
    if (isKustomSah(s.cinematic, p) && o.negara && o.captions.length) {
      const kk = kalimat.filter((k) => k.mulai < sc.endSec - 0.05 && k.akhir > sc.startSec + 0.05);
      const tk = tokenNarasi(kk.flatMap((k) => k.kata));
      const lupa = [...new Set([...list(p.sorot), ...list(p.negara), ...list(p.bandingNegara)])]
        .map((q) => cariNegara(o.negara!, q))
        .filter((x): x is Negara => !!x)
        .filter((x) => ![...namaNegara(x), ...(BENUA_ID[x.c] ?? [])].some((v) => muncul(v, tk)));
      if (lupa.length) errors.push(`${id}: ${lupa.map((x) => x.id ?? x.n).join(", ")} tampil di layar (adegan kustom) tetapi tidak disebut di narasi adegan ini («${kk.map((k) => k.teks).join(" ").slice(0, 120)}…») — tampilkan hanya negara/wilayah yang disebut`);
    }
    if (!s.cinematic || !templatGeo.includes(s.cinematic)) continue;
    const kal = kalimat.filter((k) => k.mulai < sc.endSec - 0.05 && k.akhir > sc.startSec + 0.05);
    const teksKal = kal.map((k) => k.teks).join(" ");
    const tok = tokenNarasi(kal.flatMap((k) => k.kata));
    const cek = o.captions.length > 0;

    // modul per mesin (periksa/modul.ts): Mesin Langit, Sejarah, dan mesin gelombang berikutnya
    const kx: KonteksAdegan = { id, s, p, params: paramsAndalan(kat, p), kategori: kat, judul: o.project.title ?? "", teksKal, tok, cek, kalimat, sampaiDtk: sc.endSec, negara: o.negara, errors, warnings, info };
    for (const m of MODUL_PERIKSA) if (m.untuk(kx)) m.periksa(kx);

    if (s.cinematic === "potongan-vertikal" && kx.params.mode === "lempeng") {
      const salah = salahLempeng(p, teksKal);
      if (salah) errors.push(`${id}: ${salah}`);
    }

    // 2e: angka HUD diucapkan di adegan ini
    const ah = angkaHud(p);
    if (ah !== null && cek) {
      const w = waktuUcapAngka(o.captions, ah, sc.startSec * 1000, sc.endSec * 1000);
      if (!w.hit)
        errors.push(
          `${id}: angka HUD ${ah} tidak diucapkan narasi di adegan ini${w.semua.length ? ` (yang diucapkan: ${w.semua.map((x) => x.teks).join(", ")})` : ""} — angka HUD harus sama dengan angka yang diucapkan (atau pakai HUD "teks")`,
        );
    }

    // 2f: POLISI LOGIKA DIMENSI SPASIAL (Geografi v5/v6/v7) — cegah AI asal pakai peta datar untuk kalimat pengukuran/fenomena
    // Adegan kustom unik ("andalan": "kustom") dirancang khusus untuk narasinya → otomatis sah
    if (cek && teksKal && !isKustomSah(s.cinematic, p)) {
      const dims = deteksiDimensiNarasi(teksKal);
      if (dims.length) {
        const pFinal = paramsAndalan(kat, p);
        // Mesin Langit (Gelombang 0A, 2026-12-22): jarak/diameter/suhu/ketinggian DI ANTARIKSA dijawab andalan ant-* sendiri
        // (`menjawab` di buku-visual.ts), bukan templat bentang alam Bumi. LUAS yang menyebut negara tetap wajib `tempel`.
        const andalanIni = cariAndalan(kat, p.andalan);
        const adaNegara = dims.includes("LUAS") && !!o.negara?.some((x) => namaNegara(x).some((v) => v.length >= 4 && muncul(v, tok)));
        const dijawabLangit =
          TEMPLAT_LANGIT.has(s.cinematic) &&
          narasiAntariksa(teksKal) &&
          dims.some((d) => (andalanIni?.menjawab ?? []).includes(d) && (d !== "LUAS" || !adaNegara));
        const adaCocok = dijawabLangit || dims.some((d) => ATURAN_DIMENSI.find((x) => x.dimensi === d)?.cocok(s.cinematic!, pFinal));
        if (!adaCocok) {
          const utama = ATURAN_DIMENSI.find((x) => x.dimensi === dims[0])!;
          errors.push(
            `${id}: narasi membahas dimensi ${utama.dimensi} («${teksKal.slice(0, 120)}${teksKal.length > 120 ? "…" : ""}») tetapi memakai templat "${s.cinematic}" (andalan "${String(p.andalan ?? "")}") — ${utama.saran}`,
          );
        }
      }
      // 2g: LARANGAN PEMBANDING ASING TANPA DISEBUT NASKAH (Geografi v6, pemilik 2026-12-20)
      if (typeof p.pembanding === "string" && p.pembanding.trim()) {
        const pb = p.pembanding.trim().toLowerCase();
        const polaPb: Record<string, RegExp> = {
          burj: /\b(burj|khalifa)\b/i,
          eiffel: /\beiffel\b/i,
          monas: /\bmonas\b/i,
          kapal: /\b(titanic|kapal)\b/i,
          titanic: /\b(titanic|kapal)\b/i,
          everest: /\beverest\b/i,
          pesawat: /\b(pesawat|jet)\b/i,
          gedung: /\b(gedung|tingkat|lantai|pencakar langit)\b/i,
        };
        const cocokPb = polaPb[pb] ? polaPb[pb].test(teksKal) : teksKal.toLowerCase().includes(pb);
        if (!cocokPb) {
          errors.push(
            `${id}: pembanding "${p.pembanding}" tidak disebut di narasi adegan ini («${teksKal.slice(0, 120)}${teksKal.length > 120 ? "…" : ""}») — hapus params.pembanding (Geografi v6: haram memunculkan Burj Khalifa/Eiffel/Monas/pesawat tanpa disebut naskah)`,
          );
        }
      }
    }

    // 2h: DETEKSI NASKAH GARIS PANJANG / RUTE DI `terbang-bumi` (keputusan pemilik 2026-12-21):
    // Bekerja dari caption Whisper MAUPUN `scene.say` (saat validate pra-suara): jika narasi TIDAK membahas
    // jarak/rute/batas/jalur/terusan/jalan/lintasan/selat/sungai, garis panjang menyala DILARANG diaktifkan!
    const teksRute = teksKal || (typeof s.say === "string" ? s.say : "");
    if (s.cinematic === "terbang-bumi" && teksRute) {
      const pFinal = paramsAndalan(kat, p);
      const andalanTerbang = String(pFinal.andalan ?? "");
      const inginGaris = typeof pFinal.tampilRute === "boolean" ? pFinal.tampilRute : andalanTerbang === "rt-terbang-rendah";
      if (inginGaris && !narasiButuhGarisRute(teksRute)) {
        errors.push(
          `${id}: garis panjang rute di "terbang-bumi" (andalan "${andalanTerbang || "-"}") tidak nyambung dengan narasi («${teksRute.slice(0, 120)}${teksRute.length > 120 ? "…" : ""}») — narasi tidak membahas jarak, rute, batas, jalur, terusan, atau jalan; matikan dengan "tampilRute": false atau pakai andalan "ek-flyover"`,
        );
      }
    }

    // 2i: ANTI GUNUNG PALSU UNTUK JARAK ANTAR KOTA / NEGARA / BENUA (keputusan pemilik 2026-12-21):
    // `dim-jarak` (`ukur-bentang` mode `jarak`) HANYA untuk panjang bentang alam fisik (pegunungan/sungai/retakan/terusan).
    // Untuk jarak antar kota/negara/ujung wilayah (mis. Sabang–Merauke, London–Istanbul), WAJIB pakai `dim-jarak-peta` (`rute`) di peta satelit nyata!
    if (s.cinematic === "ukur-bentang") {
      const pFinal = paramsAndalan(kat, p);
      if (pFinal.mode === "jarak" && isJarakKotaNegara(teksRute, pFinal, o.negara, o.kota)) {
        errors.push(
          `${id}: DILARANG memakai "dim-jarak" (gunung prosedural ukur-bentang) untuk jarak antar kota/negara/benua («${teksRute.slice(0, 120)}${teksRute.length > 120 ? "…" : ""}») — gunakan andalan "dim-jarak-peta" (templat "rute", peta satelit nyata + busur geodesik + pelat jarak) atau adegan kustom peta nyata`,
        );
      }
    }

    if (!o.negara || !cek) continue;
    // 2a: semua negara/wilayah yang tampil wajib disebut
    const negaraTampil: Negara[] = [];
    const labelTampil: string[] = [];
    const tokJudul = tokenNarasi((o.project.title ?? "").split(/\s+/).filter(Boolean));
    const tambah = (q: string) => {
      const k = norm(q);
      if (NAMA_BENUA.has(k)) {
        labelTampil.push(q);
        return;
      }
      const x = cariNegara(o.negara!, q);
      if (x) negaraTampil.push(x);
      else labelTampil.push(q);
    };
    // di Mesin Langit `fokus`/`ke` hanya arah kamera (tidak berlabel di layar) → bukan "negara yang tampil"
    const langit = TEMPLAT_LANGIT.has(s.cinematic);
    for (const k of ["negara", "fokus", "bandingNegara"]) if (typeof p[k] === "string" && s.cinematic !== "terbang-bumi" && !langit) {
      if (k === "bandingNegara" && !cariNegara(o.negara, String(p[k]))) continue;
      // di banding-luas: negara/benua utama yang menjadi topik judul (mis. kalimat "benua seluas 14 juta km² ini") diizinkan bila disebut di judul proyek
      if (s.cinematic === "banding-luas" && k === "negara") {
        const q = String(p[k]);
        const x = cariNegara(o.negara, q);
        const adaDiJudul = muncul(norm(q), tokJudul) || (x ? namaNegara(x).some((v) => muncul(v, tokJudul)) : false);
        if (adaDiJudul) continue;
      }
      tambah(String(p[k]));
    }
    for (const q of list(p.sorot)) tambah(q);
    const anggota: Negara[] = [];
    if (p.kelompok && typeof p.kelompok === "object") {
      for (const [q, xs] of Object.entries(p.kelompok as Record<string, unknown>)) {
        labelTampil.push(q);
        for (const m of list(xs)) {
          const x = cariNegara(o.negara, m);
          if (x) anggota.push(x);
        }
      }
    }
    else if (p.data && typeof p.data === "object") for (const q of Object.keys(p.data as object)) tambah(q);
    if (typeof p.ke === "string" && !langit) tambah(p.ke);
    if (typeof p.namaKe === "string" && p.namaKe) labelTampil.push(p.namaKe);
    if (s.cinematic === "rute" && Array.isArray(p.titik))
      for (const q of p.titik) {
        if (q && typeof q === "object" && typeof (q as { negara?: unknown }).negara === "string") tambah(String((q as { negara: string }).negara));
        else if (typeof q === "string") {
          const kota = o.kota?.some((c) => norm(c.n) === norm(q));
          if (!kota) tambah(q);
        }
      }
    const belum = new Set<string>();
    // kerajaan yang diucapkan ikut "menyebut" negara modern di wilayahnya (Majapahit → Indonesia, Malaysia, …; bug 3, 2026-12-22)
    const lewatKerajaan = new Set(kerajaanDisebut(teksKal).flatMap((k) => k.wilayah));
    const kerajaanParams = cariKerajaan(p.kerajaan);
    for (const x of negaraTampil) {
      if (lewatKerajaan.has(x.a3)) continue;
      if (kerajaanParams) continue; // sudah dilaporkan modul sejarah dengan pesan yang lebih jelas
      if (namaNegara(x).some((v) => muncul(v, tok))) continue;
      if ((BENUA_ID[x.c] ?? []).some((v) => muncul(v, tok))) continue;
      belum.add(x.id ?? x.n);
    }
    for (const l of labelTampil) if (!muncul(norm(l), tok)) belum.add(l);
    if (belum.size)
      errors.push(
        `${id}: ${[...belum].slice(0, 6).join(", ")}${belum.size > 6 ? ` (+${belum.size - 6} lagi)` : ""} tampil di layar tetapi tidak disebut di narasi adegan ini («${teksKal.slice(0, 140)}${teksKal.length > 140 ? "…" : ""}») — tampilkan hanya negara/wilayah yang disebut`,
      );

    const a = cariAndalan(kat, p.andalan);
    // citra satelit 10 m terlalu buram untuk tokoh skala di wilayah sangat kecil (galeri uji 2026-12-17)
    if (s.cinematic === "manekin-skala" && typeof p.negara === "string") {
      const x = cariNegara(o.negara, p.negara);
      if (x) {
        const b = intiNegara(x).flatMap((q) => q[0]);
        const lebar = Math.max(Math.max(...b.map((v) => v[0])) - Math.min(...b.map((v) => v[0])), Math.max(...b.map((v) => v[1])) - Math.min(...b.map((v) => v[1])));
        if (lebar < 0.15) errors.push(`${id}: ${x.id ?? x.n} terlalu kecil untuk tokoh skala (citra satelit buram di bawah ±15 km) — pakai andalan relief/peta negara`);
      }
    }
    // 2c: subjek peta datar harus muat di layar 9:16 tanpa melihat lewat kutub (tepi peta)
    const titikLL = (q: unknown): { lon: number; lat: number } | null => {
      if (q && typeof q === "object" && Number.isFinite((q as { lat?: number }).lat)) return { lon: Number((q as { lon: number }).lon), lat: Number((q as { lat: number }).lat) };
      if (typeof q !== "string") return null;
      const k = norm(q);
      const c = o.kota?.filter((x) => norm(x.n) === k)[0];
      if (c) return { lon: c.lon, lat: c.lat };
      const x = cariNegara(o.negara!, q);
      return x ? pusatNegara(x) : null;
    };
    const hud = !!(p.hud && typeof p.hud === "object");
    if (a?.jenis === "peta") {
      let ptsPeta: { lon: number; lat: number }[] = [];
      if (s.cinematic === "peta-dunia") ptsPeta = negaraTampil.flatMap(titikNegara);
      else if (s.cinematic === "peta-data") {
        const fk = typeof p.fokus === "string" ? cariNegara(o.negara, p.fokus) : null;
        const semua = [...negaraTampil, ...anggota];
        ptsPeta = (semua.length > 8 && fk ? [fk] : semua).flatMap(titikNegara);
      } else if (s.cinematic === "rute") ptsPeta = (Array.isArray(p.titik) ? p.titik : []).map(titikLL).filter((v): v is { lon: number; lat: number } => !!v);
      // tanpa subjek = peta umum 60° × 60° (sama dengan templat)
      if (!ptsPeta.length && s.cinematic !== "ukuran-asli") ptsPeta = kotakUmumLL(sc.visual?.seed ?? 0);
      const m = muatPetaDatar(ptsPeta, hud);
      if (!m.muat) errors.push(`${id}: wilayah terlalu lebar/terlalu dekat kutub untuk peta datar 9:16 (perlu ±${Math.round(m.perlu)}° lintang terlihat) — tepi peta akan terlihat; pecah per wilayah atau pakai andalan globe`);
      if (s.cinematic === "ukuran-asli") {
        const A = typeof p.negara === "string" ? cariNegara(o.negara, p.negara) : null;
        const tujuan = typeof p.ke === "string" && BENUA_KOTA[norm(p.ke)] ? BENUA_KOTA[norm(p.ke)] : titikLL(p.ke);
        if (A && tujuan) {
          const asal = titikNegara(A);
          const m1 = muatPetaDatar(asal, hud, mercY, 231.9);
          const geser = putarKe(asal, { lon: A.lx, lat: A.ly }, tujuan);
          const B = typeof p.ke === "string" && !BENUA_KOTA[norm(p.ke)] ? cariNegara(o.negara, p.ke) : null;
          const m2 = muatPetaDatar([...geser, ...(B ? titikNegara(B) : [tujuan])], hud, mercY, 231.9);
          if (!m1.muat || !m2.muat) errors.push(`${id}: ${!m1.muat ? `${A.id ?? A.n} di tempat asalnya` : "siluet di tujuan + negara tujuan"} tidak muat di peta Mercator 9:16 tanpa melihat tepi peta — pilih tujuan lain atau andalan lain`);
        }
      }
    }
    // 2b: negara/rute adegan globe harus muat di belahan depan globe besar
    if (a?.jenis === "globe" && negaraTampil.length + anggota.length + (Array.isArray(p.titik) ? p.titik.length : 0) > 0) {
      let pts: { lon: number; lat: number }[] = [];
      let pusat: { lon: number; lat: number };
      if (s.cinematic === "rute") {
        pts = (Array.isArray(p.titik) ? p.titik : [])
          .map((q) => {
            if (q && typeof q === "object" && Number.isFinite((q as { lat?: number }).lat)) return { lon: Number((q as { lon: number }).lon), lat: Number((q as { lat: number }).lat) };
            const c = typeof q === "string" ? o.kota?.find((k) => norm(k.n) === norm(q)) : null;
            if (c) return { lon: c.lon, lat: c.lat };
            const x = typeof q === "string" && o.negara ? cariNegara(o.negara, q) : null;
            return x ? { lon: x.lx, lat: x.ly } : null;
          })
          .filter((v): v is { lon: number; lat: number } => !!v);
        pusat = pusatBola(pts);
      } else {
        const semua = [...negaraTampil, ...anggota];
        pts = semua.flatMap(titikNegara);
        const fk = typeof p.fokus === "string" ? cariNegara(o.negara, p.fokus) : null;
        pusat = typeof p.kerajaan === "string" && !fk ? pusatKotakBola(pts) : fk ? pusatNegara(fk) : pusatBola(semua.map((x) => pusatNegara(x)));
      }
      // laju putar globe (derajat/dtk) sama dengan templat: globe = params.putar, peta-data & rute ±1,15; angkat = kemiringan bidik
      const laju = s.cinematic === "globe" ? Math.abs(Number(p.putar ?? 4)) : 1.15;
      const geser = laju * ((sc.endSec - sc.startSec) / 2) + 4;
      const angkat = s.cinematic === "globe" ? 6.9 : s.cinematic === "peta-data" ? 5.7 : 0;
      const tengah = { lon: pusat.lon, lat: pusat.lat - angkat };
      let lewat = 0;
      for (const q of pts)
        for (const g of [-geser, 0, geser]) {
          const v = layarGlobe({ lon: tengah.lon + g, lat: tengah.lat }, q);
          if (!v) lewat = Math.max(lewat, 9);
          else lewat = Math.max(lewat, Math.abs(v.x) / BATAS_X_GLOBE, Math.abs(v.y) / BATAS_Y_GLOBE);
        }
      // templat globe & banding-luas mengecilkan bola sampai negaranya utuh (pemilik 2026-12-22) → batasnya lebih longgar
      if (lewat > (s.cinematic === "globe" ? 1.4 : 1))
        errors.push(`${id}: wilayah terlalu lebar untuk globe besar (${lewat >= 9 ? "sebagian di sisi belakang bola" : `±${Math.round(lewat * 100)} % dari batas layar`}) — sebagian akan terpotong tepi layar; pecah per negara, pakai andalan peta${s.cinematic === "globe" || s.cinematic === "peta-data" ? ", atau isi params.fokus di tengah wilayah" : ""}`);
    }
  }
  return { errors, warnings, info };
};
