/**
 * CLI pabrik video ainemo. Jalankan dari folder engine:
 *   npm run ainemo -- <perintah> [slug] [opsi]
 * Perintah: new, naskah, status, catalog, sfx, music, transcribe, validate, prepare, still, demo, studio, render, clean
 */
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import { ANIMS, CATEGORIES, CATEGORY_NAMES, LOOK_PRESETS, MOODS, PARTICLES, POSES, PROPS, SETS, SFX, SHOTS, STYLES, VIDEO, type Mood } from "../src/scene/catalog.ts";
import { tailSec, type CaptionWord, type Manifest, type ProjectSpec } from "../src/scene/schema.ts";
import { resolveProject } from "../src/scene/timing.ts";
import { buildTexts, paketSchema, readCredits, readSources, writePaket } from "./lib/paket.ts";
import { downloadAsset, downloadSketchfab, searchAssets, searchSketchfab } from "./lib/assets.ts";
import { analyzeCoverage, coverageProblem, batasKosong, isTemplatAngkasa, MAX_BLANK_CELLS } from "./lib/coverage.ts";
import { alignToScript, dedupeOverlaps, narrationText, readJson, readNarration, transcribeVoice } from "./lib/captions.ts";
import { generateMusic } from "./lib/music.ts";
import { catatRiwayatHook, checkGaya, GAYA_LABEL, POLA_HOOK } from "./lib/gaya-bahasa.ts";
import { BRAND, ENGINE, OUTPUT, PROJECTS, PUBLIC, ROOT, findStrayVoice, findUserMusic, proj } from "./lib/paths.ts";
import { requireLicense, requireStudio } from "./lib/license.ts";
import { narasiDariCaption, pindahProyekSuara, tulisNarasi } from "./lib/pindah-suara.ts";
import { bersihkanAdeganPribadi } from "./lib/pribadi-clean.ts";
import { MAKS_PUTARAN, alasanSingkat, bacaHasil, batasTercapai, sidikAdegan, sidikKodeBersama, simpanHasil, tambahPutaran, type HasilAdegan } from "./lib/storyboard-hemat.ts";
import { BUNDLE_DIR, makeBundle, renderStills, renderTigaan, renderVideo } from "./lib/render.ts";
import { cekMesin } from "./lib/cek-mesin.ts";
import { jagaFrame } from "./lib/jaga-frame.ts";
import { periksaKedip, kedipDariGambar, type Kedip } from "./lib/jaga-kedip.ts";
import { MAKS_PERBAIKAN_KEDIP, bacaKandidat, bacaRilis, hitungPercobaanBerikutnya, kandidatMp4, simpanKandidat, sudahTerbit, terbitkanKandidat } from "./lib/rilis-video.ts";
import { campurMusik, ukurKeras } from "./lib/keras.ts";
import { hitungBunyiGeo, hitungSfxAksi } from "./lib/sfx-aksi.ts";
import { catatWaktu, menit, perkiraanWaktu, saranRender } from "./lib/waktu.ts";
import { bacaKamera, tandaKamera } from "../src/geografi/aturan/gerak-kamera.ts";
import { cekGambarAdegan, cekNaskahMirip, sidikGambar, sidikKode, sidikNaskah, simpanSidik, wajibRakitBaru } from "../src/geografi/alat/sidik-adegan.ts";
import { catatSidik, pilihGaram } from "../src/geografi/alat/sidik-visual.ts";
import { ensureBendera, ensureBumi, ensureDem, ensureDemKotak, ensureGeoData, ensureSat, GEO_TEMPLATES } from "../src/geografi/alat/geo-data.ts";
import { defaultConcurrency, glMode } from "./lib/mesin.ts";
import { generateSfx } from "./lib/sfx.ts";
import { validateFiles } from "./lib/validate.ts";
import { DETIK_GALERI, TITIK_GALERI, bacaGaleri, daftarGaleri, fileKini, galeriBaru, gerbangGaleri, nilaiItem, setujuiGaleri, sidikMesin, simpanGaleri, tulisSceneData, videoKini } from "./lib/galeri.ts";
import { bacaSetuju, bacaStoryboard, cocokStoryboard, dariPemilik, hashStoryboard, simpanSetuju, simpanStoryboard } from "./lib/pemilik.ts";
import { ensureFontsLokal } from "./lib/fonts-lokal.ts";
import { kunciProsesRender } from "./lib/net.ts";
import { aktifkanRenderAman, bacaRenderAman, cariAdeganDariKedip, jalankanPreflight, jendelaGantiSubtitle } from "./lib/penyembuh.ts";
import { studioDariKategori, studioDariNaskah } from "../src/scene/studios.ts";
import { FORMAT_IDS, FORMATS, formatDariNaskah, isFormat, moodFormat } from "../src/scene/format.ts";
import { ANATOMI_TEMPLATES, ensureAnatomi } from "./lib/anatomi-data.ts";
import { ambilArtikel, ambilCommons, ambilPexels, detik, dirAset, indeksAset, indeksFootage, jalankanBelanja, periksaWajah, potongKlip, salinAsetPakai, siapkanFoto } from "./lib/aset.ts";
import { saveSecret } from "./lib/assets.ts";
import { bacaPilihanTransisi, bacaPustaka, pilihLagu } from "./lib/pustaka.ts";
import { aturPilihanTransisi } from "../src/scene/sutradara-transisi.ts";
const pilihLaguId = (id: string) => bacaPustaka().lagu.find((l) => l.id === id && l.terpasang) ?? null;
import { periksaHukum } from "./lib/penjaga-hukum.ts";
import { hapusSampah, pindaiSampah, UMUR_JAM } from "./lib/bersih.ts";
/** studio proyek (untuk pencatat waktu) */
const studioSlug = (slug: string) => studioDariNaskah(existsSync(proj(slug).script) ? readFileSync(proj(slug).script, "utf8") : null);
// pilihan 👍/👎 transisi pemilik (Pratinjau transisi, 2026-12-19) — dipakai validator, jendela kedip, & manifest
aturPilihanTransisi(bacaPilihanTransisi());

const [, , cmd, ...rest] = process.argv;
const flags: Record<string, string | true> = {};
const pos: string[] = [];
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a.startsWith("--")) {
    const [k, v] = a.slice(2).split("=");
    if (v !== undefined) flags[k] = v;
    else if (rest[i + 1] && !rest[i + 1].startsWith("--")) flags[k] = rest[++i];
    else flags[k] = true;
  } else pos.push(a);
}
/**
 * Log aktivitas proyek (projects/<slug>/build/activity.log): setiap baris output perintah ber-slug juga
 * ditulis ke sini, sehingga UI localhost bisa menampilkan proses yang dijalankan dari terminal maupun dari UI.
 */
const activityFile = (() => {
  const slug = pos[0];
  if (!slug || !/^[a-z0-9-]+$/.test(slug) || ["new", "catalog", "sfx", "music-test", "demo", "asset", "asset-search", "cek-mesin", "geo-data", "gerhana-data", "uji-transisi", "pratinjau-transisi", "bersih"].includes(cmd ?? "")) return null;
  return join(proj(slug).build, "activity.log");
})();
const activity = (line: string) => {
  if (!activityFile) return;
  try {
    if (!existsSync(proj(pos[0]).dir) && cmd !== "new") return;
    mkdirSync(join(activityFile, ".."), { recursive: true });
    appendFileSync(activityFile, `${line}\n`, "utf8");
  } catch {
    /* log aktivitas tidak boleh menggagalkan perintah */
  }
};
const stamp = () => new Date().toLocaleTimeString("id-ID", { hour12: false });
activity(`\n▶ [${stamp()}] ${cmd ?? ""} ${rest.join(" ")}`.trimEnd());
const log = (s: string) => {
  console.log(s);
  activity(s);
};
/** baris status akhir render yang jelas (pemilik 2026-12-19): ✅ VIDEO JADI / ⚠ VIDEO JADI, PERIKSA / ❌ RENDER DIBATALKAN */
const GARIS = "═".repeat(60);
const statusAkhir = (judul: string, baris: string[]) => {
  for (const s of ["", GARIS, `  ${judul}`, ...baris.map((b) => `  ${b}`), GARIS]) {
    console.log(s);
    activity(s);
  }
};
const die = (s: string): never => {
  console.error(`✖ ${s}`);
  activity(`✖ ${s}`);
  if (cmd === "render") statusAkhir("❌ RENDER DIBATALKAN — video TIDAK dibuat", [`Sebab: ${s.split("\n")[0]}`, "Perbaiki sebabnya, lalu jalankan render lagi."]);
  activity(`■ [${stamp()}] gagal`);
  process.exit(1);
};
const need = (s: string | undefined, what: string) => s ?? die(`butuh ${what}`);

const ffprobeDuration = (file: string): number => {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
  if (r.status === 0 && r.stdout.trim()) return parseFloat(r.stdout.trim());
  const r2 = spawnSync("npx", ["remotion", "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], {
    encoding: "utf8",
    cwd: ENGINE,
    shell: true,
  });
  const d = parseFloat(r2.stdout.trim());
  if (!Number.isFinite(d)) die(`tidak bisa membaca durasi ${file}`);
  return d;
};

const ensureEngineAssets = () => {
  mkdirSync(join(PUBLIC, "brand"), { recursive: true });
  // brand/logo.png diutamakan; bila tidak ada dan folder brand hanya berisi satu gambar, gambar itu dipakai
  const imgs = existsSync(BRAND) ? readdirSync(BRAND).filter((f) => /\.(png|webp)$/i.test(f)) : [];
  const pick =
    imgs.find((f) => f.toLowerCase() === "logo.png") ??
    (imgs.length === 1
      ? imgs[0]
      : die(
          imgs.length
            ? `beberapa logo di ${BRAND} (${imgs.join(", ")}) — beri nama logo.png pada yang dipakai`
            : `logo tidak ada: ${join(BRAND, "logo.png")}`,
        ));
  if (pick.toLowerCase() !== "logo.png") log(`• logo: ${pick}`);
  copyFileSync(join(BRAND, pick), join(PUBLIC, "brand", "logo.png"));
  const sfxDir = join(PUBLIC, "sfx");
  if (!SFX.every((n) => existsSync(join(sfxDir, `${n}.wav`)))) {
    log("• membuat SFX…");
    generateSfx(sfxDir);
  }
};

const loadProject = (slug: string): ProjectSpec => {
  const p = proj(slug);
  if (!existsSync(p.scene)) die(`belum ada ${p.scene}`);
  const r = validateFiles(p, null);
  if (!r.project) die(`scene.json tidak valid:\n${r.errors.join("\n")}`);
  return r.project as ProjectSpec;
};

/** mood musik: scene.json → format cerita (mitos/what-if punya mood sendiri, 2026-12-17) → kategori */
const moodOf = (pr: ProjectSpec, slug?: string): Mood => {
  if (pr.mood) return pr.mood;
  const sp = slug ? proj(slug).script : null;
  const fm = sp && existsSync(sp) ? moodFormat(formatDariNaskah(readFileSync(sp, "utf8"))) : null;
  return (fm as Mood | null) ?? CATEGORIES[pr.category].mood;
};

/** Musik: milik pengguna bila ada, jika tidak dibuat (ulang bila mood/durasi berubah). */
/**
 * Musik latar: (1) file musik milik pengguna di audio/, (2) lagu PUSTAKA sesuai mood (CC0, pemilik 2026-12-18; lagu yang
 * baru dipakai video sebelumnya dihindari, favorit didahulukan, mood bisa dikoreksi di tab Pustaka), (3) generator kode.
 * Tulis `- Musik: generator` di kepala script.md untuk memaksa generator.
 */
/** tema musik studio Geografi: dari kategori + isi judul/naskah (kelompok lagu di public/pustaka/musik-pilihan.json) */
const temaMusik = (slug: string, pr: ProjectSpec): string | null => {
  if (studioDariKategori(pr.category) !== "geografi-3d") return null;
  const p = proj(slug);
  const teks = `${pr.title} ${existsSync(p.captions) ? readJson<CaptionWord[]>(p.captions).map((c) => c.text).join("") : ""}`.toLowerCase();
  const n = (re: RegExp) => (teks.match(re) ?? []).length;
  if (/antariksa/i.test(pr.category)) return "angkasa";
  if (/sejarah/i.test(pr.category)) return "sejarah";
  if (n(/\b(gempa|tsunami|letusan|meletus|megathrust|bencana|tewas|korban|perang|mematikan|berbahaya|kiamat|punah)\b/g) >= 2) return "tegang";
  if (/data/i.test(pr.category)) return "data";
  if (/rute|negara/i.test(pr.category)) return "petualangan";
  return "alam";
};
const ensureMusic = (slug: string, pr: ProjectSpec, seconds: number, accents: number[] = []) => {
  const p = proj(slug);
  const user = findUserMusic(p.audioDir);
  if (user) return { file: user, user: true };
  const metaPath = join(p.build, "music.json");
  const mood = moodOf(pr, slug);
  const paksaGenerator = existsSync(p.script) && /^-\s*Musik:\s*generator/im.test(readFileSync(p.script, "utf8"));
  const riwayatF = join(ROOT, "aset-saya", "riwayat-musik.json");
  const riwayat = existsSync(riwayatF) ? readJson<{ slug: string; id: string }[]>(riwayatF) : [];
  const have = existsSync(metaPath) ? readJson<{ mood: string; seconds: number; lagu?: string; tema?: string | null }>(metaPath) : null;
  const tema = temaMusik(slug, pr);
  const lagu = paksaGenerator ? null : (have?.lagu && have.mood === mood && (have.tema ?? null) === tema ? pilihLaguId(have.lagu) : null) ?? pilihLagu(mood, slug, seconds, riwayat.filter((r) => r.slug !== slug).slice(-12).map((r) => r.id), tema);
  if (lagu) {
    const mulai = Math.min(25, ukurKeras(join(ENGINE, "public", lagu.file)).mulai); // intro sepi dilewati: musik terdengar sejak detik 0
    const want = { mood, tema, mulai, seconds: Math.ceil(seconds), lagu: lagu.id, judul: lagu.judul, sumber: lagu.sumber, lisensi: lagu.lisensi };
    if (!existsSync(p.music) || JSON.stringify(have) !== JSON.stringify(want)) {
      mkdirSync(p.build, { recursive: true });
      log(`• musik pustaka "${lagu.judul}" (${lagu.sumber}, ${lagu.lisensi}) ${tema ? `tema "${tema}"` : `mood "${mood}"`} ${want.seconds} dtk…`);
      const s = want.seconds;
      const r = spawnSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", "-stream_loop", "-1", "-ss", String(mulai), "-i", join(ENGINE, "public", lagu.file), "-t", String(s), "-af", `afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, s - 3)}:d=3,loudnorm=I=-18.5:TP=-2:LRA=11`, "-ar", "48000", "-ac", "2", p.music], { encoding: "utf8" });
      if (r.status !== 0) die(`gagal menyiapkan musik pustaka: ${r.stderr}`);
      writeFileSync(metaPath, JSON.stringify(want));
      mkdirSync(join(ROOT, "aset-saya"), { recursive: true });
      writeFileSync(riwayatF, JSON.stringify([...riwayat.filter((x) => x.slug !== slug), { slug, id: lagu.id }].slice(-60), null, 1));
    }
    return { file: p.music, user: false };
  }
  const want = { mood, seconds: Math.ceil(seconds), seed: slug, accents: accents.map((a) => Math.round(a * 100) / 100) };
  if (!existsSync(p.music) || JSON.stringify(have) !== JSON.stringify(want)) {
    mkdirSync(p.build, { recursive: true });
    log(`• membuat musik mood "${mood}" ${want.seconds} dtk…`);
    const info = generateMusic(mood, want.seconds, slug, p.music, want.accents);
    writeFileSync(metaPath, JSON.stringify(want));
    log(`  ${info.bpm} bpm, ${info.bars} bar → ${p.music}`);
  }
  return { file: p.music, user: false };
};

