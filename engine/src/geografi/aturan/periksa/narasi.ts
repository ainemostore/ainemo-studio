/**
 * PEMERIKSA GEOGRAFI · bagian NARASI (dipecah Gelombang 0B, 2026-12-22): membaca kalimat dari caption & mencocokkan nama
 * (negara, benua, kota, benda) dengan kata yang diucapkan. Murni (tanpa React/three/fs).
 */
import { ALIAS, type Negara } from "../../bumi/geo-core.ts";
import type { CaptionWord } from "../../../scene/schema.ts";

export type KotaRingkas = { n: string; a3: string; lat: number; lon: number };

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");

/** nama benua (Natural Earth `c`) → nama Indonesia yang dianggap menyebut benua itu */
export const BENUA_ID: Record<string, string[]> = {
  Africa: ["afrika"],
  Europe: ["eropa"],
  Asia: ["asia"],
  "North America": ["amerikautara", "amerika"],
  "South America": ["amerikaselatan", "amerikalatin", "amerika"],
  Oceania: ["oseania", "pasifik"],
  Antarctica: ["antartika", "antarktika"],
};
export const NAMA_BENUA = new Set(Object.values(BENUA_ID).flat());

/** kalimat narasi (dari caption per kata) dengan waktunya */
export const kalimatCaption = (captions: CaptionWord[]) => {
  const out: { mulai: number; akhir: number; kata: string[]; teks: string }[] = [];
  let cur: CaptionWord[] = [];
  const tutup = () => {
    if (!cur.length) return;
    out.push({ mulai: cur[0].startMs / 1000, akhir: cur[cur.length - 1].endMs / 1000, kata: cur.map((c) => c.text), teks: cur.map((c) => c.text.trim()).join(" ") });
    cur = [];
  };
  for (const c of captions) {
    cur.push(c);
    if (/[.?!]["”']?\s*$/.test(c.text.trim())) tutup();
  }
  tutup();
  return out;
};

/** token narasi ter-normalisasi (+ versi tanpa akhiran -nya/-lah/-pun) */
export const tokenNarasi = (kata: string[]) => {
  const t = kata.map((k) => norm(k)).filter(Boolean);
  return [t, t.map((x) => (x.length > 5 ? x.replace(/(nya|lah|pun)$/, "") : x))];
};
/** apakah `kunci` (nama ter-normalisasi tanpa spasi) muncul sebagai 1–5 kata berurutan */
export const muncul = (kunci: string, daftar: string[][]) => {
  if (!kunci) return false;
  for (const t of daftar)
    for (let i = 0; i < t.length; i++) {
      let s = "";
      for (let k = i; k < Math.min(t.length, i + 5); k++) {
        s += t[k];
        if (s === kunci) return true;
        if (s.length >= kunci.length) break;
      }
    }
  return false;
};
export const namaNegara = (x: Negara) => {
  const v = new Set([x.id, x.n, x.en].filter(Boolean).map(norm));
  for (const [k, a3] of Object.entries(ALIAS)) if (a3 === x.a3 && k.length >= 3) v.add(k);
  return [...v];
};

/** nama tampil (label) benda/kota/kawah → bentuk pendek yang wajar diucapkan: "Kawah Gale (Curiosity)" → gale */
export const namaPendek = (nama: string) => nama.replace(/\(.*?\)/g, "").replace(/^\s*(kawah|cekungan|komet|asteroid|wahana)\s+/i, "").trim();
export const list = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : "")).filter(Boolean) : typeof v === "string" && v ? [v] : []);
