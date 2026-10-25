import { AGE_BANDS, bandFromAge, bandFromBirthYear, countryFromLocale, effectiveBand, parseAgeGateResult, rulesFor, type AgeBand, type AgeGateResult, type AudienceMode, type BandRules } from "@minik/schema";

/**
 * Tarafsız yaş ekranının MANTIĞI (ADR 0010 madde 3; docs/29 §3.6). Ekran yalnızca çevrim içi bir özellik İLK KEZ açılırken
 * (gerçek akışta, "Yakında" yer tutucusunda değil) çıkar. Yönlendirme yok: varsayılan yaş ve ipucu yoktur. Sonuç cihazda
 * YALNIZCA yaş bandıdır (+ kaba ülke kodu); doğum tarihi, yaş sayısı ve yıl hiçbir yere yazılmaz.
 * Saf mantık: arayüz ve depolama dışarıdan verilir (testlenebilir). Bu dosya SDK içermez.
 */

/** Tekerlekte gösterilen aralık: 4+ (docs/04) ... 99. Sıra sabit artan; ön seçim yok. */
export const AGE_WHEEL = { min: 4, max: 99 } as const;

/** Cihaz depolama anahtarı (yalnızca `AgeGateResult`: bant + ülke). */
export const AGE_GATE_KEY = "minik.online.agegate";

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Cihazdaki sonuç. Depolama yoksa/bozuksa `null` (ekran yeniden sorulur); hiçbir okuma/yazma fırlatmaz. */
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
        // Depolama kapalı/bozuk: bellekteki değere düş.
      }
      return memory;
    },
    write(r) {
      memory = r;
      try {
        storage?.setItem(AGE_GATE_KEY, JSON.stringify(r));
      } catch {
        // Depolama yazılamıyor: oturum boyunca bellekte kalır.
      }
    },
    clear() {
      memory = null;
      try {
        storage?.removeItem(AGE_GATE_KEY);
      } catch {
        // yoksay
      }
    },
  };
}

/** Yaş sayısı seçimi -> cihaza yazılacak sonuç (yalnızca bant + ülke). Geçersiz yaş -> null. */
export function resultFromAge(age: number, locale: string | undefined): AgeGateResult | null {
  if (age < AGE_WHEEL.min || age > AGE_WHEEL.max) return null;
  const band = bandFromAge(age);
  return band ? { v: 1, band, country: countryFromLocale(locale) } : null;
}

/** Doğum yılı seçimi (yıl tekerleği varyantı): muhafazakâr alt sınır yaş. Yıl saklanmaz. */
export function resultFromBirthYear(year: number, nowYear: number, locale: string | undefined): AgeGateResult | null {
  const band = bandFromBirthYear(year, nowYear);
  return band ? { v: 1, band, country: countryFromLocale(locale) } : null;
}

export type GateDecision =
  /** `kids` kipi: ekran atlanır, herkese 13 altı kuralları. */
  | { need: false; reason: "kids_mode"; band: "under_13"; rules: BandRules }
  /** Cihazda sonuç var: yeniden sorulmaz. */
  | { need: false; reason: "stored"; band: AgeBand; rules: BandRules }
  /** İlk kez: tarafsız yaş ekranı çıkar. */
  | { need: true; reason: "first_use" };

/** Çevrim içi bir özellik açılırken ekran gerekli mi (tek karar noktası). */
export function decideGate(mode: AudienceMode, stored: AgeGateResult | null): GateDecision {
  if (mode === "kids") return { need: false, reason: "kids_mode", band: "under_13", rules: rulesFor("kids", "under_13", stored?.country ?? null) };
  if (stored) return { need: false, reason: "stored", band: effectiveBand(mode, stored.band), rules: rulesFor(mode, stored.band, stored.country) };
  return { need: true, reason: "first_use" };
}

/** Tekerlek değerleri (artan). Görünüm sırası sabittir; "13+ seç" gibi yönlendirme yoktur. */
export function wheelAges(): number[] {
  const out: number[] = [];
  for (let a = AGE_WHEEL.min; a <= AGE_WHEEL.max; a++) out.push(a);
  return out;
}

/** Her yaş bandı için bant listesi (belgeleme/test). */
export const BANDS: readonly AgeBand[] = AGE_BANDS;