const prepare = (slug: string, opts: { requireVoice: boolean }) => {
  ensureEngineAssets();
  const p = proj(slug);
  const pr = loadProject(slug);
  const hasVoiceFile = existsSync(p.voice);
  if (opts.requireVoice && !hasVoiceFile) die(`voice-over wajib ada sebelum render: ${p.voice}`);
  const hasCaps = existsSync(p.captions);
  if (hasVoiceFile && !hasCaps) {
    if (opts.requireVoice) die(`caption belum ada — jalankan: npm run ainemo -- transcribe ${slug}`);
    log("! voice ada tapi caption belum — preview tanpa narasi (jalankan transcribe)");
  }
  const withVoice = hasVoiceFile && hasCaps;
  const voiceDur = withVoice ? ffprobeDuration(p.voice) : null;
  // ketukan musik jatuh di setiap pergantian adegan (timing nyata dari caption)
  const accents = withVoice ? resolveProject(pr, readJson<CaptionWord[]>(p.captions), voiceDur! + tailSec(pr), VIDEO.fps).scenes.slice(1).map((sc) => sc.startSec) : [];
  const music = ensureMusic(slug, pr, (voiceDur ?? pr.durationSec) + 3, accents);

  rmSync(p.publicDir, { recursive: true, force: true });
  mkdirSync(p.publicDir, { recursive: true });
  copyFileSync(p.scene, join(p.publicDir, "scene.json"));
  if (withVoice) {
    copyFileSync(p.voice, join(p.publicDir, "voice.mp3"));
    copyFileSync(p.captions, join(p.publicDir, "captions.json"));
  }
  const musicName = `music${extname(music.file).toLowerCase()}`;
  copyFileSync(music.file, join(p.publicDir, musicName));
  // campuran & bunyi (2026-12-22): semua volume diukur terhadap kerasnya rekaman suara
  const caps = withVoice ? readJson<CaptionWord[]>(p.captions) : [];
  const resB = resolveProject(pr, caps, withVoice ? voiceDur! + tailSec(pr) : pr.durationSec, VIDEO.fps);
  const kSuara = withVoice ? ukurKeras(p.voice) : null;
  const bawaan = Math.abs(pr.audio.musicVolume - 0.42) < 0.001 && Math.abs(pr.audio.duckTo - 0.12) < 0.001; // angka lain = sengaja diatur pemilik
  const cm = kSuara && bawaan ? campurMusik(kSuara, ukurKeras(music.file)) : null;
  const geo = studioDariKategori(pr.category) === "geografi-3d" ? hitungBunyiGeo(slug, resB, caps, VIDEO.fps, kSuara, log) : null;
  const manifest: Manifest = {
    slug,
    campuran: cm ? { musikBicara: Math.round(cm.bicara * 1000) / 1000, musikPenuh: Math.round(cm.penuh * 1000) / 1000, utama: 0.89 } : null,
    suasana: geo?.suasana,
    tanpaTransit: !!geo,
    hasVoice: withVoice,
    voiceFile: withVoice ? "voice.mp3" : null,
    voiceDurationSec: voiceDur,
    musicFile: musicName,
    musicIsUser: music.user,
    preparedAt: new Date().toISOString(),
    // studio Geografi: komposisi/kamera/transisi berbeda dari video sebelumnya (docs/riwayat-visual-geo.json)
    visualSalt: pilihGaram(pr, slug, log),
    transisi: bacaPilihanTransisi(),
    // SFX mengikuti isi naskah (pemilik 2026-12-19): bunyi aksi tokoh & benda di detik sentuhannya
    sfxAksi: geo?.aksi ?? hitungSfxAksi(pr, resB, VIDEO.fps, kSuara),
    // Self-Healing Lapis 2 (2026-12-20): adegan yang otomatis masuk Mode Render Aman bila sempat memicu kedip
    renderAman: bacaRenderAman(slug),
  };
  writeFileSync(join(p.publicDir, "manifest.json"), JSON.stringify(manifest, null, 2));
  if (geo) {
    log(`• suasana: ${geo.suasana.map((x) => `${x.id.slice(2)} ${(x.from / VIDEO.fps).toFixed(0)}–${((x.from + x.durasi) / VIDEO.fps).toFixed(0)} dtk`).join(" · ")}`);
    for (const x of geo.aksi) log(`  ♪ ${(x.frame / VIDEO.fps).toFixed(1).padStart(5)} dtk  ${x.id}  ← ${x.asal}`);
  } else if (manifest.sfxAksi?.length) log(`• SFX aksi: ${manifest.sfxAksi.length} bunyi (${[...new Set(manifest.sfxAksi.map((x) => x.id))].join(", ")})`);
  const nAset = salinAsetPakai(slug, p.publicDir); // studio 3D Explainer Documentary: klip & foto pilihan
  if (nAset) log(`• aset nyata: ${nAset} file → public/projects/${slug}/aset/`);
  log(`✔ prepare ${slug}: suara ${withVoice ? `${voiceDur!.toFixed(1)} dtk` : "—"}, musik ${music.user ? "milik pengguna" : existsSync(join(p.build, "music.json")) && readJson<{ judul?: string }>(join(p.build, "music.json")).judul ? `pustaka "${readJson<{ judul?: string }>(join(p.build, "music.json")).judul}"` : "generator"}${cm && kSuara ? ` · campuran otomatis: musik ${(20 * Math.log10(cm.bicara / 0.12)).toFixed(0)} dB lebih keras dari setelan lama` : ""}`);
  return { pr, manifest };
};


/** frame contoh per adegan (≈60% panjang adegan, setelah ikon muncul) untuk preview & cek layar penuh */
const sceneFrames = (slug: string, style: string, at: number[] = [0.6]) => {
  const p = proj(slug);
  const pr = loadProject(slug);
  const caps = existsSync(p.captions) ? readJson<CaptionWord[]>(p.captions) : [];
  const total = existsSync(p.voice) ? ffprobeDuration(p.voice) + tailSec(pr) : pr.durationSec;
  const res = resolveProject(pr, caps, total, VIDEO.fps, style === "auto" ? undefined : style);
  return res.scenes.flatMap((sc) => at.map((u) => ({ frame: sc.from + Math.round(sc.durationInFrames * u), id: sc.spec.id, set: sc.spec.cinematic ? "-" : sc.set, style: sc.spec.cinematic ? `sinematik ${sc.spec.cinematic}` : sc.style })));
};

/** rentang frame transisi adegan (dikecualikan pemeriksa kedip: transisi memang berubah cepat) */
const jendelaTransisi = (slug: string, style: string): [number, number][] => {
  const p = proj(slug);
  const pr = loadProject(slug);
  const caps = existsSync(p.captions) ? readJson<CaptionWord[]>(p.captions) : [];
  const total = existsSync(p.voice) ? ffprobeDuration(p.voice) + tailSec(pr) : pr.durationSec;
  const res = resolveProject(pr, caps, total, VIDEO.fps, style === "auto" ? undefined : style);
  // tiap pergantian adegan: ±0,5 dtk + lama transisi modern; adegan pertama: hentakan zoom + kamera tiba (±0,8 dtk)
  return [[0, 24], ...res.scenes.slice(1).map((sc) => [sc.from - 15, sc.from + (sc.modernIn?.T ?? 0) + 15] as [number, number])];
};
/** rentang adegan yang menampilkan klip video NYATA (area bingkainya tidak diperiksa pemeriksa kedip) */
const zonaFootage = (slug: string, style: string): [number, number][] => {
  const p = proj(slug);
  const pr = loadProject(slug);
  const caps = existsSync(p.captions) ? readJson<CaptionWord[]>(p.captions) : [];
  const total = existsSync(p.voice) ? ffprobeDuration(p.voice) + tailSec(pr) : pr.durationSec;
  const res = resolveProject(pr, caps, total, VIDEO.fps, style === "auto" ? undefined : style);
  return res.scenes.filter((sc) => (sc.spec.params as Record<string, unknown> | undefined)?.video === true).map((sc) => [sc.from - 15, sc.from + sc.durationInFrames + sc.ekor] as [number, number]);
};

/** rentang frame ±1 di setiap awal kata subtitle (meredam false positive kilasan outline pergantian kata di bawah-tengah) */
const zonaGantiSubtitle = (slug: string): [number, number][] => {
  const p = proj(slug);
  if (!existsSync(p.captions)) return [];
  try {
    return jendelaGantiSubtitle(readJson<CaptionWord[]>(p.captions), VIDEO.fps);
  } catch {
    return [];
  }
};

/** program D: cetak & simpan temuan pemeriksa QA; mengembalikan jumlah temuan */
const reportQa = (items: string[], file: string) => {
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), count: items.length, items }, null, 2), "utf8");
  if (!items.length) {
    log("✔ QA: tidak ada manekin tembus, kepala/leher lepas, atau teks bertabrakan");
    return 0;
  }
  for (const it of items.slice(0, 40)) log(`✖ ${it}`);
  if (items.length > 40) log(`  … dan ${items.length - 40} lagi (lihat ${file})`);
  log(`✖ QA: ${items.length} temuan — perbaiki sebelum video final`);
  return items.length;
};

/** frame (± 2, untuk cek kedip) yang termasuk adegan templat Mesin Langit */
const frameAngkasa = (meta: { frame: number; style: string }[] | null) => {
  const set = new Set((meta ?? []).filter((m) => isTemplatAngkasa(m.style)).flatMap((m) => [m.frame, m.frame + 1, m.frame + 2]));
  return (f: number) => set.has(f);
};

const reportCoverage = (files: string[], meta: { frame: number; id: string; set: string; style: string }[] | null, reportPath?: string, isGeo = false) => {
  let bad = 0;
  const entries: { file: string; frame: number | null; id: string | null; style: string | null; set: string | null; ok: boolean; blank: number; problem: string | null }[] = [];
  files.forEach((f, i) => {
    const cv = analyzeCoverage(f, { geo: isGeo });
    const m = meta?.[i];
    const tag = m ? `adegan "${m.id}" (${m.style}, set ${m.set}) f${m.frame}` : basename(f);
    const prob = coverageProblem(cv);
    const batas = batasKosong(m?.style, isGeo);
    const frameNo = m?.frame ?? Number(/f(\d+)\.png$/.exec(f)?.[1] ?? NaN);
    entries.push({ file: basename(f), frame: Number.isFinite(frameNo) ? frameNo : null, id: m?.id ?? null, style: m?.style ?? null, set: m?.set ?? null, ok: cv.blankCells <= batas, blank: cv.blankCells, problem: prob });
    if (cv.blankCells > batas) {
      bad++;
      log(`✖ ${tag}: LATAR KOSONG — ${prob}`);
      log(`    peta (. = kosong): ${cv.map.join(" ")}`);
    } else log(`✔ ${tag}: layar penuh${prob ? ` (${prob}, masih dalam batas)` : ""}`);
  });
  if (reportPath) writeFileSync(reportPath, JSON.stringify({ at: new Date().toISOString(), max: MAX_BLANK_CELLS, entries }, null, 2), "utf8");
  return bad;
};

const printReport = (r: ReturnType<typeof validateFiles>) => {
  for (const s of r.info) log(`ℹ ${s}`);
  for (const s of r.warnings) log(`⚠ ${s}`);
  for (const s of r.errors) log(`✖ ${s}`);
  log(r.errors.length ? `✖ ${r.errors.length} error` : `✔ valid (${r.warnings.length} peringatan)`);
};

const styleFlag = () => {
  const s = (flags.style as string | undefined) ?? "auto";
  if (s !== "auto" && !(STYLES as readonly string[]).includes(s)) die(`--style harus salah satu: auto, ${STYLES.join(", ")}`);
  return s;
};

/** perintah produksi yang butuh lisensi di edisi jual (edisi pribadi: tidak pernah diperiksa) */
const LICENSED = new Set(["new", "paket", "asset-search", "asset", "naskah", "music", "music-test", "transcribe", "pindah-suara", "validate", "prepare", "dengar", "still", "storyboard", "demo", "studio", "render", "render-cek", "terbitkan", "sfx", "aset", "ambil-aset", "klip", "foto", "wajah", "belanja", "cek-hukum"]);

/**
 * GALERI UJI (nomor 4): render still tiap andalan (+ klip bila `video`, atau klip HANYA untuk andalan yang tidak "sama"
 * bila `klipBerubah`) lalu bandingkan dengan acuan pemilik. Dipakai perintah `galeri` dan otomatis oleh gerbang render.
 */
