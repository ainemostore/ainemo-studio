/**
 * TRANSISI STUDIO 3D EXPLAINER DOCUMENTARY (pemilik 2026-12-18: "transisi harus halus, bervariasi, hidup — bukan kedip").
 * Dua adegan SELALU tumpang-tindih selama transisi (tidak ada layar kosong/putih), gerak memakai kurva ease-in-out
 * profesional + motion blur searah gerak (puncak di tengah), dan setiap jenis punya SFX sendiri.
 *
 *  dorong      layar terdorong ke atas/bawah/kiri/kanan (adegan lama & baru bergerak bersama)       — swoosh
 *  kibas       whip pan: dorong sangat cepat + blur arah kuat                                      — whoosh
 *  geser-meja  kamera mundur–menyeberang meja–maju ke "kertas" berikutnya (rujukan Vox)            — whoosh lembut
 *  tembus      kamera menembus adegan lama, adegan baru datang dari kedalaman                      — fokus
 *  fokus       pindah fokus (rack focus): lama mengabur, baru menajam                             — fokus pelan
 *  tempel      kertas/foto baru dibanting ke meja menimpa yang lama (lama terdorong ke belakang)   — kertas
 *  sobek       adegan lama robek di tengah, dua sobekan terlempar (rujukan yapping guy)           — kertas
 *  balik       kartu dibalik 3D; sisi belakangnya adegan baru                                     — swoosh
 *  glitch      gangguan VHS (khusus montase arsip)                                                  — glitch
 *  cahaya      bocoran cahaya film hangat menyapu layar (pengganti kilat putih)                     — riser lembut
 *  iris        lingkaran membuka dari tengah (sorotan detektif / lubang kunci)                     — muncul
 *  zoom-mundur kamera mundur menjauh: adegan lama mengecil, yang baru terungkap besar              — whoosh lembut
 *  putar       whip berputar: adegan berputar + buram, berganti di puncak putaran                 — spin
 *  tirai       adegan baru terbuka lewat 7 bilah tirai yang menyapu berurutan                     — swipe
 *  potong      potongan langsung (ketukan cepat)
 */
import React from "react";
import { AbsoluteFill, Audio, Easing, interpolate, random, Sequence, staticFile, useCurrentFrame } from "remotion";

import { DURASI_TRANSISI, pilihTransisi as pilihT, TRANSISI_MODERN, type Arah } from "../scene/sutradara-transisi.ts";
export { DURASI_TRANSISI };
export const JENIS_TRANSISI = [...TRANSISI_MODERN, "potong"] as const;
export type JenisTransisi = (typeof JENIS_TRANSISI)[number];
export type { Arah };
export type Masuk = { jenis: JenisTransisi; arah?: Arah; durasi?: number };
export type Adegan = { durasi: number; isi: React.ReactNode; masuk?: Masuk };

