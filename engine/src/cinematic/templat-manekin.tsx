/**
 * Templat `manekin-aksi` (audit langkah 3, 2026-12-15): manekin kayu melakukan SATU aksi di salah satu latar siap
 * pakai, seluruhnya diatur lewat scene.json — tanpa menulis kode adegan baru.
 *
 *   { "cinematic": "manekin-aksi", "params": {
 *       "latar": "rumah" | "dapur" | "lorong" | "studio",          (bawaan studio)
 *       "aksi": "berdiri" | "tunjuk" | "jalan" | "lari" | "duduk" | "bangun" | "angkat" |
 *               "dorong" | "tarik" | "merangkak" | "jongkok",     (bawaan berdiri)
 *       "mulai": 0.4,            detik aksi dimulai sejak awal adegan
 *       "kamera": "lebar" | "dekat" | "samping" | "depan",          (bawaan lebar)
 *       "arah": "kanan" | "kiri", arah berpindah untuk aksi yang berjalan (bawaan kanan)
 *       "palet": "blue" | "amber" | "red" | "teal" | "violet",      (warna latar studio)
 *       "asap": 0..1, "api": 0..1   (latar lorong),   "kulkas": 0..1 (pintu kulkas latar dapur) } }
 *
 * Gerak memakai pustaka prosedural yang sudah di-ACC (gerak/*.ts, merangkak.ts): tapak diam, tangan tidak tembus.
 * Aksi berpindah (jalan/lari/dorong/tarik/merangkak) otomatis dibatasi agar manekin tidak menembus dinding:
 * bila adegan terlalu panjang untuk luas latar, manekin berdiri dulu lalu bergerak di bagian akhir adegan.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { mixFrame, type Frame } from "./actor.tsx";
import { liftBox } from "./gerak/angkat.ts";
import { pushPull } from "./gerak/dorong.ts";
import { chairAt, seated, sitDown, standUp } from "./gerak/duduk.ts";
import { walkGait } from "./gerak/jalan.ts";
import { runGait } from "./gerak/lari.ts";
import { crouchFrame } from "./gerak/lift.ts";
import { pointAt, standFrame } from "./gerak/tunjuk.ts";
import { LATAR_AREA, LATAR_IDS, Latar, type LatarId } from "./latar.tsx";
import { ramp } from "./look.ts";
import { manToWorld } from "./manekin.tsx";
import { TokohUtama } from "./kapsul.tsx";
import { crawlGait } from "./merangkak.ts";
import { rakitGerak, type BendaAwal, type Langkah, type Rencana } from "./gerak/rakit.ts";
import { Bola, Botol, Gelas, MejaMakan, Microwave, PanelTombol, Piring, Sendok, WadahNasi } from "./benda-dasar.tsx";
import { KartuFoto } from "./kartu-foto.tsx";
import { Kardus, Kursi, Peti } from "./perabot.tsx";
import { useSec, type CamKey, type V3 } from "./stage.tsx";
import { PALETTES, type CineProps } from "./templates.tsx";

export const AKSI = ["berdiri", "tunjuk", "jalan", "lari", "duduk", "bangun", "angkat", "dorong", "tarik", "merangkak", "jongkok"] as const;
export type Aksi = (typeof AKSI)[number];
const BERPINDAH: Aksi[] = ["jalan", "lari", "dorong", "tarik", "merangkak"];
const KAMERA = ["lebar", "dekat", "samping", "depan"] as const;

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TARGET_TUNJUK = v3(0.55, 1.75, 1.4);

/** frame + benda pendamping aksi pada waktu u (detik sejak aksi mulai; boleh < 0) */
export const pose = (aksi: Aksi, u: number): { frame: Frame; box?: { c: THREE.Vector3; w: number; h: number; d: number }; peti?: ReturnType<typeof pushPull> } => {
  const uu = Math.max(0, u);
  switch (aksi) {
    case "tunjuk":
      return { frame: pointAt(uu, TARGET_TUNJUK) };
    case "jalan":
      return { frame: u < 0 ? mixFrame(standFrame(), walkGait(0), ramp(u, -0.35, 0)) : walkGait(u) };
    case "lari":
      return { frame: u < 0 ? mixFrame(standFrame(), runGait(0), ramp(u, -0.35, 0)) : runGait(u) };
    case "duduk":
      return { frame: sitDown(uu) };
    case "bangun":
      return { frame: u < 0 ? seated() : standUp(uu) };
    case "angkat": {
      const s = liftBox(uu);
      return { frame: s.frame, box: s.box };
    }
    case "dorong":
    case "tarik": {
      const s = pushPull(uu, aksi);
      return { frame: s.frame, box: s.box, peti: s };
    }
    case "merangkak":
      return { frame: crawlGait(uu) };
    case "jongkok":
      return { frame: crouchFrame(ramp(uu, 0, 0.9)) };
    default:
      return { frame: standFrame({ yaw: 0.06 * Math.sin(uu * 1.1) }) };
  }
};

