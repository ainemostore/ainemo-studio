// studio — antarmuka localhost (edisi pribadi & edisi jual). Tanpa framework: render ulang per bagian dari data /api.
// Tampilan "Meja Studio" (rombak pemilik 2026-12-14): header atas, popup proyek baru (punya MP3 / belum), Mesin AI di Pengaturan.
const $ = (s, el = document) => el.querySelector(s);
const fld = (f, n) => f?.querySelector(`[name="${n}"]`) ?? null;
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const api = async (path, opts = {}) => {
  const r = await fetch(path, { headers: opts.body && typeof opts.body === "string" ? { "Content-Type": "application/json" } : {}, ...opts });
  const j = await r.json().catch(() => ({}));
  if (r.status === 402 && location.hash !== "#/setup") location.hash = "#/setup";
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
};
const toast = (msg, bad = false) => {
  const t = $("#toast");
  t.textContent = msg;
  t.className = `toast${bad ? " bad" : ""}`;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.hidden = true), 3800);
};
const fmtLama = (d) => (d < 90 ? `${Math.round(d)} dtk` : `${(d / 60).toFixed(1)} menit`);
const fmtSec = (s) => (s == null ? "—" : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`);
const fmtSize = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "—");
const STEP_INFO = {
  script: { n: 1, who: "Claude", title: "Naskah", desc: "Kamu tulis judul; Claude riset fakta & menulis naskah" },
  voice: { n: 2, who: "Kamu", title: "Suara", desc: "Salin narasi, rekam sendiri atau pakai TTS, lalu unggah MP3" },
  video: { n: 3, who: "Claude", title: "Animasi & render", desc: "Adegan 3D, tinjau storyboard 3 gambar/adegan, lalu render MP4" },
  review: { n: 4, who: "Kamu + Claude", title: "Tinjau & revisi", desc: "Tonton hasilnya; tulis revisi, Claude mengerjakan" },
  final: { n: 5, who: "Kamu", title: "Final", desc: "Setujui; MP4 + SRT disimpan, folder kerja dibersihkan" },
};
const STUDIO_EXAMPLES = {
  "sinematik-manekin": ["Cara Selamat dari Mobil Tenggelam", "Kenapa Kita Merinding?", "Efek Minum Kopi Setiap Pagi"],
  "bedah-mekanisme": ["Cara Kerja Mesin Jet Pesawat", "Di Balik Layar Prosesor HP", "Kenapa Rem ABS Tidak Mengunci?"],
  "geografi-3d": ["Kenapa Rusia Punya 11 Zona Waktu?", "Selat Hormuz: Jalur Minyak Dunia", "Seberapa Luas Indonesia dibanding Eropa?"],
  "anatomi-3d": ["Apa yang Terjadi pada Paru-Paru Perokok?", "Perjalanan Nasi di Dalam Tubuhmu", "Kenapa Jantung Tidak Pernah Lelah?"],
  "explainer-dokumenter": ["Kisah Bangkrutnya Kodak", "Misteri Hilangnya Penerbangan MH370", "Mengapa Harga Rumah Makin Mahal?"],
};
const STATE_LABEL = { done: "selesai", active: "giliran ini", wait: "sedang dikerjakan", locked: "belum" };
const STEP_ICON = { script: "✍", voice: "🎙", transkrip: "📝", video: "🎬", review: "👀", final: "🚀" };
/** nomor & pelaku langkah: dari server (alur MP3 punya urutan sendiri), cadangan STEP_INFO */
const stepN = (s) => s.n ?? STEP_INFO[s.key]?.n ?? "";
const stepWho = (s) => s.who ?? STEP_INFO[s.key]?.who ?? "";
const gayaOf = (md) => /^-\s*Gaya bahasa:\s*(\w+)/im.exec(md ?? "")?.[1]?.toLowerCase();
const GAYA_TXT = { formal: "formal", informal: "lo-gue", kasar: "lo-gue kasar" };
const alurOf = (md) => (/^-\s*Alur cerita:\s*absurd/im.test(md ?? "") ? "absurd" : "beneran");
const ALUR_TXT = { absurd: "🎭 Cerita absurd", beneran: "📖 Cerita beneran" };
const ABSURD_KATA = { 60: "130–140", 80: "175–185", 100: "220–230", 120: "265–275" };
const cleanBtn = (slug, title, cls = "sm") => `<button class="btn ${cls} danger-ghost" data-clean="${esc(slug)}" data-title="${esc(title)}" ${running() ? "disabled" : ""}>🧹 Bersihkan</button>`;
const TASK_LABEL = { transcribe: "Mentranskripsi suaramu", "judul-suara": "Merumuskan judul & folder proyek", storyboard: "Menyusun storyboard", "setujui-storyboard": "Menyetujui storyboard", terbitkan: "Menerbitkan video kandidat", "claude:audio": "Claude menyiapkan naskah dari suaramu", "claude:paket": "Claude menyiapkan paket unggah", "claude:naskah": "Claude menulis naskah", "claude:video": "Claude membuat animasi & storyboard", "claude:ask": "Claude mengerjakan pesanmu", "claude:lanjut": "Claude melanjutkan pekerjaan yang terhenti" };
const jobLabel = (j) => (TASK_LABEL[j.cmd] ?? j.cmd).replace(/^Claude\b/, j.engine ?? "Claude");
// mesin AI: Claude Code (akun Claude) atau Antigravity CLI (akun Google)
const AI_MODES = [
  ["auto", "Otomatis: Claude, pindah ke Antigravity bila kuota habis"],
  ["claude", "Claude saja"],
  ["agy", "Antigravity saja"],
  ["api", "API KEY pribadi (ainemo.store / Anthropic)"],
];
// pilihan model per mesin ("" = bawaan CLI). ID Antigravity dicocokkan dengan `agy --help` (lihat /api/ai/help).
const MODELS = {
  claude: [["", "Bawaan akun Claude"], ["opus", "Opus terbaru (otomatis)"], ["sonnet", "Sonnet terbaru (otomatis)"], ["haiku", "Haiku terbaru (otomatis)"]],
  agy: [["", "Bawaan (pilihan /model di Antigravity)"], ["gemini-4-neon", "Gemini 4 Neon"], ["gemini-4-carbon", "Gemini 4 Carbon"], ["gemini-4-hydrogen", "Gemini 4 Hydrogen"], ["claude-opus-5-5", "Claude Opus 5.5 (lewat Antigravity)"], ["claude-sonnet-5-5", "Claude Sonnet 5.5 (lewat Antigravity)"]],
};
const EFFORTS = { claude: [["", "Bawaan"], ["low", "Low"], ["medium", "Medium"], ["high", "High"]], agy: [["", "Bawaan"], ["low", "Low"], ["medium", "Medium"], ["high", "High"], ["xhigh", "Extra High"], ["max", "Max"]] };
// daftar model Antigravity diambil langsung dari `agy models` (ID sudah termasuk tingkat berpikir, mis. gemini-4-neon-xhigh)
const loadAgyModels = async () => {
  if (S.agyModelsLoading || S.agyModels) return;
  S.agyModelsLoading = true;
  try {
    const r = await api("/api/ai/models");
    const list = String(r.agy ?? "")
      .split(/\r?\n/)
      .map((l) => l.split("\t"))
      .filter((x) => x.length >= 2 && /^[\w.\-]+$/.test(x[0].trim()))
      .map(([id, label]) => [id.trim(), label.trim()]);
    if (list.length) {
      S.agyModels = list;
      MODELS.agy = [["", "Bawaan (pilihan /model di Antigravity)"], ...list];
      paintSettingsAI();
      renderSide();
    }
  } catch {
    /* tetap pakai daftar cadangan */
  } finally {
    S.agyModelsLoading = false;
  }
};
/** "claude-opus-5-6" → "Opus 5.6" */
const namaModelNyata = (id) => {
  const m = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(String(id ?? ""));
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ""}` : String(id ?? "");
};
/** versi yang benar-benar dipakai + peringatan bila Claude Code terlalu lama untuk model terbaru */
const infoModelClaude = (a) =>
  !a.claude || a.mode === "agy" || a.mode === "api"
    ? ""
    : `<p class="hint" style="margin:6px 0 0">Selalu mengikuti versi terbaru dari Claude.${a.modelNyata ? ` Tugas terakhir dijawab oleh <b>${esc(namaModelNyata(a.modelNyata))}</b>.` : ""}${a.versiClaude ? ` Claude Code ${esc(a.versiClaude)}.` : ""}</p>${a.claudeKetinggalan ? `<p class="hint" style="margin:4px 0 0;color:var(--danger,#b3261e)">⚠ Claude Code di komputer ini terlalu lama untuk model terbaru. Buka CMD, jalankan <code>claude update</code>, lalu buka ulang studio.</p>` : ""}`;
const modelLabel = (eng) => {
  const ai = S.meta?.ai;
  if (ai?.mode === "api" && eng === "claude") return ai.api?.penyedia === "ainemo" ? String(ai.api.modelAnimasi ?? "").replace(/^ainemo\//, "") : "Anthropic";
  const v = S.meta?.ai?.models?.[eng] ?? "";
  return v ? (MODELS[eng].find(([id]) => id === v)?.[1] ?? v) : "";
};
const modelPicker = (a) => {
  if (a.mode === "api") return `<div style="margin-top:10px">${apiPribadiHtml(a.api)}</div>`;
  if (a.agy && !S.agyModels) loadAgyModels();
  const engs = a.mode === "auto" ? ["claude", "agy"].filter((e) => a[e]) : [a.mode];
  return engs
    .map((eng) => {
      const cap = a.caps?.[eng];
      const name = eng === "claude" ? "Claude" : "Antigravity";
      const opts = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}"${(cur ?? "") === v ? " selected" : ""}>${esc(l)}</option>`).join("");
      return `<div class="row2" style="margin-top:10px">
        <label class="muted" style="font-size:12px">Model ${name}<select data-model-eng="${eng}" ${cap?.model ? "" : "disabled"}>${opts(MODELS[eng], a.models?.[eng])}</select></label>
        ${eng === "agy" ? `<p class="hint" style="margin:22px 0 0">Tingkat berpikir sudah termasuk di nama model (Low / Medium / High / XHigh).</p>` : `<label class="muted" style="font-size:12px">Tingkat berpikir<select data-effort-eng="${eng}" ${cap?.effort ? "" : "disabled"}>${opts(EFFORTS[eng], a.efforts?.[eng])}</select></label>`}
      </div>${cap && (!cap.model || !cap.effort) ? `<p class="hint" style="margin:4px 0 0">${!cap.model ? "CLI ini tidak menyediakan opsi model untuk studio; model memakai pilihan bawaan CLI." : ""}${!cap.effort ? " Tingkat berpikir memakai bawaan CLI." : ""}</p>` : ""}`;
    })
    .join("");
};
const aiName = () => (S.meta?.ai?.mode === "api" ? "API pribadi" : ({ claude: "Claude", agy: "Antigravity" })[S.meta?.ai?.next] ?? "Claude");
// ---------------------------------------------------------------- API KEY pribadi (ainemo.store 99 model / Anthropic resmi)
const loadApiModels = async (force = false) => {
  if (S.apipLoading || (S.apipModels && !force)) return;
  S.apipLoading = true;
  try {
    S.apipModels = (await api("/api/setup/api-pribadi/models")).models;
    S.apipErr = null;
  } catch (err) {
    S.apipErr = err.message;
  } finally {
    S.apipLoading = false;
    repaintApi();
  }
};
const loadApiSaldo = async (force = false) => {
  if (S.apipSaldoLoading || (S.apipSaldo && !force)) return;
  S.apipSaldoLoading = true;
  try {
    S.apipSaldo = await api("/api/setup/api-pribadi/saldo");
  } catch (err) {
    S.apipSaldo = { galat: err.message };
  } finally {
    S.apipSaldoLoading = false;
    repaintApi();
  }
};
const kredit = (n) => Number(n).toLocaleString("id-ID");
/** 52.500.000 → "52,5M" (sama dengan penulisan paket di ainemo.store) */
const kreditM = (n) => `${(Number(n) / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })}M`;
const saldoHtml = () => {
  const s = S.apipSaldo;
  if (!s) return `<p class="hint apip-saldo">💰 Memuat sisa saldo…</p>`;
  if (s.galat) return `<p class="hint apip-saldo">💰 Saldo belum bisa dibaca: ${esc(s.galat)} <a href="#" data-apip-saldo>Coba lagi</a></p>`;
  const habis = s.berlakuSampai && Date.parse(s.berlakuSampai) < Date.now();
  const tipis = s.sisaKredit < 1000000;
  return `<div class="apip-saldo ${habis || s.sisaKredit <= 0 ? "bad" : tipis ? "warn" : ""}">💰 <b>Sisa ${kredit(s.sisaKredit)} kredit</b> <span class="muted">(±${kreditM(s.sisaKredit)}) · terpakai ${kredit(s.terpakaiKredit)} dari ${kreditM(s.batasKredit)} kredit${s.berlakuSampai ? ` · berlaku sampai ${esc(new Date(s.berlakuSampai).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }))}` : ""}</span> <a href="#" data-apip-saldo title="Perbarui">↻</a>${habis ? `<br><b>Masa aktif key sudah habis</b> — isi ulang di Dasbor ainemo.store.` : s.sisaKredit <= 0 ? `<br><b>Kredit habis</b> — isi ulang di Dasbor ainemo.store sebelum membuat video.` : tipis ? `<br>Kredit menipis (di bawah 1 juta) — satu video bisa membutuhkan lebih dari sisa ini.` : ""}</div>`;
};
// gambar ulang kartu API KEY pribadi. Key yang sedang diketik ikut dipertahankan, karena daftar model & saldo dimuat
// belakangan lalu menggambar ulang kartu (perbaikan 2026-12-18: sebelumnya ketikan & pesan galat bisa hilang)
const repaintApi = async () => {
  const ketik = [...document.querySelectorAll("#apip-key")].map((x) => x.value).find(Boolean) ?? "";
  paintSettingsAI();
  if (location.hash === "#/setup" && S.setup) {
    const st = await api("/api/setup").catch(() => null);
    if (st) S.setup = st;
    renderSetup();
  }
  if (ketik) for (const x of document.querySelectorAll("#apip-key")) if (!x.value) x.value = ketik;
};
const apiPribadiHtml = (a) => {
  a = a ?? {};
  const peny = a.penyedia === "anthropic" ? "anthropic" : "ainemo";
  const akhir = peny === "ainemo" ? a.ainemo : a.anthropic;
  if (peny === "ainemo" && akhir && !S.apipModels && !S.apipErr) loadApiModels();
  if (peny === "ainemo" && akhir && !S.apipSaldo) loadApiSaldo();
  const opsi = (cur) => {
    const list = S.apipModels ?? [];
    const rek = list.filter((m) => m.lolos);
    const lain = list.filter((m) => !m.lolos);
    const o = (m) => `<option value="${esc(m.id)}"${m.id === cur ? " selected" : ""}>${m.lolos ? "✔ " : ""}${esc(m.id.replace(/^ainemo\//, ""))}</option>`;
    const ada = list.some((m) => m.id === cur);
    return `${!ada && cur ? `<option value="${esc(cur)}" selected>${esc(cur.replace(/^ainemo\//, ""))}</option>` : ""}${rek.length ? `<optgroup label="✔ Lolos uji studio">${rek.map(o).join("")}</optgroup>` : ""}${lain.length ? `<optgroup label="Belum diuji (tekan Uji model dulu)">${lain.map(o).join("")}</optgroup>` : ""}`;
  };
  return `<div class="api-pribadi keep-ai">
    <div class="inline apip-peny">
      <label><input type="radio" name="apip-peny" value="ainemo" ${peny === "ainemo" ? "checked" : ""} /> <b>ainemo.store</b> <small class="muted">(99 model: Claude, GPT, Gemini, DeepSeek, Qwen, …)</small></label>
      <label><input type="radio" name="apip-peny" value="anthropic" ${peny === "anthropic" ? "checked" : ""} /> <b>Anthropic resmi</b> <small class="muted">(console.anthropic.com)</small></label>
    </div>
    <p class="hint" style="margin:6px 0 8px">${peny === "ainemo" ? `Tempel API KEY dari Dasbor <a href="https://ainemo.store" target="_blank" rel="noreferrer">ainemo.store</a> (diawali <code>sk-</code>). Saat aktif, seluruh proses video — naskah sampai render — memakai key & model pilihanmu.` : `Tempel API key Anthropic (diawali <code>sk-ant-</code>) dari <a href="https://console.anthropic.com" target="_blank" rel="noreferrer">console.anthropic.com</a>.`} Key disimpan hanya di komputer ini.</p>
    <div class="callout" style="margin:0 0 8px"><b>Biaya per pemakaian.</b> Kredit berkurang setiap AI bekerja; satu video bisa memakan 20–60 menit kerja AI. Model besar lebih andal tetapi lebih mahal — pantau saldo di Dasbor penyedia.</div>
    <div id="f-apip" class="inline"><input id="apip-key" type="password" autocomplete="off" placeholder="${akhir ? `tersimpan …${esc(akhir)} — tempel key baru untuk mengganti` : peny === "ainemo" ? "sk-…" : "sk-ant-…"}" style="flex:1;min-width:240px" /><button type="button" class="btn primary" id="apip-simpan">Simpan & cek key</button>${akhir ? `<button type="button" class="btn ghost" id="apip-del">Hapus key</button>` : ""}</div>
    <span class="err" id="apip-err">${esc(S.apipKeyErr ?? S.apipErr ?? "")}</span>
    ${
      peny === "ainemo" && akhir
        ? `${saldoHtml()}<div class="row2" style="margin-top:10px">
        <label class="muted" style="font-size:12px">Model animasi & render (dan revisi)<select id="apip-anim">${opsi(a.modelAnimasi)}</select></label>
        <label class="muted" style="font-size:12px">Model naskah (dan paket unggah)<select id="apip-nas">${opsi(a.modelNaskah)}</select></label>
      </div>
      ${S.apipLoading ? `<p class="hint">Memuat daftar 99 model…</p>` : ""}
      <div class="inline" style="margin-top:8px"><button type="button" class="btn" id="apip-uji">🧪 Uji model animasi</button><span class="hint" id="apip-uji-hasil">${esc(S.apipUji ?? "")}</span></div>
      <p class="hint">✔ = lolos uji studio (bisa menulis file & menjalankan perintah, syarat membuat animasi). Model lain: tekan <b>Uji model</b> dulu sebelum dipakai. Tips hemat: model naskah boleh lebih murah, model animasi sebaiknya yang kuat.</p>`
        : ""
    }
  </div>`;
};
const apipPost = async (body) => {
  const r = await api("/api/setup/api-pribadi", { method: "POST", body: JSON.stringify(body) });
  if (r.ai && S.meta) S.meta.ai = r.ai;
  if (S.setup && r.mesin) S.setup.mesin = r.mesin;
  return r;
};
document.addEventListener("change", async (e) => {
  const t = e.target;
  try {
    if (t.name === "apip-peny") {
      S.apipModels = null;
      S.apipErr = null;
      S.apipKeyErr = null;
      await apipPost({ penyedia: t.value, aktifkan: false });
      repaintApi();
    } else if (t.id === "apip-anim" || t.id === "apip-nas") {
      await apipPost(t.id === "apip-anim" ? { modelAnimasi: t.value, aktifkan: false } : { modelNaskah: t.value, aktifkan: false });
      S.apipUji = null;
      toast("Model disimpan");
      repaintApi();
    }
  } catch (err) {
    toast(err.message, true);
  }
});
// kotak API KEY pribadi TIDAK memakai <form>: di jendela ⚙ Pengaturan ia berada di dalam form lain (form bersarang diabaikan browser)
// Panel ini bisa tampil di dua tempat sekaligus (Pengaturan awal + jendela ⚙ Pengaturan): semua elemen dicari di
// dalam panel tempat tombol ditekan, bukan lewat id global (id kembar → yang terambil bisa panel yang salah).
const panelApi = (el) => el?.closest?.(".api-pribadi") ?? document.querySelector("dialog[open] .api-pribadi") ?? document.querySelector(".api-pribadi");
const penyediaDi = (w) => w?.querySelector('input[name="apip-peny"]:checked')?.value ?? "ainemo";
const simpanApiKey = async (asal) => {
  const w = panelApi(asal);
  const inp = w?.querySelector("#apip-key");
  const err = w?.querySelector("#apip-err");
  if (!inp) return;
  const key = inp.value.trim();
  if (!key) {
    S.apipKeyErr = "Tempel API KEY dulu.";
    if (err) err.textContent = S.apipKeyErr;
    return;
  }
  const peny = penyediaDi(w);
  if (err) err.textContent = "Memeriksa key…";
  const btn = w.querySelector("#apip-simpan");
  if (btn) btn.disabled = true;
  try {
    const r = await apipPost({ penyedia: peny, key });
    S.apipModels = null;
    S.apipErr = null;
    S.apipKeyErr = null;
    S.apipSaldo = null;
    toast(r.pesan);
    repaintApi();
  } catch (e2) {
    // pesan galat key disimpan di state agar tetap tampil walau kartu digambar ulang (model/saldo selesai dimuat)
    S.apipKeyErr = e2.message;
    for (const x of document.querySelectorAll("#apip-err")) x.textContent = e2.message;
    if (btn) btn.disabled = false;
  }
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("#apip-simpan");
  if (b) {
    e.preventDefault();
    simpanApiKey(b);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.target.id === "apip-key" && e.key === "Enter") {
    e.preventDefault();
    simpanApiKey(e.target);
  }
});

document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-apip-saldo]")) {
    e.preventDefault();
    S.apipSaldo = null;
    loadApiSaldo(true);
    return;
  }
  if (e.target.closest("#apip-del")) {
    const peny = penyediaDi(panelApi(e.target));
    const r = await apipPost({ penyedia: peny, key: null, aktifkan: false }).catch((err) => toast(err.message, true));
    if (r) toast(r.pesan);
    S.apipModels = null;
    repaintApi();
  } else if (e.target.closest("#apip-uji")) {
    const w = panelApi(e.target);
    const model = w?.querySelector("#apip-anim")?.value;
    if (!model) return;
    const out = w.querySelector("#apip-uji-hasil");
    S.apipUji = `⏳ Menguji ${model.replace(/^ainemo\//, "")}… (±10–60 detik, memakai sedikit kredit)`;
    if (out) out.textContent = S.apipUji;
    try {
      const r = await api("/api/setup/api-pribadi/uji", { method: "POST", body: JSON.stringify({ model }) });
      S.apipUji = r.pesan;
      toast(r.ok ? "Model cocok untuk studio" : "Model gagal uji", !r.ok);
      if (r.ok) S.apipModels = null;
    } catch (err) {
      S.apipUji = err.message;
    }
    repaintApi();
  }
});

const aiStatus = () => {
  const a = S.meta?.ai;
  if (!a) return S.meta?.claude ? "✔ Claude tersambung" : "✖ Claude tidak ditemukan";
  if (!a.next && a.mode === "api") return a.claude ? "✖ API KEY pribadi belum diisi — tempel key di atas lalu tekan Simpan & cek key" : "✖ API KEY pribadi butuh Claude Code — jalankan Install.cmd lagi";
  if (!a.next) return "✖ Mesin AI tidak ditemukan";
  return `✔ Mesin AI: ${aiName()}${a.claudeQuotaUntil ? " (kuota Claude habis)" : ""}`;
};
const aiPicker = () => {
  const a = S.meta?.ai;
  if (!a) return "";
  const quota = a.claudeQuotaUntil
    ? `<p class="hint" style="margin:8px 0 0">⚠ Kuota Claude habis sampai <b>${esc(fmtDate(a.claudeQuotaUntil))}</b>. ${a.agy ? "Mode Otomatis memakai Antigravity sampai saat itu." : "Pasang Antigravity CLI sebagai cadangan."} <a href="#" data-ai-clear>Coba Claude lagi</a></p>`
    : "";
  return `<div class="keep-ai" style="margin-top:10px"><label class="muted" style="font-size:12px">Mesin AI (berlaku untuk tugas berikutnya)</label>
    <select id="ai-mode" style="width:100%;margin-top:4px">${AI_MODES.map(([v, l]) => `<option value="${v}"${a.mode === v ? " selected" : ""}${((v === "claude" || v === "api") && !a.claude) || (v === "agy" && !a.agy) ? " disabled" : ""}>${esc(l)}${((v === "claude" || v === "api") && !a.claude) || (v === "agy" && !a.agy) ? " (tidak terpasang)" : ""}</option>`).join("")}</select>
    ${modelPicker(a)}
    ${infoModelClaude(a)}
    ${a.claude && a.mode !== "agy" && a.mode !== "api" ? `<div class="acct"><div class="inline" style="justify-content:space-between"><b>Akun Claude</b><span class="inline"><button type="button" class="btn sm" data-claude-usage>↻ Cek akun & kuota</button><button type="button" class="btn sm" data-claude-quota>📊 Lihat sisa kuota</button><button type="button" class="btn sm" data-claude-login>🔁 Ganti akun</button></span></div>
      <pre class="usage" id="claude-usage">${esc(S.claudeUsage ?? "Tekan “Cek akun & kuota” untuk melihat akun Claude yang login.")}</pre></div>` : ""}
    ${a.agy && a.mode !== "claude" && a.mode !== "api" ? `<div class="acct"><div class="inline" style="justify-content:space-between"><b>Akun Antigravity</b><span class="inline"><button type="button" class="btn sm" data-agy-usage>↻ Cek akun & kuota</button><button type="button" class="btn sm" data-agy-login>🔁 Ganti akun</button></span></div>
      <pre class="usage" id="agy-usage">${esc(S.agyUsage ?? "Tekan “Cek akun & kuota” untuk melihat akun yang login dan sisa kuotanya.")}</pre></div>` : ""}
    ${a.apiKey ? `<p class="hint" style="margin:6px 0 0">Claude memakai <b>API key Anthropic</b> (…${esc(a.apiKey)}), ditagih per pemakaian. Ganti atau hapus lewat 🧭 Pengaturan awal → langkah 2.</p>` : ""}
    <p class="hint" style="margin:6px 0 0">Claude: ${a.claude ? "✔ terpasang" : "✖ tidak ada"} · Antigravity: ${a.agy ? "✔ terpasang" : "✖ tidak ada"} · Tugas berikutnya: <b>${esc(aiName())}${modelLabel(a.next) ? ` · ${esc(modelLabel(a.next))}` : ""}</b></p>${quota}</div>`;
};

/** Bila mesin yang dipakai Antigravity, semua teks antarmuka yang menyebut "Claude" ikut berganti (bisa kembali bila mesin diganti).
 *  Dikecualikan: pemilih mesin (.keep-ai), opsi select, kode, dan log Aktivitas (isi log asli). */
