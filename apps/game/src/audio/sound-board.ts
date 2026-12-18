import {
  ACTIVITIES,
  AudioDirector,
  AudioEngine,
  BUSES,
  buildCue,
  CUES,
  DEFAULT_VOLUME,
  EMOTIONS,
  MATERIALS,
  MusicPlayer,
  PHASES,
  recipeDuration,
  recipePeak,
  STATUS_CUE,
  VariantCycler,
  ZONES,
  type ActivityKind,
  type BusId,
  type CueId,
  type CueParams,
  type DayPhase,
  type Emotion,
  type SizeClass,
  type SoundMaterial,
  type VoiceKind,
  type VolumeSettings,
  type ZoneKind,
} from "@minik/audio";
import type { PlacementStatus } from "@minik/core";

/**
 * Sound board (developer page): plays every procedural sound one by one; the product owner
 * gives listening sign-off here (docs/34 §3.12, G8). Does not touch game state.
 */

let volume: VolumeSettings = { ...DEFAULT_VOLUME, levels: { ...DEFAULT_VOLUME.levels } };
const engine = new AudioEngine({ volume });
engine.attachUnlock(document);
engine.attachLifecycle(document);
const director = new AudioDirector({ play: (id, p, o) => void engine.play(id, p, o ?? {}), duck: (k, h) => engine.duck(k, h) }, { ref: () => undefined }, () => performance.now() / 1000);
const variants = new VariantCycler();
const music = new MusicPlayer(engine, { seed: 2026, context: { zone: "island", phase: "day", activity: null, editor: false } });

const board = document.getElementById("board")!;
const info = document.createElement("div");
info.className = "info";

const BUS_NAMES: Record<BusId, string> = { music: "Müzik", ambience: "Ambiyans", ui: "Arayüz", build: "İnşa", character: "Karakter", environment: "Çevre", event: "Etkinlik" };
const MATERIAL_NAMES: Record<SoundMaterial, string> = { wood: "Tahta", stone: "Taş", metal: "Metal", fabric: "Kumaş", glass: "Cam", clay: "Kil", plant: "Bitki", paper: "Kâğıt", toy: "Oyuncak" };
const SIZE_NAMES: Record<SizeClass, string> = { small: "Küçük", medium: "Orta", large: "Büyük", building: "Bina" };
const STATUS_GROUP: Record<PlacementStatus, "green" | "yellow" | "red" | "purple"> = {
  VALID: "green",
  WARNING: "yellow",
  OVERLAPPING: "yellow",
  INTERSECTING: "red",
  OCCUPIED: "red",
  RESERVED: "red",
  BLOCKED: "red",
  OUTSIDE_ISLAND: "red",
  FLOATING: "purple",
  UNSUPPORTED: "purple",
};
const EMOTION_NAMES: Record<Emotion, string> = { greet: "Selam", question: "Soru", joy: "Sevinç", thanks: "Teşekkür", surprise: "Şaşkınlık", think: "Düşünme", bye: "Hoşça kal" };
const ZONE_NAMES: Record<ZoneKind, string> = { island: "Ada (etiketsiz)", home: "Yuva", nature: "Doğa", knowledge: "Bilgi", art: "Sanat", movement: "Hareket", community: "Topluluk", shore: "Su kıyısı" };
const PHASE_NAMES: Record<DayPhase, string> = { sunrise: "Gün doğumu", day: "Gündüz", sunset: "Gün batımı", night: "Gece" };
const ACTIVITY_NAMES: Record<ActivityKind, string> = { sport: "Spor", reading: "Okuma", craft: "Zanaat", music: "Müzik", garden: "Bahçe" };

let size: SizeClass = "medium";

function describe(id: CueId, p: CueParams): void {
  const r = buildCue(id, p);
  const def = CUES[id];
  info.textContent = `${id}  yol=${def.bus}  öncelik=${def.priority}  süre=${recipeDuration(r).toFixed(2)} sn  tepe=${(20 * Math.log10(Math.max(1e-6, recipePeak(r)))).toFixed(1)} dBFS  katman=${r.layers.length}  görsel=${def.visualCue}`;
}

function play(id: CueId, p: CueParams = {}): void {
  if (engine.status !== "running") void engine.unlock();
  const def = CUES[id];
  const params: CueParams = def.vary ? { ...p, variant: p.variant ?? variants.take(`${id}:${p.material ?? ""}`) } : p;
  engine.play(id, params);
  describe(id, params);
}