/** SFX per jenis dari PUSTAKA (CC0, Wyzowl/Kenney/ainemo); `s` = titik sinkron (dtk) yang dijatuhkan di puncak gerak */
const SFX: Partial<Record<JenisTransisi, { vol: number; varian: { f: string; s: number }[] }>> = {
  "dorong": { vol: 0.5, varian: [{ f: "pustaka/sfx/transisi/w-swish-medium.ogg", s: 0.076 }, { f: "pustaka/sfx/transisi/w-swish-soft.ogg", s: 0.085 }, { f: "pustaka/sfx/transisi/w-swipe-medium-soft.ogg", s: 0.124 }, { f: "pustaka/sfx/transisi/w-swipe-medium-firm.ogg", s: 0.115 }] },
  "kibas": { vol: 0.55, varian: [{ f: "pustaka/sfx/transisi/w-whoosh-fast-hard.ogg", s: 0.092 }, { f: "pustaka/sfx/transisi/w-whoosh-fast-medium.ogg", s: 0.096 }] },
  "geser-meja": { vol: 0.45, varian: [{ f: "pustaka/sfx/transisi/w-whoosh-slow-soft.ogg", s: 0.452 }, { f: "pustaka/sfx/transisi/w-whoosh-medium-soft.ogg", s: 0.229 }, { f: "pustaka/sfx/transisi/w-swipe-slow-soft.ogg", s: 0.198 }] },
  "tembus": { vol: 0.5, varian: [{ f: "pustaka/sfx/transisi/w-reverse-whoosh-medium-soft.ogg", s: 0.679 }, { f: "pustaka/sfx/transisi/w-reverse-whoosh-short-strong.ogg", s: 0.34 }] },
  "fokus": { vol: 0.35, varian: [{ f: "pustaka/sfx/transisi/w-reverse-whoosh-long-soft.ogg", s: 1.192 }, { f: "pustaka/sfx/transisi/w-reverse-whoosh-medium-soft.ogg", s: 0.679 }] },
  "tempel": { vol: 0.6, varian: [{ f: "pustaka/sfx/foley/w-props-page-turn.ogg", s: 0.242 }, { f: "sfx/kertas.wav", s: 0.21 }, { f: "pustaka/sfx/tulis-kertas/k-rpg-book-place-1.ogg", s: 0.139 }, { f: "pustaka/sfx/tulis-kertas/k-rpg-book-place-2.ogg", s: 0.139 }] },
  "sobek": { vol: 0.65, varian: [{ f: "pustaka/sfx/foley/w-props-tape.ogg", s: 0.291 }, { f: "sfx/kertas.wav", s: 0.21 }] },
  "balik": { vol: 0.55, varian: [{ f: "pustaka/sfx/muncul/w-appear-flip-quick.ogg", s: 0.155 }, { f: "pustaka/sfx/muncul/w-appear-flip-slow.ogg", s: 0.407 }] },
  "glitch": { vol: 0.45, varian: [{ f: "pustaka/sfx/digital/w-digital-glitch-clear.ogg", s: 0.018 }, { f: "pustaka/sfx/digital/w-digital-glitch-subtle.ogg", s: 0.02 }, { f: "pustaka/sfx/digital/w-digital-interference.ogg", s: 0.418 }] },
  "iris": { vol: 0.5, varian: [{ f: "pustaka/sfx/muncul/w-appear-materialise.ogg", s: 0.026 }, { f: "pustaka/sfx/muncul/w-appear-dissolve.ogg", s: 0.519 }] },
  "zoom-mundur": { vol: 0.45, varian: [{ f: "pustaka/sfx/transisi/w-whoosh-medium-soft.ogg", s: 0.229 }, { f: "pustaka/sfx/transisi/w-whoosh-slow-medium.ogg", s: 0.438 }] },
  "putar": { vol: 0.5, varian: [{ f: "pustaka/sfx/transisi/w-move-spin.ogg", s: 0.007 }] },
  "tirai": { vol: 0.45, varian: [{ f: "pustaka/sfx/transisi/w-swipe-fast-soft.ogg", s: 0.086 }, { f: "pustaka/sfx/transisi/w-swipe-medium-soft.ogg", s: 0.124 }] },
  "cahaya": { vol: 0.25, varian: [{ f: "pustaka/sfx/transisi/w-reverse-whoosh-long-soft.ogg", s: 1.192 }] },
};
/** adegan baru tampil DI ATAS adegan lama, kecuali sobek & balik-paruh-pertama */
const LAMA_DI_ATAS = new Set<JenisTransisi>(["sobek", "zoom-mundur"]);

const VEK: Record<Arah, [number, number]> = { atas: [0, -1], bawah: [0, 1], kiri: [-1, 0], kanan: [1, 0] };
const ease = {
  halus: Easing.bezier(0.65, 0, 0.35, 1),
  kuat: Easing.bezier(0.83, 0, 0.17, 1),
  jatuh: Easing.bezier(0.2, 0.9, 0.3, 1.12),
};
const jepit = (v: number) => Math.min(1, Math.max(0, v));

type Gaya = { transform?: string; opacity?: number; blurX?: number; blurY?: number; blur?: number; extra?: string; clip?: string; mask?: string; tear?: boolean };

