/**
 * PENJAGA HUKUM — studio 3D Explainer Documentary (ide 4, pemilik 2026-12-18).
 * Melindungi channel dari hoaks, pencemaran nama, dan masalah privasi:
 *  1. setiap ANGKA di narasi wajib ada padanannya (selisih ≤ 2 %) di `## Sumber` script.md / aset/berita.json
 *  2. kata tuduhan (pelaku, pembunuh, koruptor, …) wajib didampingi status hukum (terduga, tersangka, terdakwa, divonis, …)
 *  3. foto/klip yang dipakai wajib tercatat sumbernya di aset/sumber.txt
 * (wajah anak diburamkan lewat `wajah` + `foto --buram-wajah`, dicek pemilik/AI pada pratinjau bernomor)
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SATUAN: Record<string, number> = { nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 };
const KALI: Record<string, number> = { ribu: 1e3, juta: 1e6, miliar: 1e9, milyar: 1e9, triliun: 1e12 };
const PECAHAN = /\b(setengah|separuh|sepertiga|seperempat|perempat|pertiga)\b/i;

export type Angka = { nilai: number; persen: boolean; teks: string; kalimat: string };

/** angka Indonesia bergaya tulisan: "22,93" "669.235" "8,07%" → number */
const angkaDigit = (s: string) => {
  const bersih = s.replace(/[^\d.,]/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(bersih)) return Number(bersih.replace(/\./g, "").replace(",", "."));
  return Number(bersih.replace(",", "."));
};

/** semua angka dalam teks (digit maupun terbilang), dengan pengali ribu/juta/… dan penanda persen */
export const cariAngka = (teks: string): Angka[] => {
  const out: Angka[] = [];
  for (const kal of teks.split(/(?<=[.!?])\s+/)) {
    const tok = kal.toLowerCase().replace(/rp\s?/g, "").split(/\s+/).map((t) => t.replace(/^[("']+|[)"'.,;:!?]+$/g, ""));
    let i = 0;
    while (i < tok.length) {
      const t = tok[i];
      let nilai: number | null = null;
      let j = i;
      if (/^\d[\d.,]*%?$/.test(t)) {
        nilai = angkaDigit(t);
        j = i + 1;
        if (t.endsWith("%")) {
          out.push({ nilai, persen: true, teks: t, kalimat: kal });
          i = j;
          continue;
        }
      } else if (t in SATUAN || /^(se(puluh|belas|ratus|ribu)|sebelas)$/.test(t)) {
        let seg = 0;
        let cur = 0;
        let total = 0;
        let dec = "";
        let koma = false;
        while (j < tok.length) {
          const w = tok[j];
          if (koma && w in SATUAN) dec += String(SATUAN[w]);
          else if (w in SATUAN) cur += SATUAN[w];
          else if (w === "sepuluh") seg += 10;
          else if (w === "sebelas") seg += 11;
          else if (w === "seratus") seg += 100;
          else if (w === "seribu") total += 1000;
          else if (w === "belas") (seg += cur + 10), (cur = 0);
          else if (w === "puluh") (seg += cur * 10), (cur = 0);
          else if (w === "ratus") (seg += cur * 100), (cur = 0);
          else if (w === "koma" && !koma) koma = true;
          else if (w in KALI) {
            const v = (seg + cur || 1) + (dec ? Number(`0.${dec}`) : 0);
            total += v * KALI[w];
            seg = cur = 0;
            dec = "";
            koma = false;
          } else break;
          j++;
        }
        nilai = total + seg + cur + (dec ? Number(`0.${dec}`) : 0);
      }
      if (nilai === null || j === i) {
        i++;
        continue;
      }
      // pengali setelah angka digit ("22,93 juta")
      if (j < tok.length && tok[j] in KALI && /^\d/.test(t)) nilai *= KALI[tok[j++]];
      const persen = tok[j] === "persen" || tok[j] === "%";
      if (persen) j++;
      if (!(PECAHAN.test(tok[j] ?? "") && nilai <= 3)) out.push({ nilai, persen, teks: tok.slice(i, j).join(" "), kalimat: kal });
      i = j;
    }
  }
  return out;
};

const pentingDicek = (a: Angka) => {
  if (a.persen) return true;
  if (a.nilai >= 1900 && a.nilai <= 2100 && Number.isInteger(a.nilai)) return false; // tahun
  return a.nilai > 12; // hitungan kecil (dua orang, tiga langkah) tidak dicek
};

const TUDUH = /\b(pelaku|pembunuh|koruptor|maling|penipu|pencuri|pemerkosa|perampok|bandar|teroris|pembobol|penjahat)\b/i;
const STATUS = /\b(terduga|tersangka|terdakwa|terpidana|divonis|vonis|putusan|diduga|dugaan|disangka|didakwa|dinyatakan bersalah|ditetapkan|menurut polisi|menurut pengadilan|belum terungkap|misterius|tak dikenal|tidak dikenal)\b/i;

export type Temuan = { tingkat: "galat" | "peringatan"; pesan: string };

export const periksaHukum = (scriptMd: string, dirProyek: string): Temuan[] => {
  const t: Temuan[] = [];
  const narasi = (scriptMd.match(/^##\s*Narasi\s*$([\s\S]*?)(?=^##\s|$(?![\s\S]))/im)?.[1] ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ").trim();
  const sumberMd = scriptMd.match(/^##\s*Sumber\s*$([\s\S]*?)(?=^##\s|$(?![\s\S]))/im)?.[1] ?? "";
  const beritaF = join(dirProyek, "aset", "berita.json");
  const berita = existsSync(beritaF) ? (JSON.parse(readFileSync(beritaF, "utf8")) as { judul: string }[]).map((b) => b.judul).join(". ") : "";
  const rekaman = /Sumber naskah:\s*suara pemilik/i.test(scriptMd);
  const acuan = cariAngka(`${sumberMd}. ${berita}`);
  if (!/https?:\/\//.test(sumberMd)) t.push({ tingkat: "galat", pesan: "## Sumber belum berisi tautan — konten berita/politik/kriminal wajib bersumber" });
  for (const a of cariAngka(narasi).filter(pentingDicek)) {
    const cocok = acuan.some((b) => Math.abs(b.nilai - a.nilai) <= Math.max(0.02 * Math.abs(b.nilai), 0.051));
    if (!cocok)
      t.push({
        tingkat: rekaman ? "peringatan" : "galat",
        pesan: `angka "${a.teks}" (${a.nilai.toLocaleString("id-ID")}${a.persen ? " %" : ""}) tidak ditemukan di ## Sumber — tulis angka + tautannya. Kalimat: "${a.kalimat.trim()}"`,
      });
  }
  for (const kal of narasi.split(/(?<=[.!?])\s+/)) {
    if (TUDUH.test(kal) && !STATUS.test(kal))
      t.push({
        tingkat: rekaman ? "peringatan" : "galat",
        pesan: `kata tuduhan "${kal.match(TUDUH)![0]}" tanpa status hukum (terduga/tersangka/terdakwa/divonis…) — risiko pencemaran nama. Kalimat: "${kal.trim()}"`,
      });
  }
  if (PECAHAN.test(narasi)) t.push({ tingkat: "peringatan", pesan: "ada angka pecahan (setengah/sepertiga/tiga perempat…) — cek manual kesesuaiannya dengan sumber" });
  return t;
};

/** file aset yang dipakai adegan tapi tidak tercatat di sumber.txt */
export const asetTanpaSumber = (dipakai: string[], sumber: Map<string, unknown>) => dipakai.filter((f) => !sumber.has(f.toLowerCase()));
