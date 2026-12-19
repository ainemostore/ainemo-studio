/**
 * PETA BUNYI SEMUA STUDIO (pemilik 2026-12-19: "SFX mengikuti isi naskah" diterapkan ke kelima studio).
 * Untuk SETIAP templat (milik, lama, & pinjaman studio mana pun): kejadian yang terlihat di layar → SFX pustaka, di detiknya.
 * Detik diturunkan dari waktu yang sama dengan kode templat (beats bawaan, frame animasi) — lihat komentar tiap baris.
 * Data murni (tanpa fs) → dibaca scripts/lib/sfx-aksi.ts (prepare), validator, dan kit/uji-paket.ts (uji rilis).
 * WAJIB: templat baru didaftarkan di sini; templat yang memang tanpa kejadian bunyi ditulis `TANPA("alasan")`.
 * `manekin-aksi` mode rakit dihitung per gerak dasar di sfx-aksi.ts (PETA gerak + benda).
 */
export type Bunyi = { detik: number; id: string; vol: number };
export type KonteksBunyi = { dur: number; beats: Record<string, number>; params: Record<string, unknown>; fps: number; hudDtk: number | null };
export type AturanBunyi = ((k: KonteksBunyi) => Bunyi[]) | { tanpa: string };
const TANPA = (alasan: string): AturanBunyi => ({ tanpa: alasan });
const b = (beats: Record<string, number>, k: string, d: number) => beats[k] ?? d;
const F = (f: number, fps: number) => f / fps;
const s = (v: unknown) => (typeof v === "string" ? v : "");
const geoUmum = (k: KonteksBunyi): Bunyi[] => [
  { detik: 0.6, id: "w-pop-small-in", vol: 0.35 }, // label negara / pin muncul
  ...(k.hudDtk !== null ? [{ detik: k.hudDtk, id: "a-data", vol: 0.4 }] : []), // angka HUD = saat angka diucapkan
];

