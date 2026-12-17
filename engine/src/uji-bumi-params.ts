/** parameter klip uji Geografi v2 (Terusan Suez) — dipakai komposisi UjiBumi dan perintah `ainemo uji-bumi` */
export const UJI_BUMI_DETIK = 15;
export const UJI_BUMI_PARAMS = {
  fokus: { lon: 32.3, lat: 30.6 },
  wilayah: { x0: 29.6, y0: 28.0, x1: 35.0, y1: 32.6 },
  rute: [
    [32.3, 31.27],
    [32.32, 30.98],
    [32.32, 30.82],
    [32.29, 30.59],
    [32.36, 30.42],
    [32.4, 30.33],
    [32.46, 30.2],
    [32.52, 30.05],
    [32.56, 29.94],
  ],
  titik: [
    { nama: "PORT SAID", lon: 32.3, lat: 31.27 },
    { nama: "ISMAILIA", lon: 32.27, lat: 30.6 },
    { nama: "SUEZ", lon: 32.55, lat: 29.97 },
  ],
  hudGlobe: { kicker: "Jalan pintas Eropa – Asia", teks: "TERUSAN SUEZ", sub: "Mesir" },
  hudMedan: { kicker: "Panjang terusan", angka: 193, satuan: "KM", bar: { kiri: "Laut Tengah", kanan: "Laut Merah" } },
};
