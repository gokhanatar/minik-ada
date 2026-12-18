/**
 * Turkish dictionary for variant names: parameter name + value order -> short adjective. Name = adjective(s) + family name
 * (at most 20 graphemes). A parameter not in the dictionary does not become a variant axis (silently skipped, shows up in the report).
 * All text is plain letters (no emoji / symbols, K19).
 */

/** Palette tone order (packages/geo TONES) -> short Turkish color name. */
export const TONE_TR = ["Mercan", "Kayısı", "Bal", "Filiz", "Çimen", "Nane", "Gölet", "Gök", "Lavanta", "Leylak", "Kil", "Çakıl"] as const;

type Ladder = readonly [string, string, string, string, string];

const LADDERS = {
  len: ["Çok kısa", "Kısa", "Orta", "Uzun", "Çok uzun"],
  hgt: ["Çok alçak", "Alçak", "Orta", "Yüksek", "Çok yüksek"],
  hgtPlant: ["Çok bodur", "Bodur", "Orta", "Uzun", "Çok uzun"],
  size: ["Minik", "Küçük", "Orta", "Büyük", "Kocaman"],
  wide: ["Çok dar", "Dar", "Orta", "Geniş", "Çok geniş"],
  amount: ["Çok az", "Az", "Orta", "Bol", "Çok bol"],
  back: ["Bodur", "Alçak", "Orta", "Yüksek", "Çok yüksek"],
} as const satisfies Record<string, Ladder>;
type LadderId = keyof typeof LADDERS;

/** Stepped numbers (stories, legs, candles ...): value -> word. */
const COUNT: Record<number, string> = { 1: "Tekli", 2: "İkili", 3: "Üçlü", 4: "Dörtlü", 5: "Beşli", 6: "Altılı", 7: "Yedili", 8: "Sekizli" };
const FLOORS: Record<number, string> = { 1: "Tek katlı", 2: "İki katlı", 3: "Üç katlı", 4: "Dört katlı" };

/** Ladder param name -> ladder. */
const LADDER_OF: Record<string, LadderId> = {
  heightU: "hgt", poleU: "hgt", postU: "hgt", stemU: "hgt", pillarU: "hgt",
  widthU: "wide", depthU: "wide", spreadU: "wide", spanU: "wide",
  lengthU: "len", armU: "len",
  sizeU: "size", radiusU: "size", stoneU: "size", capU: "size",
  backU: "back",
  fronds: "amount", stalks: "amount", spikes: "amount", leaves: "amount", ripples: "amount", pebbles: "amount", shells: "amount", crystals: "amount",
};
/** Definition-specific ladder (takes precedence): `<name>:<param>`. */
const LADDER_FOR: Record<string, LadderId> = {
  "tropical_hammock:spanU": "len",
  "string_lights:spanU": "len",
};
const COUNT_PARAMS = new Set(["count", "legs", "candles", "pickets", "bars", "planks", "stones", "logs", "towers", "tubes", "pots", "bulbs", "roots"]);
const FLOOR_PARAMS = new Set(["tiers"]);