const AI_ORIG = new WeakMap();
const brandAI = (root = document.body) => {
  const name = aiName();
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (t) => (t.parentElement?.closest(".keep-ai, option, code, pre, .log, script, style") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  for (const t of nodes) {
    const orig = AI_ORIG.get(t) ?? t.nodeValue;
    if (!/\bClaude\b/.test(orig)) continue;
    AI_ORIG.set(t, orig);
    const next = name === "Claude" ? orig : orig.replace(/\bClaude Code\b/g, `${name} CLI`).replace(/\bClaude\b/g, name);
    if (t.nodeValue !== next) t.nodeValue = next;
  }
};

// style video aktif untuk proyek BARU (disimpan per browser); proyek lama memakai style yang tercatat di script.md
const curStyle = () => {
  const ids = (S.styles?.styles ?? []).filter((x) => !x.status).map((x) => x.id);
  let v = null;
  try {
    v = localStorage.getItem("ainemo-style");
  } catch {
    /* abaikan */
  }
  return ids.includes(v) ? v : (S.styles?.default ?? "sinematik-manekin");
};
const styleOf = (id) => (S.styles?.styles ?? []).find((x) => x.id === id) ?? { id, name: id, icon: "🎞" };
// tiga studio (keputusan pemilik 2026-12-16): kategori & templat dikunci per studio, tema warna per studio
const studioOf = (id) => (S.meta?.studios ?? []).find((x) => x.id === id) ?? (S.meta?.studios ?? [])[0] ?? { id, nama: id, ikon: "🎞", kategori: [], ringkas: "", tema: {} };
const studioReady = (id) => (S.styles?.styles ?? []).some((x) => x.id === id && !x.status);
const studioLocked = (id) => (S.styles?.styles ?? []).some((x) => x.id === id && x.status === "terkunci");
const studioBelumPaket = (id) => (S.styles?.styles ?? []).some((x) => x.id === id && x.status === "belum-dipasang");
const setStudio = (id) => {
  try {
    localStorage.setItem("ainemo-style", id);
  } catch {
    /* abaikan */
  }
  paintStudioTheme();
  renderSide();
};
const paintStudioTheme = (overrideId = null) => {
  const st = studioOf(overrideId || curStyle());
  document.body.dataset.studio = st.id;
  // biarkan aturan CSS body[data-studio="..."] memegang tema lengkap (bg, pola grid, tombol, hover, glow);
  // untuk studio masa depan yang belum ada blok CSS-nya, fallback lewat inline var
  const known = ["sinematik-manekin", "bedah-mekanisme", "geografi-3d", "anatomi-3d", "explainer-dokumenter"].includes(st.id);
  const r = document.documentElement.style;
  if (known) {
    for (const k of ["--acc", "--acc-d", "--acc-glow", "--studio-dark", "--acc-bg"]) r.removeProperty(k);
  } else if (st.tema?.aksen) {
    r.setProperty("--acc", st.tema.aksen);
    r.setProperty("--acc-d", st.tema.aksen);
    r.setProperty("--acc-glow", st.tema.aksen);
    r.setProperty("--studio-dark", st.tema.gelap);
    r.setProperty("--acc-bg", st.tema.lembut);
  }
};
const STUDIO_LEAD = {
  "sinematik-manekin": "Adegan sinematik dengan tokoh utama 3D, musik, subtitle, dan render dikerjakan otomatis.",
  "bedah-mekanisme": "Mesin dibongkar dan dipotong di bengkel 3D: exploded view, cutaway, aliran di dalam komponen, musik, subtitle, dan render otomatis.",
  "geografi-3d": "Globe, peta berelief asli, rute, dan perbandingan skala dalam 3D, lengkap dengan musik, subtitle, dan render otomatis.",
  "anatomi-3d": "Tubuh manusia gaya X-ray hologram: tokoh kapsul membuka cerita, lalu kamera masuk ke organ, lengkap dengan musik, subtitle, dan render otomatis.",
  "explainer-dokumenter": "Dokumenter gaya Vox di meja investigasi 3D: foto & klip nyata dari folder asetmu, kartu berita, grafik pena, lini masa benang merah, dan peta, lengkap dengan musik, subtitle khas, dan render otomatis.",
};
const S = { lastLogAt: 0, meta: null, list: null, antrean: [], antreanJeda: false, slug: null, step: null, detail: null, job: null, es: null, logText: "", dirty: false, progress: null, homeFilter: "all", settingsTab: "ai" };
const projTitle = (slug) => (S.list?.projects ?? []).find((p) => p.slug === slug)?.title ?? slug;
const studioBarHtml = (ctx) => `<div class="studio-bar" data-studio-bar="${ctx}"><span class="studio-bar-lbl">Studio aktif</span>${(S.meta?.studios ?? [])
  .map((st) => {
    const ready = studioReady(st.id);
    const on = curStyle() === st.id;
    return `<button type="button" class="st-pill ${on ? "on" : ""}" data-studio-quick="${esc(st.id)}" ${ready ? "" : `disabled title="${studioLocked(st.id) ? "Belum termasuk lisensimu" : "Paket belum dipasang"}"`} style="--st-acc:${esc(st.tema.aksen)};--st-dark:${esc(st.tema.gelap)}">${st.ikon} ${esc(st.nama)}</button>`;
  })
  .join("")}</div>`;

// ================================================================ header (status, style aktif, proses berjalan)
const renderSide = () => {
  const L = S.list;
  if (!L) return;
  const activeSt = S.slug && S.detail ? studioOf(studioProyek(S.detail) || curStyle()) : studioOf(curStyle());
  $("#style-list").textContent = `${activeSt.ikon} ${activeSt.nama} · 9:16`;
  // nomor versi selalu terlihat (edisi jual: v1.1.1; folder pemilik: "pribadi") — memudahkan uji & bantuan pembeli
  const vb = $("#ver-badge");
  if (vb && S.meta) vb.textContent = S.meta.edition === "kit" ? `v${S.meta.version}` : "pribadi";
  const j = S.job;
  const jobProj = j?.slug ? L.projects.find((p) => p.slug === j.slug) : null;
  $("#job-mini").innerHTML = j?.running
    ? `<a class="runchip" href="#/p/${esc(j.slug)}" title="${esc(jobLabel(j))} — ${esc(jobProj?.title ?? j.slug)}"><span class="live on"><i></i></span><span><b>${esc(jobLabel(j))}</b><small>${esc(jobProj?.title ?? j.slug)}</small></span></a>`
    : "";
  const btnNew = $("#btn-new");
  if (btnNew) btnNew.hidden = location.hash.startsWith("#/baru") || location.hash === "#/setup";
  const myTurn = L.projects.filter((p) => p.steps.some((x) => x.state === "active")).length;
  const qLen = S.antrean?.length ?? 0;
  const onHome = !location.hash || location.hash === "#" || location.hash === "#/";
  $("#top-status").innerHTML = `<button type="button" class="pill ai-pill" data-open-settings="ai" title="Mesin AI aktif · klik untuk mengubah">🧠 ${esc(aiName())}${modelLabel(S.meta?.ai?.next) ? ` · ${esc(modelLabel(S.meta.ai.next))}` : ""}</button>${qLen ? `<a class="pill ${S.antreanJeda ? "warn" : "queue-pill"}" href="#/" title="Lihat & atur urutan antrean tugas otomatis">${S.antreanJeda ? `⏸ ${qLen} antrean` : `🕒 ${qLen} antrean`}</a>` : ""}${myTurn && !onHome ? `<a class="pill warn" href="#/" data-jump-filter="turn">⏳ ${myTurn} menunggu kamu</a>` : ""}${!j?.running && !qLen && !myTurn ? `<span class="pill ok">● siaga</span>` : ""}`;
  queueMicrotask(() => brandAI());
};
const loadList = async () => {
  S.list = await api("/api/projects");
  S.antrean = S.list.antrean ?? [];
  S.antreanJeda = !!S.list.antreanJeda;
  // keputusan pemilik 2026-12-12: video final tidak ditampilkan di studio (file tetap aman di folder output\)
  S.list.archived = [];
  renderSide();
};

// ================================================================ panel antrean otomatis (pemilik 2026-12-19)
const queuePanelHtml = () => {
  const q = S.antrean ?? [];
  if (!q.length) return "";
  const j = S.job;
  const jeda = !!S.antreanJeda;
  return `
  <section class="card queue-card${jeda ? " queue-paused" : ""}">
    <div class="card-head">
      <div class="inline" style="gap:8px;flex-wrap:wrap"><h2>${jeda ? "⏸ Antrean dijeda" : "🕒 Antrean otomatis"}</h2><span class="chip ${jeda ? "warn" : ""}">${q.length} menunggu</span></div>
      <div class="inline" style="gap:6px;flex-wrap:wrap">
        <button type="button" class="btn sm ${jeda ? "primary" : "ghost"}" data-antre-jeda="${jeda ? "0" : "1"}">${jeda ? "▶ Lanjutkan antrean" : "⏸ Jeda antrean"}</button>
        ${q.length > 1 ? `<button type="button" class="btn sm danger-ghost" data-antre-kosong>Kosongkan antrean</button>` : ""}
      </div>
    </div>
    ${
      jeda
        ? `<p class="hint" style="margin:0 0 10px">${j?.running ? `Tugas aktif (<code>${esc(j.slug)}</code>) tetap berjalan sampai selesai, lalu Studio berhenti sebelum mengambil antrean #1.` : "Antrean dijeda — tidak ada item yang dijalankan sampai kamu menekan <b>▶ Lanjutkan antrean</b>."}</p>`
        : j?.running
          ? `<p class="hint" style="margin:0 0 10px">Sedang dikerjakan sekarang: <b>${esc(jobLabel(j))}</b> (<code>${esc(j.slug)}</code>) — antrean #1 langsung berjalan otomatis begitu tugas ini selesai.</p>`
          : `<p class="hint" style="margin:0 0 10px">Antrean siap diproses berurutan otomatis.</p>`
    }
    <ol class="queue-list">${q
      .map(
        (it, i) => `<li class="q-item">
        <span class="q-pos">#${i + 1}</span>
        <a class="q-main" href="#/p/${esc(it.slug)}"><b>${esc(it.judul)}</b><small>${esc(it.label)} · <code>${esc(it.slug)}</code></small></a>
        <div class="q-acts">
          <button type="button" class="btn sm ghost" data-antre-geser="${esc(it.id)}" data-arah="naik" ${i === 0 ? "disabled" : ""} title="Geser naik">↑</button>
          <button type="button" class="btn sm ghost" data-antre-geser="${esc(it.id)}" data-arah="turun" ${i === q.length - 1 ? "disabled" : ""} title="Geser turun">↓</button>
          <button type="button" class="btn sm danger-ghost" data-antre-hapus="${esc(it.id)}" title="Batalkan dari antrean">✕</button>
        </div>
      </li>`,
      )
      .join("")}</ol>
  </section>`;
};
const paintHomeQueue = () => {
  const el = $("#home-queue");
  if (el) el.innerHTML = queuePanelHtml();
};
const antreBox = (d) => {
  const it = d.antreItem;
  if (!it) return "";
  return `<div class="card antre-banner${S.antreanJeda ? " queue-paused" : ""}">
    <div style="font-size:22px">${S.antreanJeda ? "⏸" : "🕒"}</div>
    <div style="flex:1">
      <b>Dalam antrean #${it.posisi} · ${esc(it.label)}${S.antreanJeda ? " (dijeda)" : ""}</b>
      <p class="hint" style="margin:4px 0 0">${S.antreanJeda ? "Antrean sedang dijeda. Klik Lanjutkan antrean saat kamu siap memulainya." : "Akan dimulai otomatis begitu pekerjaan yang sedang berjalan selesai. Kamu boleh tambah proyek lain atau tinggalkan halaman ini."}</p>
    </div>
    <div class="inline" style="flex-wrap:wrap">
      ${S.antreanJeda ? `<button type="button" class="btn sm primary" data-antre-jeda="0">▶ Lanjutkan antrean</button>` : ""}
      ${it.posisi > 1 ? `<button type="button" class="btn sm" data-antre-geser="${esc(it.id)}" data-arah="atas">⏫ Dahulukan (#1)</button>` : ""}
      <button type="button" class="btn sm danger-ghost" data-antre-hapus="${esc(it.id)}">✕ Batalkan antrean</button>
    </div>
  </div>`;
};

// ================================================================ beranda
const durOptions = () => S.meta.durations.map((d) => `<option value="${d}">${d} detik · ±${S.meta.words[d]} kata</option>`).join("");
// format cerita (pemilik 2026-12-17): terpisah dari kategori, berlaku di semua studio
const formatOptions = () => `<option value="auto">Otomatis (dari judul)</option>${(S.meta.formats ?? []).map((f) => `<option value="${esc(f.id)}" title="${esc(f.ringkas)}">${esc(f.nama)}</option>`).join("")}`;
const formatNama = (id) => (S.meta?.formats ?? []).find((f) => f.id === id)?.nama ?? id;
const FORMAT_GAYA = {
  "anatomi-3d": {
    penjelasan: "tubuh utuh → masuk organ → cara kerja → kesimpulan",
    "mitos-fakta": "klaim kesehatan (merah/amber) → bukti di organ → putusan (tosca)",
    "what-if": "pengandaian pada tubuh → akibat berantai organ demi organ",
    "how-to": "langkah kebiasaan sehat + efek nyatanya di organ",
    kisah: "kronologi sejarah penemuan atau perjalanan kasus medis",
  },
  "sinematik-manekin": {
    penjelasan: "apa/kenapa/bagaimana topik dengan tokoh kapsul & visual 3D",
    "mitos-fakta": "klaim populer (merah/ungu) → banding benar vs salah → fakta (tosca)",
    "what-if": "skenario pengandaian ekstrem → akibat berantai & skala VFX 3D",
    "how-to": "langkah nyata tokoh berurutan, banding cara salah vs benar",
    kisah: "rekonstruksi kronologis: awal → titik balik → akhir",
  },
  "bedah-mekanisme": {
    penjelasan: "bongkar casing → komponen satu per satu → aliran kerja → kesimpulan",
    "mitos-fakta": "klaim populer soal mesin → bongkar bukti komponen → putusan",
    "what-if": "pengandaian ekstrem pada mesin → akibat berantai di komponen dalam",
    "how-to": "perawatan/pemakaian benar → sorot komponen (cara salah vs benar)",
    kisah: "evolusi mesin/teknologi dari versi awal ke versi modern",
  },
  "geografi-3d": {
    penjelasan: "peta/globe Buku Visual sesuai kategori topik",
    "mitos-fakta": "mitos peta/ukuran → pembuktian skala & overlay di peta",
    "what-if": "pengandaian geografis → dampak berantai di peta & rute dunia",
    "how-to": "rute perjalanan langkah demi langkah di atas peta",
    kisah: "kronologi peristiwa sejarah di atas peta",
  },
  "explainer-dokumenter": {
    penjelasan: "hook angka/foto → kartu bukti berita & data → kesimpulan",
    "mitos-fakta": "klaim populer → uji dengan kliping berita/data asli → putusan",
    "what-if": "pengandaian → dampak berantai lewat grafik angka & lini masa",
    "how-to": "langkah praktis berbentuk kartu bukti berurutan di meja investigasi",
    kisah: "kronologi dengan lini masa benang merah + foto/arsip nyata",
  },
};
const tebakFormatUi = (judul) => {
  const j = ` ${String(judul ?? "").toLowerCase().replace(/[^a-z0-9à-ÿ\s-]/g, " ").replace(/\s+/g, " ")} `;
  if (/ (benarkah|mitos|hoaks|hoax|apakah benar|fakta atau mitos|beneran nggak|benar nggak) /.test(j)) return "mitos-fakta";
  if (/ (bagaimana jika|apa yang terjadi (jika|kalau)|what if|seandainya|andaikan|kalau saja) /.test(j)) return "what-if";
  if (/ (kisah|tragedi|tenggelamnya|runtuhnya|asal-usul|asal usul|kronologi|detik-detik) /.test(j)) return "kisah";
  if (/ (cara (?!kerja)\S+|langkah|tips|trik|apa yang harus dilakukan) /.test(j)) return "how-to";
  return null;
};
const advHintHtml = (styleId, catVal, fmtVal, alurVal, titleVal) => {
  const st = studioOf(styleId);
  const catAuto = !catVal || catVal === "auto";
  const catObj = catAuto ? null : (S.meta?.categories ?? []).find((c) => c.name === catVal);
  const topikHtml = catAuto
    ? `Otomatis (${st.kategori.length} kategori ${esc(st.nama)})`
    : `<b>${esc(catVal)}</b>`;
  // Studio Geografi 3D fokus murni pada kategorinya (keputusan pemilik 2026-12-21: tanpa dropdown Format & Alur cerita)
  if (styleId === "geografi-3d") {
    const musikGeo = catObj?.mood ? `<b>${esc(catObj.mood)}</b> (dari Kategori)` : `ikut mood Kategori yang dipilih AI`;
    return [
      `<span class="ah-item">🗂 <b>Kategori:</b> ${topikHtml}</span>`,
      `<span class="ah-item">🌍 <b>Visual 3D:</b> Perspektif Dunia Nyata 3D (6 bioma alam · kamera Gimbal Pro · 0 pembanding asing)</span>`,
      `<span class="ah-item">🎵 <b>Musik:</b> ${musikGeo}</span>`,
    ].join("");
  }
  const gayaMap = FORMAT_GAYA[styleId] ?? FORMAT_GAYA["sinematik-manekin"];
  const fmtAuto = !fmtVal || fmtVal === "auto";
  const tebak = fmtAuto ? tebakFormatUi(titleVal) : null;
  const effFmt = fmtAuto ? (tebak ?? "penjelasan") : fmtVal;
  const fmtObj = (S.meta?.formats ?? []).find((x) => x.id === effFmt);
  const gayaTxt = gayaMap[effFmt] ?? fmtObj?.ringkas ?? "";
  const fmtHtml = fmtAuto
    ? tebak
      ? `<b>${esc(formatNama(tebak))}</b> (tebakan judul) — ${esc(gayaTxt)}`
      : `Otomatis dari judul (bawaan: <b>Penjelasan</b> — ${esc(gayaTxt)})`
    : `<b>${esc(formatNama(effFmt))}</b> — ${esc(gayaTxt)}`;
  const musikHtml = fmtObj?.mood
    ? `<b>${esc(fmtObj.mood)}</b> (dari Format${catObj?.mood && catObj.mood !== fmtObj.mood ? ", menimpa bawaan Kategori" : ""})`
    : catObj?.mood
      ? `<b>${esc(catObj.mood)}</b> (dari Kategori)`
      : `ikut mood Kategori yang dipilih AI`;
  const items = [
    `<span class="ah-item">🗂 <b>Topik:</b> ${topikHtml}</span>`,
    `<span class="ah-item">🧩 <b>Gaya cerita:</b> ${fmtHtml}</span>`,
    `<span class="ah-item">🎵 <b>Musik:</b> ${musikHtml}</span>`,
  ];
  if (alurVal === "absurd") items.push(`<span class="ah-item">🎭 <b>Alur:</b> Tutorial absurd berantai (tanpa fakta/riset, nada serius datar)</span>`);
  return items.join("");
};
const alurOptions = () => `<option value="beneran">Cerita beneran</option><option value="absurd">Cerita absurd</option>`;
const bahasaOptions = () => `<option value="formal">Bahasa formal</option><option value="informal">Santai (lo-gue)</option><option value="kasar">Santai berani (lo-gue)</option>`;
const catOptions = () => {
  const own = studioOf(curStyle()).kategori ?? [];
  const list = S.meta.categories.filter((c) => !own.length || own.includes(c.name));
  return `<option value="auto">Otomatis (dipilih AI)</option>${list.map((c) => `<option>${esc(c.name)}</option>`).join("")}`;
};
const studioPicker = () =>
  `<section class="studio-pick"><div class="sec-head"><h2>Pilih studio</h2><span class="muted">Setiap studio punya gaya animasi 3D, kategori, dan latarnya sendiri</span></div><div class="sp-grid">${(S.meta.studios ?? [])
    .map((st) => {
      const ready = studioReady(st.id);
      const on = curStyle() === st.id;
      const n = (S.list?.projects ?? []).filter((p) => (p.studio ?? "sinematik-manekin") === st.id).length;
      const cats = st.kategori.slice(0, 3);
      const sisa = st.kategori.length - cats.length;
      return `<button type="button" class="sp-card ${on ? "on" : ""}" data-studio="${esc(st.id)}" ${ready ? "" : "disabled"} style="--sp-acc:${esc(st.tema.aksen)};--sp-dark:${esc(st.tema.gelap)};--sp-soft:${esc(st.tema.lembut)}">
        <span class="sp-media">
          <img src="/previews/${esc(st.id)}.jpg" alt="" loading="lazy" />
          <span class="sp-ic-badge">${st.ikon}</span>
          ${on ? `<span class="sp-active-tag">● Aktif</span>` : ""}
        </span>
        <span class="sp-body">
          <b>${esc(st.nama)}</b>
          <p>${esc(st.ringkas)}</p>
          <span class="sp-cats">${cats.map((k) => `<i>${esc(k)}</i>`).join("")}${sisa > 0 ? `<i title="${esc(st.kategori.slice(3).join(", "))}">+${sisa} topik</i>` : ""}</span>
          <span class="sp-foot">${ready ? (on ? "● Studio aktif" : "Pakai studio ini →") : studioLocked(st.id) ? "🔒 Belum termasuk lisensimu" : studioBelumPaket(st.id) ? "📦 Pasang di Pengaturan" : "Segera hadir"}<small>${n} proyek</small></span>
        </span>
      </button>`;
    })
    .join("")}</div></section>`;

const projectCardHtml = (p) => {
  const done = p.steps.filter((s) => s.state === "done").length;
  const next = p.steps.find((s) => s.state !== "done");
  const st = next ? next.state : "done";
  const studio = studioOf(p.studio ?? "sinematik-manekin");
  const badge = p.antrePos
    ? `🕒 Antrean #${p.antrePos}`
    : next
      ? next.state === "active"
        ? `⏳ Giliranmu · ${next.label}`
        : `🤖 ${next.label}`
      : "✔ Selesai · Siap unggah";
  const subParts = [p.category, p.format && p.format !== "penjelasan" ? formatNama(p.format) : null, p.bahasa ? GAYA_TXT[p.bahasa] ?? p.bahasa : null, p.alur === "absurd" ? "Cerita absurd" : null, p.duration ? `${p.duration} dtk` : null].filter(Boolean);
  const cta = st === "active" ? "Lanjutkan →" : st === "wait" ? "Pantau proses →" : "Lihat paket →";
  const targetHash = next ? `#/p/${p.slug}/${next.key}` : `#/p/${p.slug}/final`;
  return `<article class="pc ${st}">
    <a class="pc-link" href="${targetHash}">
      <div class="pc-top">
        <span class="chip studio" style="--sp-acc:${esc(studio.tema.aksen ?? "#ff5a1f")}">${studio.ikon} ${esc(studio.nama)}</span>
        <span class="badge ${p.antrePos ? "warn" : st}">${badge}</span>
      </div>
      <h3>${esc(p.title)}</h3>
      <p class="pc-sub">${esc(subParts.join(" · ") || "Menyiapkan detail proyek")}</p>
      <div class="segs">${p.steps.map((s) => `<i class="${s.state}" title="Langkah ${stepN(s)}: ${esc(s.label)} (${STATE_LABEL[s.state]})"></i>`).join("")}</div>
      <div class="pc-meta"><span>${done}/${p.steps.length} langkah selesai</span><span>${p.kredit != null ? `💰 ±${kreditM(p.kredit)}` : `${p.duration ?? "?"} dtk`}</span></div>
    </a>
    <div class="pc-actions"><a class="btn sm ${st === "active" ? "primary" : ""}" href="${targetHash}">${cta}</a>${cleanBtn(p.slug, p.title)}</div>
  </article>`;
};

const renderHome = () => {
  const L = S.list ?? { projects: [], archived: [] };
  const hasProjects = L.projects.length > 0;
  const pipeline = Object.entries(STEP_INFO)
    .map(([k, v]) => `<li><span class="fl-n">${v.n}</span><span class="fl-ic">${STEP_ICON[k]}</span><b>${v.title}</b><small>${v.desc}</small><em>${v.who}</em></li>`)
    .join("");
  $("#page-title").textContent = "Beranda";
  $("#page-sub").textContent = "Buat video baru & kelola proyek";
  const turnList = L.projects.filter((p) => p.steps.some((x) => x.state === "active"));
  const workList = L.projects.filter((p) => p.steps.some((x) => x.state === "wait"));
  const doneList = L.projects.filter((p) => p.steps.every((x) => x.state === "done"));
  const filter = ["all", "turn", "work", "done"].includes(S.homeFilter) ? S.homeFilter : "all";
  const shown = filter === "turn" ? turnList : filter === "work" ? workList : filter === "done" ? doneList : L.projects;
  const cards = shown.map(projectCardHtml).join("");
  const curSt = studioOf(curStyle());
  const firstTurn = turnList[0];
  const firstTurnStep = firstTurn?.steps.find((x) => x.state === "active");
  const nextBanner = firstTurn && firstTurnStep
    ? `<section class="next-banner">
        <div class="next-ic">${STEP_ICON[firstTurnStep.key] ?? "⚡"}</div>
        <div class="next-txt">
          <b>Giliran kamu sekarang · ${esc(firstTurn.title)}</b>
          <small>Langkah ${stepN(firstTurnStep)}: ${esc(firstTurnStep.label)}${turnList.length > 1 ? ` · masih ada ${turnList.length - 1} proyek lain menunggu` : ""}</small>
        </div>
        <a class="btn primary" href="#/p/${esc(firstTurn.slug)}/${esc(firstTurnStep.key)}">Lanjutkan sekarang →</a>
      </section>`
    : "";

  if (!hasProjects) {
    $("#view").innerHTML = `
    <section class="home-hero" style="grid-template-columns:1fr">
      <div class="hh-main">
        <span class="kicker">${curSt.ikon} Studio ${esc(curSt.nama)} · vertikal 9:16</span>
        <h1>Satu ide masuk,<br /><span class="mark">video 3D siap unggah</span> keluar.</h1>
        <p class="lead">Baru pertama kali? Pilih gaya studio di bawah, lalu tulis satu judul atau unggah file suara MP3. ${esc(STUDIO_LEAD[curStyle()] ?? STUDIO_LEAD["sinematik-manekin"])}</p>
        <div class="inline">
          <button class="btn primary xl" data-act="new" ${S.meta.claude ? "" : "disabled"}>＋ Buat video pertamamu</button>
          <button type="button" class="btn ghost-dark lg" data-open-help>❓ Lihat cara kerja (5 langkah)</button>
          ${S.meta.claude ? "" : `<span class="err">Mesin AI tidak ditemukan · cek ⚙ Pengaturan</span>`}
        </div>
      </div>
    </section>
    <div id="home-queue">${queuePanelHtml()}</div>
    ${studioPicker()}
    <section class="flow"><div class="sec-head"><h2>Alur kerja</h2><span class="muted">5 langkah sederhana dari ide sampai siap unggah</span></div><ol>${pipeline}</ol></section>`;
    brandAI();
    return;
  }

  $("#view").innerHTML = `
  ${nextBanner}
  <section class="home-strip">
    <div class="home-strip-info">
      <span class="kicker">${curSt.ikon} Studio aktif: ${esc(curSt.nama)} · 9:16</span>
      <h1>Siap buat <span class="mark">video 3D berikutnya</span>?</h1>
      <p>${esc(STUDIO_LEAD[curStyle()] ?? STUDIO_LEAD["sinematik-manekin"])}</p>
    </div>
    <div class="home-strip-acts">
      <button class="btn primary lg" data-act="new" ${S.meta.claude ? "" : "disabled"}>＋ Buat proyek baru</button>
      <button type="button" class="btn ghost-dark" data-open-help>❓ Cara kerja</button>
    </div>
    ${S.meta.claude ? "" : `<span class="err" style="width:100%">Mesin AI tidak ditemukan · cek ⚙ Pengaturan</span>`}
  </section>
  <div class="stat-bar" role="group" aria-label="Filter status proyek">
    <button type="button" class="stat-btn ${filter === "all" ? "on" : ""}" data-home-filter="all"><span class="sb-left"><i class="sb-dot"></i><span class="sb-lbl">Semua proyek</span></span><b>${L.projects.length}</b></button>
    <button type="button" class="stat-btn amber ${filter === "turn" ? "on" : ""}" data-home-filter="turn"><span class="sb-left"><i class="sb-dot"></i><span class="sb-lbl">Menunggu kamu</span></span><b>${turnList.length}</b></button>
    <button type="button" class="stat-btn blue ${filter === "work" ? "on" : ""}" data-home-filter="work"><span class="sb-left"><i class="sb-dot"></i><span class="sb-lbl">Dikerjakan AI</span></span><b>${workList.length}</b></button>
    <button type="button" class="stat-btn green ${filter === "done" ? "on" : ""}" data-home-filter="done"><span class="sb-left"><i class="sb-dot"></i><span class="sb-lbl">Selesai</span></span><b>${doneList.length}</b></button>
  </div>
  <div id="home-queue">${queuePanelHtml()}</div>
  <section class="home-projects">
    <div class="sec-head">
      <h2>Proyek${filter === "turn" ? " · Menunggu kamu" : filter === "work" ? " · Dikerjakan AI" : filter === "done" ? " · Selesai" : ""}</h2>
      <span class="muted">${shown.length} dari ${L.projects.length} proyek${filter !== "all" ? ` · <a href="#" data-home-filter="all">Tampilkan semua</a>` : " · yang selesai bisa dibersihkan"}</span>
    </div>
    ${shown.length ? `<div class="pc-grid">${cards}</div>` : `<div class="empty card"><p>Tidak ada proyek pada filter ini.</p><button type="button" class="btn" data-home-filter="all">Tampilkan semua proyek</button></div>`}
  </section>
  ${studioPicker()}
  <details class="flow-fold">
    <summary><span>🧭 Alur kerja studio (5 langkah dari ide sampai unggah)</span><span class="ff-hint">Klik untuk melihat ▾</span></summary>
    <section class="flow"><ol>${pipeline}</ol></section>
  </details>`;
  brandAI();
};