/** gaya adegan saat MASUK (p 0→1) atau KELUAR (p 0→1) untuk satu jenis transisi */
const gaya = (j: JenisTransisi, p: number, peran: "masuk" | "keluar", arah: Arah): Gaya => {
  const [dx, dy] = VEK[arah];
  const sinp = Math.sin(Math.PI * p);
  switch (j) {
    case "dorong":
    case "kibas": {
      const e = (j === "kibas" ? ease.kuat : ease.halus)(p);
      const off = peran === "keluar" ? e : e - 1; // dalam satuan layar
      const blur = sinp * (j === "kibas" ? 70 : 34);
      // tanpa mengecil: kedua adegan bersambung rapat, layar selalu penuh (aturan layar penuh)
      return { transform: `translate(${dx * off * 100}%, ${dy * off * 100}%)`, blurX: Math.abs(dx) * blur, blurY: Math.abs(dy) * blur };
    }
    case "geser-meja": {
      const e = ease.halus(p);
      const off = peran === "keluar" ? e : e - 1;
      const sk = 1 - 0.22 * Math.sin(Math.PI * e);
      const rot = (peran === "keluar" ? -1 : 1) * 2.5 * sinp * (dx || dy);
      return { transform: `scale(${sk}) translate(${dx * off * 112}%, ${dy * off * 112}%) rotate(${rot}deg)`, blurX: Math.abs(dx) * sinp * 14, blurY: Math.abs(dy) * sinp * 14, extra: `drop-shadow(0 30px 40px rgba(0,0,0,${0.55 * sinp}))` };
    }
    case "tembus": {
      const e = ease.halus(p);
      if (peran === "keluar") return { transform: `scale(${interpolate(e, [0, 1], [1, 2.6])})`, opacity: 1 - jepit((p - 0.45) / 0.45), blur: e * 16 };
      return { transform: `scale(${interpolate(e, [0, 1], [0.62, 1])})`, opacity: jepit(p / 0.55), blur: (1 - e) * 10 };
    }
    case "fokus": {
      const e = ease.halus(p);
      if (peran === "keluar") return { transform: `scale(${1 + 0.06 * e})`, blur: e * 22, extra: `brightness(${1 - 0.12 * e})` };
      return { transform: `scale(${1.06 - 0.06 * e})`, opacity: jepit((p - 0.2) / 0.55), blur: (1 - e) * 22 };
    }
    case "tempel": {
      if (peran === "keluar") {
        const e = ease.halus(p);
        return { transform: `scale(${1 - 0.07 * e})`, blur: 3 * e, extra: `brightness(${1 - 0.35 * e})` };
      }
      const e = ease.jatuh(p);
      const rot = (1 - e) * (dx ? 9 * dx : 7);
      return {
        transform: `translate(${-dx * (1 - e) * 105}%, ${(dx ? 0 : -1) * (1 - e) * 105 * (dy || 1)}%) rotate(${rot}deg) scale(${1 + 0.1 * (1 - e)})`,
        blurY: dx ? 0 : (1 - p) * 18 * Math.min(1, p * 4),
        blurX: dx ? (1 - p) * 18 * Math.min(1, p * 4) : 0,
        extra: `drop-shadow(0 ${20 + 40 * (1 - e)}px ${30 + 30 * (1 - e)}px rgba(0,0,0,.55))`,
      };
    }
    case "sobek":
      return peran === "keluar" ? { tear: true } : { transform: `scale(${1.08 - 0.08 * ease.halus(p)})`, extra: `brightness(${0.7 + 0.3 * ease.halus(p)})` };
    case "balik": {
      const e = ease.halus(p);
      const sumbu = dx ? "Y" : "X";
      const tanda = dx || dy || 1;
      if (peran === "keluar") return { transform: `perspective(1800px) scale(${1 - 0.12 * sinp}) rotate${sumbu}(${tanda * e * 180}deg)`, opacity: e < 0.5 ? 1 : 0, extra: `brightness(${1 - 0.5 * e})` };
      return { transform: `perspective(1800px) scale(${1 - 0.12 * sinp}) rotate${sumbu}(${tanda * (e - 1) * 180}deg)`, opacity: e >= 0.5 ? 1 : 0, extra: `brightness(${0.5 + 0.5 * e})` };
    }
    case "glitch": {
      const tengah = p >= 0.5;
      if ((peran === "keluar" && tengah) || (peran === "masuk" && !tengah)) return { opacity: 0 };
      const k = Math.sin(Math.PI * p);
      const jx = (random(`g${Math.round(p * 40)}${peran}`) - 0.5) * 60 * k;
      const s = 14 * k;
      return { transform: `translateX(${jx}px)`, extra: `drop-shadow(${s}px 0 0 rgba(255,0,60,.7)) drop-shadow(${-s}px 0 0 rgba(0,230,255,.7)) contrast(${1 + 0.4 * k})`, clip: k > 0.3 ? `inset(${random(`c${Math.round(p * 40)}`) * 10}% 0 ${random(`d${Math.round(p * 40)}`) * 10}% 0)` : undefined };
    }
    case "iris": {
      const e = ease.halus(p);
      if (peran === "keluar") return { transform: `scale(${1 - 0.05 * e})`, extra: `brightness(${1 - 0.45 * e})` };
      const r = interpolate(e, [0, 1], [0, 75]);
      return { clip: `circle(${r}% at 50% 48%)`, extra: `drop-shadow(0 0 ${24 * sinp}px rgba(0,0,0,.8))` };
    }
    case "zoom-mundur": {
      const e = ease.halus(p);
      // adegan lama DI ATAS mengecil menjauh; adegan baru penuh di bawahnya (layar tidak pernah kosong)
      if (peran === "keluar") return { transform: `scale(${interpolate(e, [0, 1], [1, 0.4])}) rotate(${-4 * e}deg)`, opacity: 1 - jepit((p - 0.55) / 0.4), blur: e * 6, extra: `drop-shadow(0 30px 40px rgba(0,0,0,${0.6 * sinp}))` };
      return { transform: `scale(${interpolate(e, [0, 1], [1.3, 1])})`, blur: (1 - e) * 10 };
    }
    case "putar": {
      const e = ease.kuat(p);
      const tanda = dx || -dy || 1;
      // skala selalu cukup menutup layar 9:16 yang diputar (tanpa sudut kosong)
      const tutup = (deg: number) => {
        const r = (Math.abs(deg) * Math.PI) / 180;
        return Math.cos(r) + (1920 / 1080) * Math.sin(r) + 0.02;
      };
      if (peran === "keluar") {
        const a = tanda * 28 * e;
        return { transform: `rotate(${a}deg) scale(${tutup(a)})`, opacity: p < 0.5 ? 1 : 0, blur: sinp * 14 };
      }
      const a = -tanda * 28 * (1 - e);
      return { transform: `rotate(${a}deg) scale(${tutup(a)})`, opacity: p >= 0.5 ? 1 : 0, blur: sinp * 14 };
    }
    case "tirai": {
      if (peran === "keluar") return { extra: `brightness(${1 - 0.3 * ease.halus(p)})` };
      const e = ease.halus(p);
      const n = 7;
      // tiap bilah terbuka berurutan (bilah kiri lebih dulu) — dibuat dengan mask bertingkat
      const stops: string[] = [];
      for (let i = 0; i < n; i++) {
        const t = jepit(e * 1.6 - (i / n) * 0.6);
        const a = (i / n) * 100;
        const b = a + (100 / n) * t;
        stops.push(`#000 ${a.toFixed(2)}%`, `#000 ${b.toFixed(2)}%`, `transparent ${b.toFixed(2)}%`, `transparent ${(((i + 1) / n) * 100).toFixed(2)}%`);
      }
      return { mask: `linear-gradient(${dy ? 180 : 90}deg, ${stops.join(", ")})` };
    }
    case "cahaya":
      return peran === "masuk" ? { opacity: ease.halus(jepit((p - 0.3) / 0.4)) } : {};
    default:
      return peran === "masuk" ? { opacity: p >= 0.5 ? 1 : 0 } : {};
  }
};

