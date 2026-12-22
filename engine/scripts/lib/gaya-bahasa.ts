/**
 * Gaya bahasa naskah — ATURAN MUTLAK pemilik (2026-12-13; diperkuat 2026-12-20 untuk SEMUA studio & SEMUA alur).
 * Gaya: 1 formal · 2 informal lo-gue (asli lisan, bebas kata baku) · 3 kasar (lo-gue + KASAR saja).
 * Aturan permanen 2026-12-20 (revisi 2):
 * - Hook kuat & campuran sesuai topik: 6–16 kata (Bank 6 Pola Hook + rotasi otomatis via aset-saya/riwayat-hook.json).
 * - Khusus lo-gue (informal & kasar) Cerita Beneran:
 *   • Wajib ditulis dalam 1 paragraf utuh (tanpa baris kosong pemecah paragraf).
 *   • Wajib ada tanda koma alami untuk jeda napas TTS (anti-0-koma & anti-overkoma: hook maks. 1 koma, kalimat isi maks. 2 koma).
 * - Formal & Alur Absurd tetap memakai aturan diet koma sebelumnya (≤ 18 kata 0 koma, > 18 kata maks. 1 koma).
 * - Gaya informal & kasar (Cerita Beneran maupun Absurd): DILARANG kata baku/artikel (KATA_BAKU_INFORMAL).
 * - DILARANG analogi/perumpamaan (baku: ibarat/bayangkan/bagaikan/laksana maupun lisan: kayak/mirip/seperti + kiasan) —
 *   jelaskan proses/fakta sebenarnya secara lurus dan 100% nyambung dengan judul.
 * Rincian: CLAUDE.md & .claude/skills/ainemo/references/naskah.md.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { narrationText } from "./captions.ts";
import { ROOT } from "./paths.ts";

export const GAYA = ["formal", "informal", "kasar"] as const;
export type Gaya = (typeof GAYA)[number];
export type Alur = "beneran" | "absurd";
export const GAYA_LABEL: Record<Gaya, string> = {
  formal: "Bahasa formal",
  informal: "Bahasa informal lo-gue",
  kasar: "Bahasa informal lo-gue kata kasar",
};
/** daftar kata kasar (gaya 3 saja) — revisi pemilik 2026-12-13 */
export const KASAR = ["bego", "tolol", "idiot", "bodoh"];
/** dihapus pemilik 2026-12-13 — dilarang di semua gaya */
export const KASAR_DIHAPUS = ["kampungan", "dungu"];

/** Bank 6 pola hook campuran sesuai topik (keputusan pemilik 2026-12-20, permanen di kelima studio) */
export const POLA_HOOK = [
  { id: "skenario-kalau", label: "Skenario langsung (Kalau lo…, …)", contoh: "Kalau lo terjebak di lift yang jatuh, lompat malah bikin kepala lo hancur duluan." },
  { id: "pengandaian-gimana", label: "Pengandaian ekstrem (Gimana jadinya kalau lo…?)", contoh: "Gimana jadinya kalau lo nahan kencing sampai enam jam tiap hari?" },
  { id: "kebiasaan-setiap", label: "Kebiasaan harian (Setiap kali lo…, …)", contoh: "Setiap kali lo nenggak es teh pas gerah, pembuluh darah langit-langit mulut lo langsung kaget." },
  { id: "bongkar-mitos", label: "Bongkar anggapan (Kebanyakan orang mikir…, padahal…)", contoh: "Kebanyakan orang mikir mesin mobil wajib dipanasin lama, padahal itu malah bikin bensin lo kebuang." },
  { id: "angka-menohok", label: "Angka/waktu menohok (Cuma butuh… / Dalam…)", contoh: "Cuma butuh sembilan puluh detik tanpa oksigen sebelum sel otak lo mulai rusak permanen." },
  { id: "tanya-kontradiksi", label: "Pertanyaan / kontradiksi tajam (Kenapa…? / Yang… malah…)", contoh: "Kenapa air laut yang melimpah justru bikin tubuh lo makin dehidrasi kalau diminum?" },
] as const;
export type PolaHookId = (typeof POLA_HOOK)[number]["id"];

export type CatatanHook = { at: string; slug: string; judul: string; pola: PolaHookId; hook: string; gaya: Gaya; alur: Alur };
const HOOK_FILE = join(ROOT, "aset-saya", "riwayat-hook.json");

