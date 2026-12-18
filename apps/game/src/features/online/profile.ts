import type { ContentLookup } from "@minik/core";
import { nickModeFor, type AccountLinkProfile, type AgeGateResult, type AudienceMode } from "@minik/schema";

/**
 * Server profile fields (`accountLink.profile`): the age screen result goes to the server FROM HERE - only the band (+ coarse
 * country). The nickname is derived from a closed set (word picker); in the adult band the local `displayName.text` (if any) goes as a free-text
 * nickname and the server runs it through the name filter. There is no real name/photo/location/date-of-birth field.
 * In `kids` mode, or if the age screen was skipped, `under_13` is sent (the most protective).
 */

interface WordPicker {
  adjectives?: string[];
  nouns?: string[];
}

export interface ProfileSource {
  playerId: string;
  /** Emblem of the local profile (3 pictograms); derived from the ID if absent. */
  emblem?: readonly number[] | undefined;
  /** Local free-text name (`Player.displayName.text`); sent only in the adult band. */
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