const BungkusAdegan: React.FC<{ id: string; g: Gaya[]; children: React.ReactNode; z: number }> = ({ id, g, children, z }) => {
  let transform = "";
  let opacity = 1;
  let bx = 0;
  let by = 0;
  let blur = 0;
  let extra = "";
  let clip: string | undefined;
  let mask: string | undefined;
  let tear = false;
  for (const x of g) {
    if (x.transform) transform += ` ${x.transform}`;
    if (x.opacity !== undefined) opacity *= x.opacity;
    bx += x.blurX ?? 0;
    by += x.blurY ?? 0;
    blur += x.blur ?? 0;
    if (x.extra) extra += ` ${x.extra}`;
    if (x.clip) clip = x.clip;
    if (x.mask) mask = x.mask;
    if (x.tear) tear = true;
  }
  if (opacity <= 0.001) return null;
  const fid = `mb-${id}`;
  const filter = `${bx + by > 0.3 ? `url(#${fid}) ` : ""}${blur > 0.2 ? `blur(${blur.toFixed(2)}px) ` : ""}${extra}`.trim() || undefined;
  return (
    <AbsoluteFill style={{ zIndex: z }}>
      {bx + by > 0.3 ? (
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <filter id={fid} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={`${bx.toFixed(2)} ${by.toFixed(2)}`} />
          </filter>
        </svg>
      ) : null}
      {tear ? <Sobekan>{children}</Sobekan> : <AbsoluteFill style={{ transform: transform || undefined, opacity, filter, clipPath: clip, maskImage: mask, WebkitMaskImage: mask, transformOrigin: "50% 50%", willChange: "transform" }}>{children}</AbsoluteFill>}
    </AbsoluteFill>
  );
};

// sobek: dibuat terpisah karena butuh dua salinan adegan; nilai p dibaca dari konteks
const SobekCtx = React.createContext(0);
const Sobekan: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const p = React.useContext(SobekCtx);
  const e = Easing.bezier(0.55, 0, 0.75, 0.2)(p);
  // garis sobek bergerigi vertikal di tengah (tetap per transisi)
  const titik: string[] = [];
  for (let i = 0; i <= 24; i++) titik.push(`${50 + (random(`sb${i}`) - 0.5) * 7 + Math.sin(i * 1.7) * 2}% ${(i / 24) * 100}%`);
  const kiri = `polygon(0% 0%, ${titik.join(", ")}, 0% 100%)`;
  const kanan = `polygon(100% 0%, ${titik.join(", ")}, 100% 100%)`;
  const bayang = `drop-shadow(0 20px 30px rgba(0,0,0,.6))`;
  return (
    <>
      <AbsoluteFill style={{ filter: bayang, transform: `translate(${-e * 75}%, ${e * 12}%) rotate(${-e * 14}deg)`, transformOrigin: "0% 100%" }}>
        <AbsoluteFill style={{ clipPath: kiri }}>{children}</AbsoluteFill>
      </AbsoluteFill>
      <AbsoluteFill style={{ filter: bayang, transform: `translate(${e * 75}%, ${e * 18}%) rotate(${e * 16}deg)`, transformOrigin: "100% 100%" }}>
        <AbsoluteFill style={{ clipPath: kanan }}>{children}</AbsoluteFill>
      </AbsoluteFill>
    </>
  );
};

