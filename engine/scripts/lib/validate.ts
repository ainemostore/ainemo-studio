/** Validator scene.json: skema + aturan brief (lapisan wajib, tanpa primitif polos, timing, kamera). */
import { existsSync, readFileSync } from "node:fs";
import { z } from "zod";
import { CATEGORIES, FORBIDDEN_PRIMITIVES, PROPS, VIDEO } from "../../src/scene/catalog.ts";
import { projectSchema, type CaptionWord, type ProjectSpec } from "../../src/scene/schema.ts";
import { resolveProject, resolveStyle } from "../../src/scene/timing.ts";
import { transisiDitolak } from "../../src/scene/sutradara-transisi.ts";
import { KEJADIAN_BUNYI } from "../../src/audio/kejadian-bunyi.ts";
import { countWords } from "./captions.ts";
import { kategoriDiterima, STUDIOS, studioDariKategori, studioDariNaskah, studioDariTemplat } from "../../src/scene/studios.ts";
import { fokusDariParams, isSimulasi, JENIS_RUSAK, ORGAN_SEHAT_RUSAK, SIMULASI, simulasiDipakai } from "../../src/scene/simulasi-anatomi.ts";
import { hentiJalur, NAMA_JALUR } from "../../src/cinematic/anatomi-jalur.ts";
import { BUTUH_BENDA, GERAK_KEPALA, GERAK_TANGAN, lengkapiPulang } from "../../src/cinematic/gerak/daftar-gerak.ts";
/** kunci organ templat xray-organ (sama dengan ORGAN_TUBUH di src/cinematic/anatomi-nyata.tsx) */
const ORGAN_ANATOMI = ["jantung", "paru", "otak", "hati", "lambung", "usus", "ginjal", "kandung-kemih", "limpa", "pankreas", "kerongkongan", "mata", "tulang", "otot", "arteri", "vena", "saraf"];
import { periksaGeo, type KotaRingkas } from "../../src/geografi/aturan/periksa-geo.ts";
import { a3DiParams } from "../../src/geografi/negara/ucap-negara.ts";
import { periksaKamera } from "../../src/geografi/aturan/gerak-kamera.ts";
import { cekKodeAdegan, kameraLama, wajibRakitBaru } from "../../src/geografi/alat/sidik-adegan.ts";
import { lokasiAsli } from "../../src/geografi/bumi/geo-core.ts";
import { cocokkanKamusVisual } from "../../src/geografi/aturan/kamus-visual-nyata.ts";
import { daftarKunciPribadi } from "./pribadi-clean.ts";
import type { Negara } from "../../src/geografi/bumi/geo-core.ts";
import { join } from "node:path";
import { ENGINE, PUBLIC } from "./paths.ts";

/** data peta untuk pemeriksa Geografi (null bila belum diunduh) */
const bacaGeo = <T,>(nama: string): T[] | null => {
  const f = join(PUBLIC, "geo", `${nama}.json`);
  if (!existsSync(f)) return null;
  try {
    const d = JSON.parse(readFileSync(f, "utf8")) as { f?: T[] } | T[];
    return Array.isArray(d) ? d : (d.f ?? null);
  } catch {
    return null;
  }
};

export type Report = { errors: string[]; warnings: string[]; info: string[]; project: ProjectSpec | null };

