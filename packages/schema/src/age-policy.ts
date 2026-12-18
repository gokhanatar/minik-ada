/**
 * Age band and permission policy (ADR 0010 mixed audience; docs/29 §3.6, docs/33 §3.9, docs/backend/parental-consent-vpc.md).
 * PURE logic: the client (age screen, panel), the server (`apps/server`) and the fake server use the SAME rules.
 *
 * Principles:
 *  - The date of birth is never stored anywhere; the result of the age screen is only a BAND.
 *  - Under uncertainty the most protective choice is made (when only the year is known, the lower-bound age is taken; unknown country = 18).
 *  - `audienceMode = "kids"` (Kids Category) applies the under-13 rules to all users; the age screen is skipped.
 */

export const AGE_BANDS = ["under_13", "13_15", "16_17", "adult"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export const isAgeBand = (v: unknown): v is AgeBand => typeof v === "string" && (AGE_BANDS as readonly string[]).includes(v);

// ---- kitle kipi ------------------------------------------------------------------------------------------------------

export const AUDIENCE_MODES = ["mixed", "kids"] as const;
export type AudienceMode = (typeof AUDIENCE_MODES)[number];

/**
 * The SINGLE parsing point (`VITE_AUDIENCE_MODE` and server `MINIK_AUDIENCE_MODE`): empty/missing = `mixed`; `kids` = `kids`;
 * an unrecognized value = `kids` (a typo never drops the user into a less protective mode).
 */
export function parseAudienceMode(v: unknown): AudienceMode {
  if (v === undefined || v === null) return "mixed";
  if (typeof v !== "string") return "kids";
  const s = v.trim().toLowerCase();
  return s === "" || s === "mixed" ? "mixed" : "kids";
}

/** In `kids` mode everyone is subject to the `under_13` rules; the declared band is ignored. */
export function effectiveBand(mode: AudienceMode, declared: AgeBand): AgeBand {
  return mode === "kids" ? "under_13" : declared;
}

// ---- band calculation -----------------------------------------------------------------------------------------------------

/** Age (integer) -> band. Invalid (NaN, negative, > 120, not an integer) -> null. */
export function bandFromAge(age: number): AgeBand | null {
  if (!Number.isInteger(age) || age < 0 || age > 120) return null;
  if (age < 13) return "under_13";
  if (age < 16) return "13_15";
  if (age < 18) return "16_17";
  return "adult";
}

/**
 * Birth YEAR -> band. Since only the year is known, the person is `nowYear - year` or one less; conservatively the
 * LOWER bound (one less) is taken. A future/very old year -> null. The year is not stored on the device; only the band is stored.
 */
export function bandFromBirthYear(year: number, nowYear: number): AgeBand | null {
  if (!Number.isInteger(year) || !Number.isInteger(nowYear) || year > nowYear) return null;
  return bandFromAge(Math.max(0, nowYear - year - 1));
}

// ---- country-based parental consent age ------------------------------------------------------------------------------------

/**
 * Lowest age at which a child may consent to online data processing on their own (ISO 3166-1 alpha-2).
 * WARNING: THE VALUES ARE DESIGN INPUT, NOT LEGAL ADVICE; the pre-1.5 legal review finalises them
 * (`docs/33` §3.10, `docs/backend/compliance-checklist.md` U-08, C-01). A country not in the table gets `DEFAULT_CONSENT_AGE`.
 */
export const CONSENT_AGE_BY_COUNTRY: Readonly<Record<string, number>> = {
  TR: 18, // KVKK: cautious reading, parental consent for under 18
  US: 13, // COPPA
  GB: 13, // UK GDPR / Data Protection Act 2018
  CA: 13,
  AU: 13,
  // EU (GDPR Art. 8; thresholds lowered by member states)
  AT: 14,
  BE: 13,
  BG: 14,
  HR: 16,
  CY: 14,
  CZ: 15,
  DK: 13,
  EE: 13,
  FI: 13,
  FR: 15,
  DE: 16,
  GR: 15,
  HU: 16,
  IE: 16,
  IT: 14,
  LV: 13,
  LT: 14,
  LU: 16,
  MT: 13,
  NL: 16,
  PL: 16,
  PT: 13,
  RO: 16,
  SK: 16,
  SI: 16,
  ES: 14,
  SE: 13,
};

/** Unknown country / no country: the most conservative (parental consent for all minors). */
export const DEFAULT_CONSENT_AGE = 18;

const COUNTRY_RE = /^[A-Z]{2}$/;
export const isCountryCode = (v: unknown): v is string => typeof v === "string" && COUNTRY_RE.test(v);

export function consentAgeFor(country: string | null | undefined): number {
  if (!country) return DEFAULT_CONSENT_AGE;
  const c = country.toUpperCase();
  return CONSENT_AGE_BY_COUNTRY[c] ?? DEFAULT_CONSENT_AGE;
}

/** `tr-TR` -> `TR`; no region (`tr`) or invalid -> null (no region is invented). */
export function countryFromLocale(locale: string | null | undefined): string | null {
  if (!locale) return null;
  const m = /^[A-Za-z]{2,3}[-_]([A-Za-z]{2})(?:[-_@.].*)?$/.exec(locale.trim());
  return m ? m[1]!.toUpperCase() : null;
}

// ---- band rules --------------------------------------------------------------------------------------------------

/** `parent`: verifiable parental consent (VPC) required. `self`: the person's own consent (single screen, scopes). */
export type ConsentMode = "parent" | "self";

/**
 * Who gives consent for this band + country. Under 13 ALWAYS the parent (COPPA); an adult themselves. 13-17: parent if the
 * band's YOUNGEST age is below the country threshold (safe side when not everyone in the band is at the threshold).
 */
export function consentModeFor(band: AgeBand, country: string | null | undefined): ConsentMode {
  if (band === "under_13") return "parent";
  if (band === "adult") return "self";
  const youngest = band === "13_15" ? 13 : 16;
  return youngest >= consentAgeFor(country) ? "self" : "parent";
}

/** Nickname: under 13 and 13-17 closed set (word picker); adult free text + filter/moderation. */
export type NickMode = "closed" | "free";
export const nickModeFor = (band: AgeBand): NickMode => (band === "adult" ? "free" : "closed");

/** All rules of the band in one place (the panel and the server look at the same table). */
export interface BandRules {
  band: AgeBand;
  consent: ConsentMode;
  nick: NickMode;
  /** Free-text chat/comment: in no band (ready-made stickers only). */
  freeChat: false;
  /** `visibility = public` only for a verified adult. */
  publicAllowed: boolean;
}

export function rulesFor(mode: AudienceMode, declared: AgeBand, country: string | null | undefined): BandRules {
  const band = effectiveBand(mode, declared);
  return { band, consent: consentModeFor(band, country), nick: nickModeFor(band), freeChat: false, publicAllowed: band === "adult" };
}

// ---- age screen result (the ONLY data kept on the device) --------------------------------------------------------------------

/** Result stored on the device: only the band (+ rough country). NO date of birth/age/year. */
export interface AgeGateResult {
  v: 1;
  band: AgeBand;
  country: string | null;
}

export function parseAgeGateResult(raw: unknown): AgeGateResult | null {
  if (raw === null || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o["v"] !== 1 || !isAgeBand(o["band"])) return null;
  const country = o["country"];
  return { v: 1, band: o["band"], country: isCountryCode(country) ? country : null };
}