/** Deteksi pola hook dari kalimat pertama narasi */
export const deteksiPolaHook = (firstSent: string): PolaHookId => {
  const s = firstSent.trim();
  if (/^gimana\s+(jadinya|rasanya|kalau)\b/i.test(s)) return "pengandaian-gimana";
  if (/^(kalau|kalo)\b/i.test(s)) return "skenario-kalau";
  if (/^(setiap|tiap)\s+(kali\s+)?(lo|lu|kamu)\b/i.test(s)) return "kebiasaan-setiap";
  if (/(kebanyakan\s+orang|banyak\s+orang|selama\s+ini|lo\s+mungkin\s+(mikir|ngira)|orang-orang\s+mikir)/i.test(s)) return "bongkar-mitos";
  if (/^(cuma\s+butuh|hanya\s+butuh|dalam\s+(hitungan|waktu|\w+\s+(detik|menit|jam|hari|malam))|kurang\s+dari|lebih\s+dari|hampir\s+\w+|setiap\s+(detik|menit|jam|hari))/i.test(s)) return "angka-menohok";
  return "tanya-kontradiksi";
};

/** Baca riwayat pola hook lokal (aset-saya/riwayat-hook.json — milik pengguna, tidak ikut edisi jual) */
export const bacaRiwayatHook = (file = HOOK_FILE): CatatanHook[] => {
  try {
    const j = JSON.parse(readFileSync(file, "utf8"));
    return Array.isArray(j) ? (j as CatatanHook[]) : [];
  } catch {
    return [];
  }
};

/** Catat pola hook proyek yang lolos validasi `naskah` (menimpa slug sama bila revisi, simpan maks 60 terbaru) */
export const catatRiwayatHook = (entry: Omit<CatatanHook, "at">, file = HOOK_FILE) => {
  try {
    mkdirSync(dirname(file), { recursive: true });
    const prev = bacaRiwayatHook(file).filter((x) => x.slug !== entry.slug);
    const next = [...prev, { at: new Date().toISOString(), ...entry }].slice(-60);
    writeFileSync(file, JSON.stringify(next, null, 2), "utf8");
  } catch {
    /* pencatatan riwayat hook tidak boleh menggagalkan perintah naskah */
  }
};

/** Ringkas 3 pola hook terakhir untuk disuntikkan ke prompt AI agar pola hook tiap video terus berganti */
export const ringkasRiwayatHook = (excludeSlug?: string, file = HOOK_FILE) => {
  const recent = bacaRiwayatHook(file)
    .filter((x) => x.slug !== excludeSlug && x.gaya !== "formal" && x.alur === "beneran")
    .slice(-3);
  if (!recent.length) return "";
  const dipakai = [...new Set(recent.map((r) => r.pola))];
  const labelOf = (id: PolaHookId) => POLA_HOOK.find((p) => p.id === id)?.label ?? id;
  const saran = POLA_HOOK.filter((p) => !dipakai.includes(p.id)).map((p) => p.label);
  return `Rotasi hook otomatis — 3 video terakhir sudah memakai pola: ${dipakai.map(labelOf).join("; ")}. HINDARI mengulang pola itu; pilih pola lain dari Bank 6 Pola Hook yang paling nampol untuk topik ini${saran.length ? ` (prioritaskan: ${saran.join(" | ")})` : ""}.`;
};

/** baca "- Gaya bahasa: …" dari kepala script.md (default formal) */
export const readGaya = (md: string): Gaya => {
  const m = /^-\s*Gaya bahasa:\s*(.+)$/im.exec(md);
  const v = (m?.[1] ?? "").toLowerCase();
  if (v.includes("kasar")) return "kasar";
  if (v.includes("informal") || v.includes("lo-gue") || v.includes("lo gue")) return "informal";
  return "formal";
};

/** baca "- Alur cerita: …" dari kepala script.md (default beneran) */
export const readAlur = (md: string): Alur => (/^-\s*Alur cerita:\s*absurd/im.test(md) ? "absurd" : "beneran");
const readJudul = (md: string) => /^#\s+(.+)$/m.exec(md)?.[1]?.trim() ?? "";