// ================================================================ proyek baru: pilih jalur → halaman naskah / suara
const backHome = `<div class="crumb"><a href="#/">← Beranda</a><span>/</span><span>Proyek baru</span></div>`;
const renderNewNaskah = (keep = null) => {
  $("#page-title").textContent = "Proyek baru";
  $("#page-sub").textContent = "Mulai dari judul · AI menulis naskah otomatis";
  const st = studioOf(curStyle());
  const isGeoStudio = curStyle() === "geografi-3d";
  const examples = STUDIO_EXAMPLES[curStyle()] ?? STUDIO_EXAMPLES["sinematik-manekin"];
  $("#view").innerHTML = `${backHome}
  <section class="new-wrap">
    <div class="new-card">
      <div class="new-studio-wrap">${studioBarHtml("naskah")}</div>
      <span class="kicker">✍ Mulai dari judul · ${st.ikon} Studio ${esc(st.nama)}</span>
      <h1>Dari satu judul jadi video <span class="mark">siap unggah</span></h1>
      <p class="lead">Tulis ide atau judul video, ${esc(aiName())} meriset fakta dan menulis naskahnya. ${esc(STUDIO_LEAD[curStyle()] ?? "")}</p>
      <form id="quick-new" class="composer">
        <div class="composer-main">
          <input name="title" required minlength="3" placeholder="Judul video, mis. ${esc(examples[0])}" autocomplete="off" />
          <button class="btn primary lg" ${S.meta.claude ? "" : "disabled"}>${S.job?.running ? "🕒 Buat & masuk antrean" : "✨ Buat naskah"}</button>
        </div>
        <div class="ex-row"><span>Coba contoh:</span>${examples.map((ex) => `<button type="button" class="chip ex" data-fill-title="${esc(ex)}">${esc(ex)}</button>`).join("")}</div>
        ${S.job?.running ? `<div class="callout blue" style="margin:4px 0 0"><b>ℹ Sedang ada tugas berjalan</b> (${esc(projTitle(S.job.slug))}) — proyek baru ini langsung disimpan dan masuk ke <b>Antrean otomatis</b>.</div>` : ""}
        <div class="composer-basic">
          <label class="opt"><span>⏱ Durasi video</span><select name="duration">${durOptions()}</select></label>
          <label class="opt"><span>🗣 Gaya bahasa</span><select name="bahasa">${bahasaOptions()}</select></label>
        </div>
        <details class="adv-opts" id="adv-opts">
          <summary><span>⚙ Sesuaikan detail (opsional)</span><small id="adv-summary">${isGeoStudio ? "Kategori: Otomatis (7 kategori Geografi)" : "Kategori: Otomatis · Format: Otomatis · Cerita beneran"}</small></summary>
          <div class="adv-inner">
            <div class="composer-opts">
              <label class="opt"><span>🗂 Kategori</span><select name="category">${catOptions()}</select></label>
              ${
                isGeoStudio
                  ? `<input type="hidden" name="format" value="penjelasan" /><input type="hidden" name="alur" value="beneran" />`
                  : `<label class="opt"><span>🧩 Format</span><select name="format">${formatOptions()}</select></label>
              <label class="opt"><span>🎭 Alur cerita</span><select name="alur">${alurOptions()}</select></label>`
              }
            </div>
            <div class="adv-hint" id="adv-hint" aria-live="polite"></div>
            <textarea name="notes" rows="3" maxlength="600" placeholder="${isGeoStudio ? "Catatan khusus (opsional): negara/lokasi fokus, data angka wajib, sudut pandang" : "Catatan khusus (opsional): sudut pandang, fakta wajib, karakter 3D, atau seri khusus"}"></textarea>
          </div>
        </details>
        <p class="err" id="quick-err"></p>
        <div class="salah-studio" id="salah-studio" hidden></div>
      </form>
    </div>
    <aside class="new-side"><h3>Yang terjadi setelah ini</h3><ol class="mini-steps">
      <li><b>Naskah</b><span>${esc(aiName())} riset fakta & menulis naskah (±2–5 menit)</span></li>
      <li><b>Suara</b><span>Kamu salin narasi, rekam sendiri atau pakai TTS (mis. ElevenLabs), lalu unggah MP3-nya</span></li>
      <li><b>Animasi & render</b><span>Adegan 3D, musik, subtitle, MP4 (±20–60 menit)</span></li>
      <li><b>Tinjau & final</b><span>Tonton, revisi bila perlu, lalu ambil paket siap unggah</span></li></ol></aside>
  </section>`;
  const f = $("#quick-new");
  const elTitle = fld(f, "title");
  const elDur = fld(f, "duration");
  const elBahasa = fld(f, "bahasa");
  const elCat = fld(f, "category");
  const elFmt = fld(f, "format");
  const elAlur = fld(f, "alur");
  const elNotes = fld(f, "notes");
  if (keep) {
    if (keep.title && elTitle) elTitle.value = keep.title;
    if (keep.duration && elDur) elDur.value = String(keep.duration);
    if (keep.bahasa && elBahasa) elBahasa.value = keep.bahasa;
    if (keep.alur && elAlur) elAlur.value = keep.alur;
    if (keep.format && elFmt) elFmt.value = keep.format;
    if (keep.notes && elNotes) elNotes.value = keep.notes;
  }
  const syncAdv = () => {
    const catVal = elCat?.value ?? "auto";
    const fmtVal = elFmt?.value ?? "auto";
    const alurVal = elAlur?.value ?? "beneran";
    const notesVal = elNotes?.value ?? "";
    const titleVal = elTitle?.value ?? "";
    const sum = $("#adv-summary");
    if (sum) {
      const cat = catVal === "auto" ? "Otomatis" : catVal;
      const fmt = fmtVal === "auto" ? "Otomatis" : formatNama(fmtVal);
      const alur = alurVal === "absurd" ? "Cerita absurd" : "Cerita beneran";
      const note = notesVal.trim() ? " · +Catatan" : "";
      sum.textContent = isGeoStudio ? `Kategori: ${cat}${note}` : `Kategori: ${cat} · Format: ${fmt} · ${alur}${note}`;
    }
    const hint = $("#adv-hint");
    if (hint) hint.innerHTML = advHintHtml(curStyle(), catVal, fmtVal, alurVal, titleVal);
  };
  for (const el of [elCat, elFmt, elAlur, elNotes].filter(Boolean)) el.addEventListener("change", syncAdv);
  elNotes?.addEventListener("input", syncAdv);
  elTitle?.addEventListener("input", syncAdv);
  syncAdv();
  f.querySelectorAll("[data-fill-title]").forEach((b) => {
    b.onclick = () => {
      if (elTitle) {
        elTitle.value = b.dataset.fillTitle;
        syncAdv();
        elTitle.focus();
      }
    };
  });
  f.onsubmit = (e) => (e.preventDefault(), createVideo(e.currentTarget, $("#quick-err")));
  if (!keep) elTitle?.focus();
  brandAI();
};

const renderNewSuara = (keepNotes = "") => {
  $("#page-title").textContent = "Proyek baru";
  $("#page-sub").textContent = "Sudah punya MP3 suara · unggah 1 atau banyak sekaligus";
  const sibuk = !!S.job?.running || (S.antreanJeda && S.antrean.length > 0);
  const st = studioOf(curStyle());
  $("#view").innerHTML = `${backHome}
  <section class="new-wrap">
    <div class="new-card">
      <div class="new-studio-wrap">${studioBarHtml("suara")}</div>
      <span class="kicker">🎙 Mulai dari suara · ${st.ikon} Studio ${esc(st.nama)}</span>
      <h1>Unggah suaramu, <span class="mark">sisanya otomatis</span></h1>
      <p class="lead">Seret <b>1 atau banyak file suara sekaligus</b> — setiap file otomatis dibuatkan proyek video sendiri. File pertama langsung jalan (atau masuk antrean bila sedang sibuk) dan sisanya diproses berurutan otomatis.</p>
      <div class="drop big" id="drop-new"><span class="drop-ic">⬆</span><b>Seret 1 atau banyak file suara ke sini</b><div class="muted">atau klik untuk memilih · mp3, wav, m4a · boleh banyak sekaligus</div>
        <input type="file" id="new-voice" accept="audio/*" multiple hidden /></div>
      <div class="picked-list" id="picked" hidden></div>
      <textarea id="new-notes" rows="3" maxlength="600" placeholder="Catatan visual (opsional, berlaku untuk semua file): ide adegan, fakta penting, atau karakter 3D"></textarea>
      <div class="upbar" id="upbar" hidden><div class="meter"><i id="up-i" style="width:0%"></i></div><small id="up-t">Mengunggah…</small></div>
      ${S.job?.running ? `<div class="callout blue" style="margin:6px 0"><b>ℹ Sedang ada tugas berjalan</b> (${esc(projTitle(S.job.slug))}) — semua suara yang kamu unggah langsung disimpan dan masuk ke <b>Antrean otomatis</b>.</div>` : S.antreanJeda && S.antrean.length ? `<div class="callout" style="margin:6px 0"><b>⏸ Antrean sedang dijeda</b> — file baru akan ditambahkan ke antrean tanpa menyalip urutan yang menunggu.</div>` : ""}
      <p class="err" id="new-err"></p>
      <div class="inline" style="justify-content:flex-end">
        <span class="hint" id="new-go-hint" style="margin:0;margin-right:auto">Pilih minimal 1 file audio terlebih dahulu</span>
        <button class="btn primary lg" id="new-go" disabled>${sibuk ? "🕒 Unggah & masuk antrean" : "🚀 Unggah & mulai"}</button>
      </div>
    </div>
    <aside class="new-side"><h3>Yang terjadi setelah ini</h3><ol class="mini-steps">
      <li><b>Simpan suara</b><span>Setiap file audio otomatis dibuatkan proyek video sendiri</span></li>
      <li><b>Transkripsi otomatis</b><span>AI menyalin suaramu menjadi naskah & subtitle akurat per kata</span></li>
      <li><b>Judul & kategori</b><span>${esc(aiName())} menentukan judul dan kategori yang paling pas dari isi suaramu</span></li>
      <li><b>Animasi & antrean</b><span>Jika unggah banyak file, semua video dibuat otomatis berurutan #1 → #2 → dst.</span></li></ol>
      <p class="hint">Durasi video otomatis mengikuti panjang suaramu (60/80/100/120 detik). Kata di rekaman aslimu tidak diubah.</p></aside>
  </section>`;
  if (keepNotes) $("#new-notes").value = keepNotes;
  let files = [];
  const drop = $("#drop-new");
  const input = $("#new-voice");
  const btnGo = $("#new-go");
  const goHint = $("#new-go-hint");
  const paintPicked = () => {
    const pk = $("#picked");
    if (!files.length) {
      pk.hidden = true;
      pk.innerHTML = "";
      btnGo.disabled = true;
      if (goHint) goHint.hidden = false;
      btnGo.textContent = sibuk ? "🕒 Unggah & masuk antrean" : "🚀 Unggah & mulai";
      return;
    }
    pk.hidden = false;
    if (goHint) goHint.hidden = true;
    pk.innerHTML = files
      .map(
        (it, i) => `<div class="picked-row">
        <span class="chip ok">🎵 ${esc(it.file.name)}</span>
        <span class="chip">${fmtSize(it.file.size)}</span>
        <span class="chip" id="pk-dur-${i}">${it.durText || "⏱ …"}</span>
        <button type="button" class="btn sm danger-ghost" data-pick-del="${i}" title="Hapus dari daftar">✕</button>
      </div>`,
      )
      .join("");
    btnGo.disabled = !S.meta.claude;
    btnGo.textContent = files.length > 1 ? (sibuk ? `🕒 Unggah ${files.length} suara ke antrean` : `🚀 Unggah ${files.length} suara & antrekan otomatis`) : sibuk ? "🕒 Unggah & masuk antrean" : "🚀 Unggah & mulai";
    pk.querySelectorAll("[data-pick-del]").forEach((b) => {
      b.onclick = () => {
        files.splice(Number(b.dataset.pickDel), 1);
        paintPicked();
      };
    });
  };
  const addFiles = (list) => {
    const arr = [...(list ?? [])];
    if (!arr.length) return;
    let skipped = 0;
    for (const f of arr) {
      if (!/\.(mp3|wav|m4a|aac|ogg|flac|webm)$/i.test(f.name)) {
        skipped++;
        continue;
      }
      if (files.some((x) => x.file.name === f.name && x.file.size === f.size)) continue;
      const entry = { file: f, durText: "⏱ …" };
      const idx = files.push(entry) - 1;
      try {
        const a = new Audio(URL.createObjectURL(f));
        a.onloadedmetadata = () => {
          const sec = a.duration;
          const near = S.meta.durations.reduce((x, d) => (Math.abs(d - sec) < Math.abs(x - sec) ? d : x), 80);
          entry.durText = `⏱ ${fmtSec(sec)} → video ${near} dtk`;
          const el = $(`#pk-dur-${idx}`);
          if (el) el.textContent = entry.durText;
        };
      } catch {
        /* abaikan di browser tanpa Audio */
      }
    }
    if (skipped) toast(`${skipped} file dilewati (bukan format audio)`, true);
    paintPicked();
  };
  drop.onclick = () => input.click();
  input.onchange = () => {
    addFiles(input.files);
    input.value = "";
  };
  drop.ondragover = (e) => (e.preventDefault(), drop.classList.add("over"));
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => (e.preventDefault(), drop.classList.remove("over"), addFiles(e.dataTransfer.files));
  const uploadOne = (file, idx, total, notes) =>
    new Promise((resolve, reject) => {
      const q = new URLSearchParams({ name: file.name, style: curStyle(), notes });
      const x = new XMLHttpRequest();
      x.open("POST", `/api/create-audio?${q}`);
      x.upload.onprogress = (e) => {
        if (!e.lengthComputable) return;
        const pct = Math.round(((idx + e.loaded / e.total) / total) * 100);
        $("#up-i").style.width = `${pct}%`;
        $("#up-t").textContent = total > 1 ? `Mengunggah ${idx + 1}/${total}: ${file.name} (${pct}%)…` : pct < 100 ? `Mengunggah… ${pct}%` : "Menyimpan & menyiapkan…";
      };
      x.onload = () => {
        let j = {};
        try {
          j = JSON.parse(x.responseText);
        } catch {
          /* abaikan */
        }
        if (x.status >= 400) return reject(new Error(`${file.name}: ${j.error || `HTTP ${x.status}`}`));
        resolve(j);
      };
      x.onerror = () => reject(new Error(`${file.name}: unggah gagal`));
      x.send(file);
    });
  btnGo.onclick = async () => {
    if (!files.length) return;
    btnGo.disabled = true;
    $("#new-err").textContent = "";
    $("#upbar").hidden = false;
    const notes = $("#new-notes").value.trim();
    const hasil = [];
    try {
      for (let i = 0; i < files.length; i++) {
        $("#up-t").textContent = files.length > 1 ? `Mengunggah ${i + 1}/${files.length}: ${files[i].file.name}…` : "Mengunggah…";
        hasil.push(await uploadOne(files[i].file, i, files.length, notes));
      }
      await loadList();
      if (hasil.length === 1) {
        const j = hasil[0];
        toast(j.antre ? `🕒 Suara tersimpan · masuk antrean #${j.posisi} (dimulai otomatis setelah tugas aktif selesai)` : `Suara tersimpan · ${aiName()} mentranskripsi & menyiapkan naskah`);
        location.hash = `#/p/${j.slug}`;
      } else {
        const nAntre = hasil.filter((x) => x.antre).length;
        toast(`✔ ${hasil.length} suara tersimpan · ${nAntre === hasil.length ? `semuanya masuk antrean otomatis` : `1 langsung mulai & ${nAntre} masuk antrean otomatis`}`);
        location.hash = "#/";
      }
    } catch (err) {
      $("#new-err").textContent = err.message;
      btnGo.disabled = false;
      $("#upbar").hidden = true;
      if (hasil.length) await loadList().catch(() => {});
    }
  };
  brandAI();
};

const createVideo = async (f, errEl) => {
  const body = { title: (fld(f, "title")?.value ?? "").trim(), duration: Number(fld(f, "duration")?.value ?? 80), category: fld(f, "category")?.value ?? "auto", bahasa: fld(f, "bahasa")?.value ?? "formal", alur: fld(f, "alur")?.value ?? "beneran", format: fld(f, "format")?.value ?? "auto", style: curStyle(), notes: (fld(f, "notes")?.value ?? "").trim() };
  const btn = f.querySelector("button.primary");
  btn.disabled = true;
  try {
    const res = await fetch("/api/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const r = await res.json().catch(() => ({}));
    if (res.status === 409 && r.salahStudio) {
      // judul milik studio lain: proyek TIDAK dibuat (keputusan pemilik 2026-12-16)
      const box = $("#salah-studio");
      const to = studioOf(r.salahStudio);
      box.hidden = false;
      box.innerHTML = `<p><b>${esc(r.error)}.</b> Proyek belum dibuat.</p><button type="button" class="btn primary" id="pindah-studio">${to.ikon} Pindah ke studio ${esc(to.nama)}</button>`;
      $("#pindah-studio").onclick = () => {
        const keep = { title: body.title, duration: body.duration, bahasa: body.bahasa, alur: body.alur, format: body.format, notes: body.notes };
        setStudio(r.salahStudio);
        renderNewNaskah(keep);
        toast(`Studio aktif: ${to.nama} · tekan Buat naskah`);
      };
      btn.disabled = false;
      return;
    }
    if (!res.ok) throw new Error(r.error || `HTTP ${res.status}`);
    toast(r.antre ? `🕒 Proyek dibuat · masuk antrean #${r.posisi} (naskah dimulai otomatis)` : `Proyek dibuat · ${aiName()} mulai menulis naskah`);
    if (r.saranStudio) toast(`Judul ini mungkin juga cocok untuk studio ${r.saranStudio}. Proyek tetap dibuat di studio aktif.`);
    await loadList();
    location.hash = `#/p/${r.slug}/script`;
  } catch (err) {
    errEl.textContent = err.message;
    btn.disabled = false;
  }
};

// ================================================================ halaman proyek
const pickDefaultStep = (d) => (d.steps.find((s) => s.state === "active" || s.state === "wait") ?? d.steps[d.steps.length - 1]).key;

const renderProject = () => {
  const d = S.detail;
  if (!d) return;
  const step = S.step && PANELS[S.step] && d.steps.some((x) => x.key === S.step) ? S.step : pickDefaultStep(d);
  S.step = step;
  paintStudioTheme(studioProyek(d) || curStyle());
  const g = gayaOf(d.script?.md);
  $("#page-title").textContent = "Proyek";
  $("#page-sub").textContent = d.title;
  $("#view").innerHTML = `
  <div class="crumb"><a href="#/">← Beranda</a><span>/</span><span class="mono">${esc(d.slug)}</span></div>
  <div class="p-head">
    <div>
      <h1>${esc(d.title)}</h1>
      <div class="chips">
        <span class="chip">${esc(d.category ?? "kategori?")}</span>
        ${d.format ? `<span class="chip" title="Format cerita: ${esc((S.meta?.formats ?? []).find((x) => x.id === d.format)?.ringkas ?? "")}">🧩 ${esc(formatNama(d.format))}</span>` : ""}
        ${(() => { const st = styleOf(/^-\s*Style video:\s*([\w-]+)/im.exec(d.script?.md ?? "")?.[1] ?? S.styles?.default ?? "sinematik-manekin"); return `<span class="chip accent">${esc(st.icon ?? "🎞")} ${esc(st.name)}</span>`; })()}
        ${g ? `<span class="chip lang">🗣 ${GAYA_TXT[g] ?? g}</span>` : ""}
        <span class="chip ${alurOf(d.script?.md) === "absurd" ? "warn" : ""}">${ALUR_TXT[alurOf(d.script?.md)]}</span>
        ${d.kredit != null ? `<span class="chip" title="Kredit API KEY pribadi (ainemo.store) yang dipakai proyek ini">💰 ±${esc(kredit(d.kredit))} kredit</span>` : ""}
        ${d.meta.mood ? `<span class="chip">🎵 ${esc(d.meta.mood)}</span>` : ""}
        <span class="chip">⏱ ${d.duration ?? "?"} dtk · ${alurOf(d.script?.md) === "absurd" ? `${ABSURD_KATA[d.duration] ?? "±" + d.meta.target}` : `±${d.meta.target}`} kata</span>
      </div>
    </div>
    <div class="p-actions">${cleanBtn(d.slug, d.title, "")}</div>
  </div>
  <div class="pipe">${d.steps
    .map(
      (s) => `<button class="pstep ${s.state}${s.key === step ? " sel" : ""}" data-step="${s.key}">
      <span class="dot">${s.state === "done" ? "✔" : STEP_ICON[s.key]}</span>
      <span class="txt"><small>Langkah ${stepN(s)} · ${esc(stepWho(s))}</small><b>${esc(s.label)}</b><em>${STATE_LABEL[s.state]}</em></span></button>`,
    )
    .join("")}</div>
  ${antreBox(d)}
  ${studioProyek(d) === "explainer-dokumenter" ? `<div id="aset-card"></div>` : ""}
  <div class="layout">
    <section id="panel">${PANELS[step](d)}</section>
    ${consoleHtml()}
  </div>`;
  paintLog();
  paintJob();
  afterPanel(step, d);
  brandAI();
  if ($("#aset-card")) paintAset(d.slug);
};

// ================================================================ 📁 unggah aset foto/video proyek (pemilik 2026-12-18)
const studioProyek = (d) => /^-\s*Style video:\s*([\w-]+)/im.exec(d.script?.md ?? "")?.[1] ?? "";
const paintAset = async (slug) => {
  const box = $("#aset-card");
  if (!box) return;
  const r = await api(`/api/projects/${slug}/aset`).catch((e) => ({ galat: e.message }));
  if (r.galat) return (box.innerHTML = `<div class="card"><p class="err">${esc(r.galat)}</p></div>`);
  const tanpaSumber = r.file.filter((x) => !x.sumber || /^belum diisi/.test(x.sumber)).length;
  box.innerHTML = `
  <div class="card">
    <div class="card-head"><h2>📁 Aset foto &amp; video <span class="chip ${r.file.length ? "ok" : "warn"}">${r.file.length} file</span>${tanpaSumber ? ` <span class="chip warn">${tanpaSumber} tanpa sumber</span>` : ""}</h2></div>
    <p class="hint" style="margin-top:0">Seret foto (JPG/PNG/WEBP) atau video (MP4/MOV) ke kotak ini. File disimpan di <code>${esc(r.folder)}</code> dan asalnya dicatat di <code>sumber.txt</code>. Setelah selesai, tulis di kotak pesan Claude: <b>"aset sudah diisi"</b> — Claude memilih foto/klip yang cocok untuk tiap kalimat narasi.</p>
    <div class="inline" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <label style="flex:1;min-width:180px">Sumber / pemilik foto<input id="aset-sumber" placeholder="mis. ANTARA Foto, rekaman sendiri, Kompas.com" /></label>
      <label style="flex:1;min-width:180px">Tautan (opsional)<input id="aset-tautan" placeholder="https://…" /></label>
      <label style="flex:1;min-width:180px">Catatan (opsional)<input id="aset-catatan" placeholder="isi kata kunci untuk video tanpa ucapan, mis. pasar, antre sembako, 0:10–0:25" /></label>
    </div>
    <div style="display:flex;align-items:flex-start;gap:10px;margin:0 0 12px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface2)"><input type="checkbox" id="aset-pustaka" style="width:18px;height:18px;margin-top:2px;flex:none" /><span style="font-size:13px;line-height:1.5"><b>Simpan ke perpustakaan footage bersama</b> — bisa dipakai proyek ini &amp; proyek lain (sekarang ${r.pustaka?.jumlah ?? 0} file)<br /><small class="muted">${esc(r.pustaka?.folder ?? "")}</small></span></div>
    <div class="drop" id="aset-drop"><div class="drop-ic">📁</div><b>Seret foto / video ke sini</b><div class="hint">atau klik untuk memilih · boleh banyak file sekaligus · maks. 2 GB per file</div>
      <input type="file" id="aset-file" accept=".jpg,.jpeg,.png,.webp,.mp4,.mov,.m4v,.webm" multiple hidden /></div>
    <p id="aset-msg" class="hint"></p>
    ${r.file.length ? `<ul class="paket-list" style="margin-top:8px">${r.file
      .map((x) => `<li>${x.jenis === "video" ? "🎞" : "🖼"} <b>${esc(x.nama)}</b> <span class="chip">${x.mb.toFixed(1)} MB</span> <small class="muted">${esc(x.sumber || "sumber belum diisi")}</small> <button class="btn sm danger-ghost" data-aset-hapus="${esc(x.nama)}">Hapus</button></li>`)
      .join("")}</ul>` : ""}
  </div>`;
  const drop = $("#aset-drop");
  const input = $("#aset-file");
  drop.onclick = () => input.click();
  input.onchange = () => input.files.length && unggahAset(slug, [...input.files]);
  drop.ondragover = (e) => (e.preventDefault(), drop.classList.add("over"));
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove("over");
    if (e.dataTransfer.files.length) unggahAset(slug, [...e.dataTransfer.files]);
  };
};
const unggahAset = async (slug, files) => {
  const msg = $("#aset-msg");
  const sumber = $("#aset-sumber")?.value ?? "";
  const tautan = $("#aset-tautan")?.value ?? "";
  const catatan = $("#aset-catatan")?.value ?? "";
  const pustaka = $("#aset-pustaka")?.checked;
  let ok = 0;
  for (const [i, f] of files.entries()) {
    msg.textContent = `Mengunggah ${i + 1}/${files.length}: ${f.name} (${fmtSize(f.size)})…`;
    try {
      const q = new URLSearchParams({ nama: f.name, sumber, tautan, catatan, ...(pustaka ? { pustaka: "1" } : {}) });
      await api(`/api/projects/${slug}/aset?${q}`, { method: "POST", body: f });
      ok++;
    } catch (err) {
      toast(`${f.name}: ${err.message}`, true);
    }
  }
  msg.textContent = "";
  if (ok) toast(`📁 ${ok} file masuk ke ${pustaka ? "perpustakaan footage bersama" : "folder aset proyek"}${sumber ? "" : " · isi kolom Sumber agar asalnya tercatat"}`, !sumber);
  paintAset(slug);
};
document.addEventListener("click", async (e) => {
  const h = e.target.closest("[data-aset-hapus]");
  if (!h || !S.detail) return;
  const nama = h.dataset.asetHapus;
  if (!confirm(`Hapus ${nama} dari folder aset? File akan dihapus permanen.`)) return;
  try {
    await api(`/api/projects/${S.detail.slug}/aset/${encodeURIComponent(nama)}`, { method: "DELETE" });
    toast(`${nama} dihapus`);
    paintAset(S.detail.slug);
  } catch (err) {
    toast(err.message, true);
  }
});

const running = () => S.job?.running;
const runningHere = (d = S.detail) => !!(S.job?.running && d && S.job.slug === d.slug);
const claudeRunning = (d, task) => S.job?.running && S.job.slug === d.slug && (task ? S.job.cmd === `claude:${task}` : S.job.cmd.startsWith("claude"));
// ---------------------------------------------------------------- Storyboard 3 gambar/adegan wajib disetujui pemilik — seragam di SEMUA 5 studio (pemilik 2026-12-20)
/** cadangan kompatibilitas bila server studio belum di-restart: baca sbPreview atau geoSb */
const sbOf = (d) => d?.sbPreview ?? d?.geoSb ?? null;
const sbCard = (d) => {
  const g = sbOf(d);
  if (!g) return "";
  const st = studioOf(g.studio ?? (studioProyek(d) || "sinematik-manekin"));
  const menunggu = g.ada && g.bersih && !g.basi && !g.disetujui;
  const status = !g.ada
    ? `<span class="chip">belum ada</span>`
    : g.basi
      ? `<span class="chip bad">kedaluwarsa · adegan diubah sesudahnya</span>`
      : g.disetujui
        ? `<span class="chip ok">✔ disetujui</span>`
        : g.bersih
          ? `<span class="chip warn">menunggu persetujuanmu</span>`
          : `<span class="chip bad">✖ ${g.masalah.length} masalah</span>`;
  const bisa = menunggu && !runningHere(d) && d.voice.exists;
  const bisaRenderUlang = !!(g.disetujui && (!d.output.mp4 || g.bunyiBaru) && !runningHere(d) && d.voice.exists);
  const apOn = S.meta?.ai?.autoPilot !== false;
  return `
    <div class="card sb-card${menunggu ? " sb-wait" : ""}">
      <div class="card-head">
        <h2>Storyboard ${esc(st.nama)} ${status}</h2>
        <div class="inline">
          ${g.ada ? `<a class="btn ghost" href="${g.url}" target="_blank">Buka besar</a>` : ""}
          ${bisaRenderUlang ? `<button class="btn primary" data-sb-ok="ulang">▶ Jalankan render penuh</button>` : g.batas && !g.basi && !runningHere(d) && d.voice.exists ? `<button class="btn primary" data-sb-ok="catatan">▶ Tetap render walau ada sisa</button>` : `<button class="btn primary" data-sb-ok ${bisa ? "" : "disabled"}>✅ Setujui storyboard &amp; render</button>`}
        </div>
      </div>
      <p class="hint" style="margin-top:0">${esc(st.nama)}: ${apOn ? "Auto-Pilot aktif — begitu storyboard bersih 100% (0 masalah & 0 kedip), mesin langsung menyetujui & melanjutkan render otomatis sampai MP4 terbit." : "render penuh baru berjalan setelah kamu menyetujui storyboard ini (3 gambar per adegan: awal · tengah · akhir)."} Bila ada yang kurang pas, tulis revisinya di bawah atau di Langkah 4.</p>
      ${g.masalah.length ? `<div class="callout" style="margin-top:10px"><b>${g.batas ? "Studio berhenti setelah 5 putaran. Adegan ini belum lolos, kamu yang memutuskan: tetap render, atau tulis revisi di bawah" : "Pemeriksa menemukan masalah (Claude wajib memperbaikinya dulu)"}</b><ul style="margin:6px 0 0;padding-left:18px">${g.masalah.map((m) => `<li>${esc(m)}</li>`).join("")}</ul></div>` : ""}
      ${g.url ? `<img class="sb-img" src="${g.url}" alt="storyboard" data-img="${g.url}" data-cap="${esc(`Storyboard ${st.nama} · ${g.adegan} adegan (awal · tengah · akhir)`)}" />` : `<p class="hint">Belum ada storyboard. Claude membuatnya di langkah ini setelah adegan lolos pemeriksa.</p>`}
      ${g.at ? `<p class="hint">Dibuat ${fmtDate(g.at)} · ${g.adegan} adegan · klik gambar untuk memperbesar</p>` : ""}
      ${g.ada && !g.disetujui && !runningHere(d) ? `<details class="sb-rev"><summary>✏️ Ada yang kurang pas? Tulis revisi storyboard di sini</summary><div class="sb-rev-box"><textarea id="sb-rev-msg" rows="2" placeholder="mis. Adegan 3 kameranya terlalu jauh, dekatkan ke objek utamanya."></textarea><div class="inline" style="justify-content:space-between"><span class="hint" style="margin:0">Claude memperbaiki adegan lalu menyusun storyboard baru dan berhenti lagi di sini.</span>${claudeBtn("ask", "Kirim revisi storyboard", "sm", 'data-sb-rev="1"')}</div></div></details>` : ""}
    </div>`;
};

