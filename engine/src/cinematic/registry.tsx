/** Daftar adegan sinematik (scene.json → `"cinematic": "<kunci>"`). */
import type React from "react";
import { PRIVATE_SCENES } from "./pribadi/index.tsx";
import { UjiGait } from "./scenes/uji-gait.tsx";
import { UjiJalan } from "./scenes/uji-jalan.tsx";
import { UjiKapsul } from "./scenes/uji-kapsul.tsx";
import { UjiDuduk } from "./scenes/uji-duduk.tsx";
import { UjiAngkat } from "./scenes/uji-angkat.tsx";
import { UjiDorong } from "./scenes/uji-dorong.tsx";
import { UjiTunjuk } from "./scenes/uji-tunjuk.tsx";
import { UjiLari } from "./scenes/uji-lari.tsx";
import { UjiQa } from "./scenes/uji-qa.tsx";
import { ManekinUji } from "./scenes/manekin-uji.tsx";
import { PratinjauManekin, PratinjauPov, PratinjauTermal } from "./scenes/pratinjau.tsx";
import { CompareTemplate, CrowdRatio, CycleTemplate, HeroHeadline, StatHero, type CineProps } from "./templates.tsx";
import { AliranDalam, BongkarMesin, CutawayModel, ModelShowcase } from "./templat-mekanisme.tsx";
import { BenarSalah, IkonKacaTemplate, KurvaData, XrayOrgan } from "./templat.tsx";
import { UjiTemplat } from "./scenes/uji-templat.tsx";
import { ManekinAksi } from "./templat-manekin.tsx";
import { TemplatGlobe, TemplatPetaDunia, TemplatPetaNegara } from "../geografi/contoh/templat-geo.tsx";
import { ManekinSkala, PetaData, Rute, UkuranAsli, ZoomAngkasa } from "../geografi/contoh/templat-geo2.tsx";
import { TerbangBumi } from "../geografi/contoh/templat-bumi.tsx";
import { PotonganVertikal } from "../geografi/contoh/templat-geo-vertikal.tsx";
import { BandingLuas, UkurBentang } from "../geografi/contoh/templat-geo-bentang.tsx";
import { DinamikaPeta } from "../geografi/contoh/templat-geo-dinamika.tsx";
import { DeretPlanet, OrbitTataSurya, PlanetDekat, ZoomKosmik } from "../geografi/langit/antariksa.tsx";
import { GerhanaJalur, GerhanaLangit, GerhanaPeta } from "../geografi/langit/antariksa-gerhana.tsx";
import { FaseBulan, JejakISS, MusimSumbu, SiangMalam } from "../geografi/langit/antariksa-bumi.tsx";
import { KawahTumbukan, LintasanKomet, LintasanWahana, TerbangPlanet } from "../geografi/langit/antariksa-jelajah.tsx";
import { TEMPLAT_DOK } from "../dokumenter/templat-dok.tsx";
import { JalurTubuh, SehatRusak } from "./templat-anatomi.tsx";

