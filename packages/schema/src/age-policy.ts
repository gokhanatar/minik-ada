/**
 * Yaş bandı ve izin politikası (ADR 0010 karma kitle; docs/29 §3.6, docs/33 §3.9, docs/backend/ebeveyn-onayi-vpc.md).
 * SAF mantık: istemci (yaş ekranı, panel), sunucu (`apps/server`) ve sahte sunucu AYNI kuralları kullanır.
 *
 * İlkeler:
 *  - Doğum tarihi hiçbir yerde tutulmaz; yaş ekranının sonucu yalnızca BANT'tır.
 *  - Belirsizlikte en korumalı seçim yapılır (yıl yalnızca bilindiğinde alt sınır yaş alınır; bilinmeyen ülke = 18).
 *  - `audienceMode = "kids"` (Kids Category) tüm kullanıcılara 13 altı kurallarını uygular; yaş ekranı atlanır.
 */

export const AGE_BANDS = ["under_13", "13_15", "16_17", "adult"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export const isAgeBand = (v: unknown): v is AgeBand => typeof v === "string" && (AGE_BANDS as readonly string[]).includes(v);

// ---- kitle kipi ------------------------------------------------------------------------------------------------------

export const AUDIENCE_MODES = ["mixed", "kids"] as const;
export type AudienceMode = (typeof AUDIENCE_MODES)[number];

/**
 * TEK ayrıştırma noktası (`VITE_AUDIENCE_MODE` ve sunucu `MINIK_AUDIENCE_MODE`): boş/yok = `mixed`; `kids` = `kids`;
 * tanınmayan değer = `kids` (yanlış yazım kullanıcıyı daha az korumalı kipe düşürmez).
 */
export function parseAudienceMode(v: unknown): AudienceMode {
  if (v === undefined || v === null) return "mixed";
  if (typeof v !== "string") return "kids";
  const s = v.trim().toLowerCase();
  return s === "" || s === "mixed" ? "mixed" : "kids";
}

/** `kids` kipinde herkes `under_13` kurallarına tabidir; beyan edilen bant yok sayılır. */
export function effectiveBand(mode: AudienceMode, declared: AgeBand): AgeBand {
  return mode === "kids" ? "under_13" : declared;
}

// ---- bant hesabı -----------------------------------------------------------------------------------------------------

/** Yaş (tam sayı) -> bant. Geçersiz (NaN, negatif, > 120, tam sayı değil) -> null. */
export function bandFromAge(age: number): AgeBand | null {
  if (!Number.isInteger(age) || age < 0 || age > 120) return null;
  if (age < 13) return "under_13";
  if (age < 16) return "13_15";
  if (age < 18) return "16_17";
  return "adult";
}

/**
 * Doğum YILI -> bant. Yalnızca yıl bilindiği için kişi `nowYear - year` ya da bir eksik yaşındadır; muhafazakâr olarak
 * ALT sınır (bir eksik) alınır. Gelecek/çok eski yıl -> null. Yıl cihazda saklanmaz; yalnızca bant saklanır.
 */
export function bandFromBirthYear(year: number, nowYear: number): AgeBand | null {
  if (!Number.isInteger(year) || !Number.isInteger(nowYear) || year > nowYear) return null;
  return bandFromAge(Math.max(0, nowYear - year - 1));
}

// ---- ülke bazlı ebeveyn izni yaşı ------------------------------------------------------------------------------------

/**
 * Çocuğun kendi başına çevrim içi veri işleme rızası verebileceği en düşük yaş (ISO 3166-1 alfa-2).
 * UYARI: DEĞERLER TASARIM GİRDİSİDİR, HUKUKİ GÖRÜŞ DEĞİLDİR; 1.5 öncesi hukuk incelemesi kesinleştirir
 * (`docs/33` §3.10, `docs/backend/uyum-listesi.md` U-08, C-01). Tabloda olmayan ülke `DEFAULT_CONSENT_AGE` alır.
 */
export const CONSENT_AGE_BY_COUNTRY: Readonly<Record<string, number>> = {
  TR: 18, // KVKK: temkinli okuma, 18 yaş altı için veli rızası
  US: 13, // COPPA
  GB: 13, // UK GDPR / Data Protection Act 2018
  CA: 13,
  AU: 13,
  // AB (GDPR md. 8; üye devletin düşürdüğü eşikler)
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

/** Bilinmeyen ülke / ülke yok: en muhafazakâr (tüm reşit olmayanlar için ebeveyn izni). */
export const DEFAULT_CONSENT_AGE = 18;

const COUNTRY_RE = /^[A-Z]{2}$/;
export const isCountryCode = (v: unknown): v is string => typeof v === "string" && COUNTRY_RE.test(v);

export function consentAgeFor(country: string | null | undefined): number {
  if (!country) return DEFAULT_CONSENT_AGE;
  const c = country.toUpperCase();
  return CONSENT_AGE_BY_COUNTRY[c] ?? DEFAULT_CONSENT_AGE;
}

/** `tr-TR` -> `TR`; bölgesiz (`tr`) ya da geçersiz -> null (bölge uydurulmaz). */
export function countryFromLocale(locale: string | null | undefined): string | null {
  if (!locale) return null;
  const m = /^[A-Za-z]{2,3}[-_]([A-Za-z]{2})(?:[-_@.].*)?$/.exec(locale.trim());
  return m ? m[1]!.toUpperCase() : null;
}

// ---- bant kuralları --------------------------------------------------------------------------------------------------

/** `parent`: doğrulanabilir ebeveyn izni (VPC) şart. `self`: kişinin kendi onayı (tek ekran, kapsamlar). */
export type ConsentMode = "parent" | "self";

/**
 * Bu bant + ülke için onayı kim verir. 13 altı HER ZAMAN ebeveyn (COPPA); yetişkin kendisi. 13-17: bandın EN GENÇ yaşı
 * ülke eşiğinin altındaysa ebeveyn (bantta herkes eşikte değilse güvenli taraf).
 */
export function consentModeFor(band: AgeBand, country: string | null | undefined): ConsentMode {
  if (band === "under_13") return "parent";
  if (band === "adult") return "self";
  const youngest = band === "13_15" ? 13 : 16;
  return youngest >= consentAgeFor(country) ? "self" : "parent";
}

/** Takma ad: 13 altı ve 13-17 kapalı küme (kelime seçici); yetişkin serbest metin + süzgeç/moderasyon. */
export type NickMode = "closed" | "free";
export const nickModeFor = (band: AgeBand): NickMode => (band === "adult" ? "free" : "closed");

/** Bantın tüm kuralları tek yerde (panel ve sunucu aynı tabloya bakar). */
export interface BandRules {
  band: AgeBand;
  consent: ConsentMode;
  nick: NickMode;
  /** Serbest metin sohbet/yorum: hiçbir bantta yok (yalnızca hazır çıkartma). */
  freeChat: false;
  /** `visibility = public` yalnızca doğrulanmış yetişkin. */
  publicAllowed: boolean;
}

export function rulesFor(mode: AudienceMode, declared: AgeBand, country: string | null | undefined): BandRules {
  const band = effectiveBand(mode, declared);
  return { band, consent: consentModeFor(band, country), nick: nickModeFor(band), freeChat: false, publicAllowed: band === "adult" };
}

// ---- yaş ekranı sonucu (cihazda tutulan TEK veri) --------------------------------------------------------------------

/** Cihazda saklanan sonuç: yalnızca bant (+ kaba ülke). Doğum tarihi/yaş/yıl YOK. */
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
