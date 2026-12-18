import type { EventWindow } from "@minik/schema";

/**
 * Event calendar (docs/28 §3.3-3.4, §3.7). Core does not use `Date`: the device's local calendar date
 * is passed in as date parts (the systems/world `DateParts` pattern) and written into the command
 * payload; replay produces the same result. All arithmetic is integer.
 */

export interface EventDate {
  year: number;
  /** 1..12 */
  month: number;
  /** 1..31 */
  day: number;
  /** Hemisphere known to the platform; for `hemisphereFlip` windows (north if absent). */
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

/** Days since 1970-01-01 (H. Hinnant, integer): calendar differences are continuous across year boundaries. */
export function dayNumber(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export const dayOf = (d: EventDate): number => dayNumber(d.year, d.month, d.day);

/** The window's instance starting in year `year`: [first day, last day] (both inclusive). */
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

/** If the date falls inside a window instance, the instance's year (the year the window started); otherwise null. */
export function windowYearAt(w: EventWindow, date: EventDate): number | null {
  const d = dayOf(date);
  for (const y of [date.year, date.year - 1]) {
    const [s, e] = windowRange(w, y, date.hemisphere);
    if (s <= d && d <= e) return y;
  }
  return null;
}

/** Year of the latest window instance that fully ended before the date. */
export function lastEndedYear(w: EventWindow, date: EventDate): number {
  const d = dayOf(date);
  for (let y = date.year; y > date.year - 3; y--) if (windowRange(w, y, date.hemisphere)[1] < d) return y;
  return date.year - 3;
}

/** Weekly theme epoch (docs/28 §8): Monday 1970-01-05. */
export const EPOCH_MONDAY = dayNumber(1970, 1, 5);

/** Continuous week index starting on Monday (does not repeat across years). */
export const weekOfDay = (day: number): number => Math.floor((day - EPOCH_MONDAY) / 7);
export const weekOf = (date: EventDate): number => weekOfDay(dayOf(date));
/** Wall-clock ms -> week (save creation time; UTC day, a one-day drift is accepted, docs/28 §3.3-1). */
export const weekOfMs = (ms: number): number => weekOfDay(Math.floor(ms / DAY_MS));

/** Week position in the list (`mod list length`; docs/28 §3.7: 52). */
export const themeSlot = (week: number, len: number): number => (len <= 0 ? 0 : ((week % len) + len) % len);

/**
 * Coins scale factor `g(AS) = 1.20^(AS-1)` (docs/24 §3.5) in Q16 fixed point; each step rounds down
 * (deterministic). `r5(k * g(AS))`: nearest multiple of 5, at least 5.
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
