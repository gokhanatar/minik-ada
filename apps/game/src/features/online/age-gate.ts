import { AGE_BANDS, bandFromAge, bandFromBirthYear, countryFromLocale, effectiveBand, parseAgeGateResult, rulesFor, type AgeBand, type AgeGateResult, type AudienceMode, type BandRules } from "@minik/schema";

/**
 * LOGIC of the neutral age screen (ADR 0010 item 3; docs/29 §3.6). The screen appears only when an online feature is opened for the FIRST TIME
 * (in the real flow, not on the "Yakında" (coming soon) placeholder). No nudging: there is no default age and no hint. The result on the device is
 * ONLY the age band (+ coarse country code); date of birth, age number and year are never written anywhere.
 * Pure logic: UI and storage are injected (testable). This file contains no SDK.
 */

/** Range shown on the wheel: 4+ (docs/04) ... 99. Fixed ascending order; no preselection. */
export const AGE_WHEEL = { min: 4, max: 99 } as const;

/** Device storage key (only `AgeGateResult`: band + country). */
export const AGE_GATE_KEY = "minik.online.agegate";

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Result on the device. `null` if storage is missing/corrupt (the screen asks again); no read/write ever throws. */
export interface AgeGateStore {
  read(): AgeGateResult | null;
  write(r: AgeGateResult): void;
  clear(): void;
}

export function ageGateStore(storage: KeyValueStore | null): AgeGateStore {
  let memory: AgeGateResult | null = null;
  return {
    read() {
      try {
        const raw = storage?.getItem(AGE_GATE_KEY);
        if (raw) return parseAgeGateResult(JSON.parse(raw));
      } catch {
        // Storage disabled/corrupt: fall back to the in-memory value.
      }
      return memory;
    },
    write(r) {
      memory = r;
      try {
        storage?.setItem(AGE_GATE_KEY, JSON.stringify(r));
      } catch {
        // Storage not writable: stays in memory for the session.
      }
    },
    clear() {
      memory = null;
      try {
        storage?.removeItem(AGE_GATE_KEY);
      } catch {
        // ignore
      }
    },
  };
}

/** Age number choice -> result to write to the device (band + country only). Invalid age -> null. */
export function resultFromAge(age: number, locale: string | undefined): AgeGateResult | null {
  if (age < AGE_WHEEL.min || age > AGE_WHEEL.max) return null;
  const band = bandFromAge(age);
  return band ? { v: 1, band, country: countryFromLocale(locale) } : null;
}

/** Birth year choice (year wheel variant): conservative lower-bound age. The year is not stored. */
export function resultFromBirthYear(year: number, nowYear: number, locale: string | undefined): AgeGateResult | null {
  const band = bandFromBirthYear(year, nowYear);
  return band ? { v: 1, band, country: countryFromLocale(locale) } : null;
}

export type GateDecision =
  /** `kids` mode: the screen is skipped, under-13 rules for everyone. */
  | { need: false; reason: "kids_mode"; band: "under_13"; rules: BandRules }
  /** A result exists on the device: not asked again. */
  | { need: false; reason: "stored"; band: AgeBand; rules: BandRules }
  /** First time: the neutral age screen appears. */
  | { need: true; reason: "first_use" };

/** Whether the screen is needed when an online feature opens (single decision point). */
export function decideGate(mode: AudienceMode, stored: AgeGateResult | null): GateDecision {
  if (mode === "kids") return { need: false, reason: "kids_mode", band: "under_13", rules: rulesFor("kids", "under_13", stored?.country ?? null) };
  if (stored) return { need: false, reason: "stored", band: effectiveBand(mode, stored.band), rules: rulesFor(mode, stored.band, stored.country) };
  return { need: true, reason: "first_use" };
}

/** Wheel values (ascending). The display order is fixed; there is no nudging such as "pick 13+". */
export function wheelAges(): number[] {
  const out: number[] = [];
  for (let a = AGE_WHEEL.min; a <= AGE_WHEEL.max; a++) out.push(a);
  return out;
}

/** Band list for each age band (documentation/tests). */
export const BANDS: readonly AgeBand[] = AGE_BANDS;