/** cahaya film hangat yang menyapu layar (dipakai transisi "cahaya") */
const BocorCahaya: React.FC<{ p: number }> = ({ p }) => {
  const k = Math.sin(Math.PI * p);
  const x = interpolate(p, [0, 1], [-30, 130]);
  return (
    <AbsoluteFill
      style={{
        zIndex: 50,
        pointerEvents: "none",
        mixBlendMode: "screen",
        opacity: 0.95 * k,
        background: `radial-gradient(ellipse 70% 90% at ${x}% 55%, rgba(255,236,200,.95) 0%, rgba(255,160,70,.75) 28%, rgba(220,70,30,.35) 55%, rgba(0,0,0,0) 75%)`,
        filter: "blur(8px)",
      }}
    />
  );
};

/** Rangkai adegan dengan transisi; total durasi = jumlah durasi adegan. `latar` tampil di belakang semua (meja). */
export const Rangkai: React.FC<{ adegan: Adegan[]; latar?: React.ReactNode; sfx?: boolean }> = ({ adegan, latar, sfx = true }) => {
  const f = useCurrentFrame();
  const mulai: number[] = [];
  let t = 0;
  for (const a of adegan) {
    mulai.push(t);
    t += a.durasi;
  }
  const T = (i: number) => (i > 0 && adegan[i].masuk ? (adegan[i].masuk!.durasi ?? DURASI_TRANSISI[adegan[i].masuk!.jenis]) : 0);
  return (
    <AbsoluteFill>
      {latar}
      {adegan.map((a, i) => {
        const dari = mulai[i] - T(i);
        const sampai = mulai[i] + a.durasi;
        if (f < dari || f >= sampai) return null;
        const g: Gaya[] = [];
        let z = 10 + i;
        let pSobek = 0;
        if (i > 0 && a.masuk && T(i) > 0) {
          const p = jepit((f - dari) / T(i));
          g.push(gaya(a.masuk.jenis, p, "masuk", a.masuk.arah ?? "atas"));
        }
        const nx = adegan[i + 1];
        if (nx?.masuk && T(i + 1) > 0) {
          const d0 = mulai[i + 1] - T(i + 1);
          if (f >= d0) {
            const p = jepit((f - d0) / T(i + 1));
            g.push(gaya(nx.masuk.jenis, p, "keluar", nx.masuk.arah ?? "atas"));
            if (LAMA_DI_ATAS.has(nx.masuk.jenis)) z = 100 + i;
            if (nx.masuk.jenis === "sobek") pSobek = p;
          }
        }
        return (
          <Sequence key={i} from={dari} durationInFrames={sampai - dari} layout="none">
            <SobekCtx.Provider value={pSobek}>
              <BungkusAdegan id={`a${i}`} g={g} z={z}>
                {a.isi}
              </BungkusAdegan>
            </SobekCtx.Provider>
          </Sequence>
        );
      })}
      {adegan.map((a, i) => {
        if (!a.masuk || i === 0 || a.masuk.jenis !== "cahaya") return null;
        const d0 = mulai[i] - T(i);
        if (f < d0 || f > mulai[i]) return null;
        return <BocorCahaya key={`c${i}`} p={jepit((f - d0) / T(i))} />;
      })}
      {sfx
        ? adegan.map((a, i) => {
            const s = a.masuk && i > 0 ? SFX[a.masuk.jenis] : undefined;
            if (!s) return null;
            const v = s.varian[Math.floor(random(`sfx${i}${a.masuk!.jenis}`) * s.varian.length)];
            const puncak = mulai[i] - T(i) / 2;
            return (
              <Sequence key={`s${i}`} from={Math.max(0, Math.round(puncak - v.s * 30))} durationInFrames={90} layout="none">
                <Audio src={staticFile(v.f)} volume={s.vol} />
              </Sequence>
            );
          })
        : null}
    </AbsoluteFill>
  );
};