const jalankanGaleri = async (o: { ids?: string[]; video?: boolean; klipBerubah?: boolean; skala: number }) => {
  const daftar = daftarGaleri(o.ids);
  const sj = tulisSceneData(o.ids);
  await ensureGeoData(log);
  await ensureBumi(log);
  await ensureBendera(log);
  await ensureDem(sj, log);
  await ensureSat(sj, log);
  const g = galeriBaru(o.skala);
  log(`• galeri uji: ${daftar.length} andalan, mesin ${g.mesin}, skala ${o.skala}`);
  const serveUrl = await makeBundle(log);
  const fr = TITIK_GALERI.map((u) => Math.round(u * (DETIK_GALERI * VIDEO.fps - 1)));
  for (const x of daftar) {
    const a = x.andalan;
    const tmp = join(tmpdir(), `ainemo-galeri-${a.id}`);
    rmSync(tmp, { recursive: true, force: true });
    const inputProps = { kategori: x.kategori, andalan: a.id, detik: DETIK_GALERI };
    const r = await renderStills({ serveUrl, compId: "GaleriGeo", inputProps, frames: fr, outDir: tmp, prefix: a.id, scale: o.skala, geo: true, angkasa: () => isTemplatAngkasa(a.templat), log: () => {} });
    mkdirSync(join(fileKini(a.id, 0), ".."), { recursive: true });
    [...r.files].sort().forEach((f, i) => copyFileSync(f, fileKini(a.id, i)));
    let it = nilaiItem(g, a.id, x.kategori, a.nama, a.templat, r.qa, false);
    if (o.video || (o.klipBerubah && it.status !== "sama")) {
      await renderVideo({ serveUrl, compId: "GaleriGeo", inputProps, output: videoKini(a.id), concurrency: Number(flags.concurrency ?? defaultConcurrency()), log: () => {} });
      it = nilaiItem(g, a.id, x.kategori, a.nama, a.templat, r.qa, true);
    }
    simpanGaleri(g);
    const tanda = it.status === "sama" ? "✔" : it.status === "baru" ? "•" : "✖";
    log(`${tanda} ${a.id} (${x.kategori} · ${a.templat}): ${it.status}${it.ssim.length ? ` · SSIM ${it.ssim.join(" / ")}` : ""}${it.qa.length ? ` · ${it.qa.join(" · ")}` : ""}${it.status === "masalah" && it.kosong.some((k) => k > 8) ? ` · sel kosong ${it.kosong.join("/")}` : ""}`);
  }
};

/** perintah yang menyentuh public/projects/ atau .bundle/ — dilindungi lockfile global anti-bentrok */
const BUTUH_LOCK = new Set(["still", "storyboard", "render", "render-cek", "galeri", "paket", "uji-bumi", "medan-cek", "uji-transisi", "pratinjau-transisi"]);
/** perintah yang membuka Chromium / bundler — menjamin 6 font lokal offline tersedia lebih dulu */
const BUTUH_FONT = new Set(["still", "storyboard", "render", "render-cek", "galeri", "paket", "studio", "demo", "uji-bumi", "medan-cek", "uji-transisi", "pratinjau-transisi"]);

const main = async () => {
  if (cmd && LICENSED.has(cmd)) requireLicense(cmd);
  // edisi jual: studio proyek wajib termasuk lisensi (tiga studio, 2026-12-16)
  if (cmd && LICENSED.has(cmd) && cmd !== "new" && pos[0] && existsSync(proj(pos[0]).script)) requireStudio(studioDariNaskah(readFileSync(proj(pos[0]).script, "utf8")), cmd);
  let lepasLock: (() => void) | null = null;
  try {
    if (cmd && BUTUH_LOCK.has(cmd)) lepasLock = await kunciProsesRender(cmd, pos[0] ?? cmd, log);
    if (cmd && BUTUH_FONT.has(cmd)) await ensureFontsLokal(log);
    if ((cmd === "still" || cmd === "render" || cmd === "render-cek" || cmd === "studio" || cmd === "storyboard") && pos[0]) {
      const sj = proj(pos[0]).scene;
      const scr = proj(pos[0]).script;
      const studioGeo = existsSync(scr) && /Style video:\s*geografi-3d/i.test(readFileSync(scr, "utf8"));
      // studio Anatomi 3D (2026-12-17): data anatomi asli BodyParts3D diunduh sekali bila dipakai
      if (existsSync(sj) && ANATOMI_TEMPLATES.some((k) => readFileSync(sj, "utf8").includes(`"${k}"`))) await ensureAnatomi(log);
      if (existsSync(sj) && (studioGeo || GEO_TEMPLATES.some((k) => readFileSync(sj, "utf8").includes(`"${k}"`)))) {
        await ensureGeoData(log);
        // Geografi v2 (2026-12-17): semua templat geografi memakai citra Bumi NASA
        await ensureBumi(log);
        await ensureBendera(log);
        await ensureDem(sj, log);
        // citra satelit detail Sentinel-2 cloudless 2016 (pemilik 2026-12-17: hanya sumber gratis-komersial)
        await ensureSat(sj, log);
      }
    }
    await runCommand();
  } finally {
    if (lepasLock) lepasLock();
  }
};

