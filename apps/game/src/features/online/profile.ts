import type { ContentLookup } from "@minik/core";
import { nickModeFor, type AccountLinkProfile, type AgeGateResult, type AudienceMode } from "@minik/schema";

/**
 * Sunucu profil alanları (`accountLink.profile`): yaş ekranının sonucu BURADAN sunucuya gider — yalnızca bant (+ kaba
 * ülke). Takma ad kapalı kümeden (kelime seçici) türetilir; yetişkin bandında yerel `displayName.text` (varsa) serbest
 * takma ad olarak gider ve sunucu ad süzgecinden geçirir. Gerçek ad/foto/konum/doğum tarihi alanı yoktur.
 * `kids` kipinde ya da yaş ekranı atlandıysa `under_13` gider (en korumalı).
 */

interface WordPicker {
  adjectives?: string[];
  nouns?: string[];
}

export interface ProfileSource {
  playerId: string;
  /** Yerel profilin amblemi (3 piktogram); yoksa kimlikten türetilir. */
  emblem?: readonly number[] | undefined;
  /** Yerel serbest ad metni (`Player.displayName.text`); yalnızca yetişkin bandında gönderilir. */
  displayText?: string | undefined;
}

const hash = (s: string, seed: number): number => {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
};

export function buildProfile(opts: { mode: AudienceMode; gate: AgeGateResult | null; src: ProfileSource; content: Pick<ContentLookup, "rule"> }): AccountLinkProfile | null {
  const wp = opts.content.rule<WordPicker>("word-picker");
  const adj = wp?.adjectives ?? [];
  const noun = wp?.nouns ?? [];
  if (adj.length === 0 || noun.length === 0) return null;
  const band = opts.mode === "kids" || !opts.gate ? "under_13" : opts.gate.band;
  const country = opts.mode === "kids" ? null : (opts.gate?.country ?? null);
  const e = opts.src.emblem;
  const emblem: [number, number, number] = e && e.length === 3 ? [Math.min(4095, Math.max(0, e[0]!)), Math.min(4095, Math.max(0, e[1]!)), Math.min(4095, Math.max(0, e[2]!))] : [hash(opts.src.playerId, 1) % 12, hash(opts.src.playerId, 2) % 12, hash(opts.src.playerId, 3) % 12];
  const text = opts.src.displayText?.trim();
  return {
    ageBand: band,
    nick: { adjId: adj[hash(opts.src.playerId, 7) % adj.length]!, nounId: noun[hash(opts.src.playerId, 11) % noun.length]! },
    emblem,
    ...(country ? { country } : {}),
    ...(nickModeFor(band) === "free" && text ? { nickText: text.slice(0, 24) } : {}),
  };
}