function section(title: string, hint: string): HTMLElement {
  const s = document.createElement("section");
  const h = document.createElement("h2");
  h.textContent = title;
  const p = document.createElement("p");
  p.className = "hint";
  p.textContent = hint;
  s.append(h, p);
  board.appendChild(s);
  return s;
}

function row(parent: HTMLElement, label: string): HTMLElement {
  const r = document.createElement("div");
  r.className = "row";
  const l = document.createElement("span");
  l.className = "label";
  l.textContent = label;
  r.appendChild(l);
  parent.appendChild(r);
  return r;
}

function button(parent: HTMLElement, label: string, fn: () => void, cls = ""): HTMLButtonElement {
  const b = document.createElement("button");
  b.textContent = label;
  if (cls) b.className = cls;
  b.onclick = fn;
  parent.appendChild(b);
  return b;
}

function select<T extends string>(parent: HTMLElement, options: readonly T[], names: Record<T, string>, value: T, onChange: (v: T) => void): HTMLSelectElement {
  const s = document.createElement("select");
  for (const o of options) {
    const opt = document.createElement("option");
    opt.value = o;
    opt.textContent = names[o];
    s.appendChild(opt);
  }
  s.value = value;
  s.onchange = () => onChange(s.value as T);
  parent.appendChild(s);
  return s;
}

// ---------- Top bar: unlock and volume sliders ----------
document.getElementById("unlock")!.onclick = () => void engine.unlock();
const statusEl = document.getElementById("status")!;
const sliders = document.getElementById("sliders")!;
const addSlider = (name: string, get: () => number, set: (v: number) => void): void => {
  const l = document.createElement("label");
  const t = document.createElement("span");
  t.textContent = name;
  const input = document.createElement("input");
  input.type = "range";
  input.min = "0";
  input.max = "100";
  input.value = String(get());
  const out = document.createElement("span");
  out.textContent = input.value;
  input.oninput = () => {
    out.textContent = input.value;
    set(Number(input.value));
    engine.setVolume(volume);
    music.refresh();
  };
  l.append(t, input, out);
  sliders.appendChild(l);
};
addSlider("Ana ses", () => volume.master, (v) => (volume = { ...volume, master: v }));
for (const b of BUSES) addSlider(BUS_NAMES[b], () => volume.levels[b], (v) => (volume = { ...volume, levels: { ...volume.levels, [b]: v } }));

// ---------- Material sounds ----------
{
  const s = section("Malzeme sesleri", "Her nesne malzemesine göre ses çıkarır. Her basışta 4 varyanttan sıradaki çalar (perde +/- 1 yarım ton, kazanç +/- 1.5 dB).");
  const sz = row(s, "Boyut");
  select(sz, ["small", "medium", "large", "building"] as const, SIZE_NAMES, size, (v) => (size = v));
  for (const m of MATERIALS) {
    const r = row(s, MATERIAL_NAMES[m]);
    button(r, "Al", () => play("build.pickup", { material: m, size }));
    button(r, "Bırak", () => play("build.place", { material: m, size }));
    button(r, "Soket", () => play("build.snap", { material: m, size }));
    button(r, "Düzelt", () => play("build.fix", { material: m, size }));
    button(r, "Toplama", () => play("env.gather", { material: m }));
  }
  const lad = row(s, "Tırmanan dizi");
  const ladder = (m: SoundMaterial, n: number, gap: number): void => {
    for (let i = 0; i < n; i++) {
      setTimeout(() => play("build.place", { material: m, size, ladderStep: director.ladder.next(performance.now() / 1000) }), i * gap * 1000);
    }
  };
  button(lad, "8 tahta, hızlı", () => ladder("wood", 8, 0.35));
  button(lad, "10 taş (tavanda kalır)", () => ladder("stone", 10, 0.35));
  button(lad, "Oyuncak blok", () => ladder("toy", 8, 0.3));
  button(lad, "Ara ver (sıfırla)", () => director.ladder.reset());
}