const pick = <T extends string>(v: unknown, list: readonly T[], def: T): T => (list.includes(v as T) ? (v as T) : def);

// =====================================================================================================
// MODE RAKIT (Pabrik Adegan tahap 1, 2026-12-19): params.langkah = urutan gerak dasar (gerak/rakit.ts)
//   "dasar": "duduk" | "berdiri", "meja": true (meja makan di depan tokoh),
//   "benda": [{ "id": "sendok", "jenis": "sendok", "pos": [x, y, z] }]   (ruang tokoh: +z depan, +x kiri tokoh)
//   "langkah": [{ "gerak": "ambil", "mulai": 0.3, "tangan": "r", "benda": "sendok", "ke": "sendok" }, …]
// =====================================================================================================
export const JENIS_BENDA_DASAR = ["piring", "sendok", "gelas", "botol", "bola", "panel", "wadah", "microwave", "foto"] as const;
type JenisBenda = (typeof JENIS_BENDA_DASAR)[number];
/** jenis "foto" = kartu foto benda nyata (lapis 3): src "aset/<file>" dari cari-foto, lebar (m) ukuran nyata benda */
type BendaP = { id: string; jenis: JenisBenda; pos: [number, number, number]; src?: string; lebar?: number; /** microwave: detik mulai menyala */ nyala?: number };
export const MEJA_H = 0.74;
/** panjang ujung benda dari titik genggam (untuk suap/tuang: ujungnya yang sampai ke mulut/sasaran) */
const PANJANG: Partial<Record<JenisBenda, number>> = { sendok: 0.11, gelas: 0.04, botol: 0.12, bola: 0.02 };
const PEGANG: Partial<Record<JenisBenda, number>> = { sendok: 0.008, gelas: 0.055, botol: 0.08, bola: 0.045, wadah: 0.035, foto: 0.06 };