/** kartu perkiraan waktu di komputer ini — dipisah & didesain ulang, seragam di semua 5 studio (pemilik 2026-12-20) */
const estCard = (d) => {
  const pk = d.perkiraan;
  if (!pk) return "";
  const sbDtk = pk.storyboard ?? 90;
  const totalLangkah3 = pk.ai.animasi + pk.still + sbDtk + pk.render;
  return `
    <div class="est-card">
      <div class="est-head">
        <div class="est-title">
          <span class="est-ic">⏱</span>
          <div>
            <b>Perkiraan waktu di komputer ini</b>
            <small>${pk.dariRiwayat ? `Dari rata-rata ${pk.n} render studio ini di komputermu.` : "Angka awal; makin tepat setelah beberapa video."}</small>
          </div>
        </div>
        <span class="est-total">Total ±${fmtLama(totalLangkah3)}</span>
      </div>
      <div class="est-grid">
        <div class="est-item"><span>🤖 AI bangun adegan</span><b>±${fmtLama(pk.ai.animasi)}</b></div>
        <div class="est-item"><span>🖼 Cek gambar diam</span><b>±${fmtLama(pk.still)}</b></div>
        <div class="est-item"><span>🎞 Storyboard (3 frame)</span><b>±${fmtLama(sbDtk)}</b></div>
        <div class="est-item"><span>🎬 Render MP4 penuh</span><b>±${fmtLama(pk.render)}</b></div>
      </div>
      <p class="est-foot">Waktu di atas mencakup fase bangun adegan sampai render penuh. Revisi menambah waktu.</p>
    </div>`;
};