const HANG = ["dan", "atau", "yang", "sebelum", "sesudah", "setelah", "kalau", "jika", "bila", "saat", "ketika", "karena", "untuk", "buat", "dengan", "di", "ke", "dari", "sampai", "hingga", "bahwa", "agar", "supaya", "tapi", "namun", "nanti"];
const w = (list: string[]) => `\\b(${list.join("|")})\\b`;
const KASAR_RE = new RegExp(w(KASAR), "gi");
const KASAR_END_RE = new RegExp(`${w(KASAR)}["'”’)]*\\s*([.!?…]|$)`, "gim");
const uniq = (a: string[]) => [...new Set(a.map((x) => x.toLowerCase()))];

/** kata & frasa baku/buku yang DILARANG di gaya informal & kasar (pemilik 2026-12-20; mudah ditambah kapan saja) */
export const KATA_BAKU_INFORMAL = [
  "tidak",
  "sudah",
  "telah",
  "jika",
  "bila",
  "apabila",
  "kemudian",
  "hanya",
  "saja",
  "sangat",
  "tetapi",
  "namun",
  "sehingga",
  "melainkan",
  "akibatnya",
  "oleh karena itu",
  "oleh sebab itu",
  "dengan demikian",
  "maka dari itu",
  "selain itu",
  "pada saat",
  "serta",
  "tersebut",
  "yakni",
  "yaitu",
  "merupakan",
  "sebaiknya",
  "seolah-olah",
  "agar",
  "supaya",
  "mengapa",
  "ketika",
  "memiliki",
  "menggunakan",
  "membuat",
  "menjadi",
  "terjadi",
  "menyebabkan",
  "disebabkan",
  "mengandung",
  "menghasilkan",
  "mengakibatkan",
  "ingin",
  "akan",
  "bersuhu",
  "anjuran",
  "kurang efektif",
  "fenomena ini disebut",
  "sesaat kemudian",
  "perlu lo tahu",
  "secara ilmiah",
  "pada dasarnya",
  "dengan kata lain",
  "sini gue kasih tahu",
  "sini gue kasih tau",
  "sini gue jelasin",
];
const BAKU_INFORMAL_RE = new RegExp(w(KATA_BAKU_INFORMAL), "gi");
const DAPAT_BAKU_RE = /\bdapat\s+(me|di|ter|ber)\w+/gi;
const GANTI_BUKAN_LOGUE_RE = /\b(anda|kamu|saya|aku)\b/gi;
const ANALOGI_RE = /\b(ibarat|ibaratnya|diibaratkan|bayangkan|bayangin|umpamakan|seumpama|bagaikan|laksana)\b/gi;
const ANALOGI_LISAN_RE =
  /\b(sama\s+kayak|mirip\s+kayak|persis\s+kayak|kayak|mirip|seperti)\s+(?:sebuah\s+|seorang\s+|seekor\s+)?(pompa\s+air|pompa|pabrik|polisi|tentara|pasukan|satpam|penjaga\s+gerbang|jalan\s+tol|tol\s+macet|komputer|baterai|aki|benteng|tameng|perisai|mobil\s+balap|roket|bom\s+waktu|medan\s+perang|pahlawan|penjahat|monster|robot|spons|saringan|tandon|waduk|alarm\s+kebakaran|sakelar\s+lampu|mesin\s+pabrik|pipa\s+mampet|lampu\s+lalu\s+lintas|gembok|kapal\s+selam)\b/gi;
const LISAN_INFORMAL_RE = /\b(nggak|gak|udah|aja|cuma|banget|bikin|soalnya|makanya|terus|pas|biar|bakal|punya|pakai|pake|gara-gara|emang|padahal|kok|sih|deh|nih|tuh|malah|doang|habis itu|nggak lama)\b/gi;

const cariAnalogi = (text: string, judul: string): string[] => {
  const out: string[] = [...(text.match(ANALOGI_RE) ?? [])];
  const jLow = judul.toLowerCase();
  for (const m of text.matchAll(ANALOGI_LISAN_RE)) {
    const benda = (m[2] ?? "").toLowerCase();
    const frasa = m[0];
    if (benda && jLow.includes(benda) && !/^(sama|mirip|persis)\s+kayak/i.test(frasa)) continue;
    out.push(frasa);
  }
  return uniq(out);
};

