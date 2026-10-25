import type { ContentLookup } from "@minik/core";
import type { ProfileSource } from "./profile";

/** Test destegi: kelime secici kurali + yerel profil kaynagi. */
export function profileFixture(): { content: Pick<ContentLookup, "rule">; src: ProfileSource } {
  const wp = { adjectives: ["nick.adj.parlak_01", "nick.adj.neseli_01"], nouns: ["nick.noun.kedi_01", "nick.noun.bulut_01"] };
  return { content: { rule: ((id: string) => (id === "word-picker" ? wp : undefined)) as ContentLookup["rule"] }, src: { playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", emblem: [1, 2, 3] } };
}