const RakitAksi: React.FC<{ dur: number; params: Record<string, unknown> }> = ({ dur, params }) => {
  const t = useSec();
  const latar = pick<LatarId>(params.latar, LATAR_IDS, "rumah");
  const dasar = params.dasar === "berdiri" ? "berdiri" : "duduk";
  const kamera = pick(params.kamera, KAMERA, "dekat");
  const palet = (Object.keys(PALETTES).includes(String(params.palet)) ? params.palet : "amber") as keyof typeof PALETTES;
  const daftar = (Array.isArray(params.benda) ? (params.benda as BendaP[]) : []).filter((b) => (JENIS_BENDA_DASAR as readonly string[]).includes(b.jenis));
  const langkah = (Array.isArray(params.langkah) ? (params.langkah as Langkah[]) : []).filter((l) => typeof l.mulai === "number");
  const meja = params.meja === true || (params.meja === undefined && dasar === "duduk");
  const area = LATAR_AREA[latar];
  const at = { x: (area.x0 + area.x1) / 2, z: area.z - 0.25, yaw: dasar === "duduk" ? -0.55 : 0.3 };
  const rencana: Rencana = useMemo(
    () => ({ dasar, langkah, benda: daftar.map<BendaAwal>((b) => ({ id: b.id, pos: b.pos, pegang: PEGANG[b.jenis] ?? 0.03 })) }),
    [JSON.stringify(params.langkah), JSON.stringify(params.benda), dasar], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const panjang = useMemo(() => Object.fromEntries(daftar.map((b) => [b.id, PANJANG[b.jenis] ?? 0.05])), [JSON.stringify(params.benda)]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = rakitGerak(t, rencana, panjang);
  // isi sendok: sesudah sendok menyentuh piring, sampai suapan berikutnya tiba di mulut
  const piring = daftar.find((b) => b.jenis === "piring");
  const celup = piring
    ? langkah.filter((l) => l.gerak === "raih" && (l.ke === piring.id || (l.sasaran && v3(...l.sasaran).distanceTo(v3(...piring.pos)) < 0.12)))
    : [];
  const suap = langkah.filter((l) => l.gerak === "suap");
  const akhirCelup = celup.map((l) => l.mulai + (l.lama ?? 0.8)).filter((x) => x <= t);
  const terakhirCelup = akhirCelup.length ? Math.max(...akhirCelup) : -1;
  const sudahSuap = suap.some((l) => l.mulai >= terakhirCelup - 0.05 && t >= l.mulai + (l.lama ?? 1.7) * 0.46);
  const sendokIsi = terakhirCelup >= 0 && !sudahSuap;
  const ambilNasi = Math.min(1, akhirCelup.length * 0.12);
  // panel: tombol menekan & kenop berputar mengikuti langkah
  const tekanK = (() => {
    const l = langkah.find((x) => x.gerak === "tekan" && t >= x.mulai && t <= x.mulai + (x.lama ?? 1.2));
    if (!l) return 0;
    const k = (t - l.mulai) / (l.lama ?? 1.2);
    return Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.38) / 0.36)) * 2));
  })();
  const shots = useMemo<CamKey[][]>(() => {
    // titik bidik di antara kepala & permukaan meja, sedikit di depan badan → kepala, tangan, dan benda di meja masuk bingkai
    // (titik bidik rendah → permukaan meja tampil di ±55–65 % tinggi layar, di atas wilayah subtitle)
    const tinggi = dasar === "duduk" ? 0.95 : 1.16;
    const pusat = manToWorld(v3(0, tinggi, 0.22), at);
    const look: V3 = [pusat[0], tinggi, pusat[2]];
    // kamera 3/4 depan (tinggi = ketinggian di atas titik bidik), dorongan pelan 8 %
    const off = kamera === "lebar" ? [1.3, 0.5, 3.2, 34] : kamera === "samping" ? [2.3, 0.2, 0.9, 32] : kamera === "depan" ? [0.25, 0.25, 2.4, 30] : dasar === "duduk" ? [1.0, 0.42, 2.2, 30] : [1.15, 0.38, 2.7, 32];
    const keys: CamKey[] = [0, 1].map((i) => {
      const push = 1 - 0.08 * i;
      const c = Math.cos(at.yaw);
      const sn = Math.sin(at.yaw);
      const ox = off[0] * c + off[2] * sn;
      const oz = -off[0] * sn + off[2] * c;
      return { t: i * dur, pos: [look[0] + ox * push, look[1] + off[1] * push, look[2] + oz * push] as V3, look, fov: off[3] };
    });
    return [keys];
  }, [dasar, kamera, dur, at]);
  const chair = dasar === "duduk" ? chairAt() : null;
  const held: { side: "l" | "r"; node: React.ReactNode }[] = [];
  const dunia: React.ReactNode[] = [];
  for (const b of daftar) {
    const s = st.benda.get(b.id);
    if (!s) continue;
    const node = (() => {
      switch (b.jenis) {
        case "piring":
          return <Piring ambil={ambilNasi} />;
        case "sendok":
          return <Sendok isi={sendokIsi && s.tangan !== null} />;
        case "gelas":
          return <Gelas isi={0.75} />;
        case "botol":
          return <Botol />;
        case "bola":
          return <Bola />;
        case "panel":
          return <PanelTombol tekan={tekanK} putar={s.putar} />;
        case "wadah":
          return <WadahNasi />;
        case "microwave":
          return <Microwave nyala={typeof b.nyala === "number" ? Math.min(1, Math.max(0, (t - b.nyala) / 0.4)) : 0} waktu={t} />;
        case "foto":
          return b.src ? <KartuFoto src={b.src} lebar={b.lebar ?? 0.16} bayangan={!s.tangan} /> : null;
      }
    })();
    if (s.tangan) {
      const sd = s.tangan === "r" ? 1 : -1;
      // benda tegak (gelas/botol/bola) digenggam dari samping: sumbu tegak benda di ±x tangan, titik genggam di telapak
      const tegak = b.jenis !== "sendok";
      held.push({
        side: s.tangan,
        node: tegak ? (
          <group rotation={[0, 0, -sd * Math.PI / 2]}>
            <group rotation={[0, 0, s.miring * sd]}>
              <group position={[0, -(PEGANG[b.jenis] ?? 0.03), 0]}>{node}</group>
            </group>
          </group>
        ) : (
          <group position={[0, -0.03, 0]}>{node}</group>
        ),
      });
    } else {
      // di dunia: sendok rebah di meja (gagang mengarah ke tokoh); benda lain tegak
      const w = manToWorld(s.pos, at);
      dunia.push(
        <group key={b.id} position={w} rotation={[0, at.yaw, 0]}>
          {b.jenis === "sendok" ? <group rotation={[Math.PI / 2, 0, 0]} position={[0, 0.003, -0.05]}>{node}</group> : node}
        </group>,
      );
    }
  }
  return (
    <Latar id={latar} shots={shots} t={t} palet={palet} asap={0} api={0} kulkas={Math.min(1, Math.max(0, Number(params.kulkas ?? 0)))}>
      {chair ? <Kursi at={manToWorld(v3(chair.x, 0, chair.z), at)} yaw={at.yaw} seatH={chair.seatH} /> : null}
      {meja ? (
        <group position={manToWorld(v3(0, 0, 0.55), at)} rotation={[0, at.yaw, 0]}>
          <MejaMakan h={MEJA_H} />
        </group>
      ) : null}
      {dunia}
      <TokohUtama at={at} frame={st.frame} held={held} />
    </Latar>
  );
};

