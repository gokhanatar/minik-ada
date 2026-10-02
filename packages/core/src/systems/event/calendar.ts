import type { EventWindow } from "@minik/schema";

/**
 * Etkinlik takvimi (docs/28 §3.3-3.4, §3.7). Core `Date` kullanmaz: cihazın yerel takvim tarihi
 * dışarıdan tarih parçaları olarak verilir (systems/world `DateParts` deseni) ve komut yüküne
 * yazılır; yeniden oynatma aynı sonucu üretir. Bütün hesap tamsayıdır.
 */

export interface EventDate {
  year: number;
  /** 1..12 */
  month: number;
  /** 1..31 */
  day: number;
  /** Platformun bildiği yarımküre; `hemisphereFlip` pencereleri için (yoksa kuzey). */
  hemisphere?: "north" | "south";
}

const DAY_MS = 86_400_000;

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  return m === 2 ? (isLeap(y) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31;
}

export function validDate(d: EventDate): boolean {
  return Number.isInteger(d.year) && Number.isInteger(d.month) && Number.isInteger(d.day) && d.month >= 1 && d.month <= 12 && d.day >= 1 && d.day <= daysInMonth(d.year, d.month);
}

/** 1970-01-01'den bu yana gün (H. Hinnant, tamsayı): takvim farkı yıl geçişinde süreklidir. */
export function dayNumber(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export const dayOf = (d: EventDate): number => dayNumber(d.year, d.month, d.day);

/** Pencerenin `year` yılında başlayan örneği: [ilk gün, son gün] (iki uç dahil). */
export function windowRange(w: EventWindow, year: number, hemisphere: "north" | "south" = "north"): [number, number] {
  let m = w.startMonth;
  if (w.hemisphereFlip && hemisphere === "south") {
    m += 6;
    if (m > 12) m -= 12;
  }
  const day = Math.min(w.startDay, daysInMonth(year, m));
  const start = dayNumber(year, m, day);
  return [start, start + w.days - 1];
}

/** Tarih bir pencere örneğinin içindeyse örneğin yılı (pencerenin başladığı yıl), değilse null. */
export function windowYearAt(w: EventWindow, date: EventDate): number | null {
  const d = dayOf(date);
  for (const y of [date.year, date.year - 1]) {
    const [s, e] = windowRange(w, y, date.hemisphere);
    if (s <= d && d <= e) return y;
  }
  return null;
}

/** Tarihten önce tamamen bitmiş en son pencere örneğinin yılı. */
export function lastEndedYear(w: EventWindow, date: EventDate): number {
  const d = dayOf(date);
  for (let y = date.year; y > date.year - 3; y--) if (windowRange(w, y, date.hemisphere)[1] < d) return y;
  return date.year - 3;
}

/** Haftalık tema epoku (docs/28 §8): 1970-01-05 pazartesi. */
export const EPOCH_MONDAY = dayNumber(1970, 1, 5);

/** Pazartesi başlangıçlı sürekli hafta indeksi (yıl geçişinde tekrar etmez). */
export const weekOfDay = (day: number): number => Math.floor((day - EPOCH_MONDAY) / 7);
export const weekOf = (date: EventDate): number => weekOfDay(dayOf(date));
/** Duvar saati ms -> hafta (kayıt oluşturma anı; UTC günü, bir günlük kayma kabul, docs/28 §3.3-1). */
export const weekOfMs = (ms: number): number => weekOfDay(Math.floor(ms / DAY_MS));

/** Listede hafta konumu (`mod liste uzunluğu`; docs/28 §3.7: 52). */
export const themeSlot = (week: number, len: number): number => (len <= 0 ? 0 : ((week % len) + len) % len);

/**
 * Sikke ölçek çarpanı `g(AS) = 1,20^(AS-1)` (docs/24 §3.5) Q16 sabit noktada; her adım tabana
 * yuvarlanır (belirleyici). `r5(k * g(AS))`: 5'in en yakın katı, en az 5.
 */
export function gQ16(as: number): number {
  let g = 65536;
  for (let i = 1; i < Math.max(1, Math.trunc(as)); i++) g = Math.floor((g * 6) / 5);
  return g;
}

export function r5g(as: number, num: number, den = 1): number {
  const x = num * gQ16(as);
  const unit = 5 * 65536 * den;
  return Math.max(5, Math.floor((2 * x + unit) / (2 * unit)) * 5);
}
