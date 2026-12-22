/**
 * DATA LEMPENG ASLI untuk adegan `dim-lempeng` (pemilik 2026-12-22: "memakai data lempeng asli").
 *  - `profil`     : kedalaman atas lempeng yang menunjam (km) tiap 10 km dari palung — profil rata-rata USGS Slab2 (domain publik/CC0),
 *                   github.com/usgs/slab2 → slab2code/library/avprofiles. Data dipotong di tempat rata-ratanya melompat naik (contoh ukurnya berganti). Di bawah titik terakhir, lengkungnya DITERUSKAN dengan kemiringan
 *                   terakhir yang makin curam (perkiraan, bukan data).
 *  - `cmPerTahun` : laju pertemuan rata-rata berbobot panjang ruas dari PB2002 (Bird 2003; ODC-BY → kredit otomatis di paket unggah).
 */
export const LEMPENG_CREDIT = "Data lempeng: USGS Slab2 (domain publik) dan PB2002 — Peter Bird 2003, Hugo Ahlenius/Nordpil (ODC-BY)";
export type ZonaLempeng = { samudra: string; benua: string; cmPerTahun: number; bioma: "tropis" | "gunung" | "es"; kunci: RegExp; profil: number[] };
export const ZONA_LEMPENG: Record<string, ZonaLempeng> = {
  sunda: { samudra: "LEMPENG INDO-AUSTRALIA", benua: "LEMPENG EURASIA", cmPerTahun: 6.1, bioma: "tropis", kunci: /jawa|sumat|sunda|bali|lombok|nusa tenggara|indonesia|mentawai|aceh|pangandaran|cilacap/i, profil: [7.0, 7.5, 8.0, 8.6, 9.5, 10.4, 11.2, 12.5, 13.3, 14.3, 15.7, 17.2, 18.7, 20.3, 22.1, 24.2, 26.6, 27.5, 30.0, 30.7, 33.5, 36.5, 39.5, 42.5] },
  jepang: { samudra: "LEMPENG PASIFIK", benua: "LEMPENG OKHOTSK", cmPerTahun: 9.2, bioma: "gunung", kunci: /jepang|tohoku|honshu|fuji|sendai|fukushima|hokkaido/i, profil: [9.0, 9.4, 10.4, 11.5, 12.7, 14.0, 15.5, 16.9, 18.3, 18.9, 20.2, 21.5, 23.2, 27.3, 30.6, 33.9, 37.8, 42.0, 46.2] },
  kuril: { samudra: "LEMPENG PASIFIK", benua: "LEMPENG OKHOTSK", cmPerTahun: 8.7, bioma: "gunung", kunci: /kuril|kamchatka/i, profil: [9.2, 9.5, 10.1, 11.1, 12.2, 13.2, 14.5, 15.2, 16.0, 17.3, 18.8, 20.5, 22.7, 27.3, 30.6, 33.9, 37.8, 42.0, 46.2] },
  chile: { samudra: "LEMPENG NAZCA", benua: "LEMPENG AMERIKA SELATAN", cmPerTahun: 8.0, bioma: "gunung", kunci: /chil|andes|peru|ekuador|amerika selatan|valdivia/i, profil: [6.3, 7.0, 7.9, 9.4, 11.3, 13.1, 14.8, 16.3, 18.7, 19.8, 22.1, 24.8, 28.6, 31.1, 31.1, 32.8, 41.7] },
  alaska: { samudra: "LEMPENG PASIFIK", benua: "LEMPENG AMERIKA UTARA", cmPerTahun: 5.9, bioma: "es", kunci: /alaska|aleut/i, profil: [8.2, 8.9, 9.9, 11.6, 13.1, 14.6, 16.1, 17.4, 19.3, 19.3, 20.7, 23.1, 26.8, 30.3, 33.6, 39.2] },
  ryukyu: { samudra: "LEMPENG LAUT FILIPINA", benua: "LEMPENG OKINAWA", cmPerTahun: 9.5, bioma: "tropis", kunci: /ryukyu|okinawa|nankai/i, profil: [7.7, 8.0, 8.0, 8.8, 9.3, 10.2, 11.1, 12.5, 14.1, 15.1, 16.5, 17.7, 19.1, 20.4, 21.9, 23.3] },
  izu: { samudra: "LEMPENG PASIFIK", benua: "LEMPENG LAUT FILIPINA", cmPerTahun: 5.5, bioma: "tropis", kunci: /izu|mariana|ogasawara|guam/i, profil: [8.8, 9.3, 10.6, 12.0, 13.2, 14.8, 16.5, 18.5, 20.6, 20.6, 21.5, 22.6, 23.8] },
  tonga: { samudra: "LEMPENG PASIFIK", benua: "LEMPENG TONGA", cmPerTahun: 17.7, bioma: "tropis", kunci: /tonga|kermadec|selandia baru|fiji/i, profil: [11.2, 11.5, 11.8, 12.1, 12.4, 12.8, 13.1, 13.4, 13.7, 14.0, 17.3, 21.7] },
  solomon: { samudra: "LEMPENG AUSTRALIA", benua: "LEMPENG PASIFIK", cmPerTahun: 9.6, bioma: "tropis", kunci: /solomon|papua nugini|bougainville/i, profil: [6.6, 7.1, 8.3, 10.6, 12.6, 14.2, 16.5, 19.9, 24.0] },
  meksiko: { samudra: "LEMPENG COCOS", benua: "LEMPENG AMERIKA UTARA", cmPerTahun: 6.3, bioma: "tropis", kunci: /meksiko|guatemala|amerika tengah|nikaragua|kosta rika/i, profil: [4.7, 5.4, 6.5, 7.9, 9.9, 12.0, 15.0, 20.6, 26.3] },
};
/** zona menurut `zona` atau nama lokasi; null = lokasi tidak dikenal (bentuk Sunda dipakai, nama lempeng tetap umum) */
export const cariZonaLempeng = (zona: string, lokasi: string): ZonaLempeng | null =>
  ZONA_LEMPENG[zona.trim().toLowerCase()] ?? Object.values(ZONA_LEMPENG).find((z) => z.kunci.test(`${zona} ${lokasi}`)) ?? null;