export const ManekinAksi: React.FC<CineProps> = ({ dur, params = {} }) => {
  if (Array.isArray(params.langkah)) return <RakitAksi dur={dur} params={params} />;
  return <ManekinAksiLama dur={dur} params={params} />;
};

const ManekinAksiLama: React.FC<{ dur: number; params: Record<string, unknown> }> = ({ dur, params = {} }) => {
  const t = useSec();
  const latar = pick<LatarId>(params.latar, LATAR_IDS, "studio");
  const aksi = pick<Aksi>(params.aksi, AKSI, "berdiri");
  const kamera = pick(params.kamera, KAMERA, "lebar");
  const arah = params.arah === "kiri" ? -1 : 1;
  const palet = (Object.keys(PALETTES).includes(String(params.palet)) ? params.palet : "blue") as keyof typeof PALETTES;
  const asap = Math.min(1, Math.max(0, Number(params.asap ?? 0)));
  const api = Math.min(1, Math.max(0, Number(params.api ?? 0)));
  const kulkas = Math.min(1, Math.max(0, Number(params.kulkas ?? 0)));
  const mulaiAsli = Math.max(0, Number(params.mulai ?? 0.4));
  const area = LATAR_AREA[latar];
  const pindah = BERPINDAH.includes(aksi);

  // penempatan: aksi berpindah menghadap arah gerak; aksi di tempat menghadap 3/4 ke kamera
  const { at, mulai } = useMemo(() => {
    const yaw = pindah ? (arah > 0 ? Math.PI / 2 : -Math.PI / 2) : ["angkat", "duduk", "bangun"].includes(aksi) ? -1.0 : 0.35;
    const base = { x: 0, z: area.z, yaw };
    const xc = (area.x0 + area.x1) / 2;
    if (!pindah) return { at: { ...base, x: xc }, mulai: mulaiAsli };
    // batasi lama bergerak agar lintasan muat di lantai latar (margin 0,5 m tiap sisi)
    const maxJarak = area.x1 - area.x0 - 1.0;
    let uMax = Math.max(0.1, dur - mulaiAsli);
    const jarak = (u: number) => Math.abs(pose(aksi, u).frame.P.z);
    if (jarak(uMax) > maxJarak) {
      let lo = 0;
      let hi = uMax;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (jarak(mid) > maxJarak) hi = mid;
        else lo = mid;
      }
      uMax = lo;
    }
    const m = Math.max(mulaiAsli, dur - uMax);
    // pusatkan lintasan panggul di area
    const h0 = manToWorld(pose(aksi, 0).frame.P, base);
    const h1 = manToWorld(pose(aksi, dur - m).frame.P, base);
    return { at: { ...base, x: xc - (h0[0] + h1[0]) / 2 }, mulai: m };
  }, [aksi, arah, area, dur, mulaiAsli, pindah]);

  const st = pose(aksi, t - mulai);

  // kamera mengikuti panggul (key tiap 0,5 dtk), dorongan pelan 7 % sepanjang adegan
  const shots = useMemo<CamKey[][]>(() => {
    const keys: CamKey[] = [];
    const n = Math.max(2, Math.ceil(dur / 0.5) + 1);
    for (let i = 0; i < n; i++) {
      const tk = (i / (n - 1)) * dur;
      const hip = manToWorld(pose(aksi, tk - mulai).frame.P, at);
      // titik bidik mengikuti tinggi panggul sebenarnya (berdiri ±1,0 m · duduk/merangkak lebih rendah); "dekat" = badan atas
      const look: V3 = [hip[0], hip[1] + (kamera === "dekat" ? 0.42 : 0.05), at.z];
      const push = 1 - 0.07 * (tk / dur);
      // lorong: semua sudut serong menyusuri lorong (panel pintu gelap tidak memenuhi layar)
      const ser = latar === "lorong" ? -arah : 0;
      const off: [number, number, number, number] =
        kamera === "dekat"
          ? [ser ? ser * 1.5 : 0.5, look[1] + 0.12, ser ? 2.3 : 2.7, 32]
          : kamera === "samping"
            ? // lorong: serong agar kedalaman lorong terlihat (panel pintu gelap tidak memenuhi layar)
              [ser * 2.2, Math.max(1.05, look[1] + 0.2), ser ? 3.6 : 4.6, 34]
            : kamera === "depan"
              ? [(pindah ? arah : -0.6) * 2.2, look[1] + 0.35, 3.1, 34]
              : [ser ? ser * 2.4 : 0.9, look[1] + 0.6, ser ? 4.0 : 4.6, 36];
      const pos: V3 = [look[0] + off[0] * push, look[1] + (off[1] - look[1]) * push, look[2] + off[2] * push];
      keys.push({ t: tk, pos, look, fov: off[3] });
    }
    return [keys];
  }, [aksi, at, dur, kamera, mulai, arah, pindah, latar]);

  const chair = aksi === "duduk" || aksi === "bangun" ? chairAt() : null;
  const pt = st.peti;
  return (
    <Latar id={latar} shots={shots} t={t} palet={palet} asap={asap} api={api} kulkas={kulkas}>
      {chair ? <Kursi at={manToWorld(v3(chair.x, 0, chair.z), at)} yaw={at.yaw} seatH={chair.seatH} /> : null}
      {aksi === "angkat" && st.box ? <Kardus c={manToWorld(st.box.c, at)} yaw={at.yaw} w={st.box.w} h={st.box.h} d={st.box.d} /> : null}
      {pt ? (
        <Peti c={manToWorld(pt.box.c, at)} yaw={at.yaw} w={pt.box.w} h={pt.box.h} d={pt.box.d} handle={pt.handle ? { y: pt.handle.c.y, standoff: pt.handle.standoff, len: pt.handle.len } : null} />
      ) : null}
      <TokohUtama at={at} frame={st.frame} />
    </Latar>
  );
};
