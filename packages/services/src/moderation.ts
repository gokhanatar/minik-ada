import type { NameStatus } from "@minik/schema";
import { now, sOk, UNAVAILABLE, type ServiceResult } from "./result";

/**
 * Moderasyon (docs/46 §3.8, docs/33, plan §7.10). 1.0 `LocalModerationService`: cihaz içi kelime
 * listesi kancası + desen süzgeci (telefon/e-posta/adres) -> `local_ok` / `local_blocked`.
 * Kelime listesinin kendisi içerik/i18n verisidir; burada yalnızca kanca vardır.
 */

export interface ModerationService {
  capabilities(): { server: boolean };
  checkName(text: string, locale: string): Promise<ServiceResult<NameStatus>>;
  checkDrawing(id: string): Promise<ServiceResult<NameStatus>>;
  /**
   * Şikâyet (docs/33 §3.5): `profile` = bir profil (ör. çıkartmayı bırakan); `island` = `sahip:sürüm`. `reason` dört hazır
   * kategoriden biri. `note` (en çok 200 karakter) yalnızca YETİŞKİN profilde gönderilir/saklanır; 13 altında yoktur.
   */
  report(target: { kind: "island" | "creation" | "name" | "profile" | "showcase"; id: string }, reason: string, note?: string): Promise<ServiceResult<void>>;
  status(pubId: string): Promise<ServiceResult<NameStatus>>;
  /** Eşzamanlı yerel karar (içe aktarma ad süzgeci için, `importIsland({nameFilter})`). */
  allowsLocal(text: string, locale: string): boolean;
}

/** true dönerse metin engellenir. Normalleştirilmiş (NFC, küçük harf, boşluksuz) metni alır. */
export type WordFilter = (normalized: string, locale: string) => boolean;

export const NAME_MAX = 24;

const PATTERNS: readonly RegExp[] = [
  /\d[\d\s().-]{5,}\d/, // telefon benzeri: 7+ basamak
  /[^\s@]+@[^\s@]+\.[^\s@]+/, // e-posta
  /(https?:|www\.|\.(com|net|org|tr|io|me)\b)/i, // adres
];

export function normalizeName(text: string, locale: string): string {
  return text.normalize("NFC").toLocaleLowerCase(locale).replace(/\s+/g, "");
}

export class LocalModerationService implements ModerationService {
  constructor(private readonly wordFilter: WordFilter = () => false) {}

  capabilities() {
    return { server: false };
  }

  allowsLocal(text: string, locale: string): boolean {
    const t = text.normalize("NFC");
    if (t.trim().length === 0 || [...t].length > NAME_MAX) return false;
    if (PATTERNS.some((p) => p.test(t))) return false;
    try {
      return !this.wordFilter(normalizeName(t, locale), locale);
    } catch {
      return false;
    }
  }

  checkName(text: string, locale: string): Promise<ServiceResult<NameStatus>> {
    return now(sOk(this.allowsLocal(text, locale) ? "local_ok" : "local_blocked"));
  }
  checkDrawing(_id: string): Promise<ServiceResult<NameStatus>> {
    return now(sOk("local_ok" as const));
  }
  report(_target: { kind: "island" | "creation" | "name" | "profile" | "showcase"; id: string }, _reason: string, _note?: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  status(_pubId: string): Promise<ServiceResult<NameStatus>> {
    return now(UNAVAILABLE);
  }
}
