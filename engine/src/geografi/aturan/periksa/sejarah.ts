/**
 * PEMERIKSA GEOGRAFI · modul SEJARAH (Gelombang 0B, bug 3, 2026-12-22): nama kerajaan, tahun/abad, dan wilayah yang disorot.
 *  - params.kerajaan + params.tahun / params.abad tampil sebagai SATU label di peta (tanpa bendera negara modern) → wajib diucapkan;
 *  - tahun harus berada di masa kerajaan itu; negara yang disorot harus termasuk wilayahnya (atau disebut narasi);
 *  - kerajaan besar DILARANG diwakili satu negara modern (Romawi ≠ Italia).
 */
import { cariNegara } from "../../bumi/geo-core.ts";
import { cariKerajaan, kerajaanDisebut, KERAJAAN, labelMasa, masaDiucapkan, rentangMasa } from "../../data/kerajaan.ts";
import type { ModulPeriksa } from "./modul.ts";
import { list, muncul, namaNegara, norm } from "./narasi.ts";

const TEMPLAT = new Set(["peta-dunia", "globe", "peta-negara"]);
/** kerajaan yang wilayahnya ≥ 4 negara modern tidak boleh diwakili satu negara */
export const MIN_WILAYAH_LUAS = 4;

const periksa: ModulPeriksa["periksa"] = ({ id, s, p, teksKal, tok, cek, kategori, negara, errors, warnings, info }) => {
  const potong = `«${teksKal.slice(0, 120)}${teksKal.length > 120 ? "…" : ""}»`;
  const disebut = cek ? kerajaanDisebut(teksKal) : [];
  const adaMasa = labelMasa(p) !== "";
  if ((p.tahun !== undefined || p.abad !== undefined) && !adaMasa) errors.push(`${id}: params.tahun/abad harus angka (tahun SM = negatif, mis. -27)`);
  if (adaMasa && cek && !masaDiucapkan(teksKal, p)) errors.push(`${id}: masa "${labelMasa(p)}" tampil di layar tetapi tidak diucapkan di narasi adegan ini (${potong}) — isi tahun/abad persis yang diucapkan, atau hapus`);

  const nama = typeof p.kerajaan === "string" ? p.kerajaan.trim() : "";
  if (!nama) {
    if (kategori === "Sejarah di Peta" && disebut.length)
      errors.push(`${id}: narasi menyebut ${disebut.map((k) => k.nama).join(", ")} — isi params.kerajaan "${disebut[0].nama}" (label kerajaan menggantikan bendera negara modern) dan sorot wilayahnya: ${disebut[0].wilayah.join(", ")}`);
    return;
  }
  const k = cariKerajaan(nama);
  if (cek && !(k ? disebut.some((x) => x.id === k.id) : muncul(norm(nama), tok))) errors.push(`${id}: kerajaan ${nama} tampil di layar tetapi tidak disebut di narasi adegan ini (${potong})`);
  if (!k) {
    warnings.push(`${id}: kerajaan "${nama}" belum ada di daftar (src/geografi/data/kerajaan.ts: ${KERAJAAN.length} kerajaan) — masa & wilayahnya tidak bisa diperiksa, pastikan sumbernya`);
    return;
  }
  const r = rentangMasa(p);
  if (r && (r[1] < k.masa[0] || r[0] > k.masa[1])) errors.push(`${id}: ${labelMasa(p)} di luar masa ${k.nama} (${labelMasa({ tahun: k.masa[0] })}–${labelMasa({ tahun: k.masa[1] })})`);
  if (!negara) return;
  const tampil = (s.cinematic === "peta-negara" ? list(p.negara) : list(p.sorot)).map((q) => cariNegara(negara, q)).filter((x): x is NonNullable<typeof x> => !!x);
  if (!tampil.length) {
    errors.push(`${id}: ${k.nama} disebut tetapi wilayahnya tidak disorot — isi params.sorot dengan negara modern yang pernah dikuasainya: ${k.wilayah.join(", ")}`);
    return;
  }
  const luar = tampil.filter((x) => !k.wilayah.includes(x.a3) && !namaNegara(x).some((v) => muncul(v, tok)));
  if (luar.length) errors.push(`${id}: ${luar.map((x) => x.id ?? x.n).join(", ")} tidak termasuk wilayah ${k.nama} (yang boleh: ${k.wilayah.join(", ")})`);
  if (tampil.length === 1 && k.wilayah.length >= MIN_WILAYAH_LUAS)
    errors.push(`${id}: ${k.nama} bukan hanya ${tampil[0].id ?? tampil[0].n} — sorot wilayahnya (andalan "sj-wilayah"/"sj-globe"): ${k.wilayah.join(", ")}`);
  info.push(`${id}: wilayah ${k.nama} = PERKIRAAN memakai batas negara modern (batas asli menyusul di Gelombang 2)`);
};

export const modulSejarah: ModulPeriksa = { id: "sejarah", untuk: (k) => TEMPLAT.has(k.s.cinematic ?? ""), periksa };