// ---------- 10 placement states ----------
{
  const s = section(
    "Yerleştirme durumları (10)",
    "Her durumun kendi sesi var. Kırmızı durumlar alçak ve tok, mor durumlar havadar ve yükselen, sarı durumlar yumuşak ve kısa. Gözü kapalı dinleyip grupları ayırt etmeyi deneyin.",
  );
  const legend = document.createElement("div");
  legend.className = "legend";
  legend.innerHTML = '<span><i style="background:var(--green)"></i>geçerli</span><span><i style="background:var(--yellow)"></i>sarı</span><span><i style="background:var(--red)"></i>kırmızı</span><span><i style="background:var(--purple)"></i>mor</span>';
  s.appendChild(legend);
  const r = row(s, "Durum");
  for (const st of Object.keys(STATUS_CUE) as PlacementStatus[]) button(r, st, () => play(STATUS_CUE[st]), STATUS_GROUP[st]);
  const g = row(s, "Sırayla");
  const seq = (list: PlacementStatus[]): void => list.forEach((st, i) => setTimeout(() => play(STATUS_CUE[st]), i * 900));
  button(g, "Kırmızılar", () => seq(["INTERSECTING", "OCCUPIED", "RESERVED", "BLOCKED", "OUTSIDE_ISLAND"]));
  button(g, "Morlar", () => seq(["FLOATING", "UNSUPPORTED"]));
  button(g, "Sarılar", () => seq(["WARNING", "OVERLAPPING"]));
  button(g, "Onaylı yerleştirme (tahta + dizi 1)", () => play("build.place", { material: "wood", ladderStep: 1 }));
}

// ---------- UI ----------
{
  const s = section("Arayüz", "Tek arayüz çalgısı (yumuşak ahşap + keçe), müziğin tonunda. Olmadı tınısı yumuşak ve alçaktır; yanlış zili yoktur.");
  const r = row(s, "Düğmeler");
  const ui: Array<[string, CueId, CueParams?]> = [
    ["Dokunuş", "ui.tap"],
    ["Seçim (pıt)", "ui.select"],
    ["Onay", "ui.confirm"],
    ["İptal", "ui.cancel"],
    ["Alt sayfa aç", "ui.sheet_open"],
    ["Alt sayfa kapa", "ui.sheet_close"],
    ["Olmadı", "ui.denied"],
    ["Bütçe dolu (kavanoz)", "ui.budget_full"],
    ["Deklanşör", "ui.shutter"],
  ];
  for (const [label, id, p] of ui) button(r, label, () => play(id, p ?? {}));
  const t = row(s, "Sekme");
  for (let i = 1; i <= 4; i++) button(t, `Sekme ${i}`, () => play("ui.tab", { tab: i }));
  const w = row(s, "Ödül");
  for (const n of [1, 5, 20, 100, 1000]) button(w, `${n}`, () => play("ui.reward", { amount: n }));
}

// ---------- Construction ----------
{
  const s = section("İnşa araçları", "Döndür, ölçekle, çoğalt, aynala, boya, sakla, sil, geri al / yinele ve kutudan çıkma.");
  const r = row(s, "Araçlar");
  const tools: Array<[string, CueId]> = [
    ["Döndür", "build.rotate"],
    ["Adım tıkı", "build.step"],
    ["Yüzey yakalama", "build.surface_snap"],
    ["Çoğalt", "build.duplicate"],
    ["Aynala", "build.mirror"],
    ["Boya", "build.paint"],
    ["Sakla", "build.store"],
    ["Sil", "build.trash"],
    ["Geri al", "build.undo"],
    ["Yinele", "build.redo"],
    ["Jest iptali", "build.cancel"],
  ];
  for (const [label, id] of tools) button(r, label, () => play(id));
  const sc = row(s, "Ölçek adımı");
  for (let st = -4; st <= 4; st++) button(sc, `${st > 0 ? "+" : ""}${st}`, () => play("build.scale", { step: st }));
  const big = row(s, "Kutlamalı");
  button(big, "Bitir (pişir)", () => play("build.finish"));
  button(big, "Kutudan çıkma", () => play("build.unbox", { material: "wood" }));
  button(big, "Yükseltme", () => play("build.upgrade", { material: "stone" }));
}

// ---------- Ambience and celebrations ----------
{
  const s = section("Çevre ve kutlamalar", "Toplama sesleri ve 2-4 sn'lik kutlama cümleleri; hepsi müzikle aynı tonda, müziği kesmeden üstüne biner.");
  const r = row(s, "Toplama");
  button(r, "Odun", () => play("env.gather_wood"));
  button(r, "Taş", () => play("env.gather_stone"));
  const e = row(s, "Kutlama");
  button(e, "Seviye atlama", () => {
    engine.duck("celebration", 2.6);
    play("event.level_up");
    setTimeout(() => play("event.confetti"), 600);
  });
  button(e, "Kâğıt konfeti", () => play("event.confetti"));
  button(e, "Parsel açma", () => play("event.parcel"));
  button(e, "İnci", () => play("event.pearl"));
}