export const validateProject = (opts: {
  sceneJson: string;
  captions: CaptionWord[] | null;
  voiceDurationSec: number | null;
  scriptMd: string | null;
  /** folder aset siap pakai proyek (projects/<slug>/aset/.pakai) — studio 3D Explainer Documentary */
  dirAset?: string;
}): Report => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const info: string[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(opts.sceneJson);
  } catch (e) {
    return { errors: [`scene.json bukan JSON valid: ${(e as Error).message}`], warnings, info, project: null };
  }

  // primitif polos ditolak dengan pesan jelas (sebelum error enum zod)
  const scan = (v: unknown, path: string) => {
    if (Array.isArray(v)) v.forEach((x, i) => scan(x, `${path}[${i}]`));
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (typeof o.type === "string" && FORBIDDEN_PRIMITIVES.includes(o.type.toLowerCase())) {
        errors.push(`${path}: "${o.type}" adalah primitif polos — DILARANG. Pakai objek gabungan dari katalog (npm run ainemo -- catalog).`);
      }
      for (const [k, x] of Object.entries(o)) scan(x, `${path}.${k}`);
    }
  };
  scan(raw, "scene");

  const parsed = projectSchema.safeParse(raw);
  if (!parsed.success) {
    errors.push(z.prettifyError(parsed.error));
    return { errors, warnings, info, project: null };
  }
  const p = parsed.data;

  // studio (keputusan pemilik 2026-12-16): kategori & templat dikunci per studio
  // proyek tanpa script.md (katalog/uji engine) tidak diperiksa studionya
  const studio = studioDariNaskah(opts.scriptMd);
  const S = STUDIOS[studio];
  if (opts.scriptMd && !kategoriDiterima(S.id).includes(p.category)) {
    const benar = studioDariKategori(p.category);
    errors.push(`kategori "${p.category}" bukan milik studio ${S.nama} (${S.kategori.join(", ")})${benar ? ` — kategori ini milik studio ${STUDIOS[benar].nama}` : ""}`);
  }
  for (const s of opts.scriptMd ? p.scenes : []) {
    if (!s.cinematic) continue;
    const pemilik = studioDariTemplat(s.cinematic);
    if (pemilik && pemilik !== studio && !(S.templatLama ?? []).includes(s.cinematic) && !(S.templatPinjam ?? []).includes(s.cinematic)) errors.push(`adegan "${s.id}": templat "${s.cinematic}" milik studio ${STUDIOS[pemilik].nama}, tidak boleh dipakai di studio ${S.nama}`);
  }
  info.push(`studio ${S.nama} (${studio})`);
  // PETA BUNYI (pemilik 2026-12-19): setiap templat resmi studio wajib terdaftar di src/audio/kejadian-bunyi.ts;
  // adegan kustom per topik (`pribadi/<slug>.tsx`, 2026-12-21) mendapat SFX sinematik bawaan otomatis di sfx-aksi.ts
  const pribadiKeys = daftarKunciPribadi();
  for (const sc of p.scenes)
    if (sc.cinematic && !KEJADIAN_BUNYI[sc.cinematic] && !pribadiKeys.has(sc.cinematic))
      errors.push(`adegan "${sc.id}": templat "${sc.cinematic}" belum punya peta bunyi — daftarkan di engine/src/audio/kejadian-bunyi.ts (atau TANPA("alasan"))`);
  for (const s of p.scenes) if (transisiDitolak().includes(String(s.transition ?? ""))) errors.push(`adegan "${s.id}": transisi "${String(s.transition)}" ditolak pemilik (dihapus / 👎 di Pratinjau transisi) — pakai "otomatis" atau jenis lain`);
  // studio Anatomi 3D (pemilik 2026-12-18): pembuka tokoh kapsul → pindai wajib di adegan bedah pertama; nama organ &
  // simulasi harus dikenal (simulasi organ yang disorot dipasang otomatis oleh templat)
  if (opts.scriptMd && studio === "anatomi-3d") {
    // adegan bedah = semua templat tubuh studio ini (tahap 3, 2026-12-19: + jalur-tubuh, sehat-vs-rusak); yang pertama WAJIB
    // xray-organ dengan pembuka kapsul (transisi pindai yang sudah di-ACC)
    const semuaBedah = p.scenes.filter((s) => STUDIOS["anatomi-3d"].templat.includes(s.cinematic ?? ""));
    if (semuaBedah.length && (semuaBedah[0].cinematic !== "xray-organ" || (semuaBedah[0].params as Record<string, unknown> | undefined)?.pembuka !== "kapsul"))
      errors.push(`adegan "${semuaBedah[0].id}": adegan bedah pertama WAJIB templat xray-organ dengan params.pembuka "kapsul" (tokoh kapsul berdiri tegap lalu dipindai jadi tubuh bedah)`);
    for (const s of p.scenes.filter((x) => x.cinematic === "jalur-tubuh")) {
      const pr = (s.params ?? {}) as Record<string, unknown>;
      const j = typeof pr.jalur === "string" ? pr.jalur : "";
      if (!NAMA_JALUR.includes(j)) errors.push(`adegan "${s.id}": params.jalur wajib salah satu: ${NAMA_JALUR.join(", ")}`);
      else
        for (const k of ["dari", "sampai"] as const)
          if (pr[k] !== undefined && !hentiJalur(j).includes(String(pr[k]))) errors.push(`adegan "${s.id}": params.${k} "${String(pr[k])}" bukan perhentian jalur ${j} (pilihan: ${hentiJalur(j).join(", ")})`);
      if (pr.warna !== undefined && !/^#[0-9a-f]{6}$/i.test(String(pr.warna))) errors.push(`adegan "${s.id}": params.warna harus kode hex 6 digit, mis. "#ffd36b"`);
      if (Array.isArray(pr.fokus)) for (const k of pr.fokus as string[]) if (!ORGAN_ANATOMI.includes(k)) errors.push(`adegan "${s.id}": organ "${k}" tidak dikenal (pilihan: ${ORGAN_ANATOMI.join(", ")})`);
    }
    for (const s of p.scenes.filter((x) => x.cinematic === "sehat-vs-rusak")) {
      const pr = (s.params ?? {}) as Record<string, unknown>;
      if (!ORGAN_SEHAT_RUSAK.includes(String(pr.organ))) errors.push(`adegan "${s.id}": params.organ wajib salah satu: ${ORGAN_SEHAT_RUSAK.join(", ")}`);
      if (pr.rusak !== undefined && !(JENIS_RUSAK as readonly string[]).includes(String(pr.rusak))) errors.push(`adegan "${s.id}": params.rusak "${String(pr.rusak)}" tidak dikenal (pilihan: ${JENIS_RUSAK.join(", ")})`);
      if (pr.tata !== undefined && !["auto", "samping", "atas-bawah"].includes(String(pr.tata))) errors.push(`adegan "${s.id}": params.tata pilihan auto, samping, atas-bawah`);
    }
    const bedah = p.scenes.filter((s) => s.cinematic === "xray-organ");
    for (const s of bedah) {
      const pr = s.params as Record<string, unknown> | undefined;
      for (const k of fokusDariParams(pr)) if (!ORGAN_ANATOMI.includes(k)) errors.push(`adegan "${s.id}": organ "${k}" tidak dikenal (pilihan: ${ORGAN_ANATOMI.join(", ")})`);
      for (const x of Array.isArray(pr?.simulasi) ? pr.simulasi : []) if (!isSimulasi(x)) errors.push(`adegan "${s.id}": simulasi "${String(x)}" tidak dikenal (pilihan: ${SIMULASI.join(", ")})`);
      info.push(`adegan "${s.id}": simulasi ${simulasiDipakai(pr).join(", ") || "—"}`);
    }
  }

  // studio 3D Explainer Documentary (pemilik 2026-12-18): hanya templat dok-*, aset nyata wajib ada, kartu berita lengkap
  if (opts.scriptMd && studio === "explainer-dokumenter") {
    const DOK = STUDIOS["explainer-dokumenter"].templat;
    const asetAda = (x: unknown) => typeof x !== "string" || !x.startsWith("aset/") || !opts.dirAset || existsSync(join(opts.dirAset, x.slice(5)));
    for (const s of p.scenes) {
      if (!s.cinematic || !DOK.includes(s.cinematic)) {
        errors.push(`adegan "${s.id}": studio 3D Explainer Documentary hanya memakai templat ${DOK.join(", ")} (adegan kode khusus/latar 3D lain DILARANG)`);
        continue;
      }
      const pr = (s.params ?? {}) as Record<string, unknown>;
      for (const k of ["foto", "kedalaman"]) {
        if (k in pr && typeof pr[k] === "string" && !(pr[k] as string).startsWith("aset/")) errors.push(`adegan "${s.id}": params.${k} wajib berupa "aset/<nama>" (foto/klip dari folder aset proyek)`);
        if (!asetAda(pr[k])) errors.push(`adegan "${s.id}": ${String(pr[k])} belum ada di aset/.pakai — siapkan dulu: npm run ainemo -- foto/klip <slug> …`);
      }
      if ((s.cinematic === "dok-foto") && typeof pr.foto !== "string") errors.push(`adegan "${s.id}": dok-foto wajib params.foto`);
      if (s.cinematic === "dok-berita" && (typeof pr.media !== "string" || typeof pr.judul !== "string" || typeof pr.tanggal !== "string"))
        errors.push(`adegan "${s.id}": dok-berita wajib params.media, params.tanggal, dan params.judul (judul ASLI artikel dari ## Sumber)`);
      if (s.cinematic === "dok-peta" && !existsSync(join(PUBLIC, "geo", "negara-50m.json")))
        errors.push(`adegan "${s.id}": dok-peta butuh data peta (paket Geografi 3D Maps / npm run ainemo -- geo-data) — ganti dengan templat lain bila tidak tersedia`);
    }
    const foto = p.scenes.filter((s) => typeof (s.params as Record<string, unknown> | undefined)?.foto === "string").length;
    if (p.scenes.length >= 6 && foto < 2) warnings.push(`baru ${foto} adegan memakai foto/klip nyata — gaya dokumenter butuh bukti visual nyata (isi folder aset proyek)`);
  }

  // lapisan & isi per adegan
  for (const s of p.scenes) {
    if (s.atmosphere.particles?.type === "snow" || s.atmosphere.particles?.type === "dust") {
      errors.push(`adegan "${s.id}": partikel atmosfer "${s.atmosphere.particles.type}" (efek salju/debu) DILARANG di seluruh studio (keputusan pemilik 2026-12-20).`);
    }
    const all = [...s.background, ...s.midground, ...s.foreground];
    const ids = all.map((o) => o.id).filter(Boolean) as string[];
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    if (dup.length) errors.push(`adegan "${s.id}": id objek ganda: ${[...new Set(dup)].join(", ")}`);
    for (const sh of s.shots) {
      if (sh.targetId && !ids.includes(sh.targetId)) errors.push(`adegan "${s.id}": shot ${sh.type} menunjuk targetId "${sh.targetId}" yang tidak ada`);
      if ((sh.type === "follow" || sh.type === "close-up") && !sh.targetId && !sh.target)
        warnings.push(`adegan "${s.id}": shot ${sh.type} sebaiknya punya targetId`);
    }
    if (!s.cinematic) warnings.push(`adegan "${s.id}": bukan adegan sinematik — gaya standar channel adalah sinematik (lihat references/sinematik.md)`);
    if (s.cinematic) continue;
    if (s.shots.length < 2) warnings.push(`adegan "${s.id}": hanya 1 shot — tambah gerak kamera (push-in/orbit/close-up/crane)`);
    const layerOf: [string, typeof s.background][] = [
      ["bg", s.background],
      ["mg", s.midground],
      ["fg", s.foreground],
    ];
    for (const [layer, objs] of layerOf)
      for (const o of objs) {
        const rec = PROPS[o.type].layer;
        if (rec === "bg" && layer === "fg") warnings.push(`adegan "${s.id}": ${o.type} (objek latar) ada di foreground`);
      }
    if (!all.some((o) => o.type === "character") && p.scenes.indexOf(s) === 0)
      info.push(`adegan pertama tanpa karakter — pertimbangkan karakter untuk hook`);
  }
  if (p.scenes.some((s) => !s.cinematic) && !p.scenes.some((s) => [...s.midground, ...s.foreground].some((o) => o.type === "character")))
    warnings.push("tidak ada karakter sama sekali di video");

  // timing terhadap caption
  const totalSec = opts.voiceDurationSec ? opts.voiceDurationSec + 1.2 : p.durationSec;
  if (opts.voiceDurationSec) {
    const diff = (opts.voiceDurationSec - p.durationSec) / p.durationSec;
    if (Math.abs(diff) > 0.15)
      warnings.push(`durasi voice ${opts.voiceDurationSec.toFixed(1)} dtk menyimpang ${(diff * 100).toFixed(0)}% dari target ${p.durationSec} dtk`);
  }
  const caps = opts.captions ?? [];
  if (caps.length === 0) {
    if (p.scenes.slice(1).some((s) => s.start === undefined)) info.push("belum ada caption — cue adegan belum bisa dicek (dibagi rata sementara)");
  }
  const res = resolveProject(p, caps, totalSec, VIDEO.fps);
  if (caps.length) errors.push(...res.problems);
  // PEMERIKSA WAJIB studio Geografi (v7 Hibrida Kustom per Topik, 2026-12-21): andalan Buku Visual + adegan kustom pribadi/<slug>.tsx, anti-ulang dimensi, negara disebut, globe, deteksi garis rute, & Kamus Visual Realita 3D
  if (studioDariKategori(p.category) === "geografi-3d") {
    const g = periksaGeo({ project: p, scenes: res.scenes, captions: caps, negara: bacaGeo<Negara>("negara-50m"), kota: bacaGeo<KotaRingkas>("kota"), pribadiKeys, tanpaTemplat: wajibRakitBaru(p.slug), kodeBerbendera: /<(BenderaBolaUcap|BenderaBidangUcap|NegaraBendera|BenderaBola)\b/.test(existsSync(join(ENGINE, "src", "cinematic", "pribadi", `${p.slug}.tsx`)) ? readFileSync(join(ENGINE, "src", "cinematic", "pribadi", `${p.slug}.tsx`), "utf8") : "") });
    errors.push(...g.errors);
    // Gerhana (Gelombang 0A, 2026-12-22): data jalur wajib sudah dihitung — tanpa ini render baru gagal di tengah jalan
    for (const s of p.scenes) {
      if (s.cinematic !== "gerhana-jalur" && s.cinematic !== "gerhana-peta") continue;
      const tgl = String((s.params as Record<string, unknown>)?.gerhana ?? "");
      if (!tgl) continue; // params wajib sudah ditolak pemeriksa andalan
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) errors.push(`adegan "${s.id}": params.gerhana "${tgl}" harus berformat YYYY-MM-DD`);
      else if (!existsSync(join(PUBLIC, "antariksa", "gerhana", `${tgl}.json`))) errors.push(`adegan "${s.id}": data gerhana ${tgl} belum dihitung — jalankan: npm run ainemo -- gerhana-data ${tgl}`);
    }
    warnings.push(...g.warnings);
    info.push(...g.info);
    // Kamus Visual Realita 3D (pemilik 2026-12-21): periksa kecocokan kata narasi → wujud 3D nyata & cegah simbol pipa kuning abstrak pada adegan pegunungan nongol/muncul
    const pribadiFile = join(ENGINE, "src", "cinematic", "pribadi", `${p.slug}.tsx`);
    const pribadiSrc = existsSync(pribadiFile) ? readFileSync(pribadiFile, "utf8") : "";
    // SIDIK ADEGAN (pemilik 2026-12-22): adegan baru tidak boleh menyalin contoh maupun video lama
    if (pribadiSrc && wajibRakitBaru(p.slug)) {
      const k = cekKodeAdegan(p.slug, pribadiSrc);
      errors.push(...k.errors);
      info.push(...k.info);
    }
    // BUKU GERAK KAMERA (pemilik 2026-12-22): tiap adegan memilih gerakan; tidak berulang di dalam maupun antar video
    if (wajibRakitBaru(p.slug)) {
      const neg = bacaGeo<Negara>("negara-50m") ?? [];
      errors.push(...periksaKamera(p.scenes.map((s) => ({ id: s.id, kamera: (s.params as Record<string, unknown>)?.kamera, adaNegara: a3DiParams(neg, (s.params ?? {}) as Record<string, unknown>).size > 0 })), kameraLama(p.slug)));
      if (pribadiSrc && !/useGerakKamera|buatGerakKamera/.test(pribadiSrc)) errors.push(`pribadi/${p.slug}.tsx: kamera belum memakai useGerakKamera(params.kamera, …) dari geografi/panggung/gerak-kamera.ts`);
    }
    for (const s of p.scenes) for (const m of [(s.params as Record<string, unknown>)?.medan].flat()) if (m !== undefined && !lokasiAsli(m)) errors.push(`adegan "${s.id}": params.medan ${JSON.stringify(m)} tidak sah — isi { "lat": -8.11, "lon": 112.92, "lebarKm": 40 }`);
    if (pribadiSrc.includes("useMedanAsli") && !p.scenes.some((s) => (s.params as Record<string, unknown>)?.medan)) errors.push(`pribadi/${p.slug}.tsx memakai useMedanAsli tetapi tidak ada adegan dengan params.medan — data ketinggiannya tidak akan terunduh`);
    let hitKamus = 0;
    for (const rs of res.scenes) {
      const capTeks = caps
        .filter((w) => w.endMs / 1000 > rs.startSec + 0.05 && w.startMs / 1000 < rs.endSec - 0.05)
        .map((w) => w.text)
        .join(" ");
      const narasiAdegan = `${capTeks} ${rs.spec.say ?? ""}`.trim();
      const cocok = cocokkanKamusVisual(narasiAdegan);
      if (!cocok.length) continue;
      hitKamus += cocok.length;
      if (pribadiSrc && rs.spec.cinematic && cocok.some((k) => k.id === "pegunungan-nongol")) {
        const keyEsc = rs.spec.cinematic.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const mMap = new RegExp(`["']${keyEsc}["']\\s*:\\s*([A-Za-z0-9_]+)`).exec(pribadiSrc);
        if (mMap) {
          const sym = mMap[1];
          const idxDef = pribadiSrc.indexOf(`const ${sym}`);
          if (idxDef >= 0) {
            const after = pribadiSrc.slice(idxDef + 10);
            const nextDef = after.search(/\n(?:const|export const)\s+[A-Z][A-Za-z0-9_]*\s*(?::|=)/);
            const body = nextDef >= 0 ? pribadiSrc.slice(idxDef, idxDef + 10 + nextDef) : pribadiSrc.slice(idxDef);
            if (/TubeGeometry/.test(body) && !/(PegununganBawahLaut3D|ridge2|PlaneGeometry)/.test(body)) {
              errors.push(
                `adegan "${rs.spec.id}" (${rs.spec.cinematic}): narasi membahas pegunungan yang muncul/nongol — DILARANG diwakili pipa/garis TubeGeometry abstrak! Gunakan deretan pegunungan 3D nyata (<PegununganBawahLaut3D> atau medan PlaneGeometry + ridge2) sesuai Kamus Visual Realita 3D.`,
              );
            }
          }
        }
      }
    }
    if (hitKamus > 0) info.push(`kamus visual realita 3D: ${hitKamus} kecocokan kata→wujud nyata terpantau di ${res.scenes.length} adegan`);
    // GARIS_PUTIH_NEGARA = false (keputusan pemilik 2026-12-21): tolak garis batas putih melayang pada negara 3D berwarna di adegan kustom
    // pemilik 2026-12-22: negara = bendera + garis tepi kuning, utuh & di tengah; berlaku juga untuk adegan kustom
    if (pribadiSrc && /shapesOf\s*\(|extrude\s*\(/.test(pribadiSrc) && /cariNegara\s*\(/.test(pribadiSrc) && !/NegaraBendera|BenderaBola|bahanBendera/.test(pribadiSrc))
      errors.push(`pribadi/${p.slug}.tsx: negara digambar tanpa bendera — pakai <NegaraBendera> (peta datar) atau <BenderaBola> (globe) dari bendera-negara.tsx: bendera mengisi negara + garis tepi kuning + pengawas utuh, tanpa tulisan nama negara`);
    // pemilik 2026-12-22: bangunan, tumbuhan, dan bentang alam di adegan kustom Geografi memakai pustaka realistis, bukan warna polos
    if (pribadiSrc && studioDariKategori(p.category) === "geografi-3d" && (pribadiSrc.match(/[mM]eshStandardMaterial\b[^;>]{0,200}?color/g) ?? []).length >= 3 && !/bahan-nyata|objek-nyata|lempeng-nyata|bendera-negara/.test(pribadiSrc))
      warnings.push(`pribadi/${p.slug}.tsx: banyak benda berwarna polos — pakai bahanNyata/bahanMedan/bahanAir (bahan-nyata.ts) dan objek siap pakai (objek-nyata.tsx) supaya realistis`);
    if (pribadiSrc && /nama="[^"]+"[^>]*\ba3=/.test(pribadiSrc) && !/JagaUtuh|NegaraBendera|BenderaBola/.test(pribadiSrc))
      warnings.push(`pribadi/${p.slug}.tsx: objek utama belum dijaga <JagaUtuh> (wajib utuh & di tengah layar)`);
    if (pribadiSrc && /borderGeo\s*\(/.test(pribadiSrc) && /extrude\s*\(/.test(pribadiSrc)) {
      const mPutih = pribadiSrc.match(
        /<lineBasicMaterial[^>]*color=["'](#(?:fff(?:[0-9a-f]{3})?|f[89a-f][e-f][0-9a-f][c-f][0-9a-f]|e[0-9a-f]f[89a-f]ff|dbf7ff|f0e6ff)|white)["']|LineBasicMaterial\s*\(\s*\{[^}]*color\s*:\s*["'](#(?:fff(?:[0-9a-f]{3})?|f[89a-f][e-f][0-9a-f][c-f][0-9a-f]|e[0-9a-f]f[89a-f]ff|dbf7ff|f0e6ff)|white)["']/i,
      );
      if (mPutih) {
        errors.push(
          `pribadi/${p.slug}.tsx: terdeteksi garis putih pada poligon negara 3D (${mPutih[0].slice(0, 72)}…) — melanggar GARIS_PUTIH_NEGARA = false! Hapus semua <lineSegments> outline putih pada negara 3D yang diwarnai dan gunakan bahanNegara3D(warnaHex) dari "./geo.tsx".`,
        );
      }
    }
  }
  // aturan layar penuh: setiap adegan memakai set lingkungan (otomatis bila tidak ditulis)
  const setCount = new Map<string, number>();
  for (const s of res.scenes) setCount.set(s.set, (setCount.get(s.set) ?? 0) + 1);
  info.push(`set lingkungan: ${[...setCount].map(([k, v]) => `${k}×${v}`).join(", ")} (${res.scenes.reduce((a, s) => a + s.dressing.background.length + s.dressing.midground.length + s.dressing.foreground.length, 0)} objek latar otomatis)`);
  for (const s of res.scenes) {
    const d = s.durationInFrames / VIDEO.fps;
    if (d < 2.5) warnings.push(`adegan "${s.spec.id}" hanya ${d.toFixed(1)} dtk (terlalu cepat)`);
    if (d > 14) warnings.push(`adegan "${s.spec.id}" ${d.toFixed(1)} dtk — pecah jadi 2 adegan agar tetap dinamis`);
  }

  // naskah
  if (opts.scriptMd) {
    const n = countWords(opts.scriptMd);
    const target = VIDEO.words[p.durationSec];
    if (n === 0) errors.push('script.md tidak punya bagian "## Narasi"');
    else if (Math.abs(n - target) / target > 0.15) warnings.push(`naskah ${n} kata; target ±${target} kata untuk ${p.durationSec} dtk`);
    else info.push(`naskah ${n} kata (target ±${target})`);
  }

  const styles = [...new Set(p.scenes.map((s) => resolveStyle(p, s, undefined)))];
  info.push(
    `kategori ${p.category} → gaya default ${CATEGORIES[p.category].style}, mood ${p.mood ?? CATEGORIES[p.category].mood}; gaya terpakai: ${styles.join(", ")}`,
  );
  info.push(`${p.scenes.length} adegan, total ${totalSec.toFixed(1)} dtk`);
  // mode rakit manekin-aksi (Pabrik Adegan tahap 1, 2026-12-19): gerak dasar, benda, urutan pegang
  for (const s of p.scenes.filter((x) => x.cinematic === "manekin-aksi" && Array.isArray((x.params as Record<string, unknown> | undefined)?.langkah))) {
    const pr = s.params as Record<string, unknown>;
    const benda = Array.isArray(pr.benda) ? (pr.benda as { id?: string; jenis?: string; pos?: unknown }[]) : [];
    const JENIS = ["piring", "sendok", "gelas", "botol", "bola", "panel", "wadah", "microwave", "foto"];
    for (const b of benda) {
      if (!b.id || !JENIS.includes(String(b.jenis))) errors.push(`adegan "${s.id}": benda butuh id & jenis salah satu: ${JENIS.join(", ")}`);
      if (!Array.isArray(b.pos) || b.pos.length !== 3) errors.push(`adegan "${s.id}": benda "${b.id}" butuh pos [x, y, z]`);
      if (b.jenis === "foto") {
        const src = String((b as { src?: unknown }).src ?? "");
        if (!src.startsWith("aset/")) errors.push(`adegan "${s.id}": benda foto "${b.id}" butuh src "aset/<file>" (buat dengan: npm run ainemo -- cari-foto <slug> "<benda>")`);
        else if (opts.dirAset && !existsSync(join(opts.dirAset, src.slice(5)))) errors.push(`adegan "${s.id}": foto ${src} belum ada di aset/.pakai — jalankan: npm run ainemo -- cari-foto <slug> "<benda>"`);
      }
    }
    const ids = new Set(benda.map((b) => b.id));
    const dipegang = { l: null as string | null, r: null as string | null };
    for (const l of [...(pr.langkah as Record<string, unknown>[])].sort((a, b) => Number(a.mulai) - Number(b.mulai))) {
      const g = String(l.gerak);
      if (![...GERAK_TANGAN, ...GERAK_KEPALA].includes(g as never)) {
        errors.push(`adegan "${s.id}": gerak "${g}" tidak dikenal (gerak dasar: ${[...GERAK_TANGAN, ...GERAK_KEPALA].join(", ")})`);
        continue;
      }
      if (typeof l.mulai !== "number") errors.push(`adegan "${s.id}": langkah "${g}" butuh "mulai" (detik)`);
      for (const k of ["benda", "ke"] as const) if (l[k] !== undefined && !ids.has(String(l[k]))) errors.push(`adegan "${s.id}": langkah "${g}" menyebut benda "${String(l[k])}" yang tidak ada di params.benda`);
      const tg = l.tangan === "l" ? "l" : "r";
      if (g === "ambil") dipegang[tg] = String(l.benda ?? "");
      if (g === "letakkan" || g === "lepas" || g === "lempar") {
        if ((BUTUH_BENDA as string[]).includes(g) && !dipegang[tg]) errors.push(`adegan "${s.id}": "${g}" butuh benda di tangan ${tg === "l" ? "kiri" : "kanan"} (ambil dulu)`);
        dipegang[tg] = null;
      } else if ((BUTUH_BENDA as string[]).includes(g) && !dipegang[tg]) errors.push(`adegan "${s.id}": "${g}" butuh benda di tangan ${tg === "l" ? "kiri" : "kanan"} (ambil dulu)`);
    }
    // KUNCI PULANG (pemilik 2026-12-19): setelah aksi selesai tangan wajib sudah kembali ke istirahat sebelum adegan berakhir
    const rs = res.scenes.find((x) => x.spec.id === s.id);
    if (rs && benda.every((b) => Array.isArray(b.pos))) {
      const h = lengkapiPulang({
        langkah: (pr.langkah as { gerak: never; mulai: number }[]).filter((l) => typeof l.mulai === "number"),
        benda: benda.map((b) => ({ id: String(b.id), pos: b.pos as [number, number, number] })),
      });
      const d = rs.durationInFrames / VIDEO.fps;
      if (h.selesaiDtk > d + 0.05)
        errors.push(`adegan "${s.id}": tangan baru kembali ke istirahat di ${h.selesaiDtk.toFixed(1)} dtk, adegan hanya ${d.toFixed(1)} dtk — majukan/persingkat langkah (aturan kunci pulang)`);
      if (h.ditambah.length) info.push(`adegan "${s.id}": kunci pulang menambah ${h.ditambah.map((l) => `${l.gerak}@${l.mulai.toFixed(1)}`).join(", ")}`);
    }
  }
  return { errors, warnings, info, project: p };
};

export const validateFiles = (paths: { scene: string; captions: string; script: string }, voiceDurationSec: number | null) => {
  if (!existsSync(paths.scene)) return { errors: [`tidak ada ${paths.scene}`], warnings: [], info: [], project: null } as Report;
  return validateProject({
    sceneJson: readFileSync(paths.scene, "utf8"),
    captions: existsSync(paths.captions) ? (JSON.parse(readFileSync(paths.captions, "utf8")) as CaptionWord[]) : null,
    voiceDurationSec,
    scriptMd: existsSync(paths.script) ? readFileSync(paths.script, "utf8") : null,
    dirAset: join(paths.scene, "..", "aset", ".pakai"),
  });
};