/** urutan transisi bervariasi untuk n pergantian (palet studio dokumenter) — lihat src/scene/sutradara-transisi.ts */
export const pilihTransisi = (n: number, seed: string, arsip: boolean[] = []): Masuk[] => pilihT(n, seed, "explainer-dokumenter", arsip);

/**
 * Lapisan transisi untuk satu adegan (dipakai AinemoVideo untuk SEMUA studio): `masuk` = transisi pembuka adegan ini (p 0→1),
 * `keluar` = transisi ke adegan berikutnya (p 0→1, selama ekor). Adegan baru tampil di atas (urutan DOM), kecuali sobek.
 */
export const LapisTransisi: React.FC<{ id: string; masuk?: { jenis: JenisTransisi; arah?: Arah; p: number } | null; keluar?: { jenis: JenisTransisi; arah?: Arah; p: number } | null; children: React.ReactNode }> = ({ id, masuk, keluar, children }) => {
  const g: Gaya[] = [];
  if (masuk && masuk.p < 1) g.push(gaya(masuk.jenis, masuk.p, "masuk", masuk.arah ?? "atas"));
  if (keluar && keluar.p > 0) g.push(gaya(keluar.jenis, keluar.p, "keluar", keluar.arah ?? "atas"));
  const z = keluar && keluar.p > 0 && LAMA_DI_ATAS.has(keluar.jenis) ? 100 : undefined;
  return (
    <SobekCtx.Provider value={keluar?.jenis === "sobek" ? keluar.p : 0}>
      <BungkusAdegan id={id} g={g} z={z ?? 0}>
        {children}
      </BungkusAdegan>
      {masuk?.jenis === "cahaya" && masuk.p < 1 ? <BocorCahaya p={masuk.p} /> : null}
    </SobekCtx.Provider>
  );
};

/** SFX satu transisi: titik sinkron suara jatuh di puncak gerak (`puncak` = frame absolut) */
export const SfxTransisi: React.FC<{ jenis: JenisTransisi; puncak: number; kunci: string; fps?: number }> = ({ jenis, puncak, kunci, fps = 30 }) => {
  const s = SFX[jenis];
  if (!s) return null;
  const v = s.varian[Math.floor(random(`sfx${kunci}${jenis}`) * s.varian.length)];
  return (
    <Sequence from={Math.max(0, Math.round(puncak - v.s * fps))} durationInFrames={90} layout="none">
      <Audio src={staticFile(v.f)} volume={s.vol} />
    </Sequence>
  );
};