// ---------------------------------------------------------------- galeri uji Buku Visual Geografi (2026-12-17, nomor 4)
const STATUS_GALERI = { sama: ["ok", "✔ sama dengan acuan"], baru: ["warn", "baru · belum disetujui"], berubah: ["bad", "berubah · tinjau"], masalah: ["bad", "✖ bermasalah"], belum: ["", "belum dirender"] };
const renderGaleri = async () => {
  const g = (S.galeri = await api("/api/galeri").catch((e) => ({ galat: e.message })));
  if (g.galat) return ($("#view").innerHTML = `<div class="card"><p class="err">${esc(g.galat)}</p></div>`);
  const kat = [...new Set(g.item.map((x) => x.kategori))];
  const jalan = running();
  $("#view").innerHTML = `
    <div class="card">
      <div class="card-head"><h2>🧪 Galeri uji Geografi · Buku Visual</h2>
        <div class="inline"><button class="btn" data-galeri-render ${jalan ? "disabled" : ""}>Render ulang galeri (gambar)</button><button class="btn" data-galeri-render="video" ${jalan ? "disabled" : ""}>Render galeri + klip</button>
        <button class="btn primary" data-galeri-ok="semua" ${jalan || !g.item.some((x) => x.status === "baru" || x.status === "berubah") ? "disabled" : ""}>Setujui semua yang baru/berubah</button></div></div>
      <p class="hint" style="margin-top:0">Alat uji manual (tidak memblokir render): satu klip uji per adegan andalan Buku Visual Geografi untuk membandingkan tampilan dengan acuan bila sewaktu-waktu diperlukan.</p>
      <div class="callout" style="${g.gerbang ? "" : "border-color:var(--green)"}"><b>${g.gerbang ? "Catatan galeri uji (opsional):" : "Semua andalan sama dengan acuan"}</b> ${g.gerbang ? esc(g.gerbang) : "untuk mesin ini"} <span class="chip">mesin ${esc(g.mesin)}</span>${g.at ? ` <span class="chip">galeri ${fmtDate(g.at)}</span>` : ""}</div>
    </div>
    ${kat
      .map(
        (k) => `<div class="card"><h2>${esc(k)}</h2>${g.item
          .filter((x) => x.kategori === k)
          .map((x) => {
            const [cls, txt] = STATUS_GALERI[x.status] ?? ["", x.status];
            return `<div class="scene" style="display:block">
              <div class="inline" style="justify-content:space-between"><b>${esc(x.nama)}</b> <span class="chip ${cls}">${txt}</span></div>
              <div class="hint">${esc(x.id)} · ${esc(x.templat)} — ${esc(x.untuk)}${x.ssim.length ? ` · SSIM ${x.ssim.join(" / ")}` : ""}</div>
              ${x.qa.length ? `<div class="err">${x.qa.map(esc).join("<br>")}</div>` : ""}
              <div class="gallery" style="margin-top:8px">${x.kini.map((u) => `<div class="shot" data-img="${u}" data-cap="${esc(x.nama)} · sekarang"><img src="${u}" loading="lazy" alt="" /><div class="cap">sekarang</div></div>`).join("")}${
                x.status === "berubah" ? x.acuan.map((u) => `<div class="shot" data-img="${u}" data-cap="${esc(x.nama)} · acuan disetujui"><img src="${u}" loading="lazy" alt="" /><div class="cap">acuan</div></div>`).join("") : ""
              }</div>
              ${x.klip ? `<video controls preload="none" src="${x.klip}" style="max-width:240px;margin-top:6px"></video>` : ""}
              ${x.status === "baru" || x.status === "berubah" ? `<button class="btn sm primary" data-galeri-ok="${esc(x.id)}" ${jalan ? "disabled" : ""}>Setujui tampilan ini</button>` : ""}
            </div>`;
          })
          .join("")}</div>`,
      )
      .join("")}`;
};
// Galeri uji bersifat manual/opsional sejak 2026-12-20 (Opsi 1): tidak memblokir render & tidak memunculkan badge header otomatis
let galeriJalan = false;
setInterval(async () => {
  if (location.hash !== "#/galeri") return;
  const st = await api("/api/job").catch(() => null);
  const j = st?.job;
  const jalan = !!(j && j.running && /^galeri/.test(j.cmd));
  if (galeriJalan && !jalan) renderGaleri();
  galeriJalan = jalan;
}, 4000);
document.addEventListener("click", async (e) => {
  const sb = e.target.closest("[data-sb-ok]");
  if (sb && S.detail) {
    const ulang = sb.dataset.sbOk === "ulang";
    const catatan = sb.dataset.sbOk === "catatan";
    if (!ulang && !confirm(catatan ? "Masih ada adegan yang belum lolos pemeriksa. Tetap render penuh?" : "Setujui storyboard ini dan mulai render penuh?")) return;
    try {
      const r = await api(`/api/projects/${S.detail.slug}/storyboard-setujui`, { method: "POST", body: JSON.stringify({ catatan }) });
      toast(r.antre ? `🕒 Render masuk antrean #${r.posisi} · dimulai otomatis` : ulang ? "Render penuh dimulai" : "Storyboard disetujui · render penuh dimulai");
      await refresh();
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  const gr = e.target.closest("[data-galeri-render]");
  if (gr) {
    try {
      await api("/api/galeri/render", { method: "POST", body: JSON.stringify({ video: gr.dataset.galeriRender === "video" }) });
      toast("Galeri uji sedang dirender · pantau panel Aktivitas");
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  const go = e.target.closest("[data-galeri-ok]");
  if (go) {
    const id = go.dataset.galeriOk;
    if (!confirm(id === "semua" ? "Setujui semua tampilan baru/berubah sebagai acuan galeri?" : `Setujui tampilan "${id}" sebagai acuan galeri?`)) return;
    try {
      await api("/api/galeri/setujui", { method: "POST", body: JSON.stringify({ andalan: id === "semua" ? "semua" : [id] }) });
      toast("Disetujui");
      setTimeout(() => location.hash === "#/galeri" && renderGaleri(), 2500);
    } catch (err) {
      toast(err.message, true);
    }
  }
});

const runBtn = (cmd, label, cls = "primary", extra = "") =>
  `<button class="btn ${cls}" data-run="${cmd}" ${cmd === "clean" ? (running() ? "disabled" : "") : runningHere() ? "disabled" : ""} ${extra}>${label}</button>`;
const claudeBtn = (task, label, cls = "primary", extra = "") =>
  `<button class="btn ${cls}" data-claude="${task}" ${runningHere() || !S.meta.claude ? "disabled" : ""} ${extra}>${label}</button>`;
/** tombol khusus pemilik: render tanpa cek layar penuh (untuk adegan yang sengaja gelap: asap, POV) */
const forceBtn = (d) => `<button class="btn danger-ghost" data-force-render ${runningHere(d) || !(d.voice.exists && d.storyboard) ? "disabled" : ""} title="Lewati cek layar penuh (khusus pemilik)">⚠ Render paksa</button>`;
const nextBtn = (d, key, label) => `<a class="btn primary" href="#/p/${d.slug}/${key}">${label} →</a>`;

/** kotak panduan di atas tiap langkah: apa yang terjadi + apa yang perlu dilakukan */
const guide = (what, todo) => `<div class="guide"><div><b>Apa yang terjadi di sini</b><p>${what}</p></div><div><b>Yang perlu kamu lakukan</b><ol>${todo.map((t) => `<li>${t}</li>`).join("")}</ol></div></div>`;

/** kartu "Claude sedang bekerja" */
const PEND_TASK = { audio: "Naskah dari suaramu", naskah: "Menulis naskah", video: "Animasi & render", ask: "Pesan revisi", paket: "Paket unggah" };
const PEND_WHY = { limit: "limit akun AI habis", gagal: "berhenti karena galat", berhenti: "kamu hentikan" };
/** tugas yang terhenti (limit/galat): tombol Lanjutkan, tanpa mengulang dari awal (pemilik 2026-12-16) */
const pendingBox = (d) => {
  const p = d.claude?.pending;
  if (!p || S.job?.running) return "";
  const auto =
    p.reason === "limit"
      ? p.auto >= 3
        ? "Lanjut otomatis sudah dicoba 3 kali; tekan Lanjutkan bila limit sudah pulih."
        : `Akan dilanjutkan otomatis${p.quotaUntil ? ` setelah limit pulih (±${esc(fmtDate(p.quotaUntil))})` : ""}${d.claude?.watchLogin ? ", atau begitu login akun baru selesai" : " atau begitu kamu ganti akun lewat ⚙ Pengaturan"}.`
      : "Sisa pekerjaannya bisa dilanjutkan tanpa mengulang dari awal.";
  return `<div class="card working" style="border-color:#f0a020"><div style="font-size:22px">⏸</div><div style="flex:1"><b>${esc(PEND_TASK[p.task] ?? p.task)} terhenti · ${esc(PEND_WHY[p.reason] ?? p.reason)}</b><p class="hint" style="margin:4px 0 0">${auto}</p></div>${claudeBtn("lanjut", "▶ Lanjutkan")}</div>`;
};
/** kartu progres nyata 6 tahap (pemilik 2026-12-19; didesain ulang & seragam semua studio 2026-12-20) */
const kartuProgres = (d, judulKhusus = "") => {
  const g = d.progres;
  return `<div class="card prog-card">
    <div class="prog-head">
      <span class="prog-title"><i class="prog-dot"></i><b>${esc(judulKhusus || g.label)}</b></span>
      <span class="prog-angka">${g.persen}% · berjalan ${fmtLama(g.berjalanDtk)} · sisa ±${fmtLama(g.sisaDtk)}</span>
    </div>
    <div class="prog-bar"><div style="width:${g.persen}%"></div></div>
    <div class="prog-tahap">${g.tahap.map((t, i) => `<div class="pt ${t.status}"><span>${t.status === "selesai" ? "✓" : t.status === "jalan" ? "◐" : "○"} ${i + 1}. ${esc(t.nama)}</span><span>${t.persen}%</span><div class="prog-bar mini"><div style="width:${t.persen}%"></div></div></div>`).join("")}</div>
    <p class="prog-foot">${g.ditahanQa ? "QA menemukan kedip. Pemeriksaan hanya 1 kali: tonton kandidatnya, lalu pilih terbitkan atau minta perbaikan." : g.aktif <= 3 ? "Fase 1: AI menyiapkan adegan & Storyboard (3 gambar/adegan), lalu berhenti menunggu persetujuanmu sebelum render penuh." : "Fase 2: Video dirender ke ruang staging dulu; baru diterbitkan ke Hasil video setelah QA selesai. Halaman diperbarui otomatis; boleh ditinggal."}</p>
  </div>`;
};
/** kartu kandidat render yang ditahan QA di staging (belum diterbitkan ke output/) */
const kandidatBox = (d) => {
  const k = d.kandidat;
  if (!k || d.produksiJalan || d.revisiJalan) return "";
  return `<div class="callout kand-box" style="margin-bottom:16px">
    <div class="inline" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
      <b>⚠ Video ditahan pemeriksa (${k.kedip} tanda kedip) — belum diterbitkan</b>
      <span class="chip warn">staging · build/render-kandidat.mp4</span>
    </div>
    <p class="hint" style="margin:6px 0 10px">File ini belum dipindahkan ke folder output agar video yang tampil di Langkah 4 tetap bersih. Kamu bisa minta AI memperbaiki kedipnya, atau tonton pratinjau kandidat di bawah — kalau ternyata efek gerak wajar (mis. riak air/partikel), kamu bisa menerbitkannya dengan catatan.</p>
    ${k.ringkas?.length ? `<ul style="margin:0 0 10px;padding-left:18px;font-size:12.5px">${k.ringkas.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    <div class="kand-grid">
      <video controls preload="metadata" src="${k.url}" style="max-width:210px;border-radius:12px;background:#000"></video>
      <div style="flex:1;min-width:220px">
        <label class="hint" style="display:block;margin:0 0 6px">Catatan QA (opsional, tampil di Langkah 4)<input id="kand-catatan" type="text" placeholder="mis. Sudah dicek visual, tanda kedip hanya riak air" style="margin-top:4px;width:100%" /></label>
        <div class="inline" style="margin-top:10px;flex-wrap:wrap">
          <button class="btn primary" data-terbitkan ${runningHere(d) ? "disabled" : ""}>✅ Terbitkan kandidat dengan catatan</button>
          ${claudeBtn("ask", "🛠 Minta AI perbaiki kedip", "ghost", 'data-kand-fix="1"')}
        </div>
      </div>
    </div>
  </div>`;
};
const working = (d, text) =>
  claudeRunning(d)
    ? `<div class="card working"><div class="spinner"></div><div><b>${esc(jobLabel(S.job))}…</b><p class="hint" style="margin:4px 0 0">${text} Pantau langkah-langkahnya di panel <b>Aktivitas</b>. Halaman ini diperbarui otomatis; boleh ditinggal.</p></div></div>`
    : pendingBox(d);

/** balasan terakhir Claude + kotak pesan (pengganti chat) */
const claudeBox = (d, placeholder, examples = []) => {
  const runs = d.claude?.runs ?? [];
  const last = [...runs].reverse().find((r) => r.result || r.ok === false);
  return `
  <div class="card">
    <div class="card-head"><h2>💬 Pesan ke Claude</h2><span class="muted">${runs.length ? `${runs.length} kali dikerjakan` : ""}</span></div>
    ${
      last && !claudeRunning(d)
        ? `<div class="reply${last.ok === false ? " bad" : ""}"><div class="muted" style="font-size:12px;margin-bottom:6px">Balasan terakhir · ${fmtDate(last.at)}${last.sec ? ` · ${Math.round(last.sec / 60)} mnt` : ""}${last.ask ? ` · untuk: “${esc(last.ask.slice(0, 80))}${last.ask.length > 80 ? "…" : ""}”` : ""}</div>${esc(last.result ?? "Claude berhenti dengan galat. Lihat panel Aktivitas, lalu coba lagi.")}</div>`
        : ""
    }
    <textarea id="claude-msg" rows="3" placeholder="${esc(placeholder)}"></textarea>
    ${examples.length ? `<div class="chips" style="margin-top:8px">${examples.map((x) => `<button class="chip ex" data-example="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : ""}
    <div class="inline" style="justify-content:space-between;margin-top:10px"><span class="hint" style="margin:0">Claude mengingat percakapan proyek ini, jadi cukup tulis permintaannya.</span>${claudeBtn("ask", "Kirim ke Claude")}</div>
  </div>`;
};

const PANELS = {
  // ---------------- 1. naskah
  script: (d) => {
    const pct = Math.min(130, Math.round((d.script.words / d.script.target) * 100));
    const over = d.script.words > d.script.target * 1.12;
    const writing = claudeRunning(d, "naskah");
    return `
    ${guide("Claude meriset fakta dari sumber tepercaya, memilih kategori & mood musik, lalu menulis naskah sesuai durasi beserta catatan adegan.", [
      "Tunggu sampai Claude selesai (±2–5 menit).",
      "Baca naskahnya. Mau diubah? Tulis di kotak <b>Pesan ke Claude</b> atau edit langsung lalu <b>Simpan</b>.",
      "Kalau sudah pas, lanjut ke <b>Langkah 2</b>.",
    ])}
    ${working(d, "Claude sedang meriset dan menulis naskah.")}
    ${
      !d.script.words && !writing
        ? `<div class="card"><div class="empty"><p>Naskah belum ditulis.</p>${claudeBtn("naskah", "✍ Minta Claude menulis naskah")}</div></div>`
        : d.script.words
          ? `<div class="card">
      <div class="card-head"><h2>Naskah</h2>
        <div class="inline"><button class="btn" id="save-script">Simpan perubahan</button>${d.script.narasi ? nextBtn(d, "voice", "Lanjut ke Suara") : runBtn("naskah", "Siapkan teks ElevenLabs")}</div></div>
      <div class="inline" style="justify-content:space-between"><span><b>${d.script.words}</b> / ±${d.script.target} kata</span>
        <span class="muted">perkiraan suara ±${Math.round(d.script.words / 2.3)} dtk</span></div>
      <div class="meter${over ? " over" : ""}" style="margin:6px 0 14px"><i style="width:${Math.min(100, pct)}%"></i></div>
      <textarea id="script-md" rows="18" spellcheck="false">${esc(d.script.md)}</textarea>
      <p class="hint">Hanya bagian <code>## Narasi</code> yang dibacakan dan dijadikan subtitle. <code>## Catatan visual</code> dan <code>## Sumber</code> tidak dibacakan.</p>
    </div>`
          : ""
    }
    ${d.script.words ? claudeBox(d, "mis. Buat hook di kalimat pertama lebih mengejutkan, dan ganti angka yang kurang jelas.", ["Buat hook lebih kuat", "Perpendek jadi pas 80 detik", "Bahasanya lebih santai"]) : ""}`;
  },

  // ---------------- 2. suara
  voice: (d) => {
    const target = d.duration ?? 80;
    const sec = d.voice.seconds;
    const off = sec ? Math.abs(sec - target) / target : 0;
    return `
    ${
      d.sumberSuara
        ? guide("Proyek ini dibuat dari MP3 suaramu, jadi tidak ada naskah yang ditulis. Suaramu sudah tersimpan sebagai <code>audio/voice.mp3</code>.", [
            "Tidak perlu menekan apa pun: transkripsi lalu animasi & render berjalan sendiri.",
            "Mau ganti suaranya? Unggah MP3 baru di bawah, lalu tekan <b>Ulangi transkripsi</b> di Langkah 2.",
          ])
        : guide("Narasi dibacakan dengan suaramu di ElevenLabs. Ini satu-satunya langkah yang dikerjakan di luar studio.", [
            "Tekan <b>Salin teks narasi</b> di bawah.",
            "Buka ElevenLabs → tempel teksnya → pilih voice → <b>Generate</b> → unduh MP3.",
            "Tekan <b>📤 Unggah MP3</b> (atau seret filenya ke kotak). Nama file bebas; disimpan otomatis sebagai <code>audio/voice.mp3</code> di folder proyek.",
            "Lanjut ke <b>Langkah 3</b> dan tekan satu tombol.",
          ])
    }
    ${d.sumberSuara ? "" : `<div class="card">
      <div class="card-head"><h2>① Teks untuk ElevenLabs</h2>
        <div class="inline">${d.script.narasi ? `<button class="btn primary" id="copy-narasi">⧉ Salin teks narasi</button><a class="btn" href="/media/${d.slug}/narasi.txt?dl">⬇ narasi.txt</a>` : ""}</div></div>
      ${d.script.narasi ? `<div class="narasi">${esc(d.script.narasi)}</div>` : `<div class="empty">Naskah belum siap. Selesaikan langkah 1 dulu.</div>`}
    </div>`}
    <div class="card">
      <div class="card-head"><h2>② Unggah suara</h2><div class="inline">${d.voice.exists ? `<span class="chip ok">✔ voice.mp3 · ${fmtSec(sec)}</span>` : `<span class="chip warn">belum ada</span>`}
        <button class="btn primary" id="pick-voice">📤 ${d.voice.exists ? "Ganti MP3" : "Unggah MP3"}</button></div></div>
      ${
        d.voice.exists
          ? `<audio controls src="${d.voice.url}"></audio>
             <p class="hint">${off > 0.15 ? `⚠ Durasi ${sec.toFixed(1)} dtk, berbeda ${Math.round(off * 100)}% dari target ${target} dtk (masih bisa dipakai).` : `Durasi ${sec?.toFixed(1)} dtk (target ${target} dtk). ✔`}</p>`
          : ""
      }
      ${
        d.voice.stray.length
          ? `<div class="callout blue" style="margin:12px 0"><b>Ada file audio lain di folder audio/</b>${d.voice.stray
              .map((f) => `<div class="inline" style="margin-top:8px"><code>${esc(f)}</code><button class="btn sm" data-usevoice="${esc(f)}">Pakai sebagai voice</button></div>`)
              .join("")}</div>`
          : ""
      }
      <div class="drop" id="drop" style="margin-top:14px"><b>${d.voice.exists ? "Ganti suara" : "Seret file suara ke sini"}</b><div class="muted">atau klik untuk memilih · mp3, wav, m4a</div>
        <input type="file" id="voice-file" accept="audio/*" hidden /></div>
      <p class="hint">Musik sendiri boleh ditaruh sebagai <code>audio/music.mp3</code>; tanpa itu musik dibuat otomatis sesuai isi video.</p>
      ${d.voice.exists && !d.sumberSuara ? `<div class="inline" style="margin-top:14px;justify-content:flex-end">${nextBtn(d, "video", "Lanjut ke Animasi & render")}</div>` : ""}
    </div>`;
  },

  // ---------------- 2 (alur MP3). transkripsi otomatis — tanpa AI, tanpa naskah baru (pemilik 2026-12-16)
  transkrip: (d) => {
    const jalan = S.job?.running && S.job.slug === d.slug && S.job.cmd === "transcribe";
    const narasi = (/^##\s*Narasi\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(d.script?.md ?? "")?.[1] ?? "").trim();
    const siap = !!d.captions && narasi.length > 0;
    return `
    ${guide("Whisper mengubah suaramu menjadi teks per kata (untuk subtitle & timing adegan). Teks itu langsung menjadi narasi apa adanya: tidak ada naskah baru yang ditulis dan langkah ini tidak memakai AI.", [
      "<b>Tidak perlu menekan apa pun.</b>",
      "Begitu selesai, <b>Langkah 3 · Animasi & render</b> dimulai sendiri.",
      "Gagal atau suaranya diganti? Tekan <b>Ulangi transkripsi</b>.",
    ])}
    ${
      jalan
        ? `<div class="card working"><div class="spinner"></div><div><b>Mentranskripsi suaramu…</b><p class="hint" style="margin:4px 0 0">Biasanya 1–3 menit (pertama kali lebih lama karena model Whisper diunduh). Pantau di panel <b>Aktivitas</b>; halaman ini boleh ditinggal.</p></div></div>`
        : ""
    }
    <div class="card">
      <div class="card-head"><h2>Teks dari suaramu</h2>
        <div class="inline">${siap ? `<span class="chip ok">✔ ${d.captions.words} kata · ${fmtSec(d.captions.seconds)}</span>` : ""}
        ${jalan ? "" : `<button class="btn ${siap ? "" : "primary"}" data-transkrip-suara ${running() || !d.voice.exists ? "disabled" : ""}>↻ ${siap ? "Ulangi transkripsi" : "Mulai transkripsi"}</button>`}</div></div>
      ${siap ? `<div class="narasi">${esc(narasi)}</div><p class="hint">Teks ini dipakai untuk subtitle per kata. Ejaan bisa sedikit berbeda dari maksudmu; perbaiki lewat kotak pesan di Langkah 4 bila perlu.</p>` : jalan ? "" : `<div class="empty">Belum ada teks. Tekan <b>Mulai transkripsi</b>.</div>`}
    </div>`;
  },

  // ---------------- 3. animasi & render (alur seragam semua 5 studio — pemilik 2026-12-20)
  video: (d) => {
    const gateBox = d.gate?.bad?.length
      ? `<div class="callout"><b>Render ditahan cek layar penuh (${d.gate.bad.length} adegan)</b><p class="hint" style="margin:6px 0 10px">${d.gate.bad.map((b) => esc(b.id)).join(", ")}. Kalau adegan itu memang sengaja gelap (asap tebal, POV), kamu boleh melewati cek ini.</p>${forceBtn(d)}</div>`
      : "";
    const sudahSiap = !!d.output.mp4 && !d.produksiJalan;
    const sb = sbOf(d);
    const sbMenunggu = !!(sb?.ada && !sb.disetujui);
    // 5 tahap berurutan seragam di semua 5 studio (keputusan pemilik 2026-12-21):
    // Preview still dihapus; HANYA 1 tahap pertama yang belum selesai yang tampil biru ⏳, tahap sesudahnya menunggu (abu-abu ·)!
    const sub = [
      d.sumberSuara
        ? ["Transkripsi & nama proyek", !!d.captions && !d.slug.startsWith("suara-"), "Suara ditranskripsi Whisper, judul & folder proyek dibuat otomatis (bebas rename)"]
        : ["Transkripsi per kata", !!d.captions, "Whisper mencocokkan tiap kata dengan suaramu (untuk subtitle & timing adegan)"],
      ["Adegan 3D & musik/SFX", !!(d.storyboard && d.storyboard.scenes?.length), "Claude merancang dan membangun adegan 3D realistis per kalimat (+ rapikan typo Whisper)"],
      ["Storyboard Visual & persetujuan", !!sb?.disetujui, sb?.disetujui ? "Storyboard 3 gambar/adegan sudah disetujui" : sb?.ada ? "Storyboard siap ditinjau — tekan Setujui storyboard & render" : "3 gambar per adegan (awal · tengah · akhir) + cek kedip otomatis sebelum render penuh"],
      ["Render kandidat MP4", sudahSiap || !!d.kandidat, "Berjalan otomatis sesudah storyboard disetujui; masuk staging (build/render-kandidat.mp4)"],
      ["QA otomatis & publish", sudahSiap, "Penjaga frame + pemeriksa kedip + Self-Healing; baru diterbitkan ke Langkah 4 setelah bersih & tuntas"],
    ];
    const busy = claudeRunning(d) || d.produksiJalan;
    const aktifIdx = sub.findIndex(([, ok]) => !ok);
    const animCard = `
    <div class="card">
      <div class="card-head"><h2>Animasi &amp; render</h2>
        <div class="inline">${sudahSiap ? nextBtn(d, "review", "Tonton hasilnya") : d.sumberSuara && (running() || !d.captions || d.claude?.pending) ? "" : claudeBtn("video", d.sumberSuara ? "🎬 Mulai animasi & storyboard" : "🎬 Buat animasi & storyboard", "primary", d.voice.exists ? "" : "disabled")}</div></div>
      <ol class="substeps">${sub
        .map(([t, ok, desc], i) => {
          const aktif = !ok && busy && i === aktifIdx;
          return `<li class="${ok ? "ok" : aktif ? "run" : ""}"><span class="ic">${ok ? "✔" : aktif ? "⏳" : "·"}</span><div><b>${t}${aktif ? ' <span class="chip" style="margin-left:6px;font-size:11px">Sedang berjalan…</span>' : ""}</b><small>${desc}</small></div></li>`;
        })
        .join("")}</ol>
      ${sudahSiap ? `<p class="hint">Ingin membangun ulang dari awal? ${claudeBtn("video", "Bangun ulang", "sm ghost")} · Untuk perubahan kecil, pakai kotak pesan di Langkah 4.</p>` : ""}
    </div>`;
    const storyboardCard = sbCard(d);
    const apOn = S.meta?.ai?.autoPilot !== false;
    const autoPilotBar = `
    <div class="autopilot-bar">
      <div class="ap-info">
        <b>⚡ Auto-Pilot Langkah 3 ${apOn ? '<span class="chip ok">Aktif</span>' : '<span class="chip">Tinjau manual</span>'}</b>
        <small>${apOn ? "Bila Storyboard 100% bersih (0 masalah, 0 kedip), langsung lanjut render + Self-Healing QA otomatis sampai MP4 terbit di Langkah 4." : "Berhenti di Storyboard menunggu kamu meninjau & menekan Setujui storyboard & render secara manual."}</small>
      </div>
      <label class="ap-toggle"><input type="checkbox" data-autopilot-toggle ${apOn ? "checked" : ""} /><span>${apOn ? "Otomatis sampai jadi" : "Tinjau dulu"}</span></label>
    </div>`;
    return `
    <div class="step-flow">
    ${gateBox}
    ${kandidatBox(d)}
    ${
      d.sumberSuara
        ? guide(
            apOn
              ? "Mode Auto-Pilot aktif: Claude menentukan judul & kategori dari suaramu, membangun adegan 3D, mengecek Storyboard (0 masalah & 0 kedip), lalu otomatis merender kandidat MP4 + Self-Healing QA sampai video terbit di Langkah 4. Narasimu tidak diubah."
              : "Fase 1: Claude menentukan judul & kategori dari isi suaramu, membangun adegan 3D, musik & SFX, cek preview, lalu menyusun Storyboard (3 gambar/adegan) dan berhenti untuk kamu tinjau. Fase 2: setelah kamu menyetujui storyboard, mesin merender kandidat MP4, menjalankan QA otomatis, dan menerbitkan video ke Langkah 4. Narasimu tidak diubah.",
            apOn
              ? [
                  "<b>Tidak perlu menekan tombol apa pun</b> — seluruh proses berjalan otomatis sampai video jadi.",
                  "Bila ada kendala teknis (jaringan, frame WebGL, atau kedip), mesin Self-Healing menyelesaikannya otomatis.",
                  "Begitu video terbit, halaman otomatis berpindah ke <b>Langkah 4</b> untuk kamu tonton.",
                ]
              : [
                  "<b>Tidak perlu menekan tombol mulai</b> — fase 1 berjalan otomatis begitu transkripsi selesai.",
                  "Begitu <b>Storyboard</b> muncul di bawah, tinjau 3 gambar per adegan. Bila ada yang kurang pas, tulis revisinya.",
                  "Jika sudah cocok, tekan <b>✅ Setujui storyboard &amp; render</b>. Setelah QA lolos dan video terbit, buka <b>Langkah 4</b>.",
                ],
          )
        : guide(
            apOn
              ? "Mode Auto-Pilot aktif: setelah kamu menekan Buat animasi & render, Claude mengerjakan transkripsi, adegan 3D, cek Storyboard (0 masalah & 0 kedip), lalu studio otomatis merender kandidat MP4 + Self-Healing QA sampai video terbit di Langkah 4."
              : "Fase 1: Claude mengerjakan transkripsi, adegan 3D, musik & SFX, cek preview, lalu menyusun Storyboard (3 gambar/adegan) dan berhenti untuk kamu tinjau. Fase 2: setelah kamu menyetujui storyboard, mesin merender kandidat MP4, menjalankan QA otomatis, dan menerbitkan video ke Langkah 4.",
            apOn
              ? [
                  d.voice.exists ? "Tekan <b>Buat animasi &amp; storyboard</b> satu kali saja." : "Unggah suara dulu di <b>Langkah 2</b>.",
                  "Boleh ditinggal — bila Storyboard bersih, mesin langsung lanjut render penuh + Self-Healing QA otomatis.",
                  "Begitu video terbit, buka <b>Langkah 4</b> untuk menonton hasilnya.",
                ]
              : [
                  d.voice.exists ? "Tekan <b>Buat animasi &amp; storyboard</b>." : "Unggah suara dulu di <b>Langkah 2</b>.",
                  "Tunggu sampai <b>Storyboard</b> siap (3 gambar per adegan: awal · tengah · akhir), lalu tinjau hasilnya.",
                  "Tekan <b>✅ Setujui storyboard &amp; render</b>. Setelah QA lolos dan video terbit, buka <b>Langkah 4</b> untuk menonton.",
                ],
          )
    }
    ${autoPilotBar}
    ${d.progres && busy ? kartuProgres(d) : working(d, "Halaman diperbarui otomatis; boleh ditinggal sambil memantau di panel Aktivitas.")}
    ${sbMenunggu ? `${storyboardCard}${animCard}` : `${animCard}${storyboardCard}`}
    ${estCard(d)}
    <details class="card tech"><summary>Daftar adegan, timeline &amp; transkripsi per kata</summary>
      ${TECH.scene(d)}${TECH.captions(d)}
    </details>
    <details class="card tech tech-manual"><summary>🔧 Alat manual &amp; cadangan (Paralel, versi cek ½ ukuran, render ulang — jarang perlu)</summary>
      ${TECH.render(d)}
    </details>
    </div>`;
  },

  // ---------------- 4. tinjau & revisi
  review: (d) => {
    const vNow = d.output.mp4?.versi ?? 1;
    const statusBanner = d.produksiJalan
      ? d.progres
        ? kartuProgres(d, `Produksi Langkah 3 masih berjalan · ${d.progres.label}`)
        : working(d, "Produksi & QA di Langkah 3 belum selesai. Video baru siap ditinjau setelah QA selesai dan diterbitkan.")
      : d.revisiJalan
        ? d.progres
          ? kartuProgres(d, `Menyiapkan revisi v${vNow + 1} · ${d.progres.label}`)
          : working(d, `Claude sedang menyiapkan revisi v${vNow + 1}. Video di bawah masih versi sebelumnya (v${vNow}).`)
        : working(d, "Claude sedang bekerja.");
    const sbRev = sbOf(d);
    const sbRevisiMenunggu = !!(sbRev?.ada && !sbRev.disetujui && !d.produksiJalan && !d.revisiJalan);
    return `
    <div class="step-flow">
    ${guide("Tonton videonya. Bila ada yang kurang pas, tulis revisinya; Claude mengubah adegan, musik, atau subtitle, menyusun storyboard terbaru untuk kamu setujui, lalu merender versi baru lewat QA staging.", [
      "Putar video di bawah sampai habis.",
      "Ada revisi? Tulis di <b>Pesan ke Claude</b> (sebut detik atau kalimatnya), lalu <b>Kirim</b>.",
      "Sudah suka? Lanjut ke <b>Langkah 5 · Final</b>.",
    ])}
    ${statusBanner}
    ${sbRevisiMenunggu ? sbCard(d) : ""}
    ${kandidatBox(d)}
    ${TECH.output(d)}
    ${claudeBox(d, "mis. Di detik 0:20 adegannya kurang mirip aslinya; dekatkan kamera dan perlambat geraknya.", ["Kamera di awal lebih dinamis", "Musik lebih pelan", "Adegan ke-3 kurang mirip aslinya", "Perjelas objek utama di detik 0:15"])}
    </div>`;
  },

  // ---------------- 5. final
  final: (d) => {
    const sibuk = d.produksiJalan || d.revisiJalan;
    const selesai = Boolean(d.paket && d.output.mp4 && !sibuk && !runningHere(d));
    return `
    ${
      selesai
        ? `<div class="callout ok" style="margin-bottom:16px"><b>✔ Proyek selesai — video &amp; paket unggah siap dipakai!</b><br />Video MP4, subtitle SRT, sampul (<code>cover.jpg</code>), dan teks 4 platform sudah tersimpan permanen di folder <code>${esc(d.paths.out ?? "output")}</code>. Salin teks di bawah untuk mengunggah, atau bersihkan folder kerja di bagian paling bawah bila sudah tidak diperlukan (opsional).</div>`
        : guide("Claude menyiapkan paket unggah untuk 4 platform (sampul + judul/caption/hashtag), lalu video disimpan permanen dan file kerja bisa dibersihkan.", [
            "Tekan <b>📦 Buat paket unggah</b> dan tunggu ±2–4 menit.",
            "Unggah ke YouTube Shorts, TikTok, Reels Instagram & Facebook: salin teks per platform dan pakai <b>cover.jpg</b> sebagai sampul.",
            "Bila sudah tidak butuh folder kerjanya, ketik nama proyek dan tekan <b>Bersihkan & simpan final</b> (opsional).",
          ])
    }
    ${sibuk ? `<div class="callout" style="margin-bottom:16px"><b>⏳ Produksi / revisi masih berjalan.</b> Tunggu sampai versi terbaru lolos QA dan diterbitkan dulu sebelum membuat paket unggah atau membersihkan proyek.</div>` : ""}
    ${working(d, "Claude sedang menulis caption & membuat sampul.")}
    ${paketCard(d)}
    <div class="card">
      <h2>Pembersihan folder kerja <span class="chip">opsional</span></h2>
      ${
        d.output.mp4 && !sibuk
          ? `<p>Yang <b>disimpan</b> (satu folder <code>${esc(d.paths.out ?? "")}</code>): <code>${esc(d.slug)}.mp4</code>, <code>${esc(d.slug)}.srt</code>, dan paket unggah (sampul + teks).
             Yang <b>dihapus</b>: <code>projects/${esc(d.slug)}/</code> (naskah, suara, storyboard, still), salinan di <code>engine/public</code>, bundle & cache render.
             Kode adegan 3D yang dibuat Claude tetap ada di engine dan bisa dipakai ulang.</p>
             <div class="callout" style="margin:12px 0"><b>Tidak bisa dibatalkan.</b> Ketik <code>${esc(d.slug)}</code> untuk konfirmasi.</div>
             <div class="inline"><input id="clean-confirm" placeholder="${esc(d.slug)}" autocomplete="off" />${runBtn("clean", "Bersihkan & simpan final", "danger")}</div>`
          : `<div class="empty">${sibuk ? "Tunggu proses render/revisi selesai diterbitkan dulu." : "Selesaikan & terbitkan video dulu (langkah 3)."}</div>`
      }
    </div>`;
  },
};

// paket unggah: sampul + teks siap salin per platform
const PLATFORMS = [
  ["youtube", "YouTube Shorts"],
  ["tiktok", "TikTok"],
  ["instagram", "Reels Instagram"],
  ["facebook", "Reels Facebook"],
];
const paketCard = (d) => {
  const pk = d.paket;
  const terkunci = !d.output.mp4 || d.produksiJalan || d.revisiJalan;
  return `
    <div class="card">
      <div class="card-head"><h2>📦 Paket unggah</h2>${claudeBtn("paket", pk ? "Buat ulang paket" : "📦 Buat paket unggah", pk ? "" : "primary", terkunci ? "disabled" : "")}</div>
      ${
        pk
          ? `<div class="paket"><div><img src="${pk.cover}" alt="sampul" class="cover" /><a class="btn sm" href="${pk.cover}&dl" style="margin-top:8px">⬇ cover.jpg</a></div>
             <div class="ptexts">${PLATFORMS.map(([k, label]) => `<div class="ptext"><div class="inline" style="justify-content:space-between"><b>${label}</b><button class="btn sm" data-copy="${k}">⧉ Salin</button></div><pre>${esc(pk.texts[k])}</pre></div>`).join("")}</div></div>
             <p class="hint">Tersimpan permanen di <code>${esc(pk.dir)}</code> (tidak ikut dihapus saat pembersihan).</p>`
          : `<p class="hint" style="margin:0">Belum ada. Sampul dibuat dari frame terbaik video; judul utama diletakkan di tengah agar tetap rapi saat dipotong persegi di grid profil.</p>`
      }
    </div>`;
};

// panel teknis (dipakai di langkah 3 & 4)
const TECH = {
  captions: (d) => `
    <div class="card">
      <div class="card-head"><h2>Transkripsi per kata</h2>
        <div class="inline"><label class="check"><input type="checkbox" id="realign" ${d.captions ? "" : "disabled"} /> hanya selaraskan ulang</label>
        ${runBtn("transcribe", d.captions ? "Transkripsi ulang" : "Mulai transkripsi", "", d.voice.exists ? "" : "disabled")}</div></div>
      ${
        d.captions
          ? `<div class="chips" style="margin-bottom:10px"><span class="chip ok">${d.captions.words} kata</span><span class="chip">${fmtSec(d.captions.seconds)}</span></div>
             <audio controls id="cap-audio" src="${d.voice.url}"></audio>
             <p class="hint">Putar audio: kata yang sedang diucapkan disorot. Klik kata untuk melompat.</p>
             <div class="words" id="words">${d.captions.list.map(([w, ms], i) => `<span data-i="${i}" data-ms="${ms}">${esc(w)}</span>`).join(" ")}</div>`
          : `<p class="hint">Belum ada. Claude menjalankannya otomatis di langkah ini.</p>`
      }
    </div>`,
  scene: (d) => {
    const sb = d.storyboard;
    if (!sb) return `<div class="card"><h2>Daftar Adegan &amp; Timeline</h2><p class="hint">Belum ada. Disusun Claude dari timing suara.</p></div>`;
    const total = sb.totalSec || sb.scenes.reduce((a, s) => Math.max(a, s.end), 0) || 1;
    return `
    <div class="card">
      <div class="card-head"><h2>Daftar Adegan &amp; Timeline · ${sb.scenes.length} adegan</h2>${runBtn("validate", "Validasi", "")}</div>
      <p class="hint" style="margin:0 0 10px">Pecahan adegan dari timing suara (<code>scene.json</code>). Untuk melihat pratinjau gambar 3-frame tiap adegan, buka kartu <b>Storyboard</b> di bagian atas.</p>
      ${sb.error?.length ? `<div class="callout" style="margin-bottom:10px"><b>Perlu dicek</b><ul style="margin:6px 0 0;padding-left:18px">${sb.error.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></div>` : ""}
      <div class="timeline">${sb.scenes.map((s, i) => `<div class="tl-motion" style="width:${((s.end - s.start) / total) * 100}%" title="${esc(s.id)}" data-jump="${i}">${i + 1}</div>`).join("")}</div>
      <div class="scenes">${sb.scenes
        .map(
          (s, i) => `<div class="scene" id="sc-${i}"><div class="no">${i + 1}</div><div>
          <div class="inline" style="justify-content:space-between"><b>${esc(s.id)}${s.cinematic ? ` <span class="chip" style="margin-left:6px;font-size:11px">${esc(s.cinematic)}</span>` : ""}</b><span class="time">${fmtSec(s.start)}–${fmtSec(s.end)} · ${(s.end - s.start).toFixed(1)} dtk</span></div>
          <div class="say">${esc(s.say ?? s.cue ?? "")}</div></div></div>`,
        )
        .join("")}</div>
    </div>`;
  },
  stills: (d) => {
    const items = d.stills.items;
    const bad = items.filter((x) => x.ok === false).length;
    return `
    <div class="card">
      <div class="card-head"><h2>Preview still</h2>${runBtn("still", "Buat still per adegan", "", d.storyboard ? "" : "disabled")}</div>
      ${
        items.length
          ? `<div class="chips" style="margin-bottom:12px">${bad ? `<span class="chip bad">✖ ${bad} latar kosong</span>` : `<span class="chip ok">✔ semua layar penuh</span>`}<span class="chip">${items.length} still · ${fmtDate(d.stills.at)}</span></div>
             <div class="gallery">${items
               .map(
                 (x) => `<div class="shot${x.ok === false ? " bad" : ""}" data-img="${x.url}" data-cap="${esc(`${x.id ?? x.file} · frame ${x.frame}${x.problem ? ` · ${x.problem}` : ""}`)}">
                 <img src="${x.url}" loading="lazy" alt="" /><div class="cap"><b>${esc(x.id ?? x.file)}</b>${fmtSec((x.frame ?? 0) / 30)} · ${x.ok === false ? `<span style="color:var(--red)">latar kosong</span>` : x.ok ? `<span style="color:var(--green)">layar penuh</span>` : "—"}</div></div>`,
               )
               .join("")}</div>`
          : `<p class="hint">Belum ada still.</p>`
      }
    </div>`;
  },
  render: (d) => `
    <div class="card">
      <div class="card-head"><h2>Render manual</h2>
        <div class="inline"><label>Paralel<input id="render-conc" type="number" min="1" max="12" value="${S.meta?.mesin?.concurrency ?? 6}" style="width:70px" /></label>
        ${runBtn("render-cek", d.voice.exists ? "👀 Render versi cek (½ ukuran)" : "👀 Versi cek tanpa suara (½ ukuran)", d.perkiraan?.lama ? "" : "ghost")}
        ${runBtn("render", d.output.mp4 ? "Render ulang" : "Render video", "", d.voice.exists && d.storyboard ? "" : "disabled")}
        ${forceBtn(d)}</div></div>
      ${d.perkiraan?.lama ? `<div class="callout">💡 <b>Render penuh diperkirakan lama (±${fmtLama(d.perkiraan.render)}).</b> Buat <b>versi cek ½ ukuran</b> dulu (±${fmtLama(d.perkiraan.render * 0.4)}) untuk memastikan isi, gerak, dan suaranya benar. Kalau sudah benar, baru render penuh.</div>` : ""}
      ${d.perkiraan && (S.meta?.mesin?.concurrency ?? 6) > d.perkiraan.paralelAman ? `<div class="callout">💡 Memori komputer ini ${d.perkiraan.ramGb} GB. Angka <b>Paralel</b> ${S.meta?.mesin?.concurrency ?? 6} bisa membuat render macet atau gagal — ubah kotak Paralel menjadi <b>${d.perkiraan.paralelAman}</b>.</div>` : ""}
      ${d.cek ? `<div style="margin:8px 0"><p class="hint" style="margin:0 0 4px">👀 Versi cek terakhir${d.cek.lebihBaru ? "" : " (lebih lama dari video penuh)"} — bukan video final:</p><video src="${d.cek.url}" controls preload="metadata" style="max-width:240px;border-radius:8px;background:#000"></video></div>` : ""}
      ${d.perkiraan ? `<p class="hint" style="margin:0 0 6px">⏱ Perkiraan di PC ini: render ±${fmtLama(d.perkiraan.render)} · still ±${fmtLama(d.perkiraan.still)}${d.perkiraan.storyboard ? ` · storyboard ±${fmtLama(d.perkiraan.storyboard)}` : ""} · AI naskah ±${fmtLama(d.perkiraan.ai.naskah)} · AI animasi ±${fmtLama(d.perkiraan.ai.animasi)} — <b>total ±${fmtLama(d.perkiraan.total)}</b> <span class="muted">(${d.perkiraan.dariRiwayat ? `rata-rata ${d.perkiraan.n} render studio ini` : "angka awal, makin tepat setelah beberapa video"})</span></p>` : ""}
      ${d.gate?.bad?.length ? `<div class="callout"><b>Render terakhir ditolak: latar kosong</b><ul style="margin:6px 0 0;padding-left:18px">${d.gate.bad.map((b) => `<li>${esc(b.id)} (frame ${b.frame}): ${esc(b.problem)}</li>`).join("")}</ul></div>` : `<p class="hint" style="margin:0">Biasanya tidak perlu: Claude merender sendiri. Pakai ini bila hanya ingin render ulang tanpa perubahan.</p>`}
    </div>`,
  output: (d) => {
    const o = d.output;
    const terkunci = d.produksiJalan || d.revisiJalan;
    const v = o.mp4?.versi ?? 1;
    const r = d.rilis;
    const qaBadge = r
      ? r.status === "lolos"
        ? `<span class="chip ok">✔ QA Lolos · 0 kedip${r.layarPenuh ? ` · ${esc(r.layarPenuh)} layar penuh` : ""}</span>`
        : `<span class="chip warn" title="${esc(r.catatan ?? "")}">⚠ Lolos dengan catatan (${r.kedip} tanda kedip)</span>`
      : "";
    const verBadge = o.mp4
      ? terkunci
        ? `<span class="chip warn">v${v} · Versi sebelumnya</span>`
        : `<span class="chip ok">v${v} · Terbaru</span>`
      : "";
    return `
    <div class="card">
      <div class="card-head">
        <div class="inline" style="flex-wrap:wrap;gap:8px"><h2>Hasil video</h2>${verBadge}${!terkunci ? qaBadge : ""}</div>
        ${o.mp4 ? `<button class="btn primary" data-review-ok ${terkunci ? 'disabled title="Tunggu versi terbaru selesai diterbitkan"' : ""}>Sudah final →</button>` : ""}
      </div>
      ${
        o.mp4 && terkunci
          ? `<div class="callout" style="margin-bottom:14px"><b>⏳ ${d.revisiJalan ? `Menyiapkan revisi v${v + 1}` : `Membangun ulang v${v + 1}`}</b> — video di bawah masih <b>v${v} (versi sebelumnya)</b>. Tombol unduh dan Final dikunci sementara sampai versi baru lolos QA dan diterbitkan.</div>`
          : ""
      }
      ${
        o.mp4 && !terkunci && r?.status === "catatan" && r.catatan
          ? `<div class="qa-note"><b>Catatan QA (v${v}):</b> ${esc(r.catatan)}</div>`
          : ""
      }
      ${
        o.mp4
          ? `<div class="player${terkunci ? " player-old" : ""}"><video controls preload="metadata" src="${o.mp4.url}"></video>
             <div><dl class="kv"><dt>Versi</dt><dd>v${v}${terkunci ? " (versi sebelumnya — revisi sedang berjalan)" : r ? ` · percobaan #${r.percobaan}` : ""}</dd><dt>File</dt><dd class="mono">${esc(d.paths.mp4)}</dd><dt>Durasi</dt><dd>${fmtSec(o.mp4.seconds)}</dd><dt>Ukuran</dt><dd>${fmtSize(o.mp4.size)}</dd><dt>Diterbitkan</dt><dd>${fmtDate(r?.at ?? o.mp4.mtime)}</dd><dt>Format</dt><dd>1080×1920 · 30 fps · H.264 CRF 18</dd></dl>
             <div class="inline" style="margin-top:14px">${
               terkunci
                 ? `<button class="btn" disabled title="Dikunci selama versi baru sedang dirender">⬇ MP4</button>${o.srt ? `<button class="btn" disabled title="Dikunci selama versi baru sedang dirender">⬇ SRT</button>` : ""}`
                 : `<a class="btn" href="${o.mp4.url}&dl">⬇ MP4</a>${o.srt ? `<a class="btn" href="${o.srt.url}">⬇ SRT</a>` : ""}`
             }</div></div></div>`
          : `<div class="empty">${d.produksiJalan ? "Produksi & QA masih berjalan di ruang staging. Video baru akan tampil di sini setelah 100% beres dan diterbitkan." : d.kandidat ? "Kandidat render ditahan QA di Langkah 3 (belum diterbitkan). Periksa di Langkah 3 dulu." : "Belum ada video yang diterbitkan. Kerjakan langkah 3 dulu."}</div>`
      }
    </div>`;
  },
};

// interaksi setelah panel digambar
const afterPanel = (step, d) => {
  const ta = $("#script-md");
  if (ta) {
    ta.addEventListener("input", () => (S.dirty = true));
    $("#save-script").onclick = async () => {
      try {
        const r = await api(`/api/projects/${d.slug}/script`, { method: "PUT", body: JSON.stringify({ md: ta.value }) });
        S.dirty = false;
        toast(`Naskah disimpan · ${r.words} kata`);
        // teks ElevenLabs ikut diperbarui
        if (d.script.narasi && !running()) await api(`/api/projects/${d.slug}/run/naskah`, { method: "POST", body: "{}" });
        await refresh();
      } catch (e) {
        toast(e.message, true);
      }
    };
  }
  const cp = $("#copy-narasi");
  if (cp) cp.onclick = async () => (await navigator.clipboard.writeText(d.script.narasi), toast("Teks narasi disalin · tempel di ElevenLabs"));
  const drop = $("#drop");
  if (drop) {
    const input = $("#voice-file");
    drop.onclick = () => input.click();
    $("#pick-voice").onclick = (e) => (e.stopPropagation(), input.click());
    input.onchange = () => input.files[0] && upload(input.files[0]);
    drop.ondragover = (e) => (e.preventDefault(), drop.classList.add("over"));
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => {
      e.preventDefault();
      drop.classList.remove("over");
      const f = e.dataTransfer.files[0];
      if (f) upload(f);
    };
  }
  const audio = $("#cap-audio");
  if (audio && d.captions) {
    const spans = [...document.querySelectorAll("#words span")];
    const ms = spans.map((s) => Number(s.dataset.ms));
    let last = -1;
    audio.ontimeupdate = () => {
      const t = audio.currentTime * 1000;
      let i = ms.findIndex((m, k) => t >= m && (k === ms.length - 1 || t < ms[k + 1]));
      if (i === last) return;
      spans.forEach((s, k) => (s.className = k < i ? "past" : k === i ? "now" : ""));
      last = i;
      if (i >= 0) spans[i].scrollIntoView({ block: "nearest" });
    };
    $("#words").onclick = (e) => {
      const s = e.target.closest("span");
      if (!s) return;
      audio.currentTime = Number(s.dataset.ms) / 1000;
      audio.play();
    };
  }
  document.querySelectorAll("[data-jump]").forEach((el) => {
    el.onclick = () => {
      const sc = $(`#sc-${el.dataset.jump}`);
      document.querySelectorAll(".scene.hl").forEach((x) => x.classList.remove("hl"));
      sc.classList.add("hl");
      sc.scrollIntoView({ behavior: "smooth", block: "center" });
    };
  });
  document.querySelectorAll("[data-copy]").forEach((el) => {
    el.onclick = async () => (await navigator.clipboard.writeText(d.paket.texts[el.dataset.copy]), toast("Teks disalin"));
  });
  document.querySelectorAll("[data-example]").forEach((el) => {
    el.onclick = () => {
      const m = $("#claude-msg");
      m.value = m.value ? `${m.value}\n${el.dataset.example}` : el.dataset.example;
      m.focus();
    };
  });
};

const upload = async (file) => {
  const d = S.detail;
  if (d.voice.exists && !confirm("voice.mp3 sudah ada. Ganti dengan file ini?")) return;
  toast(`Mengunggah ${file.name}…`);
  try {
    const r = await api(`/api/projects/${d.slug}/voice?name=${encodeURIComponent(file.name)}`, { method: "POST", body: file });
    toast(`Suara tersimpan · ${r.seconds ? r.seconds.toFixed(1) : "?"} dtk`);
    await refresh();
  } catch (e) {
    toast(e.message, true);
  }
};

// ================================================================ konsol aktivitas
const consoleHtml = () => `
  <aside class="console">
    <div class="console-head"><h3>Aktivitas</h3><span class="live" id="live"><i></i><span>menunggu</span></span></div>
    <div class="jobbar" id="jobbar" hidden></div>
    <pre class="log" id="log"></pre>
  </aside>`;

const classify = (line) => {
  const t = line.trimStart();
  if (t.startsWith("▶")) return "head";
  if (t.startsWith("🤖")) return "ai";
  if (t.startsWith("↳")) return "dim";
  if (t.startsWith("■")) return t.includes("gagal") ? "bad" : "dim";
  if (t.startsWith("✔")) return "ok";
  if (t.startsWith("✖")) return "bad";
  if (t.startsWith("⚠") || t.startsWith("!")) return "warn";
  if (/^(render|bundle|still frame) /.test(t)) return "dim";
  return "";
};
const paintLog = () => {
  const el = $("#log");
  if (!el) return;
  const stick = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  // baris progres beruntun (render 5%…10%…) diringkas menjadi yang terakhir
  const lines = S.logText.split("\n");
  const out = [];
  for (const l of lines) {
    const prog = /^\s*(render|bundle) \d+%/.test(l);
    if (prog && out.length && /^\s*(render|bundle) \d+%/.test(out[out.length - 1])) out[out.length - 1] = l;
    else out.push(l);
  }
  el.innerHTML = out
    .slice(-500)
    .map((l) => {
      const c = classify(l);
      return c ? `<span class="${c}">${esc(l)}</span>` : esc(l);
    })
    .join("\n");
  if (stick) el.scrollTop = el.scrollHeight;
};

const progressFrom = (text) => {
  const tail = text.split("\n").slice(-60).reverse();
  for (const l of tail) {
    if (/^▶/.test(l)) break;
    let m = /render (\d+)% \(frame (\d+)\/(\d+)/.exec(l);
    if (m) return { label: `Render kandidat frame ${m[2]}/${m[3]}`, pct: Number(m[1]) };
    m = /bundle (\d+)%/.exec(l);
    if (m) return { label: "Menyiapkan bundle", pct: Number(m[1]) };
    if (/KANDIDAT DITAHAN QA/.test(l)) return { label: "QA menahan kandidat · menyiapkan perbaikan", pct: null };
    if (/pemeriksa kedip/.test(l)) return { label: "QA akhir · pemeriksa kedip", pct: null };
    if (/penjaga frame/.test(l)) return { label: "QA akhir · penjaga frame", pct: null };
    if (/cek layar penuh/.test(l)) return { label: "Cek layar penuh per adegan", pct: null };
    if (/storyboard \d+ gambar|Menyusun storyboard/.test(l)) return { label: "Menyusun storyboard", pct: null };
    if (/still frame/.test(l)) return { label: "Merender gambar preview", pct: null };
    if (/whisper|model|transkrip/i.test(l)) return { label: "Transkripsi Whisper", pct: null };
    m = /^\s*↳ (.+)$/.exec(l);
    if (m) return { label: `${S.job?.engine ?? "Claude"} ${m[1]}`, pct: null };
    if (/^🤖/.test(l)) return { label: `${S.job?.engine ?? "Claude"} sedang berpikir…`, pct: null };
  }
  return null;
};

const paintJob = () => {
  const j = S.job;
  const live = $("#live");
  const bar = $("#jobbar");
  if (!live) return;
  const mine = j && S.detail && j.slug === S.detail.slug;
  // proses dari terminal: ada "▶ perintah" tanpa penutup "■", dan log masih bergerak dalam 5 menit terakhir
  const lines = S.logText.trimEnd().split("\n");
  const open = lines.findLastIndex((l) => l.startsWith("▶")) > lines.findLastIndex((l) => l.startsWith("■"));
  const cliBusy = open && Date.now() - S.lastLogAt < 5 * 60 * 1000;
  const busy = (mine && j.running) || cliBusy;
  live.className = `live${busy ? " on" : ""}`;
  live.querySelector("span").textContent = mine && j.running ? `${jobLabel(j)} · ${fmtSec((Date.now() - j.startedAt) / 1000)}` : busy ? "proses dari terminal" : "siaga";
  const pr = busy ? progressFrom(S.logText) : null;
  if (busy) {
    bar.hidden = false;
    bar.innerHTML = `<div class="inline" style="justify-content:space-between"><span>${esc(pr?.label ?? "Berjalan…")}${pr?.pct != null ? ` · ${pr.pct}%` : ""}</span>
      ${mine && j.running ? `<button class="btn sm ghost" style="color:#ff8b97;border-color:#47304a" id="stop">■ Hentikan</button>` : ""}</div>
      <div class="meter"><i style="width:${pr?.pct ?? 100}%;${pr?.pct == null ? "opacity:.35" : ""}"></i></div>`;
    const st = $("#stop");
    if (st) st.onclick = async () => confirm("Hentikan proses ini?") && (await api("/api/job/stop", { method: "POST" }), toast("Proses dihentikan"));
  } else if (mine && j.endedAt) {
    bar.hidden = false;
    bar.innerHTML = j.code === 0 ? `<span style="color:#7fd8a6">✔ ${esc(jobLabel(j))} · selesai</span>` : `<span style="color:#ff8b97">✖ ${esc(jobLabel(j))} · gagal (kode ${j.code}). Lihat log di bawah.</span>`;
  } else bar.hidden = true;
};

// ================================================================ jalankan perintah
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-run]");
  if (b) {
    const cmd = b.dataset.run;
    const d = S.detail;
    const body = {};
    if (cmd === "transcribe") body.realign = $("#realign")?.checked ?? false;
    if (cmd === "render" || cmd === "render-cek") Object.assign(body, { concurrency: Number($("#render-conc")?.value) || 6 });
    if (cmd === "clean") {
      body.confirm = $("#clean-confirm")?.value.trim();
      if (body.confirm !== d.slug) return toast("Ketik slug proyek dengan tepat untuk konfirmasi", true);
    }
    try {
      const r = await api(`/api/projects/${d.slug}/run/${cmd}`, { method: "POST", body: JSON.stringify(body) });
      toast(r.antre ? `🕒 ${cmd} masuk antrean #${r.posisi} · dimulai otomatis setelah tugas aktif selesai` : `Menjalankan ${cmd}…`);
      await loadList().catch(() => {});
      await refresh();
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  const tb = e.target.closest("[data-terbitkan]");
  if (tb && S.detail) {
    const d = S.detail;
    const catatan = $("#kand-catatan")?.value?.trim() ?? "";
    if (!confirm("Terbitkan video kandidat ini ke Hasil video (Langkah 4)?")) return;
    try {
      const r = await api(`/api/projects/${d.slug}/run/terbitkan`, { method: "POST", body: JSON.stringify({ catatan }) });
      toast(r.antre ? `🕒 Penerbitan masuk antrean #${r.posisi}` : "Menerbitkan video kandidat…");
      await refresh();
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  const aj = e.target.closest("[data-antre-jeda]");
  if (aj) {
    const jeda = aj.dataset.antreJeda === "1";
    try {
      const r = await api("/api/antrean/jeda", { method: "POST", body: JSON.stringify({ jeda }) });
      S.antreanJeda = !!r.jeda;
      S.antrean = r.antrean ?? S.antrean;
      toast(jeda ? "⏸ Antrean dijeda (tugas aktif tetap selesai dulu)" : "▶ Antrean dilanjutkan");
      renderSide();
      paintHomeQueue();
      await loadList().catch(() => {});
      if (S.slug) await refresh();
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  const ah = e.target.closest("[data-antre-hapus]");
  if (ah) {
    try {
      const r = await api("/api/antrean/hapus", { method: "POST", body: JSON.stringify({ id: ah.dataset.antreHapus }) });
      S.antrean = r.antrean ?? [];
      toast("Dibatalkan dari antrean");
      renderSide();
      paintHomeQueue();
      await loadList().catch(() => {});
      if (S.slug) await refresh();
      else if (!location.hash.startsWith("#/baru") && !location.hash.startsWith("#/pustaka") && !location.hash.startsWith("#/galeri") && !location.hash.startsWith("#/setup")) renderHome();
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  const ag = e.target.closest("[data-antre-geser]");
  if (ag) {
    try {
      const r = await api("/api/antrean/geser", { method: "POST", body: JSON.stringify({ id: ag.dataset.antreGeser, arah: ag.dataset.arah }) });
      S.antrean = r.antrean ?? [];
      toast("Urutan antrean diperbarui");
      renderSide();
      paintHomeQueue();
      await loadList().catch(() => {});
      if (S.slug) await refresh();
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  if (e.target.closest("[data-antre-kosong]")) {
    if (!confirm("Batalkan semua tugas yang sedang menunggu di antrean? (Tugas yang sedang berjalan tidak dihentikan)")) return;
    try {
      await api("/api/antrean/kosongkan", { method: "POST", body: "{}" });
      S.antrean = [];
      toast("Antrean dikosongkan");
      renderSide();
      paintHomeQueue();
      await loadList().catch(() => {});
      if (S.slug) await refresh();
      else renderHome();
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  const cb = e.target.closest("[data-claude]");
  if (cb) {
    const task = cb.dataset.claude;
    const d = S.detail;
    const body = { task };
    if (task === "ask") {
      if (cb.dataset.kandFix) {
        body.message = "Periksa kandidat render yang ditahan QA (build/kedip.json dan build/render-kandidat.mp4), perbaiki penyebab kedipnya lalu buat ulang storyboard sampai bersih agar aku bisa menyetujui render ulang; bila setelah diperiksa visual ternyata efek gerak wajar tanpa perlu mengubah adegan, terbitkan dengan catatan.";
      } else if (cb.dataset.sbRev) {
        body.message = $("#sb-rev-msg")?.value.trim() ?? "";
        if (body.message.length < 3) return toast("Tulis revisi storyboardnya dulu", true);
      } else {
        body.message = $("#claude-msg")?.value.trim() ?? "";
        if (body.message.length < 3) return toast("Tulis pesannya dulu", true);
      }
    }
    if (task === "video" && d.output.mp4 && !confirm("Bangun ulang animasi dari awal? Untuk perubahan kecil lebih cepat lewat pesan revisi.")) return;
    try {
      const r = await api(`/api/projects/${d.slug}/claude`, { method: "POST", body: JSON.stringify(body) });
      const m = $("#claude-msg");
      if (m) m.value = "";
      const sm = $("#sb-rev-msg");
      if (sm) sm.value = "";
      toast(r.antre ? `🕒 Masuk antrean #${r.posisi} · ${aiName()} mulai otomatis setelah tugas aktif selesai` : `${aiName()} mulai bekerja · lihat panel Aktivitas`);
      await loadList().catch(() => {});
      await refresh(true);
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  const st = e.target.closest("[data-step]");
  if (st) {
    if (S.dirty && !confirm("Perubahan naskah belum disimpan. Tinggalkan?")) return;
    S.dirty = false;
    location.hash = `#/p/${S.detail.slug}/${st.dataset.step}`;
    return;
  }
  const uv = e.target.closest("[data-usevoice]");
  if (uv) {
    try {
      await api(`/api/projects/${S.detail.slug}/use-voice`, { method: "POST", body: JSON.stringify({ file: uv.dataset.usevoice }) });
      toast("Dipakai sebagai voice.mp3");
      await refresh();
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  const im = e.target.closest("[data-img]");
  if (im) {
    $("#dlg-img-src").src = im.dataset.img;
    $("#dlg-img-cap").textContent = im.dataset.cap;
    $("#dlg-img").showModal();
    return;
  }
  if (e.target.closest("[data-act=new]")) openNew();
});
$("#dlg-img").onclick = () => $("#dlg-img").close();
// langkah 4 → "Sudah final": tandai tinjauan selesai lalu buka langkah 5
document.addEventListener("click", async (e) => {
  if (!e.target.closest("[data-review-ok]")) return;
  const d = S.detail;
  try {
    await api(`/api/projects/${d.slug}/review-ok`, { method: "POST", body: "{}" });
    toast("✔ Langkah 4 selesai · lanjut ke Final");
    location.hash = `#/p/${d.slug}/final`;
    await refresh(true);
  } catch (err) {
    toast(err.message, true);
  }
});
document.addEventListener("click", (e) => {
  const sp = e.target.closest(".sp-card[data-studio]");
  if (!sp || sp.disabled) return;
  setStudio(sp.dataset.studio);
  toast(`Studio aktif: ${studioOf(sp.dataset.studio).nama}`);
  if (!S.slug && !location.hash.startsWith("#/baru")) renderHome();
});
document.addEventListener("click", (e) => {
  const st = e.target.closest("[data-style]");
  if (!st) return;
  try {
    localStorage.setItem("ainemo-style", st.dataset.style);
  } catch {
    /* abaikan */
  }
  toast(`Style untuk video baru: ${styleOf(st.dataset.style).name}`);
  renderSide();
});

// ================================================================ bersihkan proyek (tombol di setiap proyek)
document.addEventListener("click", (e) => {
  const c = e.target.closest("[data-clean]");
  if (!c) return;
  e.preventDefault();
  const dlg = $("#dlg-clean");
  dlg.dataset.slug = c.dataset.clean;
  $("#clean-title").textContent = c.dataset.title;
  $("#clean-slug").textContent = `projects/${c.dataset.clean}/`;
  $("#clean-err").textContent = "";
  dlg.showModal();
});
$("#clean-cancel").onclick = () => $("#dlg-clean").close();
$("#form-clean").addEventListener("submit", async (e) => {
  e.preventDefault();
  const slug = $("#dlg-clean").dataset.slug;
  try {
    await api(`/api/projects/${slug}/run/clean`, { method: "POST", body: JSON.stringify({ confirm: slug, discard: true }) });
    $("#dlg-clean").close();
    toast("🧹 Membersihkan proyek…");
    if (S.slug === slug) location.hash = "#/";
    // tunggu hasilnya lalu beri tahu dengan jelas (berhasil / alasan gagal)
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const st = await api("/api/job").catch(() => null);
      if (!st?.job || st.job.cmd !== "clean" || st.job.slug !== slug || st.job.running) continue;
      if (st.job.code === 0) toast("✔ Proyek dibersihkan");
      else toast(`✖ Gagal dibersihkan: ${(st.tail ?? []).filter((l) => l.trim()).slice(-1)[0] ?? "lihat panel Aktivitas"}`, true);
      break;
    }
    await loadList().catch(() => {});
    if (!S.slug && !location.hash.startsWith("#/baru")) renderHome();
  } catch (err) {
    $("#clean-err").textContent = err.message;
  }
});

// ================================================================ proyek baru: popup pilihan + panduan + filter + quick studio
const paintChoiceStudio = () => {
  const el = $("#choice-studio");
  if (el) el.innerHTML = studioBarHtml("choice");
};
const openNew = () => {
  paintChoiceStudio();
  $("#dlg-choice").showModal();
};
const openHelp = () => $("#dlg-help")?.showModal();
$("#btn-new").onclick = openNew;
$("#btn-setup").onclick = () => (location.hash = "#/setup");
$("#btn-pustaka").onclick = () => (location.hash = "#/pustaka");
$("#btn-help").onclick = openHelp;
$("#help-close").onclick = () => $("#dlg-help").close();
$("#help-done").onclick = () => $("#dlg-help").close();
$("#dlg-help").addEventListener("click", (e) => {
  if (e.target === $("#dlg-help")) $("#dlg-help").close();
});
$("#choice-close").onclick = () => $("#dlg-choice").close();
$("#dlg-choice").addEventListener("click", (e) => {
  if (e.target === $("#dlg-choice")) return $("#dlg-choice").close();
  const c = e.target.closest("[data-choice]");
  if (!c) return;
  $("#dlg-choice").close();
  location.hash = `#/baru/${c.dataset.choice}`;
});
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-open-help]")) {
    e.preventDefault();
    return openHelp();
  }
  const os = e.target.closest("[data-open-settings]");
  if (os) {
    e.preventDefault();
    return openSettings(os.dataset.openSettings || "ai");
  }
  const hf = e.target.closest("[data-home-filter]");
  if (hf) {
    e.preventDefault();
    S.homeFilter = hf.dataset.homeFilter;
    return renderHome();
  }
  const jf = e.target.closest("[data-jump-filter]");
  if (jf) {
    S.homeFilter = jf.dataset.jumpFilter;
    if (!S.slug && !location.hash.startsWith("#/baru") && location.hash !== "#/pustaka" && location.hash !== "#/galeri") renderHome();
    return;
  }
  const sq = e.target.closest("[data-studio-quick]");
  if (sq && !sq.disabled) {
    const id = sq.dataset.studioQuick;
    const bar = sq.closest("[data-studio-bar]")?.dataset.studioBar;
    setStudio(id);
    toast(`Studio aktif: ${studioOf(id).nama}`);
    if (bar === "choice") {
      paintChoiceStudio();
      if (!S.slug && !location.hash.startsWith("#/baru")) renderHome();
    } else if (bar === "naskah") {
      const f = $("#quick-new");
      const keep = f ? { title: fld(f, "title")?.value ?? "", duration: fld(f, "duration")?.value ?? "80", bahasa: fld(f, "bahasa")?.value ?? "formal", alur: fld(f, "alur")?.value ?? "beneran", format: fld(f, "format")?.value ?? "auto", notes: fld(f, "notes")?.value ?? "" } : null;
      renderNewNaskah(keep);
    } else if (bar === "suara") {
      const notes = $("#new-notes")?.value ?? "";
      renderNewSuara(notes);
    }
  }
});
const paintSettingsAI = () => {
  const el = $("#settings-ai");
  if (el) el.innerHTML = `${aiPicker()}<p class="hint">${esc(aiStatus())} · Satu video penuh ±20–60 menit kerja AI (memakai kuota paket akun AI-mu).</p>`;
};
document.addEventListener("change", async (e) => {
  const me = e.target.dataset?.modelEng;
  const ee = e.target.dataset?.effortEng;
  if (me || ee) {
    try {
      S.meta.ai = await api("/api/ai", { method: "POST", body: JSON.stringify(me ? { model: { engine: me, value: e.target.value } } : { effort: { engine: ee, value: e.target.value } }) });
      if (me === "agy" && S.meta.ai.efforts?.agy) S.meta.ai = await api("/api/ai", { method: "POST", body: JSON.stringify({ effort: { engine: "agy", value: "" } }) });
      toast(`${me ? "Model" : "Tingkat berpikir"} ${me === "agy" || ee === "agy" ? "Antigravity" : "Claude"}: ${e.target.selectedOptions[0].textContent}`);
    } catch (err) {
      toast(err.message, true);
    }
    paintSettingsAI();
    return renderSide();
  }
  if (e.target.id !== "ai-mode") return;
  try {
    S.meta.ai = await api("/api/ai", { method: "POST", body: JSON.stringify({ mode: e.target.value }) });
    toast(`Mesin AI: ${e.target.selectedOptions[0].textContent}`);
  } catch (err) {
    toast(err.message, true);
  }
  paintSettingsAI();
  renderSide();
});
document.addEventListener("click", async (e) => {
  if (!e.target.closest("[data-ai-clear]")) return;
  e.preventDefault();
  S.meta.ai = await api("/api/ai", { method: "POST", body: JSON.stringify({ clearQuota: true }) }).catch((err) => (toast(err.message, true), S.meta.ai));
  paintSettingsAI();
  renderSide();
});

// ================================================================ komputer ini (cek-mesin)
const GL_TXT = { angle: "GPU (DirectX/ANGLE)", vulkan: "GPU (Vulkan)", swangle: "CPU saja (tanpa GPU, lambat)" };
const mesinReport = (m) =>
  m
    ? [
        `Cek terakhir: ${new Date(m.testedAt).toLocaleString("id-ID")}`,
        `Mode render: ${GL_TXT[m.gl] ?? m.gl} · ${m.concurrency} render paralel`,
        ...(m.secPerFrame ? [`Perkiraan lama render: ${Object.entries(m.estimasiMenit).map(([d, v]) => `${d} dtk ≈ ${v} mnt`).join(" · ")}`] : []),
        ...m.items.map((i) => `${i.ok ? "✔" : "✖"} ${i.nama}: ${i.info}`),
      ].join("\n")
    : "";
let mesinPoll = null;
const paintMesin = async (tail) => {
  const el = $("#settings-mesin");
  if (!el) return;
  const m = S.meta?.mesin;
  const running = !!tail;
  const allOk = m ? m.items.every((i) => i.ok) : false;
  const gpuItem = m?.items?.find((i) => /GPU/i.test(i.nama));
  const est60 = m?.estimasiMenit?.[60] ?? m?.estimasiMenit?.["60"];
  const summaryHtml = running
    ? `<div class="mesin-summary warn"><span class="ms-ic">⏳</span><div><b>Sedang memeriksa komputer…</b><small>Tunggu ±3–10 menit hingga selesai.</small></div></div>`
    : m
      ? `<div class="mesin-summary ${allOk && m.gl !== "swangle" ? "" : "warn"}"><span class="ms-ic">${allOk && m.gl !== "swangle" ? "✅" : "⚠"}</span><div><b>${allOk && m.gl !== "swangle" ? "Komputer siap & cepat" : "Komputer siap dengan catatan"}</b><small>${gpuItem?.ok ? esc(gpuItem.info.split(",")[0]) : esc(GL_TXT[m.gl] ?? m.gl)}${est60 ? ` · estimasi render video 60 dtk ≈ ${esc(est60)} menit` : ""}</small></div></div>`
      : `<div class="mesin-summary warn"><span class="ms-ic">🖥</span><div><b>Komputer belum pernah dicek</b><small>Tekan tombol di bawah untuk menguji GPU dan kecepatan render sekali saja.</small></div></div>`;
  el.innerHTML = `
    ${summaryHtml}
    <div class="inline">
      <button type="button" class="btn" data-mesin-cek ${running ? "disabled" : ""}>${running ? "Sedang mengecek…" : m ? "Cek ulang komputer" : "Cek komputer sekarang"}</button>
      ${m && !running ? `<button type="button" class="btn ghost" data-mesin-copy>Salin laporan</button>` : ""}
    </div>
    <details class="mesin-tech"${running ? " open" : ""}>
      <summary>Lihat detail teknis &amp; diagnostik</summary>
      <pre class="mesin-log">${esc(running ? tail.join("\n") : m ? mesinReport(m) : "Belum ada laporan teknis.")}</pre>
    </details>`;
};
const pollMesin = () => {
  clearInterval(mesinPoll);
  mesinPoll = setInterval(async () => {
    const st = await api("/api/job").catch(() => null);
    const j = st?.job;
    if (j && j.cmd === "cek-mesin" && !j.endedAt) return paintMesin(st.tail.slice(-14));
    clearInterval(mesinPoll);
    S.meta.mesin = (await api("/api/mesin").catch(() => ({ mesin: S.meta.mesin }))).mesin;
    paintMesin();
    if (j?.cmd === "cek-mesin") toast(j.code === 0 ? "Cek komputer selesai" : "Cek komputer selesai dengan masalah · lihat laporan", j.code !== 0);
  }, 2000);
};
document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-mesin-cek]")) {
    try {
      await api("/api/mesin/cek", { method: "POST" });
      paintMesin(["Memulai cek komputer…"]);
      pollMesin();
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  if (e.target.closest("[data-mesin-copy]")) {
    await navigator.clipboard.writeText(`ainemo Studio · laporan komputer\n${mesinReport(S.meta?.mesin)}`).catch(() => {});
    toast("Laporan disalin · tempel saat menghubungi dukungan");
  }
});

// ================================================================ 🧹 kebersihan folder (aturan pemilik 2026-12-18)
let bersihDaftar = [];
const gambarBersih = (r) => {
  bersihDaftar = r.daftar ?? [];
  const chip = $("#bersih-chip");
  chip.className = `chip ${bersihDaftar.length ? "warn" : "ok"}`;
  chip.textContent = bersihDaftar.length ? `${bersihDaftar.length} item · ${r.total.toFixed(1)} MB` : "✔ bersih";
  $("#bersih-hapus").hidden = !bersihDaftar.length;
  $("#settings-bersih").innerHTML = bersihDaftar.length
    ? `<ul class="paket-list">${bersihDaftar
        .map((x) => `<li><code>${esc(x.path)}</code> <span class="chip">${x.mb.toFixed(1)} MB</span> <small class="muted">${esc(x.alasan)} · ${x.umurJam} jam</small></li>`)
        .join("")}</ul>`
    : `<p class="muted">Tidak ada sampah uji di folder studio.</p>`;
};
const paintBersih = async () => {
  if (!$("#sec-bersih")) return;
  $("#bersih-msg").textContent = "Memeriksa…";
  try {
    gambarBersih(await api("/api/bersih"));
    $("#bersih-msg").textContent = "";
  } catch (err) {
    $("#bersih-msg").textContent = err.message;
  }
};
$("#bersih-cek").onclick = paintBersih;
$("#bersih-hapus").onclick = async () => {
  if (!bersihDaftar.length) return;
  const total = bersihDaftar.reduce((a, x) => a + x.mb, 0);
  if (!confirm(`Hapus permanen ${bersihDaftar.length} item sampah uji (${total.toFixed(1)} MB)?\nFile yang dihapus tidak bisa dikembalikan.`)) return;
  $("#bersih-msg").textContent = "Membersihkan…";
  try {
    const r = await api("/api/bersih/hapus", { method: "POST", body: JSON.stringify({ paths: bersihDaftar.map((x) => x.path) }) });
    gambarBersih(r);
    $("#bersih-msg").textContent = "";
    toast(`🧹 ${r.dihapus} item dihapus · ${r.mb.toFixed(1)} MB dibebaskan`);
  } catch (err) {
    $("#bersih-msg").textContent = "";
    toast(err.message, true);
  }
};

// ================================================================ paket gaya (edisi jual, keputusan pemilik 2026-12-17)
const paintPaket = async () => {
  const sec = $("#sec-paket");
  if (!sec || S.meta?.edition !== "kit") return;
  const p = await api("/api/paket-gaya").catch(() => null);
  if (!p?.aktif) return (sec.hidden = true);
  sec.hidden = false;
  const n = p.paket.filter((x) => x.terpasang).length;
  const chip = $("#paket-chip");
  chip.className = `chip ${n ? "ok" : "warn"}`;
  chip.textContent = `${n}/${p.paket.length} terpasang`;
  $("#settings-paket").innerHTML = `<ul class="paket-list">${p.paket
    .map(
      (x) =>
        `<li><b>${esc(x.nama)}</b> <span class="chip ${x.terpasang ? "ok" : x.berlisensi ? "warn" : ""}">${x.terpasang ? `✔ terpasang${x.versi ? ` · versi ${esc(x.versi)}` : ""}` : x.berlisensi ? "belum dipasang" : "🔒 belum termasuk lisensimu"}</span> <small class="muted">ainemo-gaya-${esc(x.pendek)}-….zip</small></li>`,
    )
    .join("")}</ul>`;
};
document.addEventListener("change", async (e) => {
  if (e.target.id !== "paket-file") return;
  const f = e.target.files?.[0];
  e.target.value = "";
  if (!f) return;
  const msg = $("#paket-msg");
  msg.textContent = `Memasang ${f.name} (${fmtSize(f.size)})…`;
  try {
    const r = await api("/api/paket-gaya/pasang", { method: "POST", body: f });
    S.styles = r.styles ?? (await api("/api/styles").catch(() => S.styles));
    msg.textContent = "";
    toast(`Paket ${r.nama} terpasang${r.berlisensi ? "" : " · studio ini belum termasuk lisensimu"}`, !r.berlisensi);
    paintPaket();
    renderSide();
    if (location.hash === "" || location.hash === "#/") route();
  } catch (err) {
    msg.textContent = "";
    toast(err.message, true);
  }
});

// ================================================================ pembaruan aplikasi (edisi jual)
let updPoll = null;
const paintUpdate = async (tail) => {
  const sec = $("#sec-update");
  if (!sec || S.meta?.edition !== "kit") return;
  sec.hidden = false;
  const el = $("#settings-update");
  const u = (S.upd = await api("/api/pembaruan").catch((e) => ({ galat: e.message })));
  const chip = $("#upd-chip");
  const c = u.cek;
  chip.className = `chip ${c?.ada ? "warn" : "ok"}`;
  chip.textContent = u.versi ? `versi ${u.versi}` : "";
  $("#btn-upd").hidden = !(c?.ada && !u.off);
  const ubah = u.ubahan ?? [];
  el.innerHTML = tail
    ? `<pre class="mesin-log">${esc(tail.join("\n"))}</pre>`
    : `
    ${u.galat ? `<p class="err">${esc(u.galat)}</p>` : ""}
    ${!u.git ? `<p class="hint">Folder ini bukan folder git rilis, jadi pembaruan otomatis tidak tersedia. Minta ZIP versi terbaru ke penjual.</p>` : ""}
    ${c?.galat ? `<p class="err">${esc(c.galat)}</p>` : ""}
    ${c?.ada ? `<div class="callout"><b>Versi baru ${esc(c.versi)} tersedia</b>${c.catatan?.length ? `<ul style="margin:6px 0 0;padding-left:18px">${c.catatan.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div>` : c && !c.galat ? `<p class="hint">✔ Sudah versi terbaru · dicek ${new Date(c.at).toLocaleString("id-ID")}</p>` : ""}
    <div class="inline" style="margin-top:10px">
      <button type="button" class="btn" data-upd-cek ${u.git ? "" : "disabled"}>Cek pembaruan</button>
      ${c?.ada ? `<button type="button" class="btn primary" data-upd-pasang>Pasang versi ${esc(c.versi)}</button>` : ""}
      <label class="inline" style="gap:6px;margin-left:auto"><input type="checkbox" data-upd-off ${u.off ? "checked" : ""}/> Jangan tawari pembaruan</label>
    </div>
    <details style="margin-top:12px" ${ubah.length ? "" : "hidden"}>
      <summary><b>File aplikasi yang kamu ubah (${ubah.length})</b> — tidak akan disentuh pembaruan</summary>
      <ul class="upd-list">${ubah.map((x) => `<li><code>${esc(x.path)}</code> <span class="muted">${x.jenis}</span> <button type="button" class="btn ghost sm" data-upd-asli="${esc(x.path)}">Kembalikan ke asli</button></li>`).join("")}</ul>
      <button type="button" class="btn ghost" data-upd-asli-semua>Kembalikan SEMUA ke versi asli</button>
      <p class="hint">Sebelum dikembalikan, salinan file versimu disimpan di folder <code>cadangan-pembaruan</code>.</p>
    </details>
    ${u.tertunda?.length ? `<p class="hint">Versi baru dari penjual yang belum dipasang (karena file sudah kamu ubah): <code>pembaruan-tertunda/${u.tertunda.map(esc).join(", ")}</code></p>` : ""}`;
};
document.addEventListener("click", async (e) => {
  const t = e.target;
  if (t.closest("[data-upd-cek]")) {
    t.disabled = true;
    t.textContent = "Memeriksa…";
    await api("/api/pembaruan/cek", { method: "POST" }).catch((err) => toast(err.message, true));
    return paintUpdate();
  }
  if (t.closest("[data-upd-pasang]")) {
    if (!confirm("Pasang versi baru? File yang sudah kamu ubah sendiri tidak akan disentuh. Setelah selesai, studio perlu dibuka ulang.")) return;
    try {
      await api("/api/pembaruan/pasang", { method: "POST" });
      paintUpdate(["Memasang pembaruan…"]);
      clearInterval(updPoll);
      updPoll = setInterval(async () => {
        const st = await api("/api/job").catch(() => null);
        const j = st?.job;
        if (j && j.cmd === "pembaruan" && !j.endedAt) return paintUpdate(st.tail.slice(-16));
        clearInterval(updPoll);
        await paintUpdate();
        if (j?.cmd === "pembaruan") {
          $("#settings-update").insertAdjacentHTML("afterbegin", `<pre class="mesin-log">${esc((st?.tail ?? []).slice(-16).join("\n"))}</pre>`);
          toast(j.code === 0 ? "Pembaruan terpasang · matikan lalu buka lagi studio" : "Pembaruan gagal · aplikasi tetap di versi sebelumnya", j.code !== 0);
        }
      }, 2000);
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  const one = t.closest("[data-upd-asli]");
  if (one || t.closest("[data-upd-asli-semua]")) {
    const what = one ? one.dataset.updAsli : "SEMUA file yang kamu ubah";
    if (!confirm(`Kembalikan ${what} ke versi asli dari penjual?\nSalinan versimu disimpan dulu di folder cadangan-pembaruan.`)) return;
    const r = await api("/api/pembaruan/kembalikan", { method: "POST", body: JSON.stringify(one ? { paths: [one.dataset.updAsli] } : { semua: true }) }).catch((err) => ({ galat: err.message }));
    toast(r.galat ? r.galat : `${r.dipulihkan?.length ?? 0} file dikembalikan ke versi asli`, !!r.galat);
    return paintUpdate();
  }
});
document.addEventListener("change", async (e) => {
  if (!e.target.matches?.("[data-upd-off]")) return;
  await api("/api/pembaruan/tawaran", { method: "POST", body: JSON.stringify({ off: e.target.checked }) }).catch(() => {});
  toast(e.target.checked ? "Tawaran pembaruan dimatikan" : "Tawaran pembaruan dihidupkan");
  paintUpdate();
});
$("#btn-upd").onclick = () => openSettings("paket");
/** edisi jual: sekali sehari periksa diam-diam apakah ada versi baru (hanya memberi tahu, tidak memasang) */
const autoCekUpdate = async () => {
  const u = await api("/api/pembaruan").catch(() => null);
  if (!u?.kit || !u.git || u.off) return;
  let c = u.cek;
  if (!c || Date.now() - new Date(c.at).getTime() > 864e5) c = await api("/api/pembaruan/cek", { method: "POST" }).catch(() => null);
  if (c?.ada) {
    $("#btn-upd").hidden = false;
    $("#btn-upd").textContent = `⬆ Versi ${c.versi}`;
  }
};

// ================================================================ pengaturan (ber-tab, kompatibel uji-tampilan)
const switchSettingsTab = (tab = "ai") => {
  const isKit = S.meta?.edition === "kit";
  const tabBtnPaket = $("#tab-btn-paket");
  if (tabBtnPaket) tabBtnPaket.hidden = !isKit;
  if (tab === "paket" && !isKit) tab = "ai";
  S.settingsTab = tab;
  document.querySelectorAll("#set-tabs .set-tab").forEach((b) => b.classList.toggle("on", b.dataset.setTab === tab));
  document.querySelectorAll("#dlg-settings [data-set-panel]").forEach((sec) => {
    sec.classList.toggle("set-tab-off", sec.dataset.setPanel !== tab);
  });
  const body = $("#dlg-settings .dlg-body");
  if (body) body.scrollTop = 0;
};
document.addEventListener("click", (e) => {
  const tb = e.target.closest("#set-tabs [data-set-tab]");
  if (tb) switchSettingsTab(tb.dataset.setTab);
});
const openSettings = async (tab = "ai") => {
  const f = $("#form-settings");
  f.reset();
  $("#settings-err").textContent = "";
  const st = await api("/api/settings");
  const chip = $("#skf-state");
  chip.className = `chip ${st.sketchfab ? "ok" : "warn"}`;
  chip.textContent = st.sketchfab ? "✔ tersimpan" : "belum diisi";
  paintSettingsAI();
  paintAutoPilotSettings();
  paintPreflight();
  paintMesin();
  paintPaket();
  paintUpdate();
  paintBersih();
  switchSettingsTab(tab);
  if (!$("#dlg-settings").open) $("#dlg-settings").showModal();
};

// ================================================================ Auto-Pilot, Preflight 3 Detik, & Deteksi Server Lawas (pemilik 2026-12-20)
const paintAutoPilotSettings = () => {
  const el = $("#settings-autopilot");
  if (!el) return;
  const apOn = S.meta?.ai?.autoPilot !== false;
  el.innerHTML = `<label class="ap-toggle"><input type="checkbox" data-autopilot-toggle ${apOn ? "checked" : ""} /><span>${apOn ? "⚡ Aktif — langsung render otomatis bila Storyboard 100% bersih" : "⏸ Mati — berhenti di Storyboard untuk tinjauan manual"}</span></label>`;
};
const paintPreflight = async (siapkan = false) => {
  const el = $("#settings-preflight");
  if (!el) return;
  el.innerHTML = `<p class="hint">${siapkan ? "Menyiapkan font lokal offline…" : "Memeriksa kesiapan mesin…"}</p>`;
  const st = curStyle();
  const r = await api(siapkan ? `/api/preflight/siapkan?studio=${encodeURIComponent(st)}` : `/api/preflight?studio=${encodeURIComponent(st)}`, siapkan ? { method: "POST" } : undefined).catch((e) => ({ error: e.message }));
  if (r.error) {
    el.innerHTML = `<p class="err">${esc(r.error)}</p>`;
    return;
  }
  const adaFontKurang = (r.items ?? []).some((x) => x.id === "fonts" && !x.ok);
  el.innerHTML = `
    <ul class="pf-list">${(r.items ?? [])
      .map((it) => `<li class="pf-item ${esc(it.tingkat)}"><span>${it.tingkat === "ok" ? "✔" : it.tingkat === "warn" ? "⚠" : "✖"}</span><div><b>${esc(it.nama)}</b><small>${esc(it.info)}</small></div></li>`)
      .join("")}</ul>
    <div class="inline">
      <button type="button" class="btn sm" data-pf-cek>🔄 Cek ulang (3 dtk)</button>
      ${adaFontKurang ? `<button type="button" class="btn sm primary" data-pf-siapkan>⬇ Unduh 6 font lokal sekarang</button>` : ""}
    </div>`;
};
const paintStaleBanner = (stale) => {
  const el = $("#stale-banner");
  if (!el) return;
  if (!stale) {
    el.hidden = true;
    el.innerHTML = "";
    return;
  }
  el.hidden = false;
  el.innerHTML = `<span>🔄 <b>Pembaruan mesin studio terdeteksi</b> — muat ulang server agar seluruh tombol &amp; aturan Langkah 3 100% sinkron.</span><button type="button" class="btn sm primary" data-restart-server ${S.job?.running ? "disabled" : ""}>${S.job?.running ? "Tunggu tugas selesai…" : "🔄 Muat ulang server sekarang"}</button>`;
};
document.addEventListener("change", async (e) => {
  if (!e.target.matches?.("[data-autopilot-toggle]")) return;
  const on = !!e.target.checked;
  try {
    S.meta.ai = await api("/api/ai", { method: "POST", body: JSON.stringify({ autoPilot: on }) });
    toast(on ? "⚡ Auto-Pilot Langkah 3 aktif — Storyboard bersih langsung lanjut render!" : "⏸ Auto-Pilot dimatikan — berhenti di Storyboard untuk tinjauan manual");
    paintAutoPilotSettings();
    if (S.slug && S.step === "video") renderProject();
  } catch (err) {
    toast(err.message, true);
  }
});
document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-pf-cek]")) return paintPreflight(false);
  if (e.target.closest("[data-pf-siapkan]")) return paintPreflight(true);
  const rs = e.target.closest("[data-restart-server]");
  if (rs) {
    rs.disabled = true;
    rs.textContent = "Memuat ulang…";
    try {
      await api("/api/restart", { method: "POST" });
      toast("🔄 Server studio sedang dimuat ulang…");
      const mulai = Date.now();
      const tunggu = setInterval(async () => {
        if (Date.now() - mulai > 15000) {
          clearInterval(tunggu);
          return location.reload();
        }
        const ok = await fetch("/api/meta").then((x) => x.ok).catch(() => false);
        if (ok && Date.now() - mulai > 700) {
          clearInterval(tunggu);
          location.reload();
        }
      }, 600);
    } catch (err) {
      toast(err.message, true);
      rs.disabled = false;
      rs.textContent = "🔄 Muat ulang server sekarang";
    }
  }
});
$("#btn-settings").onclick = () => openSettings("ai");
document.addEventListener("click", async (e) => {
  const fb = e.target.closest("[data-force-render]");
  if (!fb) return;
  const d = S.detail;
  const t = prompt("RENDER PAKSA melewati cek layar penuh (dipakai untuk adegan yang sengaja gelap, mis. asap/POV).\nKetik RENDER PAKSA untuk melanjutkan:");
  if ((t ?? "").trim().toUpperCase() !== "RENDER PAKSA") return toast("Render paksa dibatalkan");
  try {
    await api(`/api/projects/${d.slug}/run/render`, { method: "POST", body: JSON.stringify({ force: true, ownerConfirm: "RENDER PAKSA", concurrency: Number($("#render-conc")?.value) || 6 }) });
    toast("⚠ Render paksa berjalan · lihat panel Aktivitas");
  } catch (err) {
    toast(err.message, true);
  }
});
document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-claude-usage]")) {
    const pre = $("#claude-usage");
    if (pre) pre.textContent = "Memeriksa akun Claude… (±5–15 detik)";
    try {
      S.claudeUsage = (await api("/api/ai/claude-usage")).text;
    } catch (err) {
      S.claudeUsage = `Gagal: ${err.message}`;
    }
    const p2 = $("#claude-usage");
    if (p2) p2.textContent = S.claudeUsage;
    return;
  }
  if (e.target.closest("[data-claude-quota]")) {
    try {
      await api("/api/ai/claude-quota", { method: "POST" });
      toast("Jendela Claude dibuka · ketik /usage lalu Enter untuk melihat sisa kuota");
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  if (e.target.closest("[data-claude-login]")) {
    if (!confirm("Ganti akun Claude? Akan terbuka jendela login resmi Claude: akun lama keluar, lalu masuk dengan akun baru lewat browser.")) return;
    try {
      await api("/api/ai/claude-login", { method: "POST" });
      S.claudeUsage = null;
      toast("Jendela login Claude dibuka · ikuti langkahnya, lalu tekan “Cek akun & kuota”");
    } catch (err) {
      toast(err.message, true);
    }
    return;
  }
  if (e.target.closest("[data-agy-usage]")) {
    const pre = $("#agy-usage");
    if (pre) pre.textContent = "Memeriksa akun Antigravity… (±10–30 detik)";
    try {
      const r = await api("/api/ai/agy-usage");
      S.agyUsage = r.text;
    } catch (err) {
      S.agyUsage = `Gagal: ${err.message}`;
    }
    const p2 = $("#agy-usage");
    if (p2) p2.textContent = S.agyUsage;
    return;
  }
  if (e.target.closest("[data-agy-login]")) {
    if (!confirm("Ganti akun Antigravity? Akan terbuka jendela login resmi Antigravity: akun lama keluar, lalu masuk dengan akun baru lewat browser.")) return;
    try {
      await api("/api/ai/agy-login", { method: "POST" });
      S.agyUsage = null;
      toast("Jendela login Antigravity dibuka · ikuti langkahnya, lalu tekan “Cek akun & kuota”");
    } catch (err) {
      toast(err.message, true);
    }
  }
});
$("#btn-shutdown").onclick = async () => {
  if (!confirm("Matikan studio? Buka lagi lewat 'Buka Studio' di folder REMOTION.")) return;
  try {
    await api("/api/shutdown", { method: "POST" });
    document.body.innerHTML = `<div style="grid-column:1/-1;display:grid;place-items:center;height:100vh;text-align:center"><div><h1>Studio dimatikan</h1><p class="muted">Buka lagi lewat <b>Buka Studio</b> di folder D:\\REMOTION.</p></div></div>`;
  } catch (err) {
    toast(err.message, true);
  }
};
$("#settings-close").onclick = () => $("#dlg-settings").close();
$("#settings-x").onclick = () => $("#dlg-settings").close();
$("#skf-clear").onclick = async () => {
  if (!confirm("Hapus token Sketchfab dari komputer ini?")) return;
  await api("/api/settings", { method: "POST", body: JSON.stringify({ sketchfab: null }) });
  toast("Token dihapus");
  openSettings("sistem");
};
$("#form-settings").addEventListener("submit", async (e) => {
  e.preventDefault();
  const v = e.currentTarget.sketchfab.value.trim();
  if (!v) return ($("#settings-err").textContent = "Tempel tokennya dulu");
  try {
    const r = await api("/api/settings", { method: "POST", body: JSON.stringify({ sketchfab: v }) });
    toast(`Token Sketchfab tersimpan${r.user ? ` · akun ${r.user}` : ""}`);
    openSettings("sistem");
  } catch (err) {
    $("#settings-err").textContent = err.message;
  }
});

// ================================================================ data & routing
const refresh = async (force = false, autoAdvance = false) => {
  if (!S.slug) return;
  try {
    S.detail = await api(`/api/projects/${S.slug}`);
    if (S.detail.movedTo) {
      toast(`Folder proyek diberi nama dari isi suara: ${S.detail.movedTo}`);
      location.hash = `#/p/${S.detail.movedTo}/video`;
      return;
    }
  } catch (e) {
    $("#view").innerHTML = `<div class="card empty">${esc(e.message)}</div>`;
    return;
  }
  if (autoAdvance && S.step === "video" && S.detail.output?.mp4 && !S.detail.produksiJalan) {
    S.step = "review";
    toast(`✔ Video v${S.detail.output.mp4.versi ?? 1} lolos QA & diterbitkan · siap ditinjau!`);
    location.hash = `#/p/${S.detail.slug}/review`;
    return;
  }
  // jangan ganggu saat pengguna sedang mengetik pesan/naskah (abaikan checkbox/radio/tombol agar klik toggle tidak membekukan refresh)
  const ae = document.activeElement;
  const aeTyping = ae?.tagName === "TEXTAREA" || (ae?.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "file"].includes(ae.type));
  const typing = !force && ($("#claude-msg")?.value || aeTyping);
  if ((S.dirty && S.step === "script") || typing) {
    // jangan timpa naskah yang sedang diedit; perbarui bagian lain saja
    paintJob();
    return;
  }
  const y = window.scrollY;
  const audio = document.querySelector("audio, video");
  if (audio && !audio.paused) return; // jangan ganggu pemutaran
  renderProject();
  window.scrollTo(0, y);
};
let refreshTimer = null;
const refreshSoon = (autoAdvance = false) => {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    await refresh(false, autoAdvance);
    await loadList();
  }, 400);
};

// ?snap = mode screenshot (tanpa koneksi live, agar Chrome headless bisa selesai memuat)
const SNAP = new URLSearchParams(location.search).has("snap");
const connect = (slug) => {
  if (SNAP) return;
  S.es?.close();
  S.logText = "";
  const es = new EventSource(`/api/events${slug ? `?slug=${slug}` : ""}`);
  S.es = es;
  es.addEventListener("log", (ev) => {
    const d = JSON.parse(ev.data);
    S.logText = d.history ? d.text : (S.logText + d.text).slice(-200000);
    S.lastLogAt = d.history ? d.mtime : Date.now();
    paintLog();
    paintJob();
  });
  es.addEventListener("job", (ev) => {
    const prev = S.job;
    S.job = JSON.parse(ev.data);
    renderSide();
    paintJob();
    // tombol aktif/nonaktif mengikuti status job; muat ulang saat job selesai
    if (prev?.running && !S.job?.running) {
      const wasProduksi = prev.slug === S.slug && (prev.cmd === "claude:video" || prev.baseTask === "video" || prev.cmd === "render" || prev.cmd === "terbitkan");
      refreshSoon(wasProduksi && S.job?.code === 0);
    } else if (S.job?.running) {
      document.querySelectorAll('[data-run="clean"]').forEach((b) => (b.disabled = true));
      if (S.slug && S.job.slug === S.slug) document.querySelectorAll("[data-run]").forEach((b) => (b.disabled = true));
    }
    paintHomeQueue();
  });
  es.addEventListener("antrean", (ev) => {
    const d = JSON.parse(ev.data);
    if (Array.isArray(d)) S.antrean = d;
    else {
      S.antrean = d?.items ?? [];
      S.antreanJeda = !!d?.jeda;
    }
    renderSide();
    paintHomeQueue();
    if (S.slug) refreshSoon(false);
  });
  es.addEventListener("changed", () => refreshSoon(false));
};

// ================================================================ pengaturan awal (onboarding edisi jual)
const okMark = (ok, warn = false) => (ok ? `<span class="chip" style="background:#dff7ea;color:#16794a">✔</span>` : `<span class="chip" style="background:${warn ? "#fff3d6;color:#8a5a00" : "#ffe1e1;color:#a11d1d"}">${warn ? "!" : "✖"}</span>`);
const loadSetup = async (fresh = false) => (S.setup = await api(`/api/setup${fresh ? "?fresh=1" : ""}`));
/** mesin AI berubah (login / API key / Antigravity): perbarui info mesin di header & ⚙ Pengaturan */
const refreshAiMeta = async () => {
  const a = await api("/api/ai").catch(() => null);
  if (a && S.meta) S.meta.ai = a;
};

// ---------------------------------------------------------------- Pengaturan awal · pilih mesin AI (akun Claude / API key / Antigravity)
const MESIN_OPSI = [
  ["akun", "🔑", "Akun Claude", "Langganan Claude Pro, Max, atau lebih tinggi"],
  ["api", "🗝", "API KEY pribadi", "ainemo.store (99 model) atau Anthropic"],
  ["agy", "🪐", "Antigravity", "Akun Google (Antigravity CLI)"],
];
const mesinPicker = (ms) => {
  const pil = S.mesinPilih ?? ms.pilihan ?? "akun";
  const status = {
    akun: ms.claude.akun ? `✔ login sebagai ${ms.claude.akun}` : ms.claude.terpasang ? "belum login" : "Claude Code belum terpasang",
    api: ms.api.tersimpan ? `✔ ${ms.api.penyedia === "anthropic" ? "Anthropic" : "ainemo.store"} (…${ms.api.akhir})` : "belum diisi",
    agy: ms.agy.login ? "✔ sudah login" : ms.agy.terpasang ? "terpasang, belum login" : "belum terpasang",
  };
  // tanda hijau: kartu yang berhasil login / tersimpan (diperbarui otomatis setelah tombol login ditekan)
  const siapKartu = { akun: !!ms.claude.akun, api: !!ms.api.tersimpan, agy: !!ms.agy.login };
  const cards = MESIN_OPSI.map(
    ([id, ic, nama, sub]) =>
      `<button type="button" class="mp-card ${pil === id ? "on" : ""} ${siapKartu[id] ? "ready" : ""}" data-mesin="${id}">${siapKartu[id] ? `<span class="mp-ok" title="Berhasil">✓</span>` : ""}<span class="mp-ic">${ic}</span><b>${nama}</b><small>${sub}</small><em class="${siapKartu[id] ? "ok" : ""}">${esc(status[id])}</em></button>`,
  ).join("");
  const detail = {
    akun: `<p>Studio memakai <b>Claude Code</b> dengan akun Claude milikmu. Pemakaian dihitung dari langgananmu sendiri, bukan dari penjual. Login cukup sekali: tekan tombol di bawah dan ikuti petunjuk di jendela yang terbuka. Tanda hijau muncul sendiri begitu login berhasil.</p>
      <div class="inline"><button class="btn" id="btn-claude-login" ${ms.claude.terpasang ? "" : "disabled"}>${ms.claude.akun ? "🔁 Login dengan akun lain" : "🔑 Buka jendela login Claude"}</button></div>
      ${ms.claude.terpasang ? "" : `<p class="hint">Claude Code belum terpasang: jalankan <code>Install.cmd</code> lagi.</p>`}`,
    api: `${ms.claude.terpasang ? "" : `<p class="hint">Claude Code belum terpasang: jalankan <code>Install.cmd</code> lagi (API KEY pribadi tetap dijalankan lewat Claude Code).</p>`}${apiPribadiHtml(S.meta?.ai?.api)}`,
    agy: `<p>Studio memakai <b>Antigravity CLI</b> dengan akun Google milikmu. Aturan kerja yang sama dibaca lewat <code>AGENTS.md</code>; hasil bisa sedikit berbeda dari Claude tergantung modelnya.</p>
      <div class="inline">${ms.agy.terpasang ? "" : `<button class="btn" id="btn-agy-install">⬇ Pasang Antigravity</button>`}<button class="btn" id="btn-agy-login" ${ms.agy.terpasang ? "" : "disabled"}>${ms.agy.login ? "🔁 Login dengan akun lain" : "🔑 Login Antigravity"}</button></div>
      <p class="hint">${ms.agy.terpasang ? "Tekan Login, lalu pilih “Continue with Google” di browser. Tanda hijau muncul sendiri begitu login berhasil." : "Pasang membuka jendela installer resmi Google. Tombol Login aktif sendiri begitu pemasangan selesai."}</p>`,
  }[pil];
  return `<div class="keep-ai mesin-pick">
    <b>Pilih mesin AI (cukup salah satu)</b>
    <div class="mp-grid">${cards}</div>
    <div class="mp-detail">${detail}</div>
    <div class="inline" style="margin-top:10px;justify-content:space-between"><span class="${ms.siap ? "ok-txt" : "muted"}">${S.mesinPantau ? "⏳ Menunggu login selesai… status diperbarui otomatis" : ms.siap ? "✔ Mesin AI siap dipakai" : "Belum ada mesin AI yang siap"}</span><button class="btn ghost" id="btn-recheck" title="Periksa ulang alat & status login sekarang (biasanya tidak perlu: status diperbarui otomatis)">↻ Periksa status</button></div>
  </div>`;
};

/** setelah tombol login/pasang ditekan: periksa status tiap 5 detik (maks. 5 menit) sampai kartu berubah hijau */
const pantauMesin = (jenis, lama = null) => {
  clearInterval(S.mesinPantau);
  const awal = Date.now();
  // ganti akun: Claude = email harus berubah; Antigravity (tanpa email) = beri jeda 20 dtk agar logout sempat terjadi
  const sudah = (m) =>
    jenis === "akun" ? !!m?.claude?.akun && m.claude.akun !== lama : jenis === "agy-pasang" ? !!m?.agy?.terpasang : !!m?.agy?.login && (lama !== "ulang" || Date.now() - awal > 20000);
  S.mesinPantau = setInterval(async () => {
    const st = await api("/api/setup?fresh=1").catch(() => null);
    if (st) S.setup = st;
    const beres = st && sudah(st.mesin);
    if (beres || Date.now() - awal > 5 * 60000) {
      clearInterval(S.mesinPantau);
      S.mesinPantau = null;
      if (beres) {
        toast(jenis === "agy-pasang" ? "✔ Antigravity terpasang — sekarang tekan Login Antigravity" : "✔ Login berhasil — mesin AI siap dipakai");
        await refreshAiMeta();
      }
    }
    if (location.hash === "#/setup") renderSetup();
  }, 5000);
  renderSetup();
};

const renderSetup = () => {
  const st = S.setup;
  if (!st) return;
  const lic = st.license;
  const sys = st.system;
  const locked = !lic.ok;
  const sysRows = [
    ["Node.js ≥ 22.18", sys.node.ok, false, sys.node.version],
    ["Dependensi engine (npm)", sys.deps, false, sys.deps ? "terpasang" : "jalankan Install.cmd"],
    ["FFmpeg", !!sys.ffmpeg, false, sys.ffmpeg ?? "belum ada"],
    ["FFprobe", !!sys.ffprobe, false, sys.ffprobe ?? "belum ada"],
    ...(sys.os === "win32" ? [["Git for Windows (Bash untuk Claude)", !!sys.git, false, sys.git ?? "belum ada"]] : []),
    ["Claude Code (mesin AI, salah satu)", !!sys.claude, true, sys.claude ?? "belum ada — tidak wajib bila memakai Antigravity"],
    ["Antigravity CLI (mesin AI, salah satu)", !!sys.agy, true, sys.agy ?? "belum ada — tidak wajib bila memakai Claude"],
    ["GPU NVIDIA (disarankan)", !!sys.gpu, true, sys.gpu ?? "tidak terdeteksi — render tetap jalan, tapi lebih lambat"],
  ];
  const ms = st.mesin ?? { pilihan: null, claude: { terpasang: !!sys.claude, akun: null }, api: { tersimpan: false, akhir: null }, agy: { terpasang: !!sys.agy, login: false }, siap: false };
  const ready = lic.ok && st.brand.channelName && st.brand.logo && ms.siap;
  // daftar periksa di atas tombol Selesai: pembeli selalu tahu apa yang masih kurang
  const syarat = [
    ["Lisensi aktif", lic.ok, "langkah 1"],
    ["Mesin AI siap (salah satu kartu hijau)", ms.siap, "langkah 2"],
    ["Nama channel tersimpan", !!st.brand.channelName, "langkah 3"],
    ["Logo diunggah", !!st.brand.logo, "langkah 3"],
  ];
  $("#view").innerHTML = `<div class="keep-ai">
  <div class="card">
    <div class="card-head"><h2>🧭 Pengaturan awal · ${esc(st.product)} <span class="chip">v${esc(st.version)}</span></h2></div>
    <p class="muted">Empat langkah, cukup sekali. Setelah selesai kamu bisa langsung membuat video dari satu judul.</p>
  </div>

  <div class="card">
    <div class="card-head"><h2>1 · Lisensi ${okMark(lic.ok)}</h2></div>
    ${
      lic.ok
        ? `<p>Lisensi aktif atas nama <b>${esc(lic.name)}</b> (${esc(lic.email)}) · paket <b>${esc(lic.tier)}</b>${lic.exp ? ` · berlaku sampai ${esc(lic.exp.slice(0, 10))}` : " · selamanya"}.</p>${lic.studio ? `<p>Studio termasuk lisensi: <b>${lic.studio.map(esc).join(" · ")}</b>.</p>` : ""}
           <details style="margin-top:8px"><summary class="muted">Tambah studio / ganti kunci: tempel kunci baru dari penjual</summary>
           <form id="f-lic" style="margin-top:8px"><textarea name="key" rows="3" required placeholder="${esc(st.product.split(" ")[0].toUpperCase())}-…" style="width:100%;font:13px/1.4 ui-monospace,monospace;padding:10px;border-radius:10px;border:1px solid #d9dbe6"></textarea>
           <div class="inline" style="margin-top:8px"><button class="btn">Pasang kunci baru</button><span class="err" id="lic-err"></span></div></form></details>`
        : `<p class="muted">Tempel kunci lisensi dari email pembelianmu.${lic.error && lic.error !== "lisensi belum diaktifkan" ? ` <span class="err">${esc(lic.error)}</span>` : ""}</p>
           <form id="f-lic"><textarea name="key" rows="3" required placeholder="${esc(st.product.split(" ")[0].toUpperCase())}-…" style="width:100%;font:13px/1.4 ui-monospace,monospace;padding:10px;border-radius:10px;border:1px solid #d9dbe6"></textarea>
           <div class="inline" style="margin-top:8px"><button class="btn primary">Aktifkan lisensi</button><span class="err" id="lic-err"></span></div></form>`
    }
  </div>

  <div class="card">
    <div class="card-head"><h2>2 · Cek sistem & mesin AI ${okMark(sysRows.filter((r) => !r[2]).every((r) => r[1]) && ms.siap)}</h2></div>
    <table class="tbl" style="width:100%;border-collapse:collapse">${sysRows
      .map(([k, ok, warn, v]) => `<tr><td style="padding:6px 0">${okMark(ok, warn && !ok)}</td><td>${esc(k)}</td><td class="muted">${esc(v)}</td></tr>`)
      .join("")}</table>
    <p class="hint">Yang belum ada: tutup studio, jalankan <code>Install.cmd</code> lagi, lalu buka studio kembali.</p>
    ${mesinPicker(ms)}
  </div>

  <div class="card" ${locked ? 'style="opacity:.55;pointer-events:none"' : ""}>
    <div class="card-head"><h2>3 · Brand channel ${okMark(st.brand.channelName && st.brand.logo)}</h2></div>
    <form id="f-brand">
      <div class="row2">
        <label>Nama channel<input name="channelName" required minlength="2" maxlength="60" value="${esc(st.brand.channelName)}" placeholder="mis. Sains Kilat" /></label>
        <label>Handle / situs (opsional)<input name="handle" maxlength="40" value="${esc(st.brand.handle)}" placeholder="mis. @sainskilat" /></label>
      </div>
      <div class="inline" style="margin-top:8px"><button class="btn primary">💾 Simpan nama</button><span class="ok-txt" id="nama-ok">${st.brand.channelName ? "✔ tersimpan" : ""}</span><span class="err" id="brand-err"></span></div>
    </form>
    <div class="inline" style="margin-top:14px;align-items:center;gap:14px">
      <div style="width:120px;height:120px;border-radius:14px;background:#1b1d2e;display:grid;place-items:center;overflow:hidden">${st.brand.logo ? `<img src="/logo.png?v=${Date.now()}" style="max-width:100%;max-height:100%" alt="logo" />` : `<span class="muted" style="color:#9a9cb5">belum ada logo</span>`}</div>
      <div><label class="btn">⬆ Unggah logo (PNG)<input type="file" id="logo-file" accept="image/png" hidden /></label>
      <p class="hint">Tampil di pojok kanan atas setiap video. PNG berlatar transparan, sisi panjang ±600 px.</p><span class="err" id="logo-err"></span></div>
    </div>
  </div>

  <div class="card" ${locked ? 'style="opacity:.55;pointer-events:none"' : ""}>
    <div class="card-head"><h2>4 · Opsional</h2></div>
    <p><b>Suara (ElevenLabs):</b> narasi direkam di akun ElevenLabs milikmu (<a href="https://elevenlabs.io" target="_blank" rel="noreferrer">elevenlabs.io</a>). Studio menyiapkan teksnya; kamu cukup menyalin, merekam, lalu mengunggah MP3-nya di Langkah 2 setiap proyek.</p>
    <p><b>Model 3D Sketchfab:</b> ${st.sketchfab ? "token tersimpan ✔" : "belum diisi"}. Token API Sketchfab milikmu membuat Claude bisa memakai model 3D berlisensi CC0/CC BY. <button class="btn sm" id="btn-skf">⚙ Isi token</button></p>
  </div>

  <div class="card">
    <ul class="syarat">${syarat.map(([k, ok, w]) => `<li class="${ok ? "ok" : ""}">${ok ? "✔" : "○"} ${esc(k)}${ok ? "" : ` <small>(${w})</small>`}</li>`).join("")}</ul>
    <div class="inline"><button class="btn primary" id="btn-setup-done">✔ Selesai, mulai buat video</button><span class="err" id="done-err"></span></div>
    ${ready ? "" : `<p class="hint">Tombol bisa ditekan kapan saja: bila masih ada yang kurang, studio menunjukkan langkahnya.</p>`}
    ${st.support ? `<p class="hint" style="margin-top:8px">Butuh bantuan? ${esc(st.support)}</p>` : ""}
  </div></div>`;

  const f = $("#f-lic");
  if (f)
    f.onsubmit = async (e) => {
      e.preventDefault();
      try {
        S.setup = { ...(await api("/api/setup/license", { method: "POST", body: JSON.stringify({ key: f.key.value }) })), system: S.setup.system };
        toast("Lisensi aktif");
        S.styles = await api("/api/styles").catch(() => S.styles);
        paintStudioTheme();
        renderSetup();
        renderSide();
      } catch (err) {
        $("#lic-err").textContent = err.message;
      }
    };
  // nama channel tersimpan OTOMATIS saat diketik (tidak wajib menekan "Simpan nama")
  const fb = $("#f-brand");
  // kolom diambil lewat querySelector (bukan fb.channelName) agar pasti jalan di semua browser
  const fNama = fb.querySelector('[name="channelName"]');
  const fHandle = fb.querySelector('[name="handle"]');
  const simpanNama = async (diam = false) => {
    const nama = fNama.value.trim();
    if (nama.length < 2) return false;
    if (nama === (S.setup.brand.channelName ?? "") && fHandle.value.trim() === (S.setup.brand.handle ?? "")) return true;
    try {
      const r = await api("/api/setup/brand", { method: "POST", body: JSON.stringify({ channelName: nama, handle: fHandle.value }) });
      S.setup = { ...S.setup, ...r, system: S.setup.system, mesin: r.mesin ?? S.setup.mesin };
      $("#brand-err").textContent = "";
      if (!diam) toast("Nama channel disimpan");
      return true;
    } catch (err) {
      $("#brand-err").textContent = err.message;
      return false;
    }
  };
  S.simpanNama = simpanNama;
  fb.onsubmit = async (e) => {
    e.preventDefault();
    if (await simpanNama()) renderSetup();
  };
  for (const inp of [fNama, fHandle]) {
    inp.oninput = () => {
      clearTimeout(S.namaT);
      $("#brand-err").textContent = "";
      S.namaT = setTimeout(async () => {
        if (await simpanNama(true)) {
          const tag = $("#nama-ok");
          if (tag) tag.textContent = "✔ tersimpan otomatis";
        }
      }, 900);
    };
    inp.onchange = () => simpanNama(true).then((ok) => ok && renderSetup());
  }
  $("#logo-file").onchange = async (e) => {
    const file = e.currentTarget.files[0];
    if (!file) return;
    try {
      const r = await fetch("/api/setup/logo", { method: "POST", headers: { "Content-Type": "image/png" }, body: file });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      S.setup = { ...j, system: S.setup.system };
      toast("Logo disimpan");
      renderSetup();
      document.querySelectorAll(".brand img").forEach((i) => (i.src = `/logo.png?v=${Date.now()}`));
    } catch (err) {
      $("#logo-err").textContent = err.message;
    }
  };
  document.querySelectorAll("[data-mesin]").forEach(
    (b) =>
      (b.onclick = async () => {
        S.mesinPilih = b.dataset.mesin;
        // kartu yang sudah hijau langsung dijadikan mesin aktif (berlaku untuk tugas berikutnya)
        if (b.classList.contains("ready")) {
          await api("/api/setup/mesin", { method: "POST", body: JSON.stringify({ pilihan: b.dataset.mesin }) }).catch(() => null);
          await refreshAiMeta();
          toast(`Mesin AI aktif: ${b.querySelector("b")?.textContent ?? ""}`);
        }
        renderSetup();
      }),
  );
  const fk = $("#f-apikey");
  if (fk)
    fk.onsubmit = async (e) => {
      e.preventDefault();
      $("#apikey-err").textContent = "Memeriksa key…";
      try {
        const r = await api("/api/setup/anthropic-key", { method: "POST", body: JSON.stringify({ key: fk.key.value }) });
        S.setup.mesin = r.mesin;
        toast(r.pesan);
        await refreshAiMeta();
        renderSetup();
      } catch (err) {
        $("#apikey-err").textContent = err.message;
      }
    };
  const del = $("#btn-apikey-del");
  if (del)
    del.onclick = async () => {
      const r = await api("/api/setup/anthropic-key", { method: "POST", body: JSON.stringify({ key: null }) }).catch((e) => toast(e.message, true));
      if (!r) return;
      S.setup.mesin = r.mesin;
      toast(r.pesan);
      await refreshAiMeta();
      renderSetup();
    };
  const agyI = $("#btn-agy-install");
  if (agyI)
    agyI.onclick = async () => {
      try {
        await api("/api/setup/agy-install", { method: "POST", body: "{}" });
        toast("Jendela installer Antigravity dibuka — tunggu sampai selesai");
        pantauMesin("agy-pasang");
      } catch (err) {
        toast(err.message, true);
      }
    };
  const agyL = $("#btn-agy-login");
  if (agyL)
    agyL.onclick = async () => {
      try {
        const ulang = !!S.setup?.mesin?.agy?.login;
        await api(ulang ? "/api/ai/agy-login" : "/api/setup/agy-login", { method: "POST", body: "{}" });
        toast("Jendela login Antigravity dibuka — selesaikan di browser");
        await refreshAiMeta();
        pantauMesin("agy", ulang ? "ulang" : null);
      } catch (err) {
        toast(err.message, true);
      }
    };
  const cl = $("#btn-claude-login");
  if (cl)
  cl.onclick = async () => {
    try {
      const lama = S.setup?.mesin?.claude?.akun ?? null;
      await api("/api/setup/mesin", { method: "POST", body: JSON.stringify({ pilihan: "akun" }) });
      // sudah login → ganti akun (logout lalu login resmi); belum → jendela login Claude
      await api(lama ? "/api/ai/claude-login" : "/api/setup/claude-login", { method: "POST", body: "{}" });
      toast("Jendela login Claude dibuka — ikuti petunjuknya");
      pantauMesin("akun", lama);
    } catch (err) {
      toast(err.message, true);
    }
  };
  $("#btn-recheck").onclick = async () => {
    await loadSetup(true);
    await refreshAiMeta();
    renderSetup();
  };
  $("#btn-skf").onclick = () => openSettings("sistem");
  $("#btn-setup-done").onclick = async () => {
    $("#done-err").textContent = "";
    if (S.simpanNama) await S.simpanNama(true);
    const st2 = await api("/api/setup?fresh=1").catch(() => S.setup);
    S.setup = st2;
    const kurang = [
      !st2.license?.ok && "aktifkan lisensi (langkah 1)",
      !st2.mesin?.siap && "siapkan satu mesin AI sampai kartunya hijau (langkah 2)",
      !st2.brand?.channelName && "isi nama channel (langkah 3)",
      !st2.brand?.logo && "unggah logo PNG (langkah 3)",
    ].filter(Boolean);
    if (kurang.length) {
      renderSetup();
      $("#done-err").textContent = `Belum bisa: ${kurang.join(", ")}.`;
      return;
    }
    try {
      S.setup = { ...(await api("/api/setup/done", { method: "POST", body: "{}" })), system: st2.system, mesin: st2.mesin };
      S.styles = await api("/api/styles").catch(() => S.styles);
      paintStudioTheme();
      toast("Siap! Pilih studio, lalu buat video pertamamu");
      S.bukaProyekBaru = true; // beranda langsung menawarkan "Buat proyek baru"
      location.hash = "#/";
    } catch (err) {
      $("#done-err").textContent = err.message;
    }
  };

};


// ---------------------------------------------------------------- PUSTAKA ASET (pemilik 2026-12-18): SFX, musik, transisi, aset sendiri
const MOOD_LABEL = {
  "ceria-fokus": "😊 Ceria fokus", "tenang-positif": "🌿 Tenang positif", "megah-petualangan": "🏔 Megah petualangan", "penasaran-playful": "🤔 Penasaran playful",
  "kagum-ambient": "🌌 Kagum ambient", "lembut-reflektif": "🌧 Lembut reflektif", sinematik: "🎬 Sinematik", "elektronik-modern": "⚡ Elektronik modern",
  "percaya-diri": "😎 Percaya diri", "ringan-upbeat": "🎈 Ringan upbeat", "hangat-ceria": "☀ Hangat ceria", "twist-misterius": "🕵 Twist misterius",
};
const TRANSISI_INFO = [
  ["dorong", "Dorong", "Layar lama & baru terdorong bersama ke atas/bawah/kiri/kanan", 2.4],
  ["kibas", "Kibas (whip pan)", "Dorongan sangat cepat dengan garis buram searah", 7.4],
  ["geser-meja", "Geser meja", "Kamera mundur, menyeberang meja, maju ke kertas berikutnya", 3.7],
  ["tembus", "Tembus", "Kamera menembus adegan, adegan baru datang dari kedalaman", 8.8],
  ["fokus", "Pindah fokus", "Yang lama mengabur, yang baru menajam pelan", 5.4],
  ["tempel", "Tempel", "Kertas/foto baru dibanting ke meja menimpa yang lama", 0.8],
  ["sobek", "Sobek", "Adegan lama robek di tengah, sobekannya terlempar", 10.3],
  ["balik", "Balik kartu", "Kartu dibalik 3D di atas meja", 11.9],
  ["glitch", "Glitch VHS", "Gangguan video lama — khusus montase arsip", 13.8],
  ["cahaya", "Bocoran cahaya", "Cahaya film hangat menyapu layar (pengganti kilat putih)", 15.0],
  ["iris", "Iris", "Lingkaran membuka dari tengah, seperti sorotan detektif", 16.7],
  ["putar", "Putar", "Whip berputar dengan buram, berganti di puncak putaran", 20.0],
  ["tirai", "Tirai", "Adegan baru terbuka lewat bilah-bilah tirai berurutan", 21.5],
];
S.pus = { tab: "sfx", kat: "", mood: "", cari: "", fav: false };
const pusUrl = (f) => `/pustaka-file?f=${encodeURIComponent(f)}`;
const renderPustaka = async () => {
  $("#page-title").textContent = "Pustaka aset";
  $("#page-sub").textContent = "SFX · musik · transisi — untuk semua studio";
  const P = (S.pustaka = S.pustaka || (await api("/api/pustaka").catch((e) => ({ galat: e.message }))));
  if (P.galat) return ($("#view").innerHTML = `<div class="card"><p class="err">${esc(P.galat)}</p></div>`);
  const u = S.pus;
  const fav = new Set(P.favorit);
  const q = u.cari.trim().toLowerCase();
  const tabs = [["sfx", `🔊 SFX (${P.sfx.suara.length})`], ["musik", `🎵 Musik (${P.lagu.length})`], ["transisi", `🎞 Transisi (${TRANSISI_INFO.length})`], ["saya", `📁 Aset saya (${P.saya.sfx.length + P.saya.musik.length})`]];
  const bintang = (id) => `<button class="btn sm ghost" data-pus-fav="${esc(id)}" title="Favorit (didahulukan saat AI memilih)">${fav.has(id) ? "★" : "☆"}</button>`;
  const putar = (f, id) => `<button class="btn sm" data-pus-play="${esc(f)}" data-pus-id="${esc(id)}">▶</button>`;
  let isi = "";
  if (u.tab === "sfx") {
    const L = P.sfx.suara.filter((x) => (!u.kat || x.kategori === u.kat) && (!u.fav || fav.has(x.id)) && (!q || `${x.nama} ${x.tag.join(" ")} ${x.ket ?? ""} ${(x.cocok ?? []).join(" ")}`.toLowerCase().includes(q)));
    isi = `<div class="pus-chips">${[["", "Semua"], ...Object.entries(P.sfx.kategori)].map(([k, n]) => `<button class="chip ${u.kat === k ? "on" : ""}" data-pus-kat="${esc(k)}">${esc(n)} <small>${k ? P.sfx.suara.filter((x) => x.kategori === k).length : P.sfx.suara.length}</small></button>`).join("")}</div>
      <div class="pus-list">${L.slice(0, 400).map((x) => `<div class="pus-row">${putar(x.file, x.id)}<div class="pus-main"><b>${esc(x.nama)}</b> <span class="muted">${x.durasi.toFixed(2)} dtk · ${esc(P.sfx.kategori[x.kategori] ?? x.kategori)}</span>${x.ket ? `<div class="hint">${esc(x.ket)}</div>` : ""}</div><span class="chip" title="${esc(x.tautan ?? "")}">${esc(x.sumber)} · ${esc(x.lisensi)}</span>${bintang(x.id)}</div>`).join("")}${L.length > 400 ? `<p class="hint">…${L.length - 400} lainnya — persempit dengan kategori/cari</p>` : ""}${L.length ? "" : `<p class="muted">Tidak ada yang cocok.</p>`}</div>`;
  } else if (u.tab === "musik") {
    const L = P.lagu.filter((x) => (!u.mood || x.mood === u.mood) && (!u.fav || fav.has(x.id)) && (!q || x.judul.toLowerCase().includes(q)));
    const belum = P.lagu.filter((x) => !x.terpasang).length;
    isi = `${belum ? `<div class="callout">${belum} lagu belum terpasang di komputer ini. Pasang paket musik (ZIP <code>ainemo-musik-&lt;versi&gt;.zip</code>, semua mood dalam satu file): <label class="btn sm primary" style="cursor:pointer">Pasang paket musik<input type="file" id="pus-musik-zip" accept=".zip" hidden /></label></div>` : ""}
      <p class="hint">Mood ditentukan otomatis dari tempo, energi, dan kunci lagu. Kalau kurang pas, ganti mood-nya di sini — AI akan memakai pilihanmu. ★ favorit didahulukan.</p>
      <div class="pus-chips">${[["", "Semua"], ...Object.entries(MOOD_LABEL)].map(([k, n]) => `<button class="chip ${u.mood === k ? "on" : ""}" data-pus-mood="${esc(k)}">${esc(n)} <small>${k ? P.lagu.filter((x) => x.mood === k).length : P.lagu.length}</small></button>`).join("")}</div>
      <div class="pus-list">${L.map((x) => `<div class="pus-row">${x.terpasang ? putar(x.file, x.id) : `<span class="btn sm ghost" title="belum terpasang">⤓</span>`}<div class="pus-main"><b>${esc(x.judul)}</b> <span class="muted">${fmtSec(x.durasi)} · ±${x.tempo} bpm · energi ${esc(x.energi)}</span></div>
        <select data-pus-ubah="${esc(x.id)}">${Object.entries(MOOD_LABEL).map(([k, n]) => `<option value="${k}" ${x.mood === k ? "selected" : ""}>${esc(n)}${x.moodAsli === k && x.mood !== k ? " (otomatis)" : ""}</option>`).join("")}</select>
        <span class="chip" title="${esc(x.tautan ?? "")}">${esc(x.sumber)} · ${esc(x.lisensi)}</span>${bintang(x.id)}</div>`).join("") || `<p class="muted">Tidak ada yang cocok.</p>`}</div>`;
  } else if (u.tab === "transisi") {
    // PRATINJAU TRANSISI (pemilik 2026-12-19): klip ±1 dtk per jenis + 👍 suka / 👎 tidak suka (👎 = tidak pernah dipakai lagi)
    const T = (S.transisi = S.transisi || (await api("/api/transisi").catch(() => ({ jenis: [], suka: [], tolak: [], dihapus: [] }))));
    const info = Object.fromEntries(TRANSISI_INFO.map(([id, n, d]) => [id, [n, d]]));
    isi = `<p class="hint">Transisi dipilih otomatis oleh "sutradara transisi": tidak pernah sama 2× berturut-turut dan arahnya selalu berganti. Tonton klipnya, lalu tandai: <b>👍 Suka</b> = lebih sering dipakai, <b>👎 Tidak suka</b> = tidak pernah dipakai lagi di video berikutnya.</p>
      <p class="hint">Klip belum muncul? Buka terminal di folder <code>engine</code> studio lalu jalankan <code>npm run ainemo -- pratinjau-transisi</code>.${T.dihapus?.length ? ` Sudah dihapus permanen: ${T.dihapus.map(esc).join(", ")}.` : ""}</p>
      <div class="pus-trans-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px">${T.jenis
        .map((id) => {
          const [n, d] = info[id] ?? [id, ""];
          const st = T.suka.includes(id) ? "suka" : T.tolak.includes(id) ? "tolak" : "";
          return `<div class="card" style="padding:8px;${st === "tolak" ? "opacity:.45" : ""}${st === "suka" ? "outline:2px solid var(--aksen,#2fe0c0)" : ""}">
            <video src="${pusUrl(`pustaka/transisi/${id}.mp4`)}" muted loop autoplay playsinline preload="metadata" style="width:100%;aspect-ratio:9/16;object-fit:cover;background:#000;border-radius:6px" onerror="this.outerHTML='<div class=&quot;muted&quot; style=&quot;aspect-ratio:9/16;display:grid;place-items:center&quot;>klip belum dibuat</div>'"></video>
            <div><b>${esc(n)}</b> <span class="muted">${esc(id)}</span></div><div class="hint">${esc(d)}</div>
            <div class="inline"><button class="btn sm ${st === "suka" ? "primary" : "ghost"}" data-trans-nilai="suka" data-trans-jenis="${esc(id)}">👍 Suka</button><button class="btn sm ${st === "tolak" ? "primary" : "ghost"}" data-trans-nilai="tolak" data-trans-jenis="${esc(id)}">👎 Tidak suka</button></div>
          </div>`;
        })
        .join("")}</div>`;
  } else {
    const baris = (x) => `<div class="pus-row">${putar(x.file, x.id)}<div class="pus-main"><b>${esc(x.nama)}</b> <span class="muted">${fmtSize(x.ukuran)}</span></div>${bintang(x.id)}</div>`;
    isi = `<p class="hint">Aset milikmu sendiri (folder <code>aset-saya</code>, tidak pernah disentuh pembaruan). Pastikan kamu punya hak memakainya secara komersial.</p>
      <div class="inline"><label class="btn" style="cursor:pointer">＋ Tambah SFX<input type="file" data-pus-unggah="sfx" accept="audio/*" multiple hidden /></label><label class="btn" style="cursor:pointer">＋ Tambah musik<input type="file" data-pus-unggah="musik" accept="audio/*" multiple hidden /></label></div>
      <h3>SFX</h3><div class="pus-list">${P.saya.sfx.map(baris).join("") || `<p class="muted">Belum ada.</p>`}</div>
      <h3>Musik</h3><div class="pus-list">${P.saya.musik.map(baris).join("") || `<p class="muted">Belum ada.</p>`}</div>`;
  }
  $("#view").innerHTML = `<div class="card">
    <div class="card-head"><h2>🎧 Pustaka aset</h2><div class="inline"><input id="pus-cari" placeholder="cari… (mis. whoosh, kertas, piano)" value="${esc(u.cari)}" /><label class="inline" style="gap:4px"><input type="checkbox" id="pus-fav" ${u.fav ? "checked" : ""} /> ★ saja</label></div></div>
    <div class="pus-tabs">${tabs.map(([k, n]) => `<button class="btn ${u.tab === k ? "primary" : "ghost"}" data-pus-tab="${k}">${n}</button>`).join("")}</div>
    ${isi}<audio id="pus-audio" hidden></audio></div>`;
};
document.addEventListener("click", async (e) => {
  if (location.hash !== "#/pustaka") return;
  const tn = e.target.closest("[data-trans-nilai]");
  if (tn) {
    const jenis = tn.dataset.transJenis;
    const T = S.transisi || { suka: [], tolak: [] };
    const sekarang = T.suka.includes(jenis) ? "suka" : T.tolak.includes(jenis) ? "tolak" : null;
    const nilai = sekarang === tn.dataset.transNilai ? null : tn.dataset.transNilai; // klik lagi = batal
    const r = await api("/api/transisi", { method: "POST", body: JSON.stringify({ jenis, nilai }) }).catch((er) => (alert(er.message), null));
    if (r) S.transisi = { ...T, suka: r.suka, tolak: r.tolak };
    renderPustaka();
    return;
  }
  const t = e.target.closest("[data-pus-tab],[data-pus-kat],[data-pus-mood],[data-pus-play],[data-pus-fav],[data-pus-trans]");
  if (!t) return;
  const a = $("#pus-audio");
  if (t.dataset.pusTab) S.pus.tab = t.dataset.pusTab;
  else if (t.dataset.pusKat !== undefined) S.pus.kat = t.dataset.pusKat;
  else if (t.dataset.pusMood !== undefined) S.pus.mood = t.dataset.pusMood;
  else if (t.dataset.pusPlay) {
    const src = pusUrl(t.dataset.pusPlay);
    if (a.dataset.src === src && !a.paused) {
      a.pause();
      t.textContent = "▶";
      return;
    }
    document.querySelectorAll("[data-pus-play]").forEach((b) => (b.textContent = "▶"));
    a.src = src;
    a.dataset.src = src;
    a.play().catch(() => {});
    t.textContent = "⏸";
    a.onended = () => (t.textContent = "▶");
    return;
  } else if (t.dataset.pusFav) {
    const on = !S.pustaka.favorit.includes(t.dataset.pusFav);
    const r = await api("/api/pustaka/favorit", { method: "POST", body: JSON.stringify({ id: t.dataset.pusFav, on }) });
    S.pustaka.favorit = r.favorit;
    t.textContent = on ? "★" : "☆";
    return;
  } else if (t.dataset.pusTrans) {
    const v = $("#pus-trans-video");
    if (v) {
      v.currentTime = Number(t.dataset.pusTrans);
      v.play().catch(() => {});
    }
    return;
  }
  renderPustaka();
});
document.addEventListener("change", async (e) => {
  if (location.hash !== "#/pustaka") return;
  const t = e.target;
  if (t.id === "pus-fav") {
    S.pus.fav = t.checked;
    return renderPustaka();
  }
  if (t.dataset?.pusUbah) {
    await api("/api/pustaka/mood", { method: "POST", body: JSON.stringify({ id: t.dataset.pusUbah, mood: t.value }) });
    S.pustaka = null;
    toast("Mood lagu disimpan");
    return renderPustaka();
  }
  if (t.dataset?.pusUnggah && t.files?.length) {
    for (const f of t.files) await fetch(`/api/pustaka/unggah?jenis=${t.dataset.pusUnggah}&nama=${encodeURIComponent(f.name)}`, { method: "POST", body: f });
    S.pustaka = null;
    toast(`${t.files.length} file ditambahkan`);
    return renderPustaka();
  }
  if (t.id === "pus-musik-zip" && t.files?.[0]) {
    toast("Memasang paket musik…");
    const r = await fetch("/api/pustaka/pasang-musik", { method: "POST", body: t.files[0] }).then((x) => x.json());
    if (r.error) return toast(r.error, true);
    toast(`✔ ${r.jumlah} lagu "${r.mood}" terpasang`);
    S.pustaka = null;
    return renderPustaka();
  }
});
document.addEventListener("input", (e) => {
  if (location.hash !== "#/pustaka" || e.target.id !== "pus-cari") return;
  S.pus.cari = e.target.value;
  clearTimeout(S.pusT);
  S.pusT = setTimeout(async () => {
    await renderPustaka();
    const c = $("#pus-cari");
    c.focus();
    c.setSelectionRange(c.value.length, c.value.length);
  }, 250);
});

const route = async () => {
  const pm = $("#pmenu");
  if (pm) pm.open = false;
  const [, kind, slug, step] = location.hash.split("/");
  if (kind === "setup") {
    S.slug = null;
    S.detail = null;
    paintStudioTheme();
    await loadSetup();
    renderSetup();
    renderSide();
    return;
  }
  if (S.meta?.edition === "kit" && (!S.setup?.license?.ok || !S.setup?.done)) {
    location.hash = "#/setup";
    return;
  }
  if (kind === "pustaka") {
    S.slug = null;
    S.detail = null;
    paintStudioTheme();
    if (!S.es || S.es.url.includes("slug=")) connect(null);
    await renderPustaka();
    renderSide();
    return;
  }
  if (kind === "galeri") {
    S.slug = null;
    S.detail = null;
    paintStudioTheme("geografi-3d");
    if (!S.es || S.es.url.includes("slug=")) connect(null);
    await renderGaleri();
    renderSide();
    return;
  }
  if (kind === "baru") {
    S.slug = null;
    S.detail = null;
    paintStudioTheme();
    if (!S.es || S.es.url.includes("slug=")) connect(null);
    if (slug === "suara") renderNewSuara();
    else renderNewNaskah();
    renderSide();
    return;
  }
  if (kind === "p" && slug) {
    if (slug !== S.slug) {
      S.slug = slug;
      S.detail = null;
      S.dirty = false;
      connect(slug);
    }
    S.step = step || null;
    await refresh(true);
  } else {
    S.slug = null;
    S.detail = null;
    paintStudioTheme();
    if (!S.es || S.es.url.includes("slug=")) connect(null);
    await loadList();
    renderHome();
    if (S.bukaProyekBaru) {
      S.bukaProyekBaru = false;
      setTimeout(() => openNew(), 400);
    }
  }
  renderSide();
};

const init = async () => {
  // bersihkan gambar rusak tanpa inline onerror (mendukung CSP ketat)
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img?.tagName !== "IMG") return;
    if (img.id === "brand-logo-img") img.remove();
    else if (img.closest(".sp-media")) img.style.display = "none";
  }, true);
  S.meta = await api("/api/meta");
  paintStaleBanner(!!S.meta.serverStale);
  S.styles = await api("/api/styles").catch(() => ({ default: "sinematik-manekin", styles: [{ id: "sinematik-manekin", name: "Sinematik · Manekin", icon: "🎬" }] }));
  paintStudioTheme();
  if (S.meta.edition === "kit") {
    document.title = S.meta.product;
    $("#btn-setup").hidden = false;
    await loadSetup();
    autoCekUpdate().catch(() => {});
  }
  // navigasi dipasang PALING DULU: tanpa ini, galat saat memuat (mis. lisensi belum aktif) membuat tombol
  // "Pengaturan awal" mati (perbaikan 2026-12-16)
  window.addEventListener("hashchange", route);
  // edisi jual belum berlisensi/belum selesai diatur: langsung ke Pengaturan awal (daftar proyek dikunci server)
  if (S.meta.edition === "kit" && (!S.setup?.license?.ok || !S.setup?.done)) {
    if (location.hash !== "#/setup") location.hash = "#/setup";
    else await route();
    return startTimers();
  }
  await loadList().catch(() => {});
  await route();
  startTimers();
};

const startTimers = () => {
  // daftar proyek & timer job tetap segar
  if (S.timers) return;
  S.timers = true;
  setInterval(() => {
    loadList().catch(() => {});
    api("/api/ai").then((a) => (S.meta.ai = a)).catch(() => {});
    api("/api/job").then((j) => paintStaleBanner(!!j?.serverStale)).catch(() => {});
    if (S.job?.running) {
      paintJob();
      if (S.slug && S.job.slug === S.slug && (S.step === "video" || S.step === "review")) refresh().catch(() => {});
    }
  }, 5000);
};
init().catch((e) => ($("#view").innerHTML = `<div class="card empty">Gagal memuat: ${esc(e.message)}</div>`));

// alur "Sudah punya MP3": ulangi transkripsi (kode) → lanjut otomatis ke animasi & render
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-transkrip-suara]");
  if (!b || !S.detail) return;
  e.preventDefault();
  b.disabled = true;
  try {
    const r = await api(`/api/projects/${S.detail.slug}/transkrip-suara`, { method: "POST", body: "{}" });
    toast(r.antre ? `🕒 Transkripsi masuk antrean #${r.posisi} · animasi & render menyusul otomatis` : "Transkripsi dimulai — animasi & render menyusul otomatis");
    await refresh();
  } catch (err) {
    toast(err.message, true);
    b.disabled = false;
  }
});
