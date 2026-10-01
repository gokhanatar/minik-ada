import type { SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { hash32 } from "../../shared/rng";

/**
 * Dünya zamanı (docs/08 §3.12, K16): 40 dakikalık döngü yalnızca oynanan sürede (oyun saati, ms) ilerler;
 * gerçek saate bağlı değildir. Hava her oyun günü (tohum, gün sayısı) çiftinden belirleyici seçilir.
 * Mevsim cihaz tarihinden gelir; tarih parçaları dışarıdan verilir (core `Date` kullanmaz, docs/28 §3.3).
 *
 * Evre adları koşul dilindeki adlardır (`day_phase`: sunrise/day/sunset/night, docs/47 §3.4);
 * docs/08 ve docs/35 aynı evreleri dawn/dusk diye anar, ışık anahtarları o adları kullanır.
 */

export type Phase = "sunrise" | "day" | "sunset" | "night";
export type Weather = "clear" | "rain" | "snow" | "fog";
export type Season = "spring" | "summer" | "autumn" | "winter";

export const PHASES: readonly Phase[] = ["sunrise", "day", "sunset", "night"];
/** Ön ayar sırası: Gözlemevi `weather.presets` kapasitesi baştan bu kadarını açar (kar en sonda). */
export const WEATHERS: readonly Weather[] = ["clear", "rain", "fog", "snow"];
export const SEASONS: readonly Season[] = ["spring", "summer", "autumn", "winter"];

const MIN = 60_000;
export const CYCLE_MS = 40 * MIN;
/** Evre başlangıçları (dk): gün doğumu 5, gündüz 18, gün batımı 5, gece 12 (docs/08 §3.12). */
const PHASE_START_MS = [0, 5 * MIN, 23 * MIN, 28 * MIN, CYCLE_MS] as const;
/** docs/35 §4.2 `lut` anahtarları. */
const LIGHT_KEYS: Record<Phase, string> = { sunrise: "lut.dawn_01", day: "lut.day_01", sunset: "lut.dusk_01", night: "lut.night_01" };
/** Doğal hava ağırlıkları; kar yalnızca kış görünümünde (docs/08 §3.12). */
const WEATHER_WEIGHT: Record<Weather, number> = { clear: 12, rain: 4, fog: 2, snow: 4 };
const WEATHER_SALT = 0x5ea7_4e12;
/** Gök Kadranı ile seçilen evrede ışık konumu: evrenin ortası (geçiş render'da 2 sn, docs/35 §3.4). */
const OVERRIDE_T = 512;

export interface ClockPos {
  /** Oyun günü sırası (0'dan). */
  day: number;
  /** Gün içi konum, 0..CYCLE_MS-1. */
  cycleMs: number;
}

interface WorldBranch {
  anchorMs?: number;
}

/**
 * Saat konumu: `meta.clock` son eşitlemedeki (`world.anchorMs`) anlık görüntüdür; üstüne o andan bu yana
 * geçen oyun süresi eklenir. Eşitleme hiç yapılmadıysa çapa 0'dır ve konum doğrudan oyun saatidir.
 */
export function clockAt(root: SaveRoot, gameMs: number): ClockPos {
  const anchor = (root.world as WorldBranch).anchorMs ?? 0;
  const c = root.meta.clock;
  const total = c.dayCount * CYCLE_MS + c.cycleMs + Math.max(0, gameMs - anchor);
  return { day: Math.floor(total / CYCLE_MS), cycleMs: total % CYCLE_MS };
}

export function phaseAtMs(cycleMs: number): Phase {
  for (let i = 0; i < PHASES.length; i++) if (cycleMs < PHASE_START_MS[i + 1]!) return PHASES[i]!;
  return "night";
}

const isPhase = (s: string | undefined): s is Phase => !!s && (PHASES as readonly string[]).includes(s);
const isWeather = (s: string | undefined): s is Weather => !!s && (WEATHERS as readonly string[]).includes(s);

/** Doğal hava: (tohum, gün) -> ağırlıklı seçim. `look` kış değilse kar çıkmaz. */
export function naturalWeather(seed: number, day: number, look: Season | null = null): Weather {
  const pool = WEATHERS.filter((w) => w !== "snow" || look === "winter");
  const sum = pool.reduce((a, w) => a + WEATHER_WEIGHT[w], 0);
  let x = hash32((seed ^ WEATHER_SALT) >>> 0, day) % sum;
  for (const w of pool) {
    if (x < WEATHER_WEIGHT[w]) return w;
    x -= WEATHER_WEIGHT[w];
  }
  return "clear";
}

/** Gün evresi (Gök Kadranı seçimi doğal akışın önüne geçer). */
export function dayPhase(root: SaveRoot, gameMs: number): Phase {
  const o = root.meta.clock.phaseOverride;
  return isPhase(o) ? o : phaseAtMs(clockAt(root, gameMs).cycleMs);
}

export interface SkyState {
  phase: Phase;
  weather: Weather;
  /** Evre ışık/LUT anahtarı (docs/35 §4.2). */
  lightKey: string;
  /** Evre içindeki konum, 0..1023 (ışık yönü ve LUT karışımı için). */
  t: number;
  day: number;
  cycleMs: number;
  phaseOverride: boolean;
  weatherOverride: boolean;
}

export function skyState(root: SaveRoot, gameMs: number, look: Season | null = null): SkyState {
  const pos = clockAt(root, gameMs);
  const po = root.meta.clock.phaseOverride;
  const wo = root.meta.clock.weatherOverride;
  const natural = phaseAtMs(pos.cycleMs);
  const phase = isPhase(po) ? po : natural;
  let t = OVERRIDE_T;
  if (!isPhase(po)) {
    const i = PHASES.indexOf(phase);
    const start = PHASE_START_MS[i]!;
    const len = PHASE_START_MS[i + 1]! - start;
    t = Math.min(1023, Math.floor(((pos.cycleMs - start) * 1024) / len));
  }
  const weather = isWeather(wo) ? wo : naturalWeather(root.meta.rng.seed, pos.day, look);
  return { phase, weather, lightKey: LIGHT_KEYS[phase], t, day: pos.day, cycleMs: pos.cycleMs, phaseOverride: isPhase(po), weatherOverride: isWeather(wo) };
}

export interface DateParts {
  year: number;
  /** 1..12 */
  month: number;
  /** 1..31 */
  day: number;
  /** Platformun bildiği yarımküre (bölge ayarı); `auto` kipinde kullanılır, yoksa kuzey. */
  hemisphere?: "north" | "south";
}

export interface SeasonInfo {
  /** Takvim mevsimi (koşul dili `season`). */
  season: Season;
  /** Ada mevsim görünümü; `fixed` kipinde kapalı (docs/28 §3.3 "Mevsim görünümü: Kapalı"). */
  look: Season | null;
  hemisphere: "north" | "south";
}

/** Meteorolojik mevsim: kuzeyde Mart-Mayıs ilkbahar ... Aralık-Şubat kış; güneyde yarım yıl kaydırılır. */
export function season(root: SaveRoot, date: DateParts): SeasonInfo {
  const mode = root.player.settings.seasonMode;
  const hemisphere = mode === "south" ? "south" : mode === "north" ? "north" : (date.hemisphere ?? "north");
  const m = (((Math.trunc(date.month) - 1) % 12) + 12) % 12;
  const northIx = Math.floor(((m + 10) % 12) / 3); // Mar=0 ilkbahar, Haz=1, Eyl=2, Ara=3
  const ix = hemisphere === "south" ? (northIx + 2) % 4 : northIx;
  const s = SEASONS[ix]!;
  return { season: s, look: mode === "fixed" ? null : s, hemisphere };
}

interface LevelLike {
  unlocks?: { kind: string; key?: string }[];
  capacity?: Record<string, number>;
}

/**
 * Kurulu binaların açtıkları (bina sistemine bağımlı olmadan gevşek okuma). Binanın bir uzmanlığıyla
 * önekli anahtar (`uzmanlık.eylem`) yalnızca bina o uzmanlıktaysa sayılır (Gözlemevi L4, docs/11).
 */
function builtLevels(root: SaveRoot, content: ContentLookup): LevelLike[] {
  const out: LevelLike[] = [];
  for (const b of root.buildings) {
    const id = root.idTable[b.defIx];
    const def = id ? content.get<{ levels?: LevelLike[]; specializations?: { key: string }[] }>(id) : undefined;
    const specs = new Set((def?.specializations ?? []).map((s) => s.key));
    for (const lv of def?.levels?.slice(0, b.level) ?? []) {
      const unlocks = lv.unlocks?.filter((u) => {
        const key = u.key ?? "";
        const prefix = key.slice(0, Math.max(0, key.indexOf(".")));
        return !specs.has(prefix) || prefix === b.spec;
      });
      out.push({ ...lv, ...(unlocks ? { unlocks } : {}) });
    }
  }
  return out;
}

export interface SkyDialAccess {
  phase: boolean;
  /** Seçilebilir hava ön ayarları (WEATHERS sırasıyla). */
  weathers: Weather[];
}

/**
 * Gök Kadranı erişimi (docs/08 §3.12): Gözlemevi L1 evre seçimini (`sky_dial_phase`), L2 hava ön
 * ayarlarını (`sky_dial_weather`, `weather.presets` adet) açar; L4 Hava İstasyonu "hava olayı"
 * (`weather_station.weather_event`, docs/11: kar dahil) bütün havaları açar (docs/63: her koşul erişilebilir).
 * İçerikten okunur; bina kimliği gömülü değil.
 */
export function skyDialAccess(root: SaveRoot, content: ContentLookup): SkyDialAccess {
  let phase = false;
  let weatherOn = false;
  let allWeather = false;
  let presets = 0;
  for (const lv of builtLevels(root, content)) {
    for (const u of lv.unlocks ?? []) {
      if (u.kind === "action" && u.key === "sky_dial_phase") phase = true;
      if (u.kind === "action" && u.key === "sky_dial_weather") weatherOn = true;
      if (u.kind === "action" && u.key === "weather_station.weather_event") allWeather = true;
    }
    presets = Math.max(presets, lv.capacity?.["weather.presets"] ?? 0);
  }
  if (!weatherOn) return { phase, weathers: [] };
  return { phase, weathers: allWeather ? [...WEATHERS] : WEATHERS.slice(0, presets > 0 ? presets : WEATHERS.length) };
}
