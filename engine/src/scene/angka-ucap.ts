/**
 * ANGKA DIUCAPKAN (pemilik 2026-12-17, pemeriksa nomor 2): membaca angka yang diucapkan narasi dari caption per kata
 * ("tujuh belas juta seratus ribu", "seribu lima ratus enam puluh sembilan", "tiga puluh koma tiga tujuh", "1569", "17,1"),
 * lalu mencari kapan angka HUD sebuah adegan diucapkan. Dipakai validator (angka HUD wajib diucapkan di adegannya) dan
 * timing (hitungan HUD penuh TEPAT saat angkanya diucapkan, bukan masih "0,0" atau setengah jalan).
 * Murni (tanpa React/three).
 */
import type { CaptionWord } from "./schema.ts";

const DIGIT: Record<string, number> = { nol: 0, kosong: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 };
const SE: Record<string, number> = { sepuluh: 10, sebelas: 11, seratus: 100, seribu: 1000, sejuta: 1e6, semiliar: 1e9 };
const BESAR: Record<string, number> = { ribu: 1e3, juta: 1e6, miliar: 1e9, milyar: 1e9, triliun: 1e12 };

const bersih = (w: string) =>
  w
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N},.]+/gu, "")
    .replace(/[.,]+$/, "");

export type AngkaUcap = { nilai: number; mulaiMs: number; teks: string };

const isAngkaKata = (w: string) => w in DIGIT || w in SE || w in BESAR || w === "belas" || w === "puluh" || w === "ratus" || w === "koma" || w === "setengah";

/** semua angka yang diucapkan di rangkaian kata (urut waktu) */
export const angkaDiucapkan = (kata: { text: string; startMs: number }[]): AngkaUcap[] => {
  const out: AngkaUcap[] = [];
  let i = 0;
  while (i < kata.length) {
    const w0 = bersih(kata[i].text);
    // angka tertulis: 1569, 17,1, 30.37, 2.500.000
    if (/^\d/.test(w0)) {
      const s = w0.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
      const v = parseFloat(s);
      if (Number.isFinite(v)) {
        let nilai = v;
        const m0 = kata[i].startMs;
        const t0 = kata[i].text.trim();
        const next = bersih(kata[i + 1]?.text ?? "");
        if (next in BESAR) {
          nilai *= BESAR[next];
          i++;
        }
        out.push({ nilai, mulaiMs: m0, teks: t0 });
      }
      i++;
      continue;
    }
    if (!isAngkaKata(w0) || w0 === "koma" || w0 === "belas" || w0 === "puluh" || w0 === "ratus" || w0 in BESAR) {
      i++;
      continue;
    }
    // rangkaian kata angka
    const mulai = i;
    let total = 0;
    let kini = 0;
    // digit terakhir yang belum diberi pengali ("tujuh" sebelum "belas/puluh/ratus")
    let d: number | null = null;
    let desimal = "";
    let koma = false;
    let setengah = false;
    while (i < kata.length) {
      const w = bersih(kata[i].text);
      if (koma) {
        if (w in DIGIT) {
          desimal += String(DIGIT[w]);
          i++;
          continue;
        }
        break;
      }
      if (w in DIGIT) {
        if (d !== null) break; // "dua tiga" = dua angka terpisah
        d = DIGIT[w];
        kini += d;
      } else if (w in SE) {
        if (d !== null) break;
        if (SE[w] >= 1000) {
          total += kini + SE[w];
          kini = 0;
        } else kini += SE[w];
      } else if (w === "belas" || w === "puluh" || w === "ratus") {
        if (d === null) break;
        kini += (w === "belas" ? 10 : w === "puluh" ? d * 9 : d * 99);
        d = null;
      } else if (w in BESAR) {
        total += (kini || 1) * BESAR[w];
        kini = 0;
        d = null;
      } else if (w === "koma") {
        koma = true;
      } else if (w === "setengah") {
        setengah = true;
        i++;
        break;
      } else break;
      i++;
    }
    let nilai = total + kini + (desimal ? parseFloat(`0.${desimal}`) : 0) + (setengah ? 0.5 : 0);
    if (setengah && total + kini === 0) nilai = 0.5;
    // "tiga puluh koma tiga juta", "satu setengah juta": pengali besar setelah pecahan
    const lanjut = bersih(kata[i]?.text ?? "");
    if ((koma || setengah) && lanjut in BESAR && kini > 0) {
      nilai = total + (nilai - total) * BESAR[lanjut];
      i++;
    }
    out.push({ nilai, mulaiMs: kata[mulai].startMs, teks: kata.slice(mulai, i).map((k) => k.text.trim()).join(" ") });
    if (i === mulai) i++;
  }
  return out;
};

/** angka ucapan cocok dengan angka HUD: sama (±12 %) atau sama setelah satuan ribu/juta/miliar (17.100.000 ≈ 17,1 JUTA) */
export const angkaCocok = (ucap: number, hud: number) => {
  if (hud === 0 || ucap === 0) return Math.abs(ucap - hud) < 1e-9;
  const r = Math.abs(ucap / hud);
  const k = Math.round(Math.log10(r) / 3) * 3;
  return Math.abs(Math.log10(r) - k) <= Math.log10(1.12);
};

/** angka HUD adegan (hud / hudMedan / hudGlobe) — null bila HUD tanpa angka */
export const angkaHud = (params: Record<string, unknown>): number | null => {
  for (const k of ["hud", "hudMedan", "hudGlobe"]) {
    const h = params[k] as { angka?: unknown } | undefined;
    if (h && typeof h === "object" && Number.isFinite(Number(h.angka)) && h.angka !== null && h.angka !== undefined) return Number(h.angka);
  }
  return null;
};

/** kapan (ms, absolut) angka HUD diucapkan di jendela [dariMs, sampaiMs]; null = tidak diucapkan */
export const waktuUcapAngka = (captions: CaptionWord[], hud: number, dariMs: number, sampaiMs: number) => {
  const kata = captions.filter((c) => c.startMs >= dariMs - 50 && c.startMs < sampaiMs);
  const hit = angkaDiucapkan(kata).find((a) => angkaCocok(a.nilai, hud));
  return { hit: hit ?? null, semua: angkaDiucapkan(kata) };
};