export const checkGaya = (md: string) => {
  const gaya = readGaya(md);
  const alur = readAlur(md);
  const judul = readJudul(md);
  const isLogueBeneran = gaya !== "formal" && alur === "beneran";
  const text = narrationText(md);
  const err: string[] = [];
  const warn: string[] = [];
  const paragrafList = text.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean);
  const sentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const words = (x: string) => x.split(/\s+/).filter(Boolean).length;
  const totalWords = words(text);

  // ---------------- 1 paragraf utuh (khusus lo-gue informal & kasar cerita beneran, pemilik 2026-12-20)
  if (isLogueBeneran && paragrafList.length > 1)
    err.push(`narasi lo-gue cerita beneran wajib ditulis dalam 1 paragraf utuh (sekarang ${paragrafList.length} paragraf) — gabungkan tanpa baris kosong pemecah paragraf`);

  // ---------------- kata kasar
  const found = text.match(KASAR_RE) ?? [];
  const removed = text.match(new RegExp(w(KASAR_DIHAPUS), "gi")) ?? [];
  if (removed.length) err.push(`kata ${uniq(removed).join(", ")} sudah dihapus dari daftar — pakai hanya: ${KASAR.join(", ")}`);
  if (gaya !== "kasar" && found.length) err.push(`kata kasar (${uniq(found).join(", ")}) hanya boleh di gaya "kasar" — gaya naskah ini "${gaya}"`);
  if (gaya === "kasar") {
    const ends = [...text.matchAll(KASAR_END_RE)].map((m) => m[1].toLowerCase());
    if (ends.length) err.push(`kata kasar di akhir kalimat dilarang: ${ends.join(", ")} — pindahkan ke tengah kalimat`);
    const forced = [...text.matchAll(new RegExp(`\\bjangan\\s+(sok\\s+)?${w(KASAR)}`, "gi"))].map((m) => m[0]);
    if (forced.length) err.push(`kata kasar dipaksakan (pola "Jangan <kata kasar>"): ${forced.join(", ")} — kata kasar wajib menyatu di klausa argumentasi/sebab-akibat/sanggahan`);
    const ARGUMEN = /\b(karena|soalnya|jadi|makanya|padahal|tapi|justru|bukan|kalau|bikin|artinya|gara-gara)\b/i;
    for (const sent of sentences)
      if (new RegExp(w(KASAR), "i").test(sent) && !ARGUMEN.test(sent)) warn.push(`cek ulang: kata kasar mungkin di luar klausa argumentasi/sebab-akibat/sanggahan: «${sent.slice(0, 70)}» (tulis ulang, jangan menambah "karena" secara paksa)`);
  }

  // ---------------- gaya formal vs informal lo-gue asli (diperkuat 2026-12-20, SEMUA studio & alur)
  if (gaya !== "formal") {
    if (!/\b(lo|lu|gue|gua)\b/i.test(text)) err.push(`gaya "${gaya}" wajib memakai sapaan lo/gue`);
    const gantiSalah = text.match(GANTI_BUKAN_LOGUE_RE) ?? [];
    if (gantiSalah.length) err.push(`gaya "${gaya}" wajib lo-gue — dilarang kata ganti baku/lain (${uniq(gantiSalah).join(", ")})`);
    const baku: string[] = [...(text.match(BAKU_INFORMAL_RE) ?? []), ...(text.match(DAPAT_BAKU_RE) ?? [])];
    // "lalu" sebagai kata sambung dilarang (kecuali frasa waktu lampau "tahun lalu" & "lalu lintas")
    const tanpaLaluSah = text.replace(/\b(tahun|bulan|minggu|hari|jam|menit|detik|abad|zaman|masa|periode)\s+lalu\b|\blalu\s+lintas\b/gi, "");
    const laluSalah = tanpaLaluSah.match(/\blalu\b/gi) ?? [];
    if (laluSalah.length) baku.push("lalu");
    if (baku.length)
      err.push(
        `gaya "${gaya}" dilarang pakai kata/frasa baku (${uniq(baku).join(", ")}) — pakai bahasa lo-gue asli (udah, nggak, kalau, terus/habis itu, cuma, aja, banget, biar, pas, bakal, bikin, jadi, kejadian, punya, pakai, berisi, bisa, soalnya, makanya, belum lagi)`,
      );
    const lisanCount = (text.match(LISAN_INFORMAL_RE) ?? []).length;
    if (totalWords >= 80 && lisanCount < 4)
      warn.push(`gaya "${gaya}" masih terasa kaku (diksi lisan lo-gue cuma ${lisanCount}) — tulis ulang supaya mengalir seperti ngobrol asli, bukan teks baku yang diganti lo`);
  } else {
    if (/\b(lo|lu|gue|gua)\b/i.test(text)) warn.push(`gaya "formal" sebaiknya tanpa lo/gue — cek ulang`);
    if (/\bAnda\b/.test(text)) warn.push(`gaya "formal" pakai sapaan "kamu", bukan "Anda"`);
  }

  // ---------------- tanpa analogi (baku & lisan; keputusan pemilik 2026-12-20, SEMUA gaya & SEMUA studio)
  const analogi = cariAnalogi(text, judul);
  if (analogi.length) err.push(`dilarang memakai analogi/perumpamaan (${analogi.join(", ")}) — jelaskan proses/fakta sebenarnya secara lurus dan nyambung dengan judul`);

  // ---------------- hook kuat campuran (6–16 kata) & koma cerdas (revisi pemilik 2026-12-20)
  const firstSent = sentences[0] ?? "";
  const firstWords = words(firstSent);
  const polaHook = deteksiPolaHook(firstSent);
  if (firstWords < 6 || firstWords > 16)
    err.push(`hook (kalimat pertama) ${firstWords} kata — wajib 6–16 kata (kuat, langsung nampol${isLogueBeneran ? ", boleh maksimal 1 koma alami" : ", tanpa koma"})`);
  if (/^(halo|hai|pernah nggak|pernah gak|pernahkah|tahukah|di video ini|kali ini)\b/i.test(firstSent))
    err.push(`hook pembuka lemah/template («${firstSent.slice(0, 60)}») — pakai variasi hook kuat sesuai topik (mis. "Kalau lo…", "Gimana jadinya kalau lo…", "Setiap kali lo…", kontradiksi tajam)`);
  if (/^lagi\s+\S+.*?\blo\s+langsung\b/i.test(firstSent))
    warn.push(`hook terasa datar/mengulang judul («${firstSent.slice(0, 60)}») — buat lebih singkat, tajam, dan memancing rasa penasaran`);

  const PEMBUKA = /^(eh|nah|tapi|terus|lalu|soalnya|makanya|awalnya|akhirnya|gara-gara itu)\s*,/i;
  let pendek = 0;
  let totalKoma = 0;
  sentences.forEach((sent, idx) => {
    const n = words(sent);
    const koma = (sent.match(/,/g) ?? []).length;
    totalKoma += koma;
    const cut = `«${sent.slice(0, 60)}${sent.length > 60 ? "…" : ""}»`;
    if (n < 8) pendek++;
    if (PEMBUKA.test(sent)) err.push(`koma setelah kata sambung pembuka dilarang: ${cut}`);
    else if (isLogueBeneran) {
      // lo-gue cerita beneran: koma wajib hadir natural; hook maks. 1 koma, kalimat isi maks. 2 koma
      if (idx === 0 && koma > 1) err.push(`hook maksimal 1 koma alami (ada ${koma}): ${cut}`);
      else if (idx > 0 && koma > 2) err.push(`kalimat ${n} kata maksimal 2 koma agar napas TTS tidak patah-patah (ada ${koma}): ${cut}`);
    } else {
      // formal & absurd: aturan diet koma lama tetap dipertahankan
      if (n <= 18 && koma > 0) err.push(`kalimat ${n} kata wajib tanpa koma (kalimat sampai 18 kata harus mengalir tanpa jeda koma): ${cut}`);
      else if (n > 18 && koma > 1) err.push(`kalimat ${n} kata maksimal 1 koma (ada ${koma}): ${cut}`);
    }
    if (n > 22) warn.push(`kalimat ${n} kata terlalu panjang untuk satu napas: ${cut}`);
  });
  if (isLogueBeneran) {
    // validator koma cerdas (anti-0-koma & anti-overkoma) khusus lo-gue cerita beneran
    const minKoma = totalWords >= 80 ? Math.max(2, Math.floor(totalWords / 55)) : totalWords >= 25 ? 1 : 0;
    if (totalWords >= 25 && totalKoma === 0)
      err.push(`narasi lo-gue cerita beneran wajib memakai tanda koma alami untuk jeda napas TTS (sekarang 0 koma) — tambahkan koma natural di pemisah klausa seperti "Kalau lo…, …", "Pas…, …", atau sebelum "soalnya/biar/sementara/padahal"`);
    else if (minKoma > 0 && totalKoma < minKoma)
      err.push(`narasi lo-gue cerita beneran terlalu kering koma (${totalKoma} koma untuk ${totalWords} kata, minimal ${minKoma}) — tambahkan jeda koma alami di pemisah klausa agar aliran suara lebih natural`);
    if (totalWords >= 80 && totalKoma > Math.ceil(totalWords / 9))
      warn.push(`tanda koma terlalu rapat (${totalKoma} koma untuk ${totalWords} kata) — kurangi sedikit agar suara tidak terasa patah-patah`);
  }
  if (sentences.length && pendek / sentences.length > 0.35) warn.push(`kalimat sangat pendek (< 8 kata) ${pendek} dari ${sentences.length} — seimbangkan ritme agar tetap mengalir mulus`);
  const tailText = text.trim();
  const lastWord = (tailText.replace(/[.!?…"'”’)\s]+$/u, "").split(/\s+/).pop() ?? "").toLowerCase();
  if (!/[.!?]["'”’)]*$/u.test(tailText) || /…["'”’)]*$/u.test(tailText) || HANG.includes(lastWord)) err.push(`akhir narasi menggantung («…${tailText.slice(-40)}») — kalimat terakhir harus utuh & tuntas`);

  // ---------------- alur cerita absurd (pemilik 2026-12-15, references/alur-absurd.md)
  if (alur === "absurd") {
    const dur = Number(/^-\s*Durasi:\s*(\d+)/im.exec(md)?.[1] ?? 80);
    const R: Record<number, [number, number]> = { 60: [130, 140], 80: [175, 185], 100: [220, 230], 120: [265, 275] };
    const [lo, hi] = R[dur] ?? R[80];
    const n = text.split(/\s+/).filter(Boolean).length;
    if (n < lo || n > hi) err.push(`alur absurd ${dur} dtk wajib ${lo}–${hi} kata (sekarang ${n})`);
    if (/[!"“”*#]|\p{Extended_Pictographic}/u.test(text)) err.push("alur absurd wajib bersih untuk TTS: tanpa tanda seru, tanda kutip, bintang, emoji, atau simbol markdown");
    if (/^\s*(halo|hai)\b|tahukah kamu|halo guys/i.test(text)) err.push("alur absurd: dilarang salam pembuka / \"Tahukah kamu\"");
    if (/selamat, (kamu|lo) (udah|sudah)|habis ini mau kita bongkar|like dan subscribe|subscribe|kolom komentar/i.test(text)) err.push("alur absurd: dilarang penutup template / ajakan like & subscribe");
    if (gaya === "kasar" && found.length > 4) err.push(`alur absurd gaya kasar: maksimal 4 kata kasar (sekarang ${found.length})`);
    if (/\bAnda\b/.test(text)) err.push("alur absurd: dilarang kata ganti \"Anda\" di gaya bahasa mana pun");
    // editor anti-ceramah (pemilik 2026-12-15): gaya guru les & angka teknis dilarang di alur absurd
    const ceramah = text.match(/sini (gue|aku|saya) (kasih tau|kasih tahu|jelasin|jelaskan)|bedanya dengan|perlu (kamu|lo) (tahu|tau)|secara (ilmiah|teknis)|pada dasarnya|dengan kata lain/gi) ?? [];
    if (ceramah.length) err.push(`alur absurd: gaya ceramah/guru dilarang (${uniq(ceramah).join(", ")})`);
    const satuan = text.match(/\b(watt|kilowatt|derajat|celsius|celcius|kelvin|joule|volt|ampere|kalori)\b/gi) ?? [];
    if (satuan.length) err.push(`alur absurd: angka/satuan teknis dilarang (${uniq(satuan).join(", ")})`);
    const umpat = text.match(/\b(anjir|anjing|anjrit|sialan|sial|mampus|misuh|bangsat|brengsek|bajingan|goblok|kampret|tai)\b/gi) ?? [];
    if (umpat.length) err.push(`alur absurd: umpatan di luar daftar resmi dilarang (${uniq(umpat).join(", ")}) — hanya ${KASAR.join(", ")}`);
  }
  return { gaya, alur, judul, polaHook, firstSent, err, warn };
};