/** On/off parameters: [value for 0, value for 1]. */
const FLAG: Record<string, readonly [string, string]> = {
  moss: ["Yosunsuz", "Yosunlu"], berries: ["Meyvesiz", "Meyveli"], handle: ["Kulpsuz", "Kulplu"], knob: ["Başlıksız", "Başlıklı"],
  stack: ["Tekli", "İstifli"], pebble: ["Çakılsız", "Çakıllı"], sprout: ["Filizsiz", "Filizli"], roof: ["Çatısız", "Çatılı"],
  rails: ["Korkuluksuz", "Korkuluklu"], parapet: ["Siperliksiz", "Siperlikli"], load: ["Boş", "Yüklü"], flowers: ["Çiçeksiz", "Çiçekli"],
  stove: ["Ocaksız", "Ocaklı"], pitcher: ["Sürahisiz", "Sürahili"], shelf: ["Rafsız", "Raflı"], drawer: ["Çekmecesiz", "Çekmeceli"],
  runner: ["Yolluksuz", "Yolluklu"], tassels: ["Püskülsüz", "Püsküllü"], petals: ["Taçsız", "Taçlı"], nuts: ["Meyvesiz", "Meyveli"],
  lemons: ["Limonsuz", "Limonlu"], fruit: ["Meyvesiz", "Meyveli"], acorns: ["Palamutsuz", "Palamutlu"], carrots: ["Havuçsuz", "Havuçlu"],
  plant: ["Boş", "Bitkili"], bird: ["Kuşsuz", "Kuşlu"], bloom: ["Tomurcuklu", "Çiçekli"], spout: ["Fıskiyesiz", "Fıskiyeli"],
  hat: ["Şapkasız", "Şapkalı"], ears: ["Kulaksız", "Kulaklı"], worn: ["Yeni", "Eskimiş"], flip: ["Sağa bakan", "Sola bakan"],
  brace: ["Çaprazsız", "Çaprazlı"], flagUp: ["Bayrağı inik", "Bayraklı"], backrest: ["Sırtsız", "Sırtlı"], arms: ["Kolçaksız", "Kolçaklı"],
};
/** Parameters with a small range (0..2 ...): name by value order. `<name>:<param>` takes precedence. */
const NAMES: Record<string, readonly string[]> = {
  apples: ["Meyvesiz", "Az elmalı", "Elmalı"],
  lean: ["Dik", "Hafif eğik", "Eğik"],
  tilt: ["Dengeli", "Hafif eğik", "Eğik"],
  droop: ["Gergin", "Hafif sarkık", "Sarkık"],
  drape: ["Kısa saçaklı", "Saçaklı", "Uzun saçaklı"],
  angle: ["Alçak bakışlı", "Orta bakışlı", "Yüksek bakışlı"],
  curve: ["Hafif kıvrık", "Kıvrık", "Çok kıvrık"],
  recline: ["Dik", "Yarı yatık", "Yatık"],
  "cactus_pot:arms": ["Kolsuz", "Tek kollu", "Çift kollu"],
};

const pickIx = (n: number, r: number): number => {
  if (n <= 1) return 2;
  if (n === 2) return r === 0 ? 1 : 3;
  if (n === 3) return r + 1;
  if (n === 4) return [0, 1, 3, 4][r]!;
  if (n === 5) return r;
  return Math.round((r * 4) / (n - 1));
};

export interface ParamAxis {
  /** Parameter name. */
  param: string;
  /** A name for each valid value; values without a name are skipped. */
  labelOf(value: number): string | undefined;
}

/**
 * The parameter's value -> name mapping. `values` = all valid values that land on the steps (ascending);
 * null if not in the dictionary (not an axis).
 */
export function axisFor(recipeName: string, category: string, param: string, values: readonly number[]): ParamAxis | null {
  if (param === "tone" || param === "join" || values.length < 2) return null;
  const key = `${recipeName}:${param}`;
  const byRank = (names: readonly string[]): ParamAxis => ({ param, labelOf: (v) => names[values.indexOf(v)] });
  const names = NAMES[key] ?? NAMES[param];
  if (names && names.length >= values.length) return byRank(names);
  const flag = FLAG[param];
  if (flag && values.length === 2) return byRank(flag);
  if (FLOOR_PARAMS.has(param)) return { param, labelOf: (v) => FLOORS[v] };
  if (COUNT_PARAMS.has(param)) return { param, labelOf: (v) => COUNT[v] };
  const lid = LADDER_FOR[key] ?? LADDER_OF[param];
  if (!lid) return null;
  const ladder: Ladder = lid === "hgt" && category === "plant" ? LADDERS.hgtPlant : LADDERS[lid];
  return { param, labelOf: (v) => ladder[pickIx(values.length, values.indexOf(v))] };
}