export const KEJADIAN_BUNYI: Record<string, AturanBunyi> = {
  // ------------------------------------------------ 🎬 Sinematik (data 3D)
  "stat-hero": ({ dur, beats }) => [{ detik: b(beats, "stat", dur * 0.35), id: "w-pop-medium-in", vol: 0.45 }],
  "crowd-ratio": ({ dur, beats }) => [{ detik: b(beats, "stat", dur * 0.35), id: "w-transform-fill", vol: 0.45 }],
  "compare-bars": ({ dur, beats }) => [
    { detik: 0.3, id: "w-transform-grow", vol: 0.4 },
    { detik: b(beats, "stat", dur * 0.6), id: "w-pop-small-in", vol: 0.4 },
  ],
  cycle: ({ beats }) => [{ detik: b(beats, "loop", 0.4), id: "w-shimmer-medium-soft", vol: 0.4 }],
  "hero-headline": TANPA("hanya judul kinetik; teks layar mati (TEKS_LAYAR=false) → tidak ada kejadian benda"),
  "benar-salah": ({ dur, beats }) => {
    const salah = b(beats, "salah", 0.3);
    return [
      { detik: salah, id: "w-notification-error-soft", vol: 0.5 },
      { detik: b(beats, "benar", Math.min(dur * 0.45, salah + 1.2)), id: "w-notification-success-clear", vol: 0.5 },
    ];
  },
  "kurva-data": ({ dur, beats }) => {
    const draw = b(beats, "draw", 0.4);
    return [
      { detik: draw, id: "w-shimmer-long-soft", vol: 0.35 },
      { detik: b(beats, "stat", Math.min(dur * 0.7, draw + 2.4)), id: "w-pop-small-in", vol: 0.4 },
    ];
  },
  "ikon-kaca": ({ dur, beats }) => [{ detik: b(beats, "stat", dur * 0.5), id: "w-pop-medium-in", vol: 0.45 }],
  "manekin-aksi": TANPA("dihitung per gerak dasar + benda di scripts/lib/sfx-aksi.ts (mode rakit)"),
  // ------------------------------------------------ 🫀 Anatomi 3D
  "xray-organ": ({ dur, beats, params }) => {
    const kapsul = s(params.pembuka) === "kapsul";
    const p0 = b(beats, "pindai", 1.2);
    const zoom = b(beats, "zoom", kapsul ? Math.max(p0 + 4.0, dur * 0.45) : dur * 0.3);
    return [...(kapsul ? [{ detik: p0, id: "w-appear-materialise", vol: 0.5 }] : []), { detik: zoom, id: "w-whoosh-slow-soft", vol: 0.35 }];
  },
  "jalur-tubuh": ({ dur, beats, params }) => {
    const mulai = b(beats, "mulai", Math.min(1.0, dur * 0.2));
    return [
      { detik: 0.1, id: "w-whoosh-slow-soft", vol: 0.3 }, // kamera menukik dari tubuh utuh
      { detik: Math.max(mulai + 1, dur - 0.35), id: s(params.bentuk) === "nasi" ? "w-pop-small-bubble" : "w-shimmer-short-soft", vol: 0.45 }, // penumpang tiba
    ];
  },
  "sehat-vs-rusak": ({ dur, beats }) => [{ detik: b(beats, "rusak", Math.min(1.2, dur * 0.25)), id: "w-transform-morph", vol: 0.45 }],
  // ------------------------------------------------ ⚙️ Bedah Mekanisme
  "cutaway-model": ({ dur, beats }) => [{ detik: b(beats, "cut", dur * 0.3), id: "w-mechanical-slider-heavy", vol: 0.55 }],
  "model-showcase": () => [{ detik: 0.3, id: "w-mechanical-latch-light", vol: 0.4 }],
  "bongkar-mesin": ({ dur, beats }) => {
    const at = b(beats, "bongkar", dur * 0.35);
    return [
      { detik: at, id: "w-mechanical-ratchet-light", vol: 0.55 },
      { detik: at + 0.5, id: "k-rpg-metal-click", vol: 0.45 },
      ...(beats.sorot !== undefined ? [{ detik: beats.sorot, id: "w-click-tap-soft", vol: 0.4 }] : []),
    ];
  },
  "aliran-dalam": ({ dur, beats }) => [
    { detik: b(beats, "alir", 0.4), id: "a-fan", vol: 0.3 },
    { detik: b(beats, "sorot", dur * 0.45), id: "w-shimmer-short-soft", vol: 0.4 },
  ],
  // ------------------------------------------------ 🌍 Geografi 3D Maps (waktu kamera Sutradara bervariasi → perkiraan aman)
  "terbang-bumi": (k) => [{ detik: 0.1, id: "w-whoosh-slow-medium", vol: 0.35 }, ...geoUmum(k)],
  "peta-dunia": geoUmum,
  globe: geoUmum,
  "peta-negara": geoUmum,
  "zoom-angkasa": (k) => [{ detik: k.dur * 0.3, id: "w-whoosh-slow-medium", vol: 0.35 }, ...geoUmum(k)],
  "ukuran-asli": (k) => [{ detik: k.dur * 0.35, id: "w-foley-paper-slide", vol: 0.4 }, ...geoUmum(k)],
  "manekin-skala": (k) => [{ detik: 0.8, id: "w-pop-medium-in", vol: 0.35 }, ...geoUmum(k)],
  rute: (k) => [{ detik: k.dur * 0.25, id: "w-writing-marker-draw", vol: 0.4 }, ...geoUmum(k)],
  "peta-data": (k) => [{ detik: 0.6, id: "w-transform-grow", vol: 0.4 }, ...geoUmum(k)],
  // ------------------------------------------------ 🔎 3D Explainer Documentary (frame dari templat-dok.tsx & komponen)
  "dok-judul": ({ params, fps }) => (s(params.foto) ? [{ detik: F(5, fps), id: "w-foley-paper-touch", vol: 0.65 }] : []), // BingkaiSobek masuk −2 → +7
  "dok-foto": ({ fps }) => [{ detik: F(7, fps), id: "w-foley-paper-touch", vol: 0.7 }],
  "dok-berita": ({ beats, params, fps }) => {
    const k = b(beats, "kartu", 0.3);
    return [
      ...(s(params.foto) ? [{ detik: F(7, fps), id: "w-foley-paper-touch", vol: 0.6 }] : []),
      { detik: k + F(8, fps), id: "w-foley-card-touch", vol: 0.6 },
      { detik: k + F(8, fps), id: "w-writing-highlighter", vol: 0.45 }, // stabilo judul
      { detik: k + F(22, fps), id: "w-click-mouse-soft", vol: 0.65 }, // kursor mengklik
    ];
  },
  "dok-angka": ({ params, fps }) => [
    { detik: 0.05, id: "w-foley-paper-touch", vol: 0.55 },
    ...(Array.isArray(params.batang) ? params.batang : []).slice(0, 5).map((_, i) => ({ detik: F(26 + i * 9, fps), id: "w-writing-pen-draw", vol: 0.4 })),
  ],
  "dok-lini-masa": ({ params, dur, fps }) => {
    const n = Array.isArray(params.titik) ? params.titik.length : 0;
    const muncul = (i: number) => 6 + i * Math.max(12, (dur * fps - 40) / Math.max(1, n));
    return [
      ...Array.from({ length: Math.min(n, 6) }, (_, i) => ({ detik: F(muncul(i), fps), id: "w-foley-card-touch", vol: 0.5 })),
      ...(n > 1 ? [{ detik: F(muncul(0) + 6, fps), id: "w-foley-fabric-slide", vol: 0.35 }] : []), // benang merah ditarik
    ];
  },
  "dok-peta": ({ fps }) => [
    { detik: 0.05, id: "w-foley-paper-touch", vol: 0.55 },
    { detik: F(34, fps), id: "w-writing-marker-draw", vol: 0.45 }, // spidol melingkari
    { detik: F(48, fps), id: "w-writing-marker-write", vol: 0.4 }, // catatan ditulis
  ],
  "dok-kutipan": ({ beats, params, fps }) => {
    const k = b(beats, "kartu", 0.4);
    return [
      ...(s(params.foto) ? [{ detik: F(7, fps), id: "w-foley-paper-touch", vol: 0.6 }] : []),
      { detik: k + F(8, fps), id: "w-foley-card-touch", vol: 0.6 },
      { detik: k + F(8, fps), id: "w-writing-highlighter", vol: 0.4 },
    ];
  },
};

/** id SFX yang dipakai peta bunyi (untuk uji keberadaan file di katalog) */
export const ID_BUNYI_DIPAKAI = (() => {
  const ids = new Set<string>();
  const k: KonteksBunyi = { dur: 6, beats: { sorot: 2 }, params: { foto: "x", batang: [1, 2], titik: [1, 2], pembuka: "kapsul", bentuk: "nasi" }, fps: 30, hudDtk: 2 };
  for (const a of Object.values(KEJADIAN_BUNYI)) if (typeof a === "function") for (const x of a(k)) ids.add(x.id);
  for (const x of ["a-sendok-letak", "a-sendok-piring", "a-kunyah", "a-teguk", "a-liquid", "w-click-button-soft", "w-click-latch-soft", "w-swish-medium", "w-foley-glass-touch", "w-foley-plastic-touch", "a-wadah-letak", "a-microwave-nyala", "w-shimmer-short-soft"]) ids.add(x);
  return [...ids];
})();
