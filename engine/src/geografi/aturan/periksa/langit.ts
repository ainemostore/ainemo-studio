/**
 * PEMERIKSA GEOGRAFI · modul MESIN LANGIT (dipecah Gelombang 0B, 2026-12-22): 15 templat antariksa. Murni (tanpa React/three/fs).
 */
import { cariNegara } from "../../bumi/geo-core.ts";
import { BENDA_LANGIT, cariBenda, FITUR, KAWAH, KOMET, kunciLangit, WAHANA } from "../../data/antariksa-data.ts";
import { ANDALAN_ANTARIKSA } from "../buku-visual.ts";
import type { ModulPeriksa } from "./modul.ts";
import { list, muncul, namaNegara, namaPendek, norm, tokenNarasi } from "./narasi.ts";

export const TEMPLAT_LANGIT = new Set(ANDALAN_ANTARIKSA.map((a) => a.templat));

const periksa: ModulPeriksa["periksa"] = ({ id, s, p, teksKal, tok, cek, kalimat, judul, sampaiDtk, negara, errors }) => {
  const c = s.cinematic ?? "";
  // Mesin Langit (2026-12-22; diperluas ke KE-15 templat 2026-12-22, Gelombang 0A): semua yang diberi label/pin di layar WAJIB
  // disebut di narasi (aturan no. 12a). Pokok cerita (komet, wahana, kawah) cukup sudah diperkenalkan di judul / kalimat
  // sebelumnya karena wajar dirujuk "komet itu"; benda, kota, fitur, dan negara tempel wajib di kalimat adegannya sendiri.
  const tampil = (nama: string, jenis: string) =>
    errors.push(`${id}: ${jenis} ${nama} tampil di layar tetapi tidak disebut di narasi adegan ini («${teksKal.slice(0, 120)}…») — tampilkan hanya yang disebut`);
  const pakaiBenda = ["planet-dekat", "deret-planet", "orbit-tatasurya", "terbang-planet"].includes(c);
  const daftar = [...(pakaiBenda ? (Array.isArray(p.benda) ? p.benda : p.benda ? [p.benda] : []) : []), ...(pakaiBenda && Array.isArray(p.sorot) ? p.sorot : [])];
  for (const x of daftar) if (!cariBenda(x)) errors.push(`${id}: benda langit "${String(x)}" tidak dikenal Mesin Langit (pakai: ${Object.values(BENDA_LANGIT).map((b) => b.nama).join(", ")})`);
  if (cek) {
    const teksK = teksKal.toLowerCase();
    const hilang = daftar
      .map((x) => cariBenda(x))
      .filter((b): b is NonNullable<ReturnType<typeof cariBenda>> => !!b)
      .filter((b) => ![b.nama, ...b.alias].some((n) => new RegExp(`\\b${n.toLowerCase()}(nya)?\\b`).test(teksK)));
    if (hilang.length) errors.push(`${id}: ${hilang.map((b) => b.nama).join(", ")} tampil di layar tetapi tidak disebut di narasi adegan ini («${teksKal.slice(0, 120)}…») — tampilkan hanya benda langit yang disebut`);
  }
  // pokok cerita: preset harus dikenal + sudah diperkenalkan
  const pokok = (nilai: unknown, tabel: Record<string, { nama: string }>, jenis: string) => {
    const nama = nilai && typeof nilai === "object" ? String((nilai as { nama?: unknown }).nama ?? "") : tabel[kunciLangit(nilai)]?.nama;
    if (!nama) {
      errors.push(`${id}: ${jenis} "${typeof nilai === "object" ? JSON.stringify(nilai) : String(nilai)}" tidak dikenal (pakai: ${Object.keys(tabel).join(", ")}, atau objek dengan "nama")`);
      return;
    }
    if (!cek) return;
    const sampaiSini = kalimat.filter((k) => k.mulai < sampaiDtk - 0.05).flatMap((k) => k.kata);
    const tokS = tokenNarasi([...(judul).split(/\s+/), ...sampaiSini]);
    if (!muncul(norm(namaPendek(nama)), tokS)) tampil(nama, jenis);
  };
  if (c === "lintasan-komet" && p.benda !== undefined) pokok(p.benda, KOMET, "komet/asteroid");
  if (c === "kawah-tumbukan" && p.kawah !== undefined) pokok(p.kawah, KAWAH, "kawah");
  if (c === "lintasan-wahana" && (p.nama ?? p.wahana) !== undefined) pokok(typeof p.nama === "string" ? { nama: p.nama } : p.wahana, WAHANA, "wahana");
  // fitur permukaan: pin + label
  if (c === "terbang-planet") {
    const tabel = FITUR[cariBenda(p.benda)?.id ?? ""] ?? {};
    for (const x of [p.dari, p.ke, ...(Array.isArray(p.fitur) ? p.fitur : p.fitur ? [p.fitur] : [])])
      if (typeof x === "string" && !tabel[kunciLangit(x)]) errors.push(`${id}: fitur "${x}" tidak dikenal di ${String(p.benda)} (pakai: ${Object.keys(tabel).join(", ") || "{lat, lon}"})`);
    if (cek)
      for (const x of list(p.fitur)) {
        const f = tabel[kunciLangit(x)];
        if (f && !muncul(norm(namaPendek(f.nama)), tok)) tampil(f.nama, "fitur");
      }
  }
  // pin kota
  if (cek) for (const k of Array.isArray(p.kota) ? p.kota : []) {
    const nama = String((k as { nama?: unknown } | null)?.nama ?? "");
    if (nama && !muncul(norm(nama), tok)) tampil(nama, "kota");
  }
  // siluet negara yang ditempel di benda langit
  if (p.tempel && typeof p.tempel === "object")
    for (const [bd, ng] of Object.entries(p.tempel as Record<string, unknown>)) {
      if (!cariBenda(bd)) errors.push(`${id}: params.tempel "${bd}" bukan benda langit yang dikenal`);
      if (!negara) continue;
      const x = cariNegara(negara, String(ng));
      if (!x) errors.push(`${id}: params.tempel negara "${String(ng)}" tidak ditemukan di data peta (periksa ejaannya)`);
      else if (cek && !namaNegara(x).some((v) => muncul(v, tok))) tampil(x.id ?? x.n, "negara tempel");
    }
};

export const modulLangit: ModulPeriksa = { id: "langit", untuk: (k) => TEMPLAT_LANGIT.has(k.s.cinematic ?? ""), periksa };
