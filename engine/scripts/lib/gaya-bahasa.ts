/**
 * Gaya bahasa naskah — ATURAN MUTLAK pemilik (2026-12-13; standar "edukasi absurd" 2026-12-14 DIBATALKAN pemilik).
 * Gaya: 1 formal · 2 informal lo-gue (tanpa kata kasar) · 3 kasar (lo-gue + KASAR saja).
 * `naskah` MENOLAK (err): kata kasar di luar gaya 3, di akhir kalimat, pola "Jangan <kata kasar>", akhir menggantung.
 * Hal yang butuh penilaian hanya MEMPERINGATKAN (warn). Rincian: .claude/skills/ainemo/references/naskah.md.
 */
import { narrationText } from "./captions.ts";

export const GAYA = ["formal", "informal", "kasar"] as const;
export type Gaya = (typeof GAYA)[number];
export const GAYA_LABEL: Record<Gaya, string> = {
  formal: "Bahasa formal",
  informal: "Bahasa informal lo-gue",
  kasar: "Bahasa informal lo-gue kata kasar",
};
/** daftar kata kasar (gaya 3 saja) — revisi pemilik 2026-12-13 */
export const KASAR = ["bego", "tolol", "idiot", "bodoh"];
/** dihapus pemilik 2026-12-13 — dilarang di semua gaya */
export const KASAR_DIHAPUS = ["kampungan", "dungu"];

/** baca "- Gaya bahasa: …" dari kepala script.md (default formal) */
export const readGaya = (md: string): Gaya => {
  const m = /^-\s*Gaya bahasa:\s*(.+)$/im.exec(md);
  const v = (m?.[1] ?? "").toLowerCase();
  if (v.includes("kasar")) return "kasar";
  if (v.includes("informal") || v.includes("lo-gue") || v.includes("lo gue")) return "informal";
  return "formal";
};

const HANG = ["dan", "atau", "yang", "sebelum", "sesudah", "setelah", "kalau", "jika", "bila", "saat", "ketika", "karena", "untuk", "buat", "dengan", "di", "ke", "dari", "sampai", "hingga", "bahwa", "agar", "supaya", "tapi", "namun", "nanti"];
const w = (list: string[]) => `\\b(${list.join("|")})\\b`;
const KASAR_RE = new RegExp(w(KASAR), "gi");
const KASAR_END_RE = new RegExp(`${w(KASAR)}["'”’)]*\\s*([.!?…]|$)`, "gim");
const uniq = (a: string[]) => [...new Set(a.map((x) => x.toLowerCase()))];

export const checkGaya = (md: string) => {
  const gaya = readGaya(md);
  const text = narrationText(md);
  const err: string[] = [];
  const warn: string[] = [];
  const sentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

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
    const ARGUMEN = /\b(karena|soalnya|jadi|makanya|padahal|tapi|justru|bukan|kalau|bikin|artinya)\b/i;
    for (const sent of sentences)
      if (new RegExp(w(KASAR), "i").test(sent) && !ARGUMEN.test(sent)) warn.push(`cek ulang: kata kasar mungkin di luar klausa argumentasi/sebab-akibat/sanggahan: «${sent.slice(0, 70)}» (tulis ulang, jangan menambah "karena" secara paksa)`);
  }

  // ---------------- gaya formal / informal
  if (gaya !== "formal" && !/\b(lo|lu|gue|gua)\b/i.test(text)) warn.push(`gaya "${gaya}" tapi tidak ada sapaan lo/gue`);
  if (gaya === "formal" && /\b(lo|lu|gue|gua)\b/i.test(text)) warn.push(`gaya "formal" sebaiknya tanpa lo/gue — cek ulang`);

  // ---------------- ritme kalimat & diet koma (revisi pemilik 2026-12-15; revisi koma malam: kalimat sampai 18 kata tanpa koma di seluruh narasi)
  const words = (x: string) => x.split(/\s+/).filter(Boolean).length;
  const firstWords = words(sentences[0] ?? "");
  if (firstWords < 12 || firstWords > 18) err.push(`hook (kalimat pertama) ${firstWords} kata — wajib 12–18 kata dalam 1 kalimat utuh`);
  const PEMBUKA = /^(eh|nah|tapi|terus|lalu|soalnya|makanya|awalnya|akhirnya|gara-gara itu)\s*,/i;
  let pendek = 0;
  for (const sent of sentences) {
    const n = words(sent);
    const koma = (sent.match(/,/g) ?? []).length;
    const cut = `«${sent.slice(0, 60)}${sent.length > 60 ? "…" : ""}»`;
    if (n < 10) pendek++;
    if (PEMBUKA.test(sent)) err.push(`koma setelah kata sambung pembuka dilarang: ${cut}`);
    else if (n <= 18 && koma > 0) err.push(`kalimat ${n} kata wajib tanpa koma (kalimat sampai 18 kata harus mengalir tanpa jeda koma): ${cut}`);
    else if (n > 18 && koma > 1) err.push(`kalimat ${n} kata maksimal 1 koma (ada ${koma}): ${cut}`);
    if (n > 22) warn.push(`kalimat ${n} kata terlalu panjang untuk satu napas: ${cut}`);
  }
  if (sentences.length && pendek / sentences.length > 0.25) warn.push(`kalimat pendek (< 10 kata) ${pendek} dari ${sentences.length} — pakai hanya sesekali untuk penekanan`);
  const tailText = text.trim();
  const lastWord = (tailText.replace(/[.!?…"'”’)\s]+$/u, "").split(/\s+/).pop() ?? "").toLowerCase();
  if (!/[.!?]["'”’)]*$/u.test(tailText) || /…["'”’)]*$/u.test(tailText) || HANG.includes(lastWord)) err.push(`akhir narasi menggantung («…${tailText.slice(-40)}») — kalimat terakhir harus utuh & tuntas`);
  // ---------------- alur cerita absurd (pemilik 2026-12-15, references/alur-absurd.md)
  if (/^-\s*Alur cerita:\s*absurd/im.test(md)) {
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
    if (gaya !== "formal") {
      const kaku = text.match(/\b(melainkan|sehingga|namun|akibatnya|oleh karena itu|menghasilkan|mengakibatkan)\b/gi) ?? [];
      if (kaku.length) err.push(`alur absurd gaya ${gaya}: dilarang kata sambung kaku (${uniq(kaku).join(", ")})`);
    }
  }
  return { gaya, err, warn };
};
