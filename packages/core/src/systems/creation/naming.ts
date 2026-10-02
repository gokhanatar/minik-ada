import type { ContentLookup } from "../../ports";
import { NAME_MAX_GRAPHEMES } from "./model";

/**
 * Yazılı ad (docs/14 §3.14, docs/33): en çok 24 grafem; baş/son boşluk kırpılır, art arda
 * boşluk teke iner, satır sonu ve denetim karakteri yok. Yerel filtre kancası: içerik kuralı
 * `name-filter` ({ blocked: string[] }) + uygulamanın ModerationService sonucu (`nameStatus`).
 */

const MARK = /\p{M}/u;
const ZWJ = 0x200d;
const isRegional = (cp: number) => cp >= 0x1f1e6 && cp <= 0x1f1ff;

/** Belirleyici grafem sayımı: birleşen işaret, ZWJ ile bağlanan ve bölgesel gösterge çiftleri tek sayılır. */
export function graphemeCount(s: string): number {
  let n = 0;
  let joinNext = false;
  let regionalOpen = false;
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp === ZWJ) {
      joinNext = true;
      continue;
    }
    if (joinNext || MARK.test(ch)) {
      joinNext = false;
      continue;
    }
    if (isRegional(cp)) {
      if (regionalOpen) {
        regionalOpen = false;
        continue;
      }
      regionalOpen = true;
    } else regionalOpen = false;
    n++;
  }
  return n;
}

export function normalizeName(s: string): string {
  return s.normalize("NFC").replace(/\s+/gu, " ").trim();
}

export type NameCheck = { ok: true; name: string } | { ok: false; code: "empty" | "too_long" | "bad_char" | "name_blocked" };

export function checkName(raw: string, content: ContentLookup): NameCheck {
  // Denetim ve görünmez biçim karakterleri (satır sonu dahil) adda yer alamaz.
  if (/[\p{Cc}\p{Cf}]/u.test(raw.replace(/‍/gu, ""))) return { ok: false, code: "bad_char" };
  const name = normalizeName(raw);
  if (name.length === 0) return { ok: false, code: "empty" };
  if (graphemeCount(name) > NAME_MAX_GRAPHEMES) return { ok: false, code: "too_long" };
  const blocked = content.rule<{ blocked?: string[] }>("name-filter")?.blocked ?? [];
  const low = name.toLocaleLowerCase("tr");
  for (const w of blocked) if (w && low.includes(w.toLocaleLowerCase("tr"))) return { ok: false, code: "name_blocked" };
  return { ok: true, name };
}
