import type { NameStatus } from "@minik/schema";
import { now, sOk, UNAVAILABLE, type ServiceResult } from "./result";

/**
 * Moderation (docs/46 §3.8, docs/33, plan §7.10). 1.0 `LocalModerationService`: an on-device word list hook
 * + a pattern filter (phone/email/address) -> `local_ok` / `local_blocked`.
 * The word list itself is content/i18n data; only the hook lives here.
 */

export interface ModerationService {
  capabilities(): { server: boolean };
  checkName(text: string, locale: string): Promise<ServiceResult<NameStatus>>;
  checkDrawing(id: string): Promise<ServiceResult<NameStatus>>;
  /**
   * Report (docs/33 §3.5): `profile` = a profile (e.g. the one who left a sticker); `island` = `owner:version`. `reason` is one
   * of four preset categories. `note` (at most 200 characters) is sent/stored only for an ADULT profile; none under 13.
   */
  report(target: { kind: "island" | "creation" | "name" | "profile" | "showcase"; id: string }, reason: string, note?: string): Promise<ServiceResult<void>>;
  status(pubId: string): Promise<ServiceResult<NameStatus>>;
  /** Synchronous local verdict (for the import name filter, `importIsland({nameFilter})`). */
  allowsLocal(text: string, locale: string): boolean;
}

/** If it returns true, the text is blocked. Receives normalized text (NFC, lowercase, no spaces). */
export type WordFilter = (normalized: string, locale: string) => boolean;

export const NAME_MAX = 24;

const PATTERNS: readonly RegExp[] = [
  /\d[\d\s().-]{5,}\d/, // phone-like: 7+ digits
  /[^\s@]+@[^\s@]+\.[^\s@]+/, // email
  /(https?:|www\.|\.(com|net|org|tr|io|me)\b)/i, // address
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