const runCommand = async () => {
  switch (cmd) {
    case "new": {
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      if (existsSync(p.dir)) die(`sudah ada: ${p.dir}`);
      mkdirSync(p.audioDir, { recursive: true });
      mkdirSync(p.elevenDir, { recursive: true });
      const title = (flags.title as string) ?? slug;
      const cat = (flags.category as string) ?? "Sains & Alam";
      if (!CATEGORY_NAMES.includes(cat as never)) die(`kategori tidak dikenal. Pilihan: ${CATEGORY_NAMES.join(", ")}`);
      const dur = Number(flags.duration ?? 80);
      if (!VIDEO.durations.includes(dur as never)) die("durasi harus 60, 80, 100, atau 120");
      const c = CATEGORIES[cat as keyof typeof CATEGORIES];
      // format cerita (2026-12-17): terpisah dari kategori; mitos-fakta / what-if membawa mood musiknya sendiri
      const fmt0 = (flags.format as string) ?? "penjelasan";
      const fmt = isFormat(fmt0) ? fmt0 : die(`format tidak dikenal. Pilihan: ${FORMAT_IDS.join(", ")}`);
      writeFileSync(
        p.script,
        `# ${title}\n\n- Kategori: ${cat}\n- Format: ${fmt}\n- Gaya: ${flags.style ?? c.style}\n- Mood musik: ${moodFormat(fmt) ?? c.mood}\n- Durasi: ${dur} dtk (±${VIDEO.words[dur]} kata)\n\n## Narasi\n\n<!-- tulis narasi di sini; teks ini yang direkam di ElevenLabs -->\n\n## Catatan visual\n\n`,
      );
      log(`✔ dibuat ${p.dir}\n  tulis ## Narasi di script.md lalu: npm run ainemo -- naskah ${slug}`);
      break;
    }
    case "paket": {
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      if (!sudahTerbit(slug)) die(`terbitkan video dulu (${p.outMp4} belum terbit)`);
      const pf = join(p.dir, "paket.json");
      if (!existsSync(pf)) die(`tulis dulu ${pf} (judul/caption/hashtag per platform, lihat scripts/lib/paket.ts)`);
      const parsed = paketSchema.safeParse(readJson<unknown>(pf));
      if (!parsed.success) die(`paket.json tidak valid: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ")}`);
      const pk = parsed.data!;
      const texts = buildTexts(pk, existsSync(p.script) ? readSources(readFileSync(p.script, "utf8")) : [], readCredits(slug, readFileSync(p.scene, "utf8")));
      if (texts.problems.length) die(`perbaiki paket.json: ${texts.problems.join(" · ")}`);
      mkdirSync(p.publicDir, { recursive: true });
      const bg = join(p.publicDir, "cover-bg.jpg");
      const fx = spawnSync("ffmpeg", ["-v", "error", "-y", "-ss", String(pk.cover.at), "-i", p.outMp4, "-frames:v", "1", "-q:v", "2", bg], { encoding: "utf8" });
      if (fx.status !== 0) die(`ambil frame sampul gagal: ${fx.stderr}`);
      const serveUrl = await makeBundle(log);
      const tmp = join(p.build, "cover");
      const { files: [png] } = await renderStills({ serveUrl, compId: "Cover", inputProps: { bg: `projects/${slug}/cover-bg.jpg`, ...pk.cover }, frames: [0], outDir: tmp, prefix: "cover", scale: 1, log });
      const dir = writePaket(slug, texts, pk.youtube.title);
      const cj = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", join(dir, "cover.jpg")], { encoding: "utf8" });
      if (cj.status !== 0) die(`simpan cover.jpg gagal: ${cj.stderr}`);
      log(`✔ paket unggah → ${dir}`);
      log("  cover.jpg · youtube.txt · tiktok.txt · instagram.txt · facebook.txt · unggah.md");
      break;
    }
    case "asset-search": {
      const hits = await searchAssets(pos);
      log("— Poly Haven (CC0, tanpa kredit):");
      if (!hits.length) log("  tidak ada yang cocok");
      for (const h of hits) log(`  ${h.id.padEnd(36)} ${h.name}${h.sizeCm ? ` · ±${h.sizeCm.join("×")} cm` : ""}${h.polycount ? ` · ${h.polycount} poligon` : ""} · ${h.tags.join(", ")}`);
      const sk = await searchSketchfab(pos).catch((e: Error) => (log(`  ! Sketchfab: ${e.message}`), []));
      log("— Sketchfab (CC0 / CC BY — CC BY wajib kredit, otomatis dicatat):");
      if (!sk.length) log("  tidak ada yang cocok");
      for (const h of sk) log(`  ${h.id.padEnd(36)} ${h.name} · ${h.license} · ${h.author}${h.faces ? ` · ${h.faces} poligon` : ""}`);
      break;
    }
    case "asset": {
      const id = need(pos[0], "id aset Poly Haven");
      const r = id.startsWith("skf:") ? await downloadSketchfab(id.slice(4), log) : await downloadAsset(id, (flags.res as string) ?? "1k", log);
      log(`✔ ${r.license.name} (${r.license.license}, ${r.license.authors.join(", ")}) → ${r.dir}`);
      if ("credit" in r.license && r.license.credit) log(`  kredit wajib (masuk paket unggah otomatis): ${r.license.credit}`);
      log(`  pakai: <Model src="${r.gltf}" size={1} />  (src/cinematic/model.tsx)`);
      break;
    }
    case "naskah": {
      // folder siap ElevenLabs: elevenlabs/narasi.txt (teks murni, paragraf dipertahankan)
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      if (!existsSync(p.script)) die(`tidak ada ${p.script}`);
      const md = readFileSync(p.script, "utf8");
      const text = narrationText(md);
      if (!text) die("bagian ## Narasi di script.md masih kosong");
      // aturan mutlak gaya bahasa (pemilik 2026-12-13)
      const gb = checkGaya(md);
      const polaLbl = POLA_HOOK.find((x) => x.id === gb.polaHook)?.label ?? gb.polaHook;
      log(`• gaya bahasa: ${GAYA_LABEL[gb.gaya]}`);
      log(`• pola hook: ${polaLbl}`);
      // format cerita (2026-12-17)
      const fmLine = /^-\s*Format:\s*(.*)$/im.exec(md)?.[1]?.trim();
      if (fmLine && !isFormat(fmLine)) die(`baris "- Format: ${fmLine}" tidak dikenal. Pilihan: ${FORMAT_IDS.join(", ")}`);
      log(`• format cerita: ${FORMATS[formatDariNaskah(md)].nama}`);
      for (const w of gb.warn) log(`  ! ${w}`);
      // naskah dari suara pemilik (alur "Sudah punya MP3", 2026-12-14): narasi = transkrip rekaman, tidak bisa diubah → hanya peringatan
      const dariRekaman = /^-\s*Sumber naskah:\s*suara pemilik/im.test(md);
      if (dariRekaman && gb.err.length) {
        for (const e of gb.err) log(`  ! (suara pemilik) ${e}`);
        gb.err.length = 0;
      }
      if (gb.err.length) die(`naskah melanggar aturan gaya bahasa:\n  ✖ ${gb.err.join("\n  ✖ ")}`);
      // sidik naskah studio Geografi (pemilik 2026-12-22): kalimat, pembuka, penutup, dan kerangka tidak boleh mengulang video lama
      if (studioDariNaskah(md) === "geografi-3d" && wajibRakitBaru(slug)) {
        const m = cekNaskahMirip(slug, text);
        for (const w of m.warnings) log(`  ! ${w}`);
        if (m.errors.length && !dariRekaman) die(`naskah terlalu mirip video lama:\n  ✖ ${m.errors.join("\n  ✖ ")}`);
        for (const e of m.errors) log(`  ! (suara pemilik) ${e}`);
        simpanSidik(slug, { judul: gb.judul || slug, naskah: sidikNaskah(text) });
        log("✔ sidik naskah: berbeda dari video sebelumnya");
      }
      mkdirSync(p.elevenDir, { recursive: true });
      mkdirSync(p.audioDir, { recursive: true });
      writeFileSync(p.narasiTxt, `${text}\n`, "utf8");
      if (!dariRekaman && !slug.startsWith("uji-") && gb.firstSent) {
        catatRiwayatHook({ slug, judul: gb.judul || slug, pola: gb.polaHook, hook: gb.firstSent, gaya: gb.gaya, alur: gb.alur });
      }
      const words = readNarration(md).length;
      log(`✔ naskah ElevenLabs → ${p.narasiTxt}`);
      log(`  ${words} kata, ${text.length} karakter, perkiraan durasi ±${Math.round(words / 2.3)} dtk`);
      log(`  simpan hasil rekaman sebagai → ${p.voice}`);
      break;
    }
    case "status": {
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      const has = (f: string) => (existsSync(f) ? "✔" : "·");
      log(`proyek ${slug}`);
      log(` ${has(p.script)} script.md${existsSync(p.script) ? ` (${readNarration(readFileSync(p.script, "utf8")).length} kata)` : ""}`);
      log(` ${has(p.narasiTxt)} elevenlabs/narasi.txt`);
      log(` ${has(p.voice)} audio/voice.mp3${existsSync(p.voice) ? ` (${ffprobeDuration(p.voice).toFixed(1)} dtk)` : ""}`);
      log(` ${has(p.captions)} captions.json`);
      log(` ${has(p.scene)} scene.json (storyboard)`);
      const um = findUserMusic(p.audioDir);
      log(` ${um ? "✔" : existsSync(p.music) ? "✔" : "·"} musik ${um ? `pengguna: ${basename(um)}` : existsSync(p.music) ? "generator" : "(dibuat saat prepare)"}`);
      const rilisS = bacaRilis(slug);
      const kandS = bacaKandidat(slug);
      log(` ${has(p.outMp4)} ${p.outMp4}${rilisS ? ` (v${rilisS.versi} · ${rilisS.status})` : ""}   ${has(p.outSrt)} ${p.outSrt}`);
      if (kandS) log(` ⚠ kandidat ditahan QA (percobaan ${kandS.percobaan}/${kandS.maksPercobaan}, ${kandS.kedip} kedip): ${kandS.file}`);
      const stray = existsSync(p.voice) ? [] : findStrayVoice(p.audioDir);
      if (stray.length) log(` ! ada audio lain di audio/: ${stray.map((f) => basename(f)).join(", ")} — ganti nama jadi voice.mp3 bila itu rekaman narasi`);
      const next = !existsSync(p.script) || readNarration(readFileSync(p.script, "utf8")).length === 0
        ? "tulis ## Narasi di script.md"
        : !existsSync(p.narasiTxt)
          ? `npm run ainemo -- naskah ${slug}`
          : !existsSync(p.voice)
            ? "tunggu pengguna merekam elevenlabs/narasi.txt → audio/voice.mp3 (storyboard belum boleh dibuat)"
            : !existsSync(p.captions)
              ? `npm run ainemo -- transcribe ${slug}`
              : !existsSync(p.scene)
                ? "susun storyboard scene.json dari captions.json"
                : kandS && !sudahTerbit(slug)
                  ? `perbaiki kedip di kandidat lalu render ulang, atau: npm run ainemo -- terbitkan ${slug} --catatan "…"`
                  : !sudahTerbit(slug)
                    ? `validate → still → render ${slug}`
                    : "tunggu konfirmasi final → clean";
      log(`→ langkah berikut: ${next}`);
      break;
    }
    case "catalog": {
      const md: string[] = [];
      md.push("## Kategori → gaya lama cadangan, mood (gaya terpakai selalu sinematik)", ...Object.entries(CATEGORIES).map(([k, v]) => `- ${k}: ${v.style}, ${v.mood}`));
      md.push("", "## Format cerita (berlaku di semua studio; `- Format:` di script.md)", ...Object.entries(FORMATS).map(([k, v]) => `- ${k}: ${v.nama} — ${v.ringkas}${v.mood ? ` (mood ${v.mood})` : ""}`));
      md.push("", "## Objek (type)", ...Object.entries(PROPS).map(([k, v]) => `- \`${k}\` [${v.layer}] ${v.desc}`));
      md.push(
        "",
        "## Set lingkungan (`set`) — aturan layar penuh, otomatis bila tidak ditulis",
        ...Object.entries(SETS).map(([k, v]) => `- \`${k}\` ${v}`),
      );
      md.push("", "## Pose karakter", ...Object.entries(POSES).map(([k, v]) => `- \`${k}\` ${v}`));
      md.push("", "## Tampilan karakter (look)", `- preset: ${Object.keys(LOOK_PRESETS).join(", ")}`);
      md.push("", "## Shot kamera", ...Object.entries(SHOTS).map(([k, v]) => `- \`${k}\` ${v}`));
      md.push("", "## Animasi objek", ...Object.entries(ANIMS).map(([k, v]) => `- \`${k}\` ${v}`));
      md.push("", "## Partikel atmosfer", ...Object.entries(PARTICLES).map(([k, v]) => `- \`${k}\` ${v}`));
      md.push("", `## SFX: ${SFX.join(", ")}`, `## Mood: ${MOODS.join(", ")}`, `## Gaya: ${STYLES.join(", ")}`);
      const text = md.join("\n");
      if (flags.out) writeFileSync(flags.out as string, `# Katalog engine ainemo (otomatis dari src/scene/catalog.ts)\n\n${text}\n`);
      log(text);
      break;
    }
    case "sfx": {
      const files = generateSfx(join(PUBLIC, "sfx"));
      log(`✔ SFX: ${files.join(", ")}`);
      break;
    }
    case "music": {
      const slug = need(pos[0], "slug");
      const pr = loadProject(slug);
      const p = proj(slug);
      const sec = existsSync(p.voice) ? ffprobeDuration(p.voice) + 3 : pr.durationSec + 3;
      if (flags.force) rmSync(join(p.build, "music.json"), { force: true });
      const m = ensureMusic(slug, pr, sec);
      log(`✔ musik: ${m.file}`);
      break;
    }
    case "music-test": {
      // uji semua mood: 20 dtk per mood ke folder sementara
      const dir = (flags.out as string) ?? join(tmpdir(), "ainemo-music-test");
      mkdirSync(dir, { recursive: true });
      for (const mood of MOODS) {
        const f = join(dir, `${mood}.wav`);
        const t0 = Date.now();
        generateMusic(mood, Number(flags.seconds ?? 20), "uji", f);
        log(`  ${mood} → ${f} (${((Date.now() - t0) / 1000).toFixed(1)} dtk)`);
      }
      break;
    }
    case "transcribe": {
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      if (!existsSync(p.voice)) {
        const stray = findStrayVoice(p.audioDir);
        die(`tidak ada ${p.voice}${stray.length ? `\n  ditemukan: ${stray.map((f) => basename(f)).join(", ")} — ganti nama jadi voice.mp3` : ""}`);
      }
      const model = (flags.model as string) ?? "large-v3-turbo";
      const rawFile = join(p.dir, "captions.whisper.json");
      let captions: CaptionWord[];
      let durationSec: number;
      if (flags.realign && existsSync(rawFile)) {
        // selaraskan ulang dari hasil Whisper tersimpan (tanpa transkripsi ulang)
        captions = readJson<CaptionWord[]>(rawFile);
        durationSec = ffprobeDuration(p.voice);
        log(`• penyelarasan ulang dari ${rawFile}`);
      } else {
        log(`• transkripsi ${p.voice}`);
        ({ captions, durationSec } = await transcribeVoice(p.voice, model, log, (flags.lang as string) ?? "indonesian"));
      }
      let final: CaptionWord[] = captions;
      if (flags["narasi-dari-suara"] && existsSync(p.script)) {
        // alur "Sudah punya MP3" (pemilik 2026-12-16): narasi = transkrip apa adanya, ditulis kode (tanpa AI)
        const narasi = narasiDariCaption(captions);
        writeFileSync(p.script, tulisNarasi(readFileSync(p.script, "utf8"), narasi), "utf8");
        log(`✔ ## Narasi di script.md = transkrip suaramu (${readNarration(readFileSync(p.script, "utf8")).length} kata, tidak diubah)`);
      } else if (existsSync(p.script)) {
        const words = readNarration(readFileSync(p.script, "utf8"));
        const a = alignToScript(captions, words);
        log(`• penyelarasan ke naskah: kecocokan ${(a.quality * 100).toFixed(0)}% ${a.applied ? "→ ejaan naskah dipakai" : "→ terlalu beda, pakai hasil Whisper"}`);
        final = a.captions;
        const dup = dedupeOverlaps(captions).dropped;
        if (dup) log(`⚠ ${dup} token ganda dari potongan Whisper yang tumpang-tindih dibuang`);
        if (Math.abs(final.length - words.length) > Math.max(2, words.length * 0.03))
          log(`⚠ subtitle ${final.length} kata ≠ naskah ${words.length} kata — baca captions.json (kata ganda/hilang?)`);
      }
      writeFileSync(p.captions, JSON.stringify(final, null, 2));
      writeFileSync(join(p.dir, "captions.whisper.json"), JSON.stringify(captions, null, 2));
      log(`✔ ${final.length} kata, ${durationSec.toFixed(1)} dtk → ${p.captions}`);
      break;
    }
    case "pindah-suara": {
      // alur "Sudah punya MP3": beri nama folder proyek dari judul (# di script.md) — dijalankan AI di awal animasi & render
      const slug = need(pos[0], "slug");
      let to: string;
      try {
        to = pindahProyekSuara(slug);
      } catch (e) {
        die((e as Error).message);
      }
      console.log(`SLUG BARU: ${to!}`);
      try {
        appendFileSync(join(proj(to!).build, "activity.log"), `✔ Folder proyek diberi nama dari judul: projects/${to!}\n`, "utf8");
      } catch {
        /* abaikan */
      }
      break;
    }
    case "validate": {
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      const r = validateFiles(p, existsSync(p.voice) && existsSync(p.captions) ? ffprobeDuration(p.voice) : null);
      printReport(r);
      if (r.errors.length) process.exit(1);
      break;
    }
    case "prepare": {
      prepare(need(pos[0], "slug"), { requireVoice: false });
      break;
    }
    case "still": {
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      const wS0 = Date.now();
      prepare(slug, { requireVoice: false });
      log("• bundling…");
      const serveUrl = await makeBundle(log);
      const meta = flags.frames ? null : sceneFrames(slug, styleFlag());
      const frames = flags.frames ? String(flags.frames).split(",").map(Number) : meta!.map((m) => m.frame);
      // galeri still = hasil run terakhir saja (dibaca juga oleh UI localhost)
      if (existsSync(p.stills)) for (const f of readdirSync(p.stills)) if (/\.png$|^report\.json$/i.test(f)) rmSync(join(p.stills, f));
      const isGeoStill = studioSlug(slug) === "geografi-3d";
      const r = await renderStills({
        serveUrl,
        compId: "Ainemo",
        inputProps: { slug, style: styleFlag() },
        frames,
        outDir: p.stills,
        prefix: styleFlag(),
        scale: Number(flags.scale ?? 0.5),
        geo: isGeoStill, angkasa: frameAngkasa(meta),
        log,
      });
      log(`✔ ${r.files.length} still di ${p.stills}`);
      reportQa(r.qa, join(p.stills, "qa.json"));
      const bad = reportCoverage(r.files, meta, join(p.stills, "report.json"), isGeoStill);
      if (bad) log(`✖ ${bad} still melanggar aturan layar penuh — tambah objek latar / ganti set / ubah kamera`);
      // CEK KEDIP DARI STILL (ide di-ACC pemilik 2026-12-19): f, f+1, f+2 tiap adegan → sel bolak-balik; ±1 menit
      if (meta && !flags["tanpa-kedip"]) {
        const dirK = join(p.build, "kedip-still");
        const lanjut = meta.flatMap((m) => [m.frame + 1, m.frame + 2]);
        log(`• cek kedip: ${lanjut.length} frame tambahan (2 per adegan)…`);
        const rk = await renderStills({ serveUrl, compId: "Ainemo", inputProps: { slug, style: styleFlag() }, frames: lanjut, outDir: dirK, prefix: "k", scale: Number(flags.scale ?? 0.5), geo: isGeoStill, angkasa: frameAngkasa(meta), log: () => {} });
        let nK = 0;
        const temuanStill: { id: string; frame: number; posisi: string[] }[] = [];
        meta.forEach((m, i) => {
          const pos = kedipDariGambar(r.files[i], rk.files[i * 2], rk.files[i * 2 + 1]);
          if (pos.length) {
            nK++;
            temuanStill.push({ id: m.id, frame: m.frame, posisi: pos });
            log(`✖ [QA] kedip (still) adegan "${m.id}" f${m.frame}–${m.frame + 2} · posisi ${pos.slice(0, 4).join(", ")}${pos.length > 4 ? ", …" : ""}`);
          }
        });
        writeFileSync(join(p.stills, "kedip.json"), JSON.stringify({ at: new Date().toISOString(), jumlah: nK, temuan: temuanStill }, null, 2), "utf8");
        rmSync(dirK, { recursive: true, force: true });
        log(nK ? `✖ cek kedip: ${nK} adegan berkedip — perbaiki sebelum render penuh` : "✔ cek kedip: tidak ada adegan yang berkedip di still");
      }
      {
        const tot = (Date.now() - wS0) / 1000;
        catatWaktu({ jenis: "still", studio: studioSlug(slug), slug, tahap: { total: tot }, total: tot, frame: r.files.length });
        log(`⏱ still selesai dalam ${menit(tot)}`);
      }
      break;
    }
    case "storyboard": {
      // PRATINJAU STORYBOARD (ide E pemilik 2026-12-17; seragam di SEMUA 5 studio sejak 2026-12-20):
      // 3 gambar kecil per adegan (awal/tengah/akhir) → satu lembar kontak untuk menilai komposisi, kamera, dan variasi SEBELUM render penuh. Hasil: projects/<slug>/build/storyboard.jpg
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      const wB0 = Date.now();
      // pemeriksa wajib dulu (validasi naskah, templat studio, dan aturan khusus studio): storyboard yang melanggar aturan tidak dibuat
      const vr = validateFiles(p, existsSync(p.voice) && existsSync(p.captions) ? ffprobeDuration(p.voice) : null);
      printReport(vr);
      if (vr.errors.length) die("perbaiki error validasi sebelum membuat storyboard");
      const { manifest: mfSb } = prepare(slug, { requireVoice: false });
      const dir = join(p.build, "storyboard");
      const out = join(p.build, "storyboard.jpg");
      const isGeoSb = studioSlug(slug) === "geografi-3d";
      const garamSb = mfSb.visualSalt ?? 0;
      // STORYBOARD HEMAT (di-ACC pemilik 2026-12-22): hanya adegan yang berubah / tadinya bermasalah yang digambar ulang
      const TITIK = [0.12, 0.5, 0.92];
      const meta = sceneFrames(slug, styleFlag(), TITIK);
      const skalaSb = Number(flags.scale ?? 0.25);
      const capsSb = existsSync(p.captions) ? readJson<CaptionWord[]>(p.captions) : [];
      const totSb = existsSync(p.voice) ? ffprobeDuration(p.voice) + tailSec(loadProject(slug)) : loadProject(slug).durationSec;
      const scSb = resolveProject(loadProject(slug), capsSb, totSb, VIDEO.fps, styleFlag() === "auto" ? undefined : styleFlag()).scenes;
      const amanSb = bacaRenderAman(slug);
      const sidikSb = sidikAdegan(
        slug,
        scSb.map((sc, i) => {
          const { spec, ...waktu } = sc;
          return {
            id: spec.id,
            cinematic: spec.cinematic,
            waktu,
            subtitle: JSON.stringify(capsSb.filter((c) => c.endMs >= (sc.startSec - 3) * 1000 && c.startMs <= (sc.endSec + 1) * 1000)),
            transisi: i > 0 && Math.round(sc.durationInFrames * TITIK[0]) <= (sc.modernIn?.T ?? 15) + 2,
          };
        }),
        [garamSb, skalaSb, styleFlag(), mfSb.transisi, "kedip3"],
        amanSb,
      );
      const mesinSb = sidikKodeBersama();
      const lama = flags.semua ? null : bacaHasil(slug);
      const berkas = (frame: number) => join(dir, `sb-f${String(frame).padStart(5, "0")}.png`);
      const pakaiLagi = scSb.map((sc, i) => {
        const h = lama?.mesin === mesinSb ? lama.adegan[sc.spec.id] : undefined;
        return !!h && h.sidik === sidikSb[i] && !h.masalah.length && h.frame.every((f) => existsSync(berkas(f)));
      });
      const ulang = scSb.map((_, i) => i).filter((i) => !pakaiLagi[i]);
      // storyboard sudah bersih & tidak ada gambar yang berubah (hanya bunyi/catatan) → selesai tanpa menggambar apa pun
      const sbLama = bacaStoryboard(slug);
      if (!ulang.length && sbLama?.ok && existsSync(out)) {
        // persetujuan pemilik atas gambar yang sama tetap berlaku
        const okLama = bacaSetuju(slug);
        const hashSb = hashStoryboard(slug, garamSb);
        if (okLama && okLama.hash === sbLama.hash && okLama.hash !== hashSb) simpanSetuju(slug, hashSb, okLama.isiPenuh ?? okLama.hash, okLama.catatan);
        simpanStoryboard(slug, { ...sbLama, hash: hashSb, garam: garamSb });
        log("✔ storyboard bersih — tidak ada gambar yang berubah, jadi tidak digambar ulang (0 masalah, 0 kedip). JANGAN jalankan storyboard lagi.");
        break;
      }
      if (batasTercapai(slug))
        die(`BATAS ${MAKS_PUTARAN} PUTARAN STORYBOARD tercapai (aturan pemilik 2026-12-22). BERHENTI sekarang: jangan mengubah adegan lagi, tulis di ringkasan adegan mana yang masih bermasalah (${(sbLama?.masalah ?? []).slice(0, 4).join(" · ")}) — pemilik yang memutuskan di kartu Storyboard.`);
      const putaran = tambahPutaran(slug);
      const alasan =
        alasanSingkat(ulang.map((i) => [scSb[i].spec.id, lama?.adegan[scSb[i].spec.id]?.masalah ?? []] as [string, string[]])) ||
        (lama && ulang.length < scSb.length ? `adegan yang diubah: ${ulang.slice(0, 4).map((i) => scSb[i].spec.id).join(", ")}${ulang.length > 4 ? ", …" : ""}` : "gambar pertama semua adegan");
      log(`▶ putaran storyboard ${putaran} dari ${MAKS_PUTARAN} · menggambar ${ulang.length} dari ${scSb.length} adegan · ${lama && alasan.includes(" di adegan ") ? `memperbaiki ${alasan}` : alasan}`);
      log("• bundling…");
      const serveUrl = await makeBundle(log);
      mkdirSync(dir, { recursive: true });
      const dirBaru = join(dir, "baru");
      rmSync(dirBaru, { recursive: true, force: true });
      const potret = await renderTigaan({
        serveUrl,
        compId: "Ainemo",
        inputProps: { slug, style: styleFlag() },
        frames: ulang.flatMap((i) => TITIK.map((_, k) => meta[i * 3 + k].frame)),
        outDir: dirBaru,
        prefix: "sb",
        scale: skalaSb,
        paralel: Math.min(3, defaultConcurrency()),
        geo: isGeoSb,
        angkasa: frameAngkasa(meta),
        log,
      });
      // GERBANG ANTI-KEDIP DI STORYBOARD (pemilik 2026-12-20; sejak 2026-12-22 di 3 titik tiap adegan: awal · tengah · akhir):
      // adegan yang berkedip menggagalkan storyboard.ok agar diperbaiki SEBELUM render penuh
      const hasilSb: Record<string, HasilAdegan> = {};
      const kedipSb: string[] = [];
      const temuanSb: { id: string; frame: number; posisi: string[] }[] = [];
      const diJendela = (f: number, w: [number, number][]) => w.some(([a, b]) => f + 2 >= a && f <= b);
      const transSb = jendelaTransisi(slug, styleFlag());
      const footSb = zonaFootage(slug, styleFlag());
      const subSb = zonaGantiSubtitle(slug);
      log(`• cek kedip storyboard: ${ulang.length * 3} titik (3 per adegan)…`);
      scSb.forEach((sc, i) => {
        const id = sc.spec.id;
        const frame = TITIK.map((_, k) => meta[i * 3 + k].frame);
        const h: HasilAdegan = pakaiLagi[i] ? lama!.adegan[id] : { sidik: sidikSb[i], frame, masalah: [], qa: [] };
        hasilSb[id] = h;
        if (pakaiLagi[i]) return;
        for (const f of frame) {
          const r = potret.get(f)!;
          h.qa.push(...r.qa.filter((x) => !h.qa.includes(x)));
          if (!flags["tanpa-kedip"] && !diJendela(f, transSb)) {
            const pos = kedipDariGambar(...r.tiga, { gantiSubtitle: diJendela(f, subSb), footage: diJendela(f, footSb) });
            if (pos.length) {
              const msg = `kedip di adegan "${id}" (f${f}–${f + 2}) · posisi ${pos.slice(0, 4).join(", ")}${pos.length > 4 ? ", …" : ""}`;
              kedipSb.push(msg);
              temuanSb.push({ id, frame: f, posisi: pos });
              h.masalah.push("kedip");
              log(`✖ [QA] ${msg}`);
            }
          }
          renameSync(r.file, berkas(f));
        }
        if (h.qa.length) h.masalah.push("temuan QA");
      });
      rmSync(dirBaru, { recursive: true, force: true });
      const filesSb = meta.map((m) => berkas(m.frame));
      for (const f of readdirSync(dir)) if (/^sb-.*\.png$/.test(f) && !filesSb.includes(join(dir, f))) rmSync(join(dir, f), { force: true });
      writeFileSync(join(dir, "kedip.json"), JSON.stringify({ at: new Date().toISOString(), jumlah: temuanSb.length, temuan: temuanSb }, null, 2), "utf8");
      const nKedip = new Set(temuanSb.map((x) => x.id)).size;
      log(nKedip ? `✖ cek kedip storyboard: ${nKedip} adegan berkedip — AI wajib memperbaiki sebelum render` : "✔ cek kedip storyboard: 0 adegan berkedip");
      const r = { files: filesSb, qa: [...new Set(Object.values(hasilSb).flatMap((h) => h.qa))] };
      reportQa(r.qa, join(dir, "qa.json"));
      // cek layar penuh tiap gambar storyboard (aturan sama dengan gerbang render; sadar-peta untuk Geografi)
      const kosongSb = reportCoverage(r.files, meta, join(dir, "report.json"), isGeoSb);
      if (kosongSb) for (const e of readJson<{ entries: { id: string; ok: boolean }[] }>(join(dir, "report.json")).entries) if (!e.ok && !hasilSb[e.id].masalah.includes("latar kosong")) hasilSb[e.id].masalah.push("latar kosong");
      // SIDIK GAMBAR (pemilik 2026-12-22): adegan yang terlihat sama dengan video lama ditolak sebelum diajukan
      const miripSb: string[] = [];
      let simpanSb: (() => void) | null = null;
      if (isGeoSb && wajibRakitBaru(slug)) {
        const gambar = await Promise.all(r.files.map((f, i) => sidikGambar(f, meta[i].id)));
        const g = cekGambarAdegan(slug, gambar);
        miripSb.push(...g.errors);
        for (const e of g.errors) {
          log(`✖ [QA] ${e}`);
          for (const id of Object.keys(hasilSb)) if (e.includes(`"${id}"`)) hasilSb[id].masalah.push("mirip video lama");
        }
        log(`• sidik gambar: kemiripan tertinggi dengan video lama ${Math.round(g.tertinggi * 100)} %`);
        const src = join(ENGINE, "src", "cinematic", "pribadi", `${slug}.tsx`);
        simpanSb = () => simpanSidik(slug, { gambar, kamera: loadProject(slug).scenes.flatMap((s) => { const k = bacaKamera((s.params as Record<string, unknown>)?.kamera); return k ? [tandaKamera(k)] : []; }), ...(existsSync(src) ? { kode: sidikKode(readFileSync(src, "utf8")) } : {}) });
      }
      const masalahSb = [...r.qa, ...miripSb, ...(kosongSb ? [`${kosongSb} gambar melanggar aturan layar penuh (lihat report.json)`] : []), ...kedipSb];
      simpanStoryboard(slug, { hash: hashStoryboard(slug, mfSb.visualSalt ?? 0), garam: mfSb.visualSalt ?? 0, at: new Date().toISOString(), masalah: masalahSb, ok: masalahSb.length === 0, adegan: meta.length / 3, ...(masalahSb.length && batasTercapai(slug) ? { batas: true } : {}) });
      simpanHasil(slug, { mesin: mesinSb, adegan: hasilSb });
      const sisaSb = alasanSingkat(Object.entries(hasilSb).map(([id, h]) => [id, h.masalah] as [string, string[]])) || miripSb[0] || "";
      if (masalahSb.length) {
        log(`✖ storyboard punya ${masalahSb.length} masalah — perbaiki sebelum diajukan ke pemilik`);
        log(`✖ putaran storyboard ${putaran} dari ${MAKS_PUTARAN} selesai · sisa: ${sisaSb}`);
        if (batasTercapai(slug)) log(`⛔ BATAS ${MAKS_PUTARAN} PUTARAN STORYBOARD tercapai — AI WAJIB BERHENTI sekarang & melaporkan sisa masalah. Pemilik yang memutuskan di kartu Storyboard.`);
        else log("• Perbaiki SEMUA adegan bermasalah sekaligus, cek dengan `still <slug> --frames …`, baru jalankan storyboard lagi (hanya adegan yang berubah yang digambar ulang).");
      }
      else simpanSb?.();
      if (!masalahSb.length) log("✔ storyboard bersih — menunggu persetujuan pemilik di studio (tombol Setujui storyboard & render)");
      const files = [...r.files].sort();
      const kolom = 6;
      const baris = Math.ceil(files.length / kolom);
      const args = ["-y", "-v", "error"];
      for (const f of files) args.push("-i", f);
      const isi = files.map((_, i) => `[${i}:v]scale=270:480,setsar=1[v${i}]`).join(";");
      const kosong = kolom * baris - files.length;
      const pad = kosong > 0 ? `;color=c=0x06101e:s=270x480:d=1,split=${kosong}${Array.from({ length: kosong }, (_, i) => `[k${i}]`).join("")}` : "";
      const semua = [...files.map((_, i) => `[v${i}]`), ...Array.from({ length: kosong }, (_, i) => `[k${i}]`)].join("");
      args.push("-filter_complex", `${isi}${pad};${semua}xstack=inputs=${kolom * baris}:layout=${Array.from({ length: kolom * baris }, (_, i) => `${(i % kolom) * 270}_${Math.floor(i / kolom) * 480}`).join("|")}[o]`, "-map", "[o]", "-frames:v", "1", "-q:v", "3", out);
      const ff = spawnSync("ffmpeg", args, { encoding: "utf8" });
      if (ff.status !== 0) die(`gagal menyusun storyboard: ${ff.stderr.slice(-400)}`);
      log(`✔ storyboard ${files.length} gambar (${meta.length / 3} adegan × awal/tengah/akhir) → ${out}`);
      catatWaktu({ jenis: "storyboard", studio: studioSlug(slug), slug, tahap: { total: (Date.now() - wB0) / 1000, gambar: ulang.length * 3 }, total: (Date.now() - wB0) / 1000, frame: files.length });
      break;
    }
    case "demo": {
      ensureEngineAssets();
      log("• bundling…");
      const serveUrl = await makeBundle(log);
      const outDir = (flags.out as string) ?? join(tmpdir(), "ainemo-demo");
      if (flags.video) {
        const out = join(outDir, `demo-${styleFlag()}.mp4`);
        mkdirSync(outDir, { recursive: true });
        const r = await renderVideo({ serveUrl, compId: "Demo", inputProps: { style: styleFlag() }, output: out, concurrency: Number(flags.concurrency ?? 6), log });
        log(`✔ ${out} (${r.durationInFrames} frame, ${r.seconds.toFixed(0)} dtk)`);
      } else {
        const frames = flags.frames ? String(flags.frames).split(",").map(Number) : "auto";
        await renderStills({ serveUrl, compId: "Demo", inputProps: { style: styleFlag() }, frames, outDir, prefix: `demo-${styleFlag()}`, scale: Number(flags.scale ?? 0.5), log });
      }
      break;
    }
    case "studio": {
      const slug = need(pos[0], "slug");
      prepare(slug, { requireVoice: false });
      const props = JSON.stringify({ slug, style: styleFlag() }).replace(/"/g, '\\"');
      log("• membuka Remotion Studio (Ctrl+C untuk berhenti)…");
      spawn(`npx remotion studio --props="${props}"`, { cwd: ENGINE, stdio: "inherit", shell: true });
      break;
    }
    case "tandai": {
      // PENANDA PROGRES ADEGAN (pemilik 2026-12-19): AI menandai adegan yang selesai dibangun → kartu progres studio
      need(pos[0], "slug");
      const m = /^(\d+)\/(\d+)$/.exec(String(pos[1] ?? ""));
      if (!m) die("format: npm run ainemo -- tandai <slug> <nomor>/<jumlah>   (mis. tandai judul-saya 5/22)");
      const n = Math.min(Number(m![1]), Number(m![2]));
      log(`▶ adegan ${n}/${m![2]} selesai`);
      break;
    }
    case "render-cek": {
      // VERSI CEK SETENGAH UKURAN (ide di-ACC pemilik 2026-12-19): 540×960, jauh lebih cepat, untuk memastikan isi video
      // sudah benar SEBELUM render penuh yang lama. Bukan video final: disimpan di projects/<slug>/build/cek.mp4 (ikut
      // terhapus saat clean), tanpa gerbang storyboard/galeri/layar penuh & tanpa pemeriksa kedip.
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      // boleh TANPA suara (pemilik 2026-12-19): animasi dicek sebelum narasi direkam — adegan dibagi rata, tanpa narasi
      const adaSuara = existsSync(p.voice) && existsSync(p.captions);
      if (!adaSuara) log("! belum ada rekaman suara + caption — versi cek dibuat TANPA narasi, adegan dibagi rata sesuai durasi naskah");
      const r = validateFiles(p, adaSuara ? ffprobeDuration(p.voice) : null);
      printReport(r);
      if (r.errors.length) die("perbaiki error validasi sebelum render");
      const { pr: prC } = prepare(slug, { requireVoice: false });
      const w0 = Date.now();
      const st = studioSlug(slug);
      const pk = perkiraanWaktu(st, adaSuara ? ffprobeDuration(p.voice) : prC.durationSec);
      log(`⏱ perkiraan versi cek ±${menit(pk.render * 0.4)} (render penuh ±${menit(pk.render)})`);
      log("• bundling…");
      const serveUrl = await makeBundle(log);
      const out = join(p.build, "cek.mp4");
      mkdirSync(p.build, { recursive: true });
      log("• render versi cek ½ ukuran (540×960) …");
      const res = await renderVideo({ serveUrl, compId: "Ainemo", inputProps: { slug, style: styleFlag() }, output: out, concurrency: Number(flags.concurrency ?? defaultConcurrency()), scale: 0.5, crf: 26, log });
      // cek kedip cepat di versi ½ ukuran (hemat waktu sebelum render Full HD — pemilik 2026-12-19)
      const kedipCek =
        flags["tanpa-kedip"] || !adaSuara
          ? 0
          : periksaKedip(out, VIDEO.fps, jendelaTransisi(slug, styleFlag()), join(p.build, "kedip-cek.json"), log, zonaFootage(slug, styleFlag()), zonaGantiSubtitle(slug));
      const tot = (Date.now() - w0) / 1000;
      catatWaktu({ jenis: "cek", studio: st, slug, tahap: { render: res.seconds }, total: tot, frame: Math.round(ffprobeDuration(out) * VIDEO.fps), ok: !kedipCek });
      statusAkhir(kedipCek ? "👀 VERSI CEK JADI — ADA TANDA KEDIP" : "👀 VERSI CEK JADI (bukan video final)", [
        `Video cek: ${out}`,
        `Waktu    : ${menit(tot)} (render penuh diperkirakan ±${menit(pk.render)})`,
        kedipCek
          ? `Cek kedip cepat menandai ${kedipCek} bagian (laporan: build/kedip-cek.json) — perbaiki dulu sebelum render penuh.`
          : "Cek kedip cepat bersih. Tonton untuk memastikan isi, gerak, dan suara sudah benar, lalu jalankan render penuh.",
      ]);
      break;
    }
    case "render": {
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      if (!existsSync(p.voice)) die(`voice-over wajib ada: ${p.voice}`);
      if (!existsSync(p.captions)) die(`jalankan dulu: npm run ainemo -- transcribe ${slug}`);
      const r = validateFiles(p, ffprobeDuration(p.voice));
      printReport(r);
      if (r.errors.length) die("perbaiki error validasi sebelum render");
      const { pr: prR, manifest: mfR } = prepare(slug, { requireVoice: true });
      // GERBANG STORYBOARD SERAGAM SEMUA 5 STUDIO (pemilik 2026-12-20): render penuh hanya setelah pemilik menyetujui storyboard di studio.
      // Berbasis ISI (hashStoryboard) + sb.ok — BUKAN jam file — agar tidak deadlock bila storyboard dibuat ulang pada adegan identik.
      const sbR = bacaStoryboard(slug);
      {
        const ok = bacaSetuju(slug);
        if (!ok) die("storyboard belum disetujui pemilik — jalankan storyboard, lalu pemilik menekan \"Setujui storyboard & render\" di studio");
        if (sbR && !sbR.ok && !ok!.catatan) die(`storyboard masih punya masalah (${sbR.masalah.slice(0, 2).join(" · ")}) — perbaiki dulu lalu buat storyboard ulang`);
        if (!cocokStoryboard(slug, mfR.visualSalt ?? 0, ok!.hash)) die("scene.json / kode adegan / caption berubah setelah storyboard disetujui — buat storyboard lagi dan minta persetujuan ulang pemilik");
        simpanSetuju(slug, ok!.hash, hashStoryboard(slug, mfR.visualSalt ?? 0, true), ok!.catatan);
      }
      // Gerbang Galeri Uji Geografi dilepas dari render (keputusan pemilik 2026-12-20, Opsi 1):
      // alur render kini 100% seragam di semua 5 studio; perintah manual `npm run ainemo -- galeri` tetap tersedia bila dibutuhkan.
      mkdirSync(p.outDir, { recursive: true });
      const wR0 = Date.now();
      const stR = studioSlug(slug);
      const isGeoR = stR === "geografi-3d";
      const durSuaraR = ffprobeDuration(p.voice);
      {
        const pk = perkiraanWaktu(stR, durSuaraR);
        log(`⏱ perkiraan render ±${menit(pk.render)} (${pk.dariRiwayat ? `rata-rata ${pk.n} render studio ini di PC ini` : "angka awal — belum ada riwayat di PC ini"})`);
        for (const x of saranRender(pk, Number(flags.concurrency ?? defaultConcurrency()))) log(`💡 ${x}`);
      }
      log("• bundling…");
      const serveUrl = await makeBundle(log);
      const wBundle = (Date.now() - wR0) / 1000;
      // gerbang aturan layar penuh: lewati bila storyboard dengan hash identik sudah bersih 100 % (hemat 36 frame & waktu!)
      let layarPenuhInfo: string | undefined;
      if (!flags.force) {
        if (sbR && (sbR.ok || bacaSetuju(slug)?.catatan) && cocokStoryboard(slug, mfR.visualSalt ?? 0, sbR.hash)) {
          layarPenuhInfo = `${sbR.adegan * 3}/${sbR.adegan * 3}`;
          log(`✔ cek layar penuh & QA sudah lolos di storyboard (${layarPenuhInfo}) — langsung lanjut render`);
        } else {
          log("• cek layar penuh per adegan…");
          const meta = sceneFrames(slug, styleFlag(), [0.15, 0.6]);
          const chk = await renderStills({
            serveUrl,
            compId: "Ainemo",
            inputProps: { slug, style: styleFlag() },
            frames: meta.map((m) => m.frame),
            outDir: join(p.build, "coverage"),
            prefix: "cek",
            scale: 0.25,
            geo: isGeoR, angkasa: frameAngkasa(meta),
            log: () => {},
          });
          const bad = reportCoverage(chk.files, meta, join(p.build, "coverage", "report.json"), isGeoR);
          if (bad) die(`${bad} adegan melanggar aturan layar penuh (latar kosong). Perbaiki dulu (--force untuk mengabaikan).`);
          layarPenuhInfo = `${meta.length}/${meta.length}`;
          // gerbang program D: tembus / kepala-leher lepas / teks bertabrakan di still cek → tolak render
          if (reportQa(chk.qa, join(p.build, "coverage", "qa.json"))) die("pemeriksa QA menemukan masalah (lihat [QA] di atas). Perbaiki dulu (--force untuk mengabaikan).");
        }
      }
      const wCek = (Date.now() - wR0) / 1000 - wBundle;
      // DAPUR TERTUTUP → ATOMIC PUBLISH (keputusan pemilik 2026-12-19):
      // render dulu ke projects/<slug>/build/render-kandidat.mp4; baru dipindah ke output/ bila QA lolos!
      mkdirSync(p.build, { recursive: true });
      const kandidat = kandidatMp4(slug);
      const percobaan = hitungPercobaanBerikutnya(slug);
      const concR = Number(flags.concurrency ?? defaultConcurrency());
      const subWin = zonaGantiSubtitle(slug);
      const transWin = jendelaTransisi(slug, styleFlag());
      const footWin = zonaFootage(slug, styleFlag());
      log(`• render kandidat #${percobaan} → ${kandidat} (gl=${glMode()}, h264 crf18 yuv420p)`);
      const res = await renderVideo({
        serveUrl,
        compId: "Ainemo",
        inputProps: { slug, style: styleFlag() },
        output: kandidat,
        concurrency: concR,
        log,
      });
      reportQa(res.qa, join(p.build, "qa.json"));
      // penjaga frame (pemilik 2026-12-17): frame hitam/rusak terisolasi diganti frame sebelumnya
      if (!flags["tanpa-jaga"]) jagaFrame(kandidat, log);
      // pemeriksa kedip (pemilik 2026-12-18): bagian yang berkedip (z-fighting, bayangan bergaris) dilaporkan ✖ + detik & posisi
      const lapKedip = join(p.build, "kedip.json");
      const kedip = flags["tanpa-kedip"] ? 0 : periksaKedip(kandidat, VIDEO.fps, transWin, lapKedip, log, footWin, subWin);

      // SATU PERCOBAAN SAJA (pemilik 2026-12-22: "Tidak boleh 2 kali"): tidak ada render ulang otomatis. Adegan yang berkedip
      // ditandai Mode Render Aman (tanpa blur/grain/ao berlebih), dipakai hanya bila pemilik meminta perbaikan.
      let adeganKedip: string[] = [];
      if (kedip > 0 && !flags.terbitkan)
        try {
          const lap = JSON.parse(readFileSync(lapKedip, "utf8")) as { temuan?: Kedip[] };
          adeganKedip = cariAdeganDariKedip(prR, existsSync(p.captions) ? readJson<CaptionWord[]>(p.captions) : [], durSuaraR + tailSec(prR), lap.temuan ?? [], styleFlag());
          aktifkanRenderAman(slug, adeganKedip);
        } catch {
          /* hanya penanda */
        }
      const wTotal = (Date.now() - wR0) / 1000;
      const wPeriksa = Math.max(0, wTotal - wBundle - wCek - res.seconds);
      const durasiKand = ffprobeDuration(kandidat);
      const nFrame = Math.round(durasiKand * VIDEO.fps);
      catatWaktu({ jenis: "render", studio: stR, slug, tahap: { bundling: wBundle, cek: wCek, render: res.seconds, periksa: wPeriksa }, total: wTotal, frame: nFrame, ok: !kedip });
      const barisWaktu = `Waktu   : bundling ${menit(wBundle)} · cek ${menit(wCek)} · render ${menit(res.seconds)} · periksa ${menit(wPeriksa)} · total ${menit(wTotal)}`;
      // bila ada temuan kedip dan tidak dipaksa terbit: tahan di staging (JANGAN sentuh output/!)
      if (kedip && !flags.terbitkan) {
        const dtkFmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
        let ringkas: string[] = [];
        try {
          const j = JSON.parse(readFileSync(lapKedip, "utf8")) as { temuan?: Kedip[] };
          ringkas = (j.temuan ?? []).slice(0, 6).map((t) => `${dtkFmt(t.mulaiDtk)}–${dtkFmt(t.selesaiDtk)} · ${t.posisi.slice(0, 3).join(", ")}`);
        } catch {
          /* abaikan */
        }
        simpanKandidat(slug, { at: new Date().toISOString(), percobaan, kedip, ringkas, file: kandidat, maksPercobaan: MAKS_PERBAIKAN_KEDIP });
        log(`⚠ KANDIDAT DITAHAN QA: ${kedip} bagian berkedip${adeganKedip.length ? ` di adegan ${adeganKedip.join(", ")}` : ""} — file output/ tidak diubah`);
        statusAkhir("⚠ KANDIDAT DITAHAN QA (BELUM DITERBITKAN)", [
          `Kandidat : ${kandidat}`,
          `Temuan   : ${kedip} bagian berkedip (laporan: ${lapKedip})`,
          barisWaktu,
          `Pemeriksaan hanya 1 kali (aturan pemilik). Tonton kandidatnya di Langkah 3 studio, lalu pilih: terbitkan (npm run ainemo -- terbitkan ${slug} --catatan "alasan") atau minta AI memperbaiki kedipnya.`,
        ]);
        break;
      }
      // ATOMIC PUBLISH: lolos QA (0 kedip) atau --terbitkan eksplisit → pindahkan ke output/ + tulis SRT + rilis.json
      const catatan = typeof flags.catatan === "string" ? flags.catatan : kedip ? `Diterbitkan dengan ${kedip} catatan pemeriksa kedip.` : null;
      const rilis = terbitkanKandidat(slug, {
        status: kedip ? "catatan" : "lolos",
        kedip,
        catatan,
        percobaan,
        durasiDtk: durasiKand,
        layarPenuh: layarPenuhInfo,
      });
      // sidik visual video ini dicatat → video berikutnya wajib berbeda
      catatSidik(loadProject(slug), slug, readJson<Manifest>(join(p.publicDir, "manifest.json")).visualSalt ?? 0);
      const probe = spawnSync(
        "ffprobe",
        ["-v", "error", "-show_entries", "stream=codec_name,width,height,pix_fmt,r_frame_rate:format=duration,size", "-of", "default=nw=1", p.outMp4],
        { encoding: "utf8" },
      );
      log(probe.stdout.trim());
      log(`✔ selesai & diterbitkan (v${rilis.versi}) dalam ${(res.seconds / 60).toFixed(1)} menit → ${p.outMp4} + ${p.outSrt}`);
      statusAkhir(kedip ? `✅ VIDEO DITERBITKAN DENGAN CATATAN (v${rilis.versi})` : `✅ VIDEO JADI (v${rilis.versi})`, [
        `Video   : ${p.outMp4}`,
        `Subtitle: ${p.outSrt}`,
        barisWaktu,
        kedip ? `Catatan : ${rilis.catatan ?? `${kedip} tanda kedip`}` : "Semua pemeriksaan lolos (0 kedip). Tonton videonya, lalu nyatakan final.",
      ]);
      break;
    }
    case "terbitkan": {
      // Atomic Publish manual / escape hatch untuk kandidat yang ditahan QA setelah diperiksa visual
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      const src = kandidatMp4(slug);
      if (!existsSync(src)) die(`tidak ada kandidat untuk diterbitkan (${src} belum ada — jalankan render dulu)`);
      const kand = bacaKandidat(slug);
      const kedip = kand?.kedip ?? 0;
      const percobaan = kand?.percobaan ?? 1;
      const durasiKand = ffprobeDuration(src);
      let layarPenuhInfo: string | undefined;
      try {
        const cov = readJson<{ entries?: { ok: boolean }[] }>(join(p.build, "coverage", "report.json"));
        if (cov.entries?.length) layarPenuhInfo = `${cov.entries.filter((e) => e.ok).length}/${cov.entries.length}`;
      } catch {
        /* abaikan */
      }
      const catatan = typeof flags.catatan === "string" && flags.catatan.trim() ? flags.catatan.trim() : kedip ? `Diterbitkan setelah peninjauan (${kedip} tanda kedip).` : null;
      const rilis = terbitkanKandidat(slug, {
        status: kedip ? "catatan" : "lolos",
        kedip,
        catatan,
        percobaan,
        durasiDtk: durasiKand,
        layarPenuh: layarPenuhInfo,
      });
      if (existsSync(join(p.publicDir, "manifest.json"))) {
        try {
          catatSidik(loadProject(slug), slug, readJson<Manifest>(join(p.publicDir, "manifest.json")).visualSalt ?? 0);
        } catch {
          /* abaikan */
        }
      }
      const probe = spawnSync(
        "ffprobe",
        ["-v", "error", "-show_entries", "stream=codec_name,width,height,pix_fmt,r_frame_rate:format=duration,size", "-of", "default=nw=1", p.outMp4],
        { encoding: "utf8" },
      );
      log(probe.stdout.trim());
      log(`✔ kandidat diterbitkan (v${rilis.versi}) → ${p.outMp4} + ${p.outSrt}`);
      statusAkhir(kedip ? `✅ VIDEO DITERBITKAN DENGAN CATATAN (v${rilis.versi})` : `✅ VIDEO JADI (v${rilis.versi})`, [
        `Video   : ${p.outMp4}`,
        `Subtitle: ${p.outSrt}`,
        kedip ? `Catatan : ${rilis.catatan}` : "Semua pemeriksaan lolos. Tonton videonya, lalu nyatakan final.",
      ]);
      break;
    }
    case "setujui-storyboard": {
      // hanya dari tombol pemilik di studio (token pemilik) — AI tidak bisa menyetujui
      const slug = need(pos[0], "slug");
      if (!dariPemilik()) die("persetujuan storyboard hanya bisa dari tombol pemilik di studio");
      const sb = bacaStoryboard(slug);
      if (!sb) die("storyboard belum dibuat");
      if (!existsSync(join(proj(slug).build, "storyboard.jpg"))) die("gambar storyboard belum dibuat — jalankan storyboard dulu");
      // 5 putaran habis: pemilik boleh memutuskan tetap render walau masih ada sisa (tombol khusus di kartu Storyboard)
      const denganCatatan = !sb!.ok && !!flags["dengan-catatan"];
      if (!sb!.ok && !denganCatatan) die(`storyboard masih punya masalah: ${sb!.masalah.join(" · ")}`);
      if (!cocokStoryboard(slug, sb!.garam, sb!.hash)) die("scene.json / caption berubah sejak storyboard dibuat — buat storyboard lagi");
      simpanSetuju(slug, sb!.hash, hashStoryboard(slug, sb!.garam, true), denganCatatan);
      log(`✔ storyboard disetujui pemilik (${sb!.adegan} adegan${denganCatatan ? `, ${sb!.masalah.length} catatan` : ""})`);
      break;
    }
    case "galeri": {
      // GALERI UJI Buku Visual Geografi: still (+ klip dengan --video) tiap andalan, dibandingkan dengan acuan pemilik
      const ids = flags.andalan ? String(flags.andalan).split(",").map((x) => x.trim()).filter(Boolean) : undefined;
      if (!daftarGaleri(ids).length) die(`andalan tidak dikenal: ${String(flags.andalan)}`);
      await jalankanGaleri({ ids, video: !!flags.video, skala: Number(flags.scale ?? 0.5) });
      const gg = gerbangGaleri();
      log(gg ? `! ${gg}` : "✔ galeri uji lulus untuk mesin ini");
      break;
    }
    case "galeri-setujui": {
      if (!dariPemilik()) die("persetujuan galeri hanya bisa dari tombol pemilik di studio");
      const arg = need(pos[0], "id andalan (pisahkan koma) atau 'semua'");
      try {
        const ok = setujuiGaleri(arg === "semua" ? "semua" : arg.split(",").map((x) => x.trim()));
        log(`✔ disetujui pemilik sebagai acuan galeri: ${ok.join(", ")}`);
      } catch (e) {
        die((e as Error).message);
      }
      break;
    }
    case "uji-pemeriksa": {
      const { ujiPemeriksa } = await import("../src/geografi/alat/uji-pemeriksa-geo.ts");
      if (ujiPemeriksa(log)) process.exit(1);
      break;
    }
    case "galeri-status": {
      const g = bacaGaleri();
      log(`mesin sekarang ${sidikMesin()} · galeri ${g ? `mesin ${g.mesin}, ${Object.keys(g.item).length} andalan` : "belum ada"}`);
      for (const [id, it] of Object.entries(g?.item ?? {})) log(`  ${id.padEnd(22)} ${it.status.padEnd(8)} ${it.ssim.join(" / ")} ${it.qa.join(" · ")}`);
      const gg = gerbangGaleri();
      log(gg ? `! ${gg}` : "✔ galeri uji lulus untuk mesin ini");
      break;
    }
    case "dengar": {
      // seluruh bunyi video (suara + musik + suasana + SFX) dalam ±10 dtk, tanpa merender gambar
      const slug = need(pos[0], "slug");
      const { campurDengar } = await import("./lib/dengar.ts");
      prepare(slug, { requireVoice: true });
      log(campurDengar(slug));
      break;
    }
    case "medan-cek": {
      // bentuk bumi asli satu tempat → 1 gambar diam (pemilik 2026-12-22): medan-cek <lat> <lon> <lebarKm> [--suasana pagi] [--az 30] [--el 14] [--danau]
      const [lat, lon, lebarKm] = pos.slice(0, 3).map(Number);
      const medan = { lat, lon, lebarKm };
      const { ensureMedanAsli } = await import("../src/geografi/alat/geo-data.ts");
      await ensureMedanAsli([medan], log);
      const serveUrl = await makeBundle(log);
      const outDir = join(ROOT, "output", "uji");
      const nama = `medan_${lat}_${lon}_${lebarKm}km`;
      await renderStills({ serveUrl, compId: "UjiMedan", inputProps: { medan, opsi: { bawahAir: !!flags["bawah-air"], ...(flags.danau ? { danau: [{ lat, lon }] } : {}) }, ke: { lat, lon }, kamera: { jarak: Number(flags.jarak ?? 34), az: Number(flags.az ?? 30), el: Number(flags.el ?? 14) }, suasana: flags.suasana as string | undefined }, frames: [5], outDir, prefix: nama, scale: 0.5, log });
      log(`✔ gambar medan asli → ${outDir} (${nama})`);
      break;
    }
    case "katalog-geo": {
      const { tulisKatalog } = await import("../src/geografi/alat/katalog.ts");
      const k = tulisKatalog();
      for (const x of k.bagian) log(`  ${x}`);
      log(`✔ katalog Geografi → engine/src/geografi/KATALOG.md + docs/katalog-geografi/index.html${k.tanpaGambar.length ? ` (belum bergambar: ${k.tanpaGambar.join(", ")})` : ""}`);
      break;
    }
    case "suara-alam": {
      const { buatSuaraAlam } = await import("../src/geografi/alat/suara-alam.ts");
      log(`✔ ${buatSuaraAlam(log)} suara alam dibuat ulang → public/pustaka/sfx/alam/`);
      break;
    }
    case "panduan-geo": {
      const { tulisPanduanGeo } = await import("../src/geografi/alat/panduan-geo.ts");
      const u = tulisPanduanGeo();
      log(u.length ? `✔ panduan Geografi diperbarui: ${u.join(", ")}` : "✔ panduan Geografi sudah sinkron dengan buku-visual.ts");
      break;
    }
    case "gerhana-data": {
      // Mesin Langit tahap 2 (2026-12-22): hitung jalur gerhana matahari → engine/public/antariksa/gerhana/<tanggal>.json
      const tgl = pos[0];
      if (!tgl || !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) throw new Error("pakai: npm run ainemo -- gerhana-data <YYYY-MM-DD>");
      const { buatDataGerhana } = await import("../src/geografi/alat/gerhana-data.ts");
      const r = await buatDataGerhana(tgl);
      const jam = (ms: number) => new Date(ms).toISOString().slice(11, 19);
      log(`✔ gerhana ${r.jenis} ${tgl}: puncak ${jam(r.puncak.t)} UT di ${r.puncak.lat.toFixed(2)}°, ${r.puncak.lon.toFixed(2)}° · totalitas terlama ${Math.floor(r.durasiMaksDtk / 60)} mnt ${Math.round(r.durasiMaksDtk % 60)} dtk · lebar jalur maks. ${r.lebarMaksKm} km · ${r.titik} titik → ${r.file}`);
      break;
    }
    case "geo-data": {
      await ensureGeoData(log, !!flags.force);
      log("✔ data peta siap di engine/public/geo");
      break;
    }
    case "uji-bumi": {
      // klip uji Geografi v2 "Bumi Sinematik" (15 dtk, Terusan Suez) — dinilai pemilik sebelum semua templat diubah
      const { UJI_BUMI_PARAMS } = await import("../src/geografi/uji/uji-bumi-params.ts");
      await ensureGeoData(log);
      await ensureBumi(log);
      await ensureDemKotak([UJI_BUMI_PARAMS], log);
      const out = join(ROOT, "output", "uji", "uji-bumi-sinematik.mp4");
      mkdirSync(join(out, ".."), { recursive: true });
      const serveUrl = await makeBundle(log);
      const r = await renderVideo({ serveUrl, compId: "UjiBumi", inputProps: { demZoom: 11 }, output: out, concurrency: Number(flags.concurrency ?? defaultConcurrency()), log });
      log(`✔ klip uji: ${out} (${r.seconds.toFixed(0)} dtk)`);
      break;
    }
    case "cek-mesin": {
      const pr = await cekMesin({ log, whisper: !flags["tanpa-whisper"], uji: !flags["tanpa-uji"] });
      if (!pr.items.find((i) => i.nama === "Mode render")?.ok && !flags["tanpa-uji"]) process.exit(1);
      break;
    }
    case "clean": {
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      if (!flags.yes) die("pembersihan menghapus folder proyek. Konfirmasi ke pengguna dulu, lalu jalankan dengan --yes");
      // --discard (tombol Bersihkan di studio, sudah dikonfirmasi pemilik): proyek tanpa video boleh dibuang
      if ((!existsSync(p.outMp4) || !existsSync(p.outSrt)) && !flags.discard) die(`output belum lengkap (${p.outMp4} / ${p.outSrt}) — batal (tambahkan --discard untuk membuang proyek yang tidak dilanjutkan)`);
      const removed: string[] = [];
      for (const d of [p.dir, p.publicDir, BUNDLE_DIR]) {
        if (existsSync(d)) {
          rmSync(d, { recursive: true, force: true });
          removed.push(d);
        }
      }
      // keputusan pemilik 2026-12-21 (semua 5 studio): hapus juga file adegan kustom `pribadi/<slug>.tsx` + registrasinya di `pribadi/index.tsx` agar nol daur ulang
      removed.push(...bersihkanAdeganPribadi(slug));
      // sisa folder sementara render Remotion
      for (const n of readdirSync(tmpdir())) {
        if (/^(remotion-|react-motion-render)/.test(n)) {
          const f = join(tmpdir(), n);
          try {
            if (statSync(f).isDirectory()) {
              rmSync(f, { recursive: true, force: true });
              removed.push(f);
            }
          } catch {
            /* dipakai proses lain — lewati */
          }
        }
      }
      const kept = [p.outMp4, p.outSrt].filter((f) => existsSync(f));
      log(`✔ dihapus:\n  ${removed.join("\n  ") || "(tidak ada)"}\n✔ disimpan: ${kept.length ? kept.join(", ") : "tidak ada video (proyek dibuang)"}`);
      break;
    }
    case "aset": {
      // indeks aset nyata: potong shot, lembar kontak, transkrip (AI melihat lembar kontak, bukan video utuh)
      const slug = need(pos[0], "slug");
      const cari = typeof flags.cari === "string" ? flags.cari : undefined;
      await indeksAset(slug, { transkrip: !!flags.transkrip, cari, pustaka: !!flags.pustaka, bahasa: flags.bahasa as string | undefined, model: flags.model as string | undefined, log });
      log(cari ? `→ baca DULU projects/${slug}/aset/temuan.md, lalu hanya lembar kontak yang memuat shot kandidat` : `→ baca projects/${slug}/aset/indeks.md lalu lihat lembar kontaknya`);
      break;
    }
    case "footage": {
      // perpustakaan footage bersama (aset-saya/footage): indeks sekali, dipakai semua proyek (kode L…)
      await indeksFootage({ transkrip: !!flags.transkrip, bahasa: flags.bahasa as string | undefined, model: flags.model as string | undefined, log });
      break;
    }
    case "ambil-aset": {
      if (typeof flags["pexels-key"] === "string") {
        saveSecret("pexels", flags["pexels-key"] as string);
        log("✔ API key Pexels disimpan (engine/.secrets.json)");
        if (!pos[0]) break;
      }
      const slug = need(pos[0], "slug");
      const urls = rest.flatMap((a, i) => (a === "--url" ? [rest[i + 1]] : a.startsWith("--url=") ? [a.slice(6)] : [])).filter(Boolean);
      const cari = rest.flatMap((a, i) => (a === "--cari" ? [rest[i + 1]] : a.startsWith("--cari=") ? [a.slice(7)] : [])).filter(Boolean);
      if (!urls.length && !cari.length) die('beri --url <artikel> dan/atau --cari "<kata kunci>"');
      const jumlah = Number(flags.jumlah ?? 6);
      const sumber = (flags.sumber as string) ?? "commons";
      const video = !!flags.video;
      for (const u of urls) {
        try {
          await ambilArtikel(slug, u, log);
        } catch (e) {
          log(`! artikel gagal: ${u} — ${(e as Error).message}`);
        }
      }
      for (const k of cari) {
        for (const s of sumber === "semua" ? ["commons", "pexels"] : [sumber]) {
          try {
            if (s === "pexels") await ambilPexels(slug, k, { jumlah, video, log });
            else await ambilCommons(slug, k, { jumlah, video, log });
          } catch (e) {
            log(`! ${s} "${k}": ${(e as Error).message}`);
          }
        }
      }
      log(`→ lanjut: npm run ainemo -- aset ${slug}   (folder: ${dirAset(slug).d})`);
      break;
    }
    case "klip": {
      const slug = need(pos[0], "slug");
      const id = need(pos[1], "id shot (mis. V2-07)");
      const r = potongKlip(slug, id, {
        mulai: typeof flags.mulai === "string" ? detik(flags.mulai) : undefined,
        selesai: typeof flags.selesai === "string" ? detik(flags.selesai) : undefined,
        suara: !!flags.suara,
        nama: flags.nama as string | undefined,
      });
      log(`✔ klip ${r.durasi.toFixed(1)} dtk → ${r.out}${r.sumber ? ` (sumber: ${r.sumber})` : " ⚠ sumber belum dicatat"}`);
      break;
    }
    case "uji-transisi": {
      // klip uji transisi modern di studio 3D (pemilik 2026-12-18) — dirender di GPU pemilik, tanpa suara
      const daftar = (pos.length ? pos : readdirSync(PROJECTS).filter((d) => d.startsWith("uji-tr-"))).filter((d) => existsSync(proj(d).scene));
      if (!daftar.length) die("tidak ada proyek uji-tr-* di projects/");
      // prepare DULU semua proyek: bundle menyalin public/ saat dibuat, jadi manifest harus sudah ada sebelum bundle
      // data berat yang dipakai templat (anatomi asli) diunduh dulu — sama seperti still/render
      if (daftar.some((d) => ANATOMI_TEMPLATES.some((k) => readFileSync(proj(d).scene, "utf8").includes(`"${k}"`)))) await ensureAnatomi(log);
      const siap = daftar.map((slug) => ({ slug, pr: prepare(slug, { requireVoice: false }).pr }));
      const serveUrl = await makeBundle(log);
      const dirOut = join(OUTPUT, "uji");
      mkdirSync(dirOut, { recursive: true });
      for (const { slug, pr } of siap) {
        const res = resolveProject(pr, [], pr.durationSec, VIDEO.fps);
        const tr = res.scenes.filter((s) => s.modernIn);
        if (!tr.length) {
          log(`! ${slug}: tidak ada transisi modern`);
          continue;
        }
        const a = Math.max(0, tr[0].from - 45);
        const b = tr[tr.length - 1].from + tr[tr.length - 1].modernIn!.T + 45;
        const out = join(dirOut, `transisi-${slug.replace(/^uji-tr-/, "")}.mp4`);
        log(`• ${slug}: ${tr.map((s) => s.modernIn!.jenis).join(", ")} (frame ${a}–${b})`);
        await renderVideo({ serveUrl, compId: "Ainemo", inputProps: { slug, style: "auto" }, output: out, concurrency: Number(flags.concurrency ?? 6), frameRange: [a, b], log });
        log(`✔ ${out}`);
      }
      break;
    }
    case "pratinjau-transisi": {
      // PRATINJAU TRANSISI (ide di-ACC pemilik 2026-12-19): satu klip ±1 dtk per jenis → public/pustaka/transisi/<jenis>.mp4,
      // diputar di studio 🎧 Pustaka → 🎞 Transisi untuk ditandai 👍 / 👎. Dirender di GPU PC pemilik (CMD), tanpa suara.
      const { JADWAL_CONTOH } = await import("../src/dokumenter/uji-transisi-daftar.ts");
      const { DURASI_TRANSISI } = await import("../src/scene/sutradara-transisi.ts");
      const dir = join(ENGINE, "public", "pustaka", "transisi");
      mkdirSync(dir, { recursive: true });
      const serveUrl = await makeBundle(log);
      const contoh = join(dir, "contoh.mp4");
      await renderVideo({ serveUrl, compId: "UjiTransisi", inputProps: {}, output: contoh, concurrency: Number(flags.concurrency ?? 6), log });
      const jadwal: { jenis: string; detik: number }[] = [];
      for (const { jenis, akhir } of JADWAL_CONTOH) {
        const T = DURASI_TRANSISI[jenis as keyof typeof DURASI_TRANSISI] ?? 15;
        const a = Math.max(0, akhir - T - 6) / VIDEO.fps;
        const lama = Math.max(1, (T + 18) / VIDEO.fps);
        const out = join(dir, `${jenis}.mp4`);
        const r = spawnSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", "-ss", a.toFixed(3), "-i", contoh, "-t", lama.toFixed(3), "-an", "-vf", "scale=360:-2", "-c:v", "libx264", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: "inherit" });
        if (r.status !== 0) die(`ffmpeg gagal memotong klip ${jenis}`);
        jadwal.push({ jenis, detik: +a.toFixed(2) });
        log(`✔ ${jenis} → public/pustaka/transisi/${jenis}.mp4`);
      }
      writeFileSync(join(dir, "jadwal.json"), JSON.stringify(jadwal, null, 2));
      log(`✔ ${jadwal.length} klip pratinjau transisi — buka studio 🎧 Pustaka → 🎞 Transisi untuk menandai 👍 / 👎`);
      break;
    }
    case "bersih": {
      // ATURAN KEBERSIHAN FOLDER (pemilik 2026-12-18): tanpa --hapus hanya laporan; --hapus setelah pemilik setuju
      const d = pindaiSampah();
      const total = d.reduce((a, x) => a + x.mb, 0);
      if (flags.json) {
        console.log(JSON.stringify({ total: +total.toFixed(2), daftar: d }));
        if (flags.hapus) hapusSampah(d);
        break;
      }
      if (!d.length) {
        log(`✔ bersih: tidak ada sampah uji (zona uji, batas umur ${UMUR_JAM} jam)`);
        break;
      }
      for (const x of d) log(`• ${x.path}  ${x.mb} MB  (${x.alasan}, ${x.umurJam} jam)`);
      if (flags.hapus) {
        hapusSampah(d);
        log(`✔ bersih: ${d.length} item dihapus, ${total.toFixed(1)} MB dibebaskan`);
      } else log(`! bersih: ${d.length} item, ${total.toFixed(1)} MB sampah uji — hapus (setelah pemilik setuju): npm run ainemo -- bersih --hapus`);
      break;
    }
    case "preflight": {
      // PREFLIGHT 3 DETIK (pemilik 2026-12-20): cek cepat font offline, aset Bumi, lock proses, RAM/paralel, ruang disk
      const studio = pos[0] && existsSync(proj(pos[0]).script) ? studioSlug(pos[0]) : ((flags.studio as string) ?? "geografi-3d");
      if (flags.siapkan) await ensureFontsLokal(log);
      const pf = jalankanPreflight(studio);
      if (flags.json) console.log(JSON.stringify(pf, null, 2));
      else {
        log(`Preflight Langkah 3 (${pf.studio}): ${pf.ok ? "✔ SIAP" : "✖ ADA MASALAH"}`);
        for (const it of pf.items) log(`  ${it.tingkat === "ok" ? "✔" : it.tingkat === "warn" ? "⚠" : "✖"} ${it.nama}: ${it.info}`);
      }
      if (!pf.ok) process.exit(1);
      break;
    }
    case "cek-kedip": {
      // pemeriksa kedip untuk video kandidat / video yang sudah dirender (tanpa render ulang)
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      const mp4 = typeof flags.video === "string" ? flags.video : existsSync(kandidatMp4(slug)) ? kandidatMp4(slug) : p.outMp4;
      if (!existsSync(mp4)) die(`video belum ada: ${mp4} — render dulu`);
      mkdirSync(p.build, { recursive: true });
      const n = periksaKedip(mp4, VIDEO.fps, jendelaTransisi(slug, styleFlag()), join(p.build, "kedip.json"), log, zonaFootage(slug, styleFlag()), zonaGantiSubtitle(slug));
      if (n) process.exitCode = 1;
      break;
    }
    case "cek-hukum": {
      // ide 4: angka bersumber + kata tuduhan berstatus hukum (galat = wajib diperbaiki sebelum render)
      const slug = need(pos[0], "slug");
      const p = proj(slug);
      if (!existsSync(p.script)) die(`script.md belum ada: ${p.script}`);
      const tm = periksaHukum(readFileSync(p.script, "utf8"), p.dir);
      for (const x of tm) log(`${x.tingkat === "galat" ? "✖" : "!"} [hukum] ${x.pesan}`);
      const g = tm.filter((x) => x.tingkat === "galat").length;
      if (g) die(`cek-hukum: ${g} galat`);
      log(`✔ cek-hukum ${slug}: lolos${tm.length ? ` (${tm.length} peringatan)` : ""}`);
      break;
    }
    case "belanja": {
      // ide 1: ambil otomatis semua kebutuhan footage di aset/belanja.json, sisanya jadi daftar cek pemilik
      const slug = need(pos[0], "slug");
      await jalankanBelanja(slug, { jumlah: Number(flags.jumlah ?? 2), log });
      break;
    }
    case "wajah": {
      const slug = need(pos[0], "slug");
      const kode = need(pos[1], "kode foto (mis. F3)");
      const r = await periksaWajah(slug, kode, log);
      log(`✔ ${r.wajah.length} wajah terdeteksi → pratinjau bernomor ${r.pratinjau}`);
      log(`→ buramkan: npm run ainemo -- foto ${slug} ${kode} --buram-wajah [--wajah 1,3]   (tanpa --wajah = semua)`);
      break;
    }
    case "cari-foto": {
      // lapis 3 Pabrik Adegan (2026-12-19): foto benda nyata CC0/CC BY → aset/.pakai (latar dipotong) + kredit otomatis
      const slug = need(pos[0], "slug");
      const kata = need(pos.slice(1).join(" "), 'kata kunci benda (bahasa Inggris lebih banyak hasil), mis. "plate of rice"');
      const { unduhFotoBebas } = await import("./lib/cari-foto.ts");
      await unduhFotoBebas(slug, kata, { nama: typeof flags.nama === "string" ? flags.nama : undefined, potong: !flags["tanpa-potong"], pilih: typeof flags.pilih === "string" ? Number(flags.pilih) : 0, log });
      break;
    }
    case "foto": {
      const slug = need(pos[0], "slug");
      const kode = need(pos[1], "kode foto (mis. F3)");
      const bw = flags["buram-wajah"] ? (typeof flags.wajah === "string" ? flags.wajah.split(",").map(Number) : null) : undefined;
      const r = await siapkanFoto(slug, kode, { potong: !!flags.potong, siluet: !!flags.siluet, buramWajah: bw, kedalaman: !!flags.kedalaman, log });
      log(`✔ foto → ${r.out}${r.sumber ? ` (sumber: ${r.sumber})` : " ⚠ sumber belum dicatat"}`);
      break;
    }
    default:
      log(`ainemo — perintah:
  new <slug> --title "…" --category "…" --duration 60|80|100|120 [--format penjelasan|mitos-fakta|what-if|how-to|kisah]
  naskah <slug>                  tulis elevenlabs/narasi.txt (siap tempel ke ElevenLabs)
  cari-foto <slug> <benda…> [--nama x] [--tanpa-potong] [--pilih n]   foto benda nyata CC0/CC BY (Openverse → Wikimedia), latar dipotong → aset/.pakai, kredit otomatis
  paket <slug>                   paket unggah 4 platform dari paket.json → output/<tanggal>/<slug>/ (satu folder dengan MP4 + SRT)
  asset-search <kata…>           cari model 3D CC0 di Poly Haven
  asset <id|skf:uid> [--res 1k]  unduh model (Poly Haven / Sketchfab) → public/assets/models/ (+ LICENSE.json)
  status <slug>                  status & langkah berikut (cek voice.mp3)
  catalog [--out file.md]        daftar objek/pose/shot/anim
  sfx                            buat ulang SFX ke public/sfx
  music <slug> [--force]         buat musik latar sesuai mood
  music-test [--out dir]         uji semua mood
  transcribe <slug> [--model large-v3-turbo] [--realign] [--narasi-dari-suara]   (--realign: pakai ulang hasil Whisper; --narasi-dari-suara: tulis ## Narasi dari transkrip)
  pindah-suara <slug>            alur "Sudah punya MP3": ganti nama folder proyek dari judul di script.md
  validate <slug>
  prepare <slug>                 salin aset ke public/ + manifest
  still <slug> [--frames 0,90] [--style s] [--scale 0.5]
  storyboard <slug> [--scale 0.25]   lembar kontak 3 gambar/adegan (hanya adegan yang berubah digambar ulang; --semua = semua) → disetujui pemilik
  setujui-storyboard <slug>      (hanya dari tombol pemilik di studio)
  galeri [--andalan a,b] [--video] [--scale 0.5]   galeri uji Buku Visual Geografi (bandingkan dengan acuan pemilik)
  galeri-setujui <id,…|semua>    (hanya dari tombol pemilik di studio)
  galeri-status                  status galeri uji & gerbang render Geografi
  uji-pemeriksa                  kasus uji tetap pemeriksa wajib Geografi (wajib lulus setelah pemeriksa diubah)
  demo [--style s] [--video]     uji engine dengan demo 4 gaya
  studio <slug> [--style s]
  geo-data [--force]   (unduh data peta Natural Earth, domain publik → public/geo)
  uji-bumi                       klip uji Geografi v2 "Bumi Sinematik" → output/uji/uji-bumi-sinematik.mp4
  cek-mesin [--tanpa-whisper] [--tanpa-uji]   (cek komputer, pilih mode GPU, render uji 3 dtk, unduh Whisper)
  render <slug> [--style s] [--concurrency 6] [--force] [--terbitkan]   (staging ke build/render-kandidat.mp4 → QA frame + kedip → 0 kedip otomatis publish ke output/; ada kedip ditahan di staging)
  terbitkan <slug> [--catatan "…"]   terbitkan kandidat render (build/render-kandidat.mp4) secara atomik ke output/ setelah pemeriksaan visual
  cek-kedip <slug> [--video file.mp4]   pemeriksa kedip untuk video yang sudah dirender (✖ + detik & posisi, laporan build/kedip.json)
  aset <slug> [--transkrip] [--cari "kata1, kata2"] [--pustaka] [--bahasa english]   indeks foto/video proyek (+ perpustakaan footage bersama); --cari = lembar kontak hanya di sekitar ucapan/catatan yang cocok + aset/temuan.md
  footage [--transkrip]          indeks perpustakaan footage bersama aset-saya/footage (sekali; dipakai semua proyek, kode LV…/LF…)
  ambil-aset <slug> [--url <artikel>]… [--cari "<kata>"]… [--sumber commons|pexels|semua] [--jumlah 6] [--video]
  ambil-aset [<slug>] --pexels-key <key>   simpan API key Pexels
  klip <slug> <id-shot> [--mulai m:ss --selesai m:ss] [--suara]   potong klip → aset/.pakai/
  foto <slug> <kode> [--potong | --siluet] [--buram-wajah [--wajah 1,3]] [--kedalaman]   siapkan foto → aset/.pakai/
  tandai <slug> <n>/<jumlah>     penanda progres: adegan ke-n selesai dibangun (dipakai AI untuk kartu progres studio)
  render-cek <slug> [--tanpa-kedip]   versi cek ½ ukuran (540×960) + cek kedip cepat sebelum render penuh
  pratinjau-transisi             klip ±1 dtk per jenis transisi → studio 🎧 Pustaka → 🎞 Transisi (tandai 👍 / 👎)
  uji-transisi [slug…]           render klip uji transisi modern proyek projects/uji-tr-* → output/uji/transisi-<studio>.mp4
  cek-hukum <slug>               penjaga hukum: angka di narasi wajib bersumber, kata tuduhan wajib berstatus hukum
  belanja <slug> [--jumlah 2]    ambil otomatis kebutuhan footage di aset/belanja.json → aset/BELANJA.md (sisa untuk pemilik)
  wajah <slug> <kode>            deteksi wajah + pratinjau bernomor (pilih wajah anak yang wajib diburamkan)
  clean <slug> --yes             hapus semua kecuali output/<slug>.mp4/.srt
  bersih [--hapus] [--json]      laporan sampah uji (aturan kebersihan folder); --hapus hanya setelah pemilik setuju
root: ${ROOT}`);
  }
};

main()
  .then(() => activity(`■ [${stamp()}] selesai`))
  .catch((e) => die((e as Error).stack ?? String(e)));
