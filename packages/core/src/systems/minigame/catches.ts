/**
 * Balık ve kabuk tablosu (docs/26 §3.2-3, docs/23 §3.2). Koşullu girdilerin tamamı belirlenimcidir:
 * gün evresi, hava ve mevsim kümesi aday listesini kurar; aday seçimi çekirdek Rng ile yapılır.
 * Her koşul birleşiminde en az iki sürekli aday vardır: "boş çekiş" ve kaçırma yoktur.
 * Kimlikler içerikte (`item.sea.*`) tanımlıdır; testkit tabloyu içerikle karşılaştırır.
 */

export const PHASE_BIT = { sunrise: 1, day: 2, sunset: 4, night: 8 } as const;
export const WEATHER_BIT = { clear: 1, rain: 2, snow: 4, fog: 8 } as const;
/** Mevsim sırası world.SEASONS ile aynı: 0 ilkbahar, 1 yaz, 2 sonbahar, 3 kış. */
export const SEASON_BIT = [1, 2, 4, 8] as const;
export const ANY = 15;

export interface CatchDef {
  id: string;
  phases: number;
  weather: number;
  seasons: number;
}

const P = PHASE_BIT;
const W = WEATHER_BIT;
const c = (id: string, phases = ANY, weather = ANY, seasons = ANY): CatchDef => ({ id, phases, weather, seasons });

export const FISH: readonly CatchDef[] = [
  c("item.sea.fish_01"),
  c("item.sea.fish_02"),
  c("item.sea.fish_03", P.sunrise | P.day, W.clear),
  c("item.sea.fish_04", P.sunset | P.night),
  c("item.sea.fish_05", P.night, W.clear | W.fog, SEASON_BIT[0] | SEASON_BIT[1]),
  c("item.sea.fish_06", ANY, W.rain),
  c("item.sea.fish_07", P.sunrise | P.day, ANY, SEASON_BIT[2] | SEASON_BIT[3]),
  c("item.sea.fish_08", ANY, W.snow | W.fog, SEASON_BIT[3]),
];

export const SHELLS: readonly CatchDef[] = [
  c("item.sea.shell_01"),
  c("item.sea.shell_02", P.sunrise | P.day),
  c("item.sea.shell_03", P.sunset | P.night),
  c("item.sea.shell_04", ANY, W.rain | W.fog),
];

export const RECORD_COUNT = 12;
export const recordId = (pattern: number): string => `item.music.record_${String(pattern + 1).padStart(2, "0")}`;
/** Gündüz plakları (0..5) temel kalıbı, gece plakları (6..11) bölge tınısını açar. */
export const NIGHT_ZONES: readonly number[] = [0, 1, 2, 3, 4, 7];

export function candidates(table: readonly CatchDef[], phase: keyof typeof PHASE_BIT, weather: keyof typeof WEATHER_BIT, season: number): CatchDef[] {
  const ps = P[phase];
  const ws = W[weather];
  const ss = SEASON_BIT[((season % 4) + 4) % 4]!;
  return table.filter((d) => (d.phases & ps) !== 0 && (d.weather & ws) !== 0 && (d.seasons & ss) !== 0);
}