/** templat umum — dipakai ulang di semua topik (diatur lewat `params`) */
export const TEMPLATES: Record<string, React.FC<CineProps>> = {
  "stat-hero": StatHero,
  "model-showcase": ModelShowcase,
  "crowd-ratio": CrowdRatio,
  "compare-bars": CompareTemplate,
  cycle: CycleTemplate,
  "hero-headline": HeroHeadline,
  // program B & E (2026-12-14)
  "xray-organ": XrayOrgan,
  "jalur-tubuh": JalurTubuh,
  "sehat-vs-rusak": SehatRusak,
  "benar-salah": BenarSalah,
  "cutaway-model": CutawayModel,
  "kurva-data": KurvaData,
  "ikon-kaca": IkonKacaTemplate,
  // studio Bedah Mekanisme (2026-12-16): latar bengkel teknik
  "bongkar-mesin": BongkarMesin,
  "aliran-dalam": AliranDalam,
  // audit langkah 3 (2026-12-15): manekin beraksi di latar siap pakai (rumah/dapur/lorong/studio)
  "manekin-aksi": ManekinAksi,
  // paket Geografi (2026-12-15): data Natural Earth di public/geo (npm run ainemo -- geo-data)
  "peta-dunia": TemplatPetaDunia,
  globe: TemplatGlobe,
  "peta-negara": TemplatPetaNegara,
  // ide Geografi 1–5 (2026-12-15)
  "zoom-angkasa": ZoomAngkasa,
  "ukuran-asli": UkuranAsli,
  "manekin-skala": ManekinSkala,
  rute: Rute,
  "peta-data": PetaData,
  // Geografi versi 2 "Bumi Sinematik" (2026-12-16): angkasa foto satelit → tembus awan → medan berelief gurun emas
  "terbang-bumi": TerbangBumi,
  // Geografi versi 5 "Dimensi Spasial & Perspektif Nyata" (pemilik 2026-12-20): pengukuran 3D & dinamika lintas-kategori
  "potongan-vertikal": PotonganVertikal,
  "ukur-bentang": UkurBentang,
  "banding-luas": BandingLuas,
  "dinamika-peta": DinamikaPeta,
  // Geografi kategori ke-7 "Antariksa & Tata Surya" · Mesin Langit tahap 1 (pemilik 2026-12-22): src/geografi/langit/antariksa.tsx
  "planet-dekat": PlanetDekat,
  "deret-planet": DeretPlanet,
  "orbit-tatasurya": OrbitTataSurya,
  "zoom-kosmik": ZoomKosmik,
  // Mesin Langit tahap 2 (gerhana, 2026-12-22)
  "gerhana-jalur": GerhanaJalur,
  "gerhana-langit": GerhanaLangit,
  "gerhana-peta": GerhanaPeta,
  // Mesin Langit tahap 2 lanjutan (Bumi–Bulan–Matahari & satelit, 2026-12-22)
  "siang-malam": SiangMalam,
  "musim-sumbu": MusimSumbu,
  "fase-bulan": FaseBulan,
  "jejak-iss": JejakISS,
  // Mesin Langit tahap 3 (menjelajah, 2026-12-22)
  "terbang-planet": TerbangPlanet,
  "kawah-tumbukan": KawahTumbukan,
  "lintasan-komet": LintasanKomet,
  "lintasan-wahana": LintasanWahana,
  // studio 3D Explainer Documentary (2026-12-18): dunia meja investigasi 3D + bukti nyata (src/dokumenter/templat-dok.tsx)
  ...TEMPLAT_DOK,
};

/** adegan bespoke per topik + templat */
export const CINEMATIC: Record<string, React.FC<CineProps>> = {
  ...TEMPLATES,
  // adegan video milik pemilik (folder pribadi/, TIDAK ikut edisi jual)
  ...PRIVATE_SCENES,
  // 99 AI Dunia, Cukup Satu Kunci (2026-12-14)
  // Rahasia Token API AI Murah Tapi Asli (2026-12-14)
  // Membedah CPU
  // Membedah Kulkas
  // Membedah Cara Kerja Kulkas Mengubah Panas Jadi Dingin
  // Cara Selamat Jika Mobil Tenggelam
  "manekin-uji": ManekinUji,
  "uji-gait": UjiGait,
  "uji-jalan": UjiJalan,
  "uji-kapsul": UjiKapsul,
  "uji-duduk": UjiDuduk,
  "uji-angkat": UjiAngkat,
  "uji-dorong": UjiDorong,
  "uji-tunjuk": UjiTunjuk,
  "uji-lari": UjiLari,
  "uji-qa": UjiQa,
  "uji-templat": UjiTemplat,
  "pratinjau-manekin": PratinjauManekin,
  "pratinjau-pov": PratinjauPov,
  "pratinjau-termal": PratinjauTermal,
  // Cara Kerja Jam Tangan Mekanik
  // Posisi Tubuh Paling Aman Jika Lift Jatuh Bebas dari Lantai Tinggi (2026-12-14)
  // Buka Pintu Kulkas Biar Kamar Dingin Malah Bikin Rumah Jadi Oven (2026-12-15)
};