// ---------- Murmur language ----------
{
  const s = section("Mırıltı dili", "Karakterler sözcük değil hece dizisiyle konuşur; her karakterin sesi tohumundan gelir, her dilde aynıdır. Aynı tohum + satır her zaman aynı mırıltıyı verir.");
  let kind: VoiceKind = "adult";
  let seed = 184467;
  let syllables = 5;
  let line = 1;
  const c = row(s, "Ses");
  select(c, ["child", "adult", "elder", "player"] as const, { child: "Çocuk", adult: "Yetişkin", elder: "Usta", player: "Oyuncu" }, kind, (v) => (kind = v));
  const seedIn = document.createElement("input");
  seedIn.type = "number";
  seedIn.value = String(seed);
  seedIn.onchange = () => (seed = Number(seedIn.value) | 0);
  c.appendChild(seedIn);
  button(c, "Yeni karakter", () => {
    seed = (Math.random() * 1e6) | 0;
    seedIn.value = String(seed);
  });
  const sy = document.createElement("input");
  sy.type = "number";
  sy.min = "3";
  sy.max = "9";
  sy.value = String(syllables);
  sy.onchange = () => (syllables = Number(sy.value) | 0);
  c.appendChild(sy);
  const er = row(s, "Duygu");
  for (const e of EMOTIONS) {
    button(er, EMOTION_NAMES[e], () => {
      if (engine.status !== "running") void engine.unlock();
      line++;
      director.murmur(seed, e, syllables, line, kind);
      describe("char.murmur", { voiceSeed: seed, emotion: e, syllables, lineSeed: line, voiceKind: kind });
    });
  }
  const ex = row(s, "Ünlem");
  button(ex, "Oyuncu ünlemi", () => play("char.exclaim", { voiceSeed: seed, lineSeed: ++line }));
}

// ---------- Layered music ----------
{
  const s = section(
    "Katmanlı müzik",
    "Üretken pentatonik müzik: temel + bölge + gün evresi + etkinlik katmanı (temel + en çok 2). Kalıplar art arda yinelenmez; 3-5 kalıptan sonra 20-40 sn nefes. Bölge değişimi 4 sn sonra, geçişler 2 ölçü.",
  );
  const r = row(s, "Çalma");
  const startBtn = button(r, "Başlat", () => {
    if (engine.status !== "running") void engine.unlock();
    music.start();
  });
  button(r, "Durdur", () => music.stop());
  startBtn.className = "primary";
  const z = row(s, "Bölge");
  select(z, ZONES, ZONE_NAMES, "island", (v) => music.setContext({ zone: v }));
  select(z, PHASES, PHASE_NAMES, "day", (v) => music.setContext({ phase: v }));
  const acts = ["none", ...ACTIVITIES] as const;
  select(z, acts, { none: "Etkinlik yok", ...ACTIVITY_NAMES }, "none", (v) => music.setContext({ activity: v === "none" ? null : v }));
  const ed = button(z, "Editör kipi", () => {
    const on = !music.conductor.context.editor;
    music.setContext({ editor: on });
    ed.classList.toggle("on", on);
    if (on) engine.duck("editor", Number.POSITIVE_INFINITY);
    else engine.unduck("editor");
  });
}

const infoSection = section("Son çalınan", "Reçete özeti: süre, tepe (en çok -6 dBFS), katman sayısı ve görsel karşılık.");
infoSection.appendChild(info);

setInterval(() => {
  const c = music.conductor.context;
  statusEl.innerHTML = `bağlam <b>${engine.status}</b> · etkin ses <b>${engine.activeVoices}</b> · atılan ${engine.droppedVoices} · müzik <b>${music.running ? "çalıyor" : music.playing ? "bekliyor" : "kapalı"}</b> (${ZONE_NAMES[c.zone]}, ${PHASE_NAMES[c.phase]}${c.activity ? ", " + ACTIVITY_NAMES[c.activity] : ""}) · nota ${music.stats.played}`;
}, 400);
