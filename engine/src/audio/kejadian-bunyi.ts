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
  // Geografi versi 5 "Dimensi Spasial & Perspektif Nyata" (pemilik 2026-12-20): 4 templat pengukuran & dinamika 3D
  "potongan-vertikal": (k) => [
    { detik: 0.25, id: s(k.params.mode) === "kedalaman" ? "a-liquid" : "w-whoosh-slow-medium", vol: 0.36 },
    { detik: Math.min(k.dur * 0.45, 1.8), id: "w-transform-grow", vol: 0.38 },
    ...geoUmum(k),
  ],
  "ukur-bentang": (k) => [
    { detik: 0.35, id: "w-writing-marker-draw", vol: 0.4 },
    { detik: Math.min(k.dur * 0.55, 2.2), id: "w-pop-medium-in", vol: 0.38 },
    ...geoUmum(k),
  ],
  "banding-luas": (k) => [
    { detik: 0.4, id: "w-foley-paper-slide", vol: 0.4 },
    { detik: Math.min(k.dur * 0.5, 2.0), id: "w-transform-fill", vol: 0.4 },
    ...geoUmum(k),
  ],
  // Mesin Langit (Antariksa & Tata Surya, 2026-12-22)
  "planet-dekat": () => [{ detik: 0.3, id: "w-shimmer-long-soft", vol: 0.34 }],
  "deret-planet": (k) => [
    { detik: 0.3, id: "w-shimmer-long-soft", vol: 0.3 },
    { detik: Math.min(k.dur * 0.6, 1.6), id: "w-transform-fill", vol: 0.32 },
  ],
  "orbit-tatasurya": () => [{ detik: 0.3, id: "w-shimmer-long-soft", vol: 0.34 }],
  "terbang-planet": () => [{ detik: 0.3, id: "w-whoosh-slow-medium", vol: 0.3 }],
  "kawah-tumbukan": (k) => [
    { detik: 0.3, id: "w-shimmer-long-soft", vol: 0.28 },
    { detik: Math.max(0.5, k.dur * 0.34), id: "w-impact-heavy-hard", vol: 0.5 },
  ],
  "lintasan-komet": () => [{ detik: 0.3, id: "w-shimmer-long-soft", vol: 0.3 }],
  "lintasan-wahana": () => [{ detik: 0.3, id: "w-shimmer-long-soft", vol: 0.3 }],
  "siang-malam": () => [{ detik: 0.3, id: "w-shimmer-long-soft", vol: 0.3 }],
  "musim-sumbu": () => [{ detik: 0.3, id: "w-shimmer-long-soft", vol: 0.3 }],
  "fase-bulan": () => [{ detik: 0.3, id: "w-shimmer-long-soft", vol: 0.3 }],
  "jejak-iss": () => [{ detik: 0.3, id: "w-shimmer-long-soft", vol: 0.3 }],
  "gerhana-peta": () => [{ detik: 0.3, id: "w-shimmer-long-soft", vol: 0.3 }],
  "gerhana-jalur": () => [{ detik: 0.3, id: "w-shimmer-long-soft", vol: 0.3 }],
  "gerhana-langit": (k) => [{ detik: Math.min(k.dur * 0.5, 2.5), id: "w-shimmer-long-soft", vol: 0.36 }],
  "zoom-kosmik": (k) => [
    { detik: 0.3, id: "w-shimmer-long-soft", vol: 0.34 },
    { detik: Math.min(k.dur * 0.55, 3.0), id: "w-transform-morph", vol: 0.3 },
  ],
  "dinamika-peta": (k) => [
    { detik: 0.3, id: s(k.params.mode) === "waktu" ? "w-transform-morph" : "w-shimmer-long-soft", vol: 0.38 },
    ...geoUmum(k),
  ],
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
  // ------------------------------------------------ 🎬 adegan pribadi "Cara Selamat Kalau Mobil Lo Tenggelam" (foley benda nyata)
  "cs-hook": ({ beats }) => [
    { detik: 0.5, id: "w-props-splash", vol: 0.8 },
    { detik: 0.52, id: "w-impact-heavy-hard", vol: 0.6 },
    { detik: b(beats, "cut", 2.9) + 0.3, id: "a-liquid", vol: 0.35 },
  ],
  "cs-uji": ({ beats }) => [{ detik: b(beats, "menit", 5.3) - 1.2, id: "a-liquid", vol: 0.3 }],
  "cs-salah": ({ beats }) => [
    { detik: 0.6, id: "w-phone-ring-modern", vol: 0.35 },
    { detik: b(beats, "dorong", 3.7), id: "w-impact-medium-soft", vol: 0.5 },
  ],
  "cs-empat": TANPA("sorotan cahaya tanpa benda bergerak"),
  "cs-sabuk": ({ beats }) => [{ detik: b(beats, "lepas", 2.9), id: "w-click-latch-firm", vol: 0.7 }],
  "cs-hape": ({ beats }) => [{ detik: b(beats, "hape", 0.8) - 0.3, id: "w-phone-vibrate-table", vol: 0.45 }],
  "cs-jendela": () => [{ detik: 0.3, id: "a-liquid", vol: 0.3 }],
  "cs-tombol": ({ beats }) => [
    { detik: b(beats, "pencet", 4.4), id: "w-click-rocker-medium", vol: 0.6 },
    { detik: b(beats, "pencet", 4.4) + 0.1, id: "a-motor", vol: 0.45 },
  ],
  "cs-tekanan": ({ beats }) => [{ detik: b(beats, "mustahil", 6.2) - 0.4, id: "w-impact-medium-soft", vol: 0.5 }],
  "cs-palu": ({ beats }) => [
    { detik: b(beats, "pojok", 3.6) + 0.15, id: "k-impact-impact-glass-heavy-002", vol: 0.8 },
    { detik: b(beats, "pojok", 3.6) + 0.45, id: "a-liquid", vol: 0.45 },
  ],
  "cs-kacadepan": ({ beats }) => [{ detik: b(beats, "pukul", 0.9) + 0.1, id: "k-impact-impact-glass-medium-001", vol: 0.7 }],
  "cs-label": () => [{ detik: 0.4, id: "w-foley-glass-touch", vol: 0.4 }],
  "cs-anak": ({ beats }) => [{ detik: b(beats, "jendela", 2.9), id: "a-motor", vol: 0.35 }],
  "cs-sabukanak": ({ beats }) => [
    { detik: b(beats, "besar", 2.6) - 0.3, id: "w-click-latch-medium", vol: 0.6 },
    { detik: b(beats, "sendiri", 4.4) - 0.2, id: "w-click-latch-soft", vol: 0.5 },
  ],
  "cs-dorong": ({ beats }) => [{ detik: b(beats, "mendorong", 2.4) + 0.4, id: "w-props-splash", vol: 0.45 }],
  "cs-atap": () => [{ detik: 0.4, id: "w-props-splash", vol: 0.4 }],
  "cs-mitos": () => [{ detik: 0.3, id: "w-pop-large-bubble", vol: 0.4 }],
  "cs-penuh": ({ beats }) => [{ detik: b(beats, "penuh", 1.6), id: "a-liquid", vol: 0.45 }],
  "cs-fakta": ({ beats }) => [{ detik: b(beats, "total", 2.8) + 0.4, id: "w-impact-deep-soft", vol: 0.55 }],
  "cs-napas": () => [{ detik: 0.8, id: "w-pop-medium-bubble", vol: 0.4 }],
  "cs-urutan": ({ beats }) => [
    { detik: b(beats, "sabuk", 1.3), id: "w-click-latch-firm", vol: 0.6 },
    { detik: b(beats, "jendela", 2.0), id: "a-motor", vol: 0.35 },
  ],
  "cs-penutup": ({ dur }) => [{ detik: dur - 0.9, id: "w-whoosh-fast-medium", vol: 0.4 }],
  // ------------------------------------------------ 🎬 adegan pribadi "4 Langkah Selamat Kalau Mobil Jatuh ke Sungai"
  "ms-hook": ({ beats }) => [
    { detik: 0.5, id: "w-props-splash", vol: 0.8 },
    { detik: 0.52, id: "w-impact-heavy-hard", vol: 0.6 },
    { detik: b(beats, "cut", 2.98) + 0.3, id: "a-liquid", vol: 0.35 },
  ],
  "ms-uji": ({ beats }) => [{ detik: b(beats, "menit", 5.34) - 1.2, id: "a-liquid", vol: 0.3 }],
  "ms-salah": ({ beats }) => [
    { detik: 0.6, id: "w-phone-ring-modern", vol: 0.35 },
    { detik: b(beats, "dorong", 3.6), id: "w-impact-medium-soft", vol: 0.5 },
  ],
  "ms-empat": TANPA("sorotan cahaya tanpa benda bergerak"),
  "ms-sabuk": ({ beats }) => [{ detik: b(beats, "lepas", 3.0), id: "w-click-latch-firm", vol: 0.7 }],
  "ms-hape": ({ beats }) => [{ detik: b(beats, "hape", 0.68) - 0.25, id: "w-phone-vibrate-table", vol: 0.45 }],
  "ms-jendela": () => [{ detik: 0.3, id: "a-liquid", vol: 0.3 }],
  "ms-tombol": ({ beats }) => [
    { detik: b(beats, "pencet", 4.2), id: "w-click-rocker-medium", vol: 0.6 },
    { detik: b(beats, "pencet", 4.2) + 0.1, id: "a-motor", vol: 0.45 },
  ],
  "ms-tekanan": ({ beats }) => [{ detik: b(beats, "mustahil", 6.6) - 0.4, id: "w-impact-medium-soft", vol: 0.5 }],
  "ms-palu": ({ beats }) => [
    { detik: b(beats, "pojok", 3.55) + 0.15, id: "k-impact-impact-glass-heavy-002", vol: 0.8 },
    { detik: b(beats, "pojok", 3.55) + 0.45, id: "a-liquid", vol: 0.45 },
  ],
  "ms-kacadepan": ({ beats }) => [{ detik: b(beats, "pukul", 0.78) + 0.1, id: "k-impact-impact-glass-medium-001", vol: 0.7 }],
  "ms-label": () => [{ detik: 0.4, id: "w-foley-glass-touch", vol: 0.4 }],
  "ms-anak": ({ beats }) => [{ detik: b(beats, "jendela", 2.86), id: "a-motor", vol: 0.35 }],
  "ms-sabukanak": ({ beats }) => [
    { detik: b(beats, "besar", 2.74) - 0.3, id: "w-click-latch-medium", vol: 0.6 },
    { detik: b(beats, "sendiri", 4.1) - 0.2, id: "w-click-latch-soft", vol: 0.5 },
  ],
  "ms-dorong": ({ beats }) => [{ detik: b(beats, "mendorong", 1.92) + 0.4, id: "w-props-splash", vol: 0.45 }],
  "ms-atap": () => [{ detik: 0.4, id: "w-props-splash", vol: 0.4 }],
  "ms-mitos": () => [{ detik: 0.3, id: "w-pop-large-bubble", vol: 0.4 }],
  "ms-penuh": ({ beats }) => [{ detik: b(beats, "penuh", 1.86), id: "a-liquid", vol: 0.45 }],
  "ms-fakta": ({ beats }) => [{ detik: b(beats, "total", 3.46) + 0.4, id: "w-impact-deep-soft", vol: 0.55 }],
  "ms-napas": () => [{ detik: 0.8, id: "w-pop-medium-bubble", vol: 0.4 }],
  "ms-urutan": ({ beats }) => [
    { detik: b(beats, "sabuk", 1.48), id: "w-click-latch-firm", vol: 0.6 },
    { detik: b(beats, "jendela", 2.4), id: "a-motor", vol: 0.35 },
  ],
  "ms-penutup": ({ dur }) => [{ detik: dur - 0.9, id: "w-whoosh-fast-medium", vol: 0.4 }],
  // ------------------------------------------------ 🎬 adegan pribadi "Beratnya Tekanan Hidup Laki-Laki"
  "th-hook": () => [{ detik: 0.12, id: "w-impact-medium-soft", vol: 0.55 }],
  "th-tuntutan": ({ beats }) => [
    { detik: b(beats, "sakit", 0.58), id: "w-pop-small-in", vol: 0.4 },
    { detik: b(beats, "jelek", 1.54), id: "w-pop-small-in", vol: 0.4 },
    { detik: b(beats, "miskin", 2.52), id: "w-pop-small-in", vol: 0.4 },
    { detik: b(beats, "bingung", 3.46), id: "w-pop-small-in", vol: 0.4 },
    { detik: b(beats, "ngeluh", 4.36), id: "w-pop-medium-in", vol: 0.45 },
    { detik: b(beats, "lemah", 5.66), id: "w-notification-error-soft", vol: 0.5 },
  ],
  "th-wedding": ({ beats }) => [
    { detik: b(beats, "wedding", 1.02), id: "w-notification-error-soft", vol: 0.5 },
    { detik: b(beats, "tolong", 2.02) + 0.35, id: "w-whoosh-slow-soft", vol: 0.38 },
  ],
  "th-duit": ({ beats }) => [
    { detik: b(beats, "bingung", 1.34), id: "w-pop-small-in", vol: 0.4 },
    { detik: b(beats, "duit", 2.4), id: "w-foley-paper-touch", vol: 0.5 },
    { detik: b(beats, "kondo", 4.04), id: "w-notification-error-soft", vol: 0.5 },
  ],
  "th-effort": ({ beats }) => [
    { detik: b(beats, "effort", 1.82) + 0.15, id: "w-shimmer-long-soft", vol: 0.4 },
    { detik: b(beats, "minimum", 3.56), id: "w-notification-error-soft", vol: 0.5 },
  ],
  "th-ibu-guru": ({ beats }) => [
    { detik: 0.35, id: "w-click-tap-soft", vol: 0.4 },
    { detik: b(beats, "sekolah", 2.36) + 0.25, id: "w-click-tap-soft", vol: 0.4 },
  ],
  "th-bos-istri": ({ beats }) => [
    { detik: 0.35, id: "w-foley-paper-touch", vol: 0.45 },
    { detik: b(beats, "nikah", 1.84) + 0.25, id: "w-click-tap-soft", vol: 0.4 },
  ],
  "th-malaikat": () => [{ detik: 0.25, id: "w-appear-materialise", vol: 0.5 }],
  "th-penutup": ({ beats }) => [
    { detik: b(beats, "kuat", 1.48), id: "w-notification-success-clear", vol: 0.5 },
    { detik: b(beats, "tumbang", 2.36), id: "w-shimmer-short-soft", vol: 0.45 },
  ],
  // ------------------------------------------------ ⚙️ adegan pribadi "Kenapa Minum Es Teh Manis Pas Cuaca Panas Bikin Kepala Nyut-Nyutan"
  "et-hook": ({ beats }) => [
    { detik: b(beats, "sedot", 0.3), id: "a-teguk", vol: 0.55 },
    { detik: 0.9, id: "w-foley-glass-touch", vol: 0.4 },
    { detik: b(beats, "dahi", 3.84), id: "w-impact-medium-soft", vol: 0.6 },
  ],
  "et-xray": ({ beats }) => [
    { detik: 0.3, id: "w-appear-materialise", vol: 0.45 },
    { detik: b(beats, "mulut", 2.52), id: "a-hiss", vol: 0.32 },
    { detik: b(beats, "dahi", 5.36) - 0.6, id: "w-notification-error-soft", vol: 0.48 },
  ],
  "et-beku": ({ beats }) => [
    { detik: b(beats, "dingin", 2.5), id: "w-shimmer-medium-soft", vol: 0.4 },
    { detik: b(beats, "beku", 4.7), id: "k-interface-glass-001", vol: 0.42 },
  ],
  "et-panas": ({ beats }) => [
    { detik: 0.4, id: "a-liquid", vol: 0.32 },
    { detik: b(beats, "lebar", 2.7), id: "w-transform-morph", vol: 0.42 },
  ],
  "et-sedotan": ({ beats }) => [
    { detik: b(beats, "sedotan", 1.76), id: "a-teguk", vol: 0.5 },
    { detik: b(beats, "hantam", 3.72), id: "w-impact-light-firm", vol: 0.52 },
  ],
  "et-sempit": ({ beats }) => [
    { detik: b(beats, "turun", 1.52), id: "a-hiss", vol: 0.35 },
    { detik: b(beats, "sempit", 4.7) - 0.5, id: "w-transform-morph", vol: 0.48 },
  ],
  "et-rebound": ({ beats }) => [
    { detik: b(beats, "gelombang", 1.94), id: "a-liquid", vol: 0.45 },
    { detik: b(beats, "melebar", 4.64) - 0.4, id: "w-impact-medium-soft", vol: 0.52 },
  ],
  "et-arteri": ({ beats }) => [
    { detik: b(beats, "arteri", 1.98), id: "a-liquid", vol: 0.38 },
    { detik: b(beats, "melebar", 3.94), id: "w-transform-morph", vol: 0.45 },
  ],
  "et-reseptor": ({ beats }) => [
    { detik: b(beats, "memicu", 2.62), id: "k-digital-zap-1", vol: 0.52 },
    { detik: b(beats, "saraf", 4.58), id: "a-zap", vol: 0.42 },
  ],
  "et-listrik": ({ beats }) => [
    { detik: b(beats, "melesat", 1.32), id: "a-zap", vol: 0.48 },
    { detik: b(beats, "pusat", 3.94), id: "k-digital-zap-2", vol: 0.45 },
  ],
  "et-alih": ({ beats }) => [
    { detik: b(beats, "cabang", 1.72), id: "a-zap", vol: 0.4 },
    { detik: b(beats, "alih", 6.12), id: "w-impact-deep-soft", vol: 0.55 },
  ],
  "et-risiko": ({ beats }) => [
    { detik: 0.5, id: "a-teguk", vol: 0.4 },
    { detik: b(beats, "lima", 2.72), id: "w-notification-error-soft", vol: 0.48 },
    { detik: b(beats, "ganda", 5.1) - 0.5, id: "w-pop-medium-in", vol: 0.45 },
  ],
  "et-mereda": ({ beats }) => [
    { detik: b(beats, "aman", 1.76), id: "w-shimmer-long-soft", vol: 0.38 },
    { detik: b(beats, "mereda", 4.42), id: "w-notification-success-warm", vol: 0.45 },
  ],
  "et-lidah": ({ beats }) => [
    { detik: b(beats, "tempel", 1.96), id: "w-transform-morph", vol: 0.42 },
    { detik: b(beats, "hangat", 4.22), id: "w-shimmer-medium-soft", vol: 0.38 },
  ],
  "et-tenang": ({ beats }) => [
    { detik: b(beats, "hangat", 1.5), id: "a-liquid", vol: 0.32 },
    { detik: b(beats, "tenang", 4.96) - 0.5, id: "w-notification-success-clear", vol: 0.45 },
  ],
  "et-penutup": ({ beats }) => [
    { detik: b(beats, "bongkar", 0.5), id: "w-mechanical-latch-light", vol: 0.42 },
    { detik: b(beats, "rakit", 2.9), id: "w-foley-glass-touch", vol: 0.45 },
    { detik: b(beats, "teguk", 4.6), id: "a-teguk", vol: 0.4 },
  ],
  // ------------------------------------------------ 🫀 adegan pribadi "Kenapa Es Teh Dingin Bikin Otak Membeku?"
  "bf-hook": ({ beats }) => [
    { detik: 1.05, id: "a-teguk", vol: 0.55 },
    { detik: 3.7, id: "w-foley-glass-touch", vol: 0.42 },
    { detik: b(beats, "dahi", 3.84), id: "w-impact-medium-soft", vol: 0.58 },
  ],
  "bf-panas": ({ beats }) => [
    { detik: 0.35, id: "a-liquid", vol: 0.32 },
    { detik: b(beats, "lebar", 2.7), id: "w-transform-morph", vol: 0.42 },
  ],
  "bf-sedotan": ({ beats }) => [
    { detik: 0.75, id: "a-teguk", vol: 0.48 },
    { detik: b(beats, "hantam", 3.72), id: "w-impact-light-firm", vol: 0.5 },
  ],
  "bf-sempit": ({ beats }) => [
    { detik: b(beats, "turun", 1.52), id: "a-hiss", vol: 0.34 },
    { detik: b(beats, "sempit", 4.7) - 0.5, id: "w-transform-morph", vol: 0.45 },
  ],
  "bf-melebar": ({ beats }) => [
    { detik: b(beats, "gelombang", 1.94), id: "a-liquid", vol: 0.44 },
    { detik: b(beats, "melebar", 4.64) - 0.4, id: "w-impact-medium-soft", vol: 0.5 },
  ],
  "bf-reseptor": ({ beats }) => [
    { detik: b(beats, "memicu", 2.62), id: "k-digital-zap-1", vol: 0.5 },
    { detik: b(beats, "saraf", 4.58), id: "a-zap", vol: 0.42 },
  ],
  "bf-nyeri-alih": ({ beats }) => [
    { detik: b(beats, "keliru", 3.58), id: "a-zap", vol: 0.42 },
    { detik: b(beats, "alih", 7.58), id: "w-impact-deep-soft", vol: 0.52 },
  ],
  "bf-lidah": ({ beats }) => [
    { detik: b(beats, "tempel", 1.96), id: "w-transform-morph", vol: 0.42 },
    { detik: b(beats, "hangat", 4.22), id: "w-shimmer-medium-soft", vol: 0.38 },
  ],
  "bf-tenang": ({ beats }) => [
    { detik: b(beats, "hangat", 1.5), id: "a-liquid", vol: 0.3 },
    { detik: b(beats, "tenang", 4.92) - 0.5, id: "w-notification-success-clear", vol: 0.44 },
  ],
  "bf-penutup": ({ beats }) => [
    { detik: 1.55, id: "a-teguk", vol: 0.45 },
    { detik: 4.7, id: "w-foley-glass-touch", vol: 0.42 },
    { detik: b(beats, "teguk", 2.82), id: "w-shimmer-short-soft", vol: 0.32 },
  ],
  // ------------------------------------------------ 🎬 adegan pribadi "Cara Bertahan Hidup Kalau Terjebak di Lift yang Jatuh"
  "lj-hook": ({ beats }) => [
    { detik: 0.08, id: "w-impact-heavy-hard", vol: 0.55 },
    { detik: b(beats, "hancur", 3.94), id: "w-impact-medium-soft", vol: 0.55 },
  ],
  "lj-posisi": ({ beats }) => [
    { detik: b(beats, "satu", 0.72), id: "w-appear-materialise", vol: 0.42 },
    { detik: b(beats, "nyelamatin", 2.72), id: "w-pop-medium-in", vol: 0.42 },
  ],
  "lj-jatuh": ({ beats }) => [{ detik: b(beats, "meluncur", 2.18), id: "w-whoosh-fast-medium", vol: 0.45 }],
  "lj-banding": ({ beats }) => [
    { detik: 0.3, id: "w-transform-grow", vol: 0.4 },
    { detik: b(beats, "nolak", 2.32), id: "w-pop-small-in", vol: 0.4 },
  ],
  "lj-atap": ({ beats }) => [
    { detik: b(beats, "membentur", 4.32), id: "w-impact-heavy-hard", vol: 0.55 },
    { detik: b(beats, "membentur", 4.32) + 0.12, id: "w-notification-error-soft", vol: 0.42 },
  ],
  "lj-berdiri": ({ beats }) => [
    { detik: b(beats, "benturan", 3.5), id: "w-impact-deep-soft", vol: 0.55 },
    { detik: b(beats, "kaki", 7.22), id: "w-appear-materialise", vol: 0.45 },
  ],
  "lj-jongkok": ({ beats }) => [
    { detik: b(beats, "tekanan", 2.34), id: "w-transform-grow", vol: 0.4 },
    { detik: b(beats, "jebol", 5.8), id: "w-notification-error-soft", vol: 0.48 },
  ],
  "lj-telentang": ({ beats }) => [
    { detik: b(beats, "aman", 2.84), id: "w-notification-success-clear", vol: 0.48 },
    { detik: b(beats, "rebahan", 4.02), id: "w-shimmer-medium-soft", vol: 0.38 },
  ],
  "lj-sebaran": ({ beats }) => [
    { detik: b(beats, "gaya", 1.98), id: "w-transform-grow", vol: 0.38 },
    { detik: b(beats, "tersebar", 3.02), id: "w-shimmer-short-soft", vol: 0.4 },
  ],
  "lj-tengkurap": ({ beats }) => [
    { detik: b(beats, "tengkurap", 0.62), id: "w-notification-error-soft", vol: 0.46 },
    { detik: b(beats, "organ", 1.72) + 0.5, id: "w-notification-success-clear", vol: 0.44 },
  ],
  "lj-bantal": ({ beats }) => [
    { detik: b(beats, "tas", 1.46), id: "w-foley-fabric-slide", vol: 0.48 },
    { detik: b(beats, "hantaman", 3.24), id: "w-impact-medium-soft", vol: 0.42 },
  ],
  "lj-plafon": ({ beats }) => [
    { detik: b(beats, "panel", 3.24), id: "k-rpg-metal-click", vol: 0.46 },
    { detik: b(beats, "lepas", 3.92), id: "w-impact-medium-soft", vol: 0.42 },
  ],
  "lj-penuh": ({ beats }) => [
    { detik: b(beats, "duduk", 3.18), id: "w-foley-fabric-slide", vol: 0.44 },
    { detik: b(beats, "lindungi", 6.7), id: "w-notification-success-clear", vol: 0.42 },
  ],
  "lj-kabel": ({ beats }) => [
    { detik: 0.45, id: "w-mechanical-ratchet-light", vol: 0.48 },
    { detik: b(beats, "kabin", 4.44), id: "w-mechanical-slider-heavy", vol: 0.44 },
  ],
  "lj-satukabel": ({ beats }) => [{ detik: b(beats, "kuat", 1.72), id: "w-shimmer-medium-soft", vol: 0.42 }],
  "lj-rem": ({ beats }) => [
    { detik: b(beats, "seratus", 1.88), id: "w-mechanical-latch-light", vol: 0.48 },
    { detik: b(beats, "mencengkeram", 4.04), id: "w-click-latch-firm", vol: 0.58 },
    { detik: b(beats, "peredam", 10.04), id: "w-impact-deep-soft", vol: 0.46 },
  ],
  "lj-empire": ({ beats }) => [
    { detik: 0.35, id: "w-whoosh-slow-soft", vol: 0.38 },
    { detik: b(beats, "jatuh", 3.12), id: "w-impact-deep-soft", vol: 0.48 },
  ],
  "lj-penutup": ({ beats, dur }) => [
    { detik: b(beats, "rebahan", 2.38), id: "w-notification-success-clear", vol: 0.45 },
    { detik: Math.max(0.5, dur - 0.9), id: "w-whoosh-fast-medium", vol: 0.38 },
  ],
};

/** id SFX yang dipakai peta bunyi (untuk uji keberadaan file di katalog) */
export const ID_BUNYI_DIPAKAI = (() => {
  const ids = new Set<string>();
  const k: KonteksBunyi = { dur: 6, beats: { sorot: 2 }, params: { foto: "x", batang: [1, 2], titik: [1, 2], pembuka: "kapsul", bentuk: "nasi" }, fps: 30, hudDtk: 2 };
  for (const a of Object.values(KEJADIAN_BUNYI)) if (typeof a === "function") for (const x of a(k)) ids.add(x.id);
  for (const x of ["a-sendok-letak", "a-sendok-piring", "a-kunyah", "a-teguk", "a-liquid", "w-click-button-soft", "w-click-latch-soft", "w-swish-medium", "w-foley-glass-touch", "w-foley-plastic-touch", "a-wadah-letak", "a-microwave-nyala", "w-shimmer-short-soft"]) ids.add(x);
  return [...ids];
})();
