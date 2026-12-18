import type { PhotoRatio } from "../photo/ratio";

/**
 * Share card templates (docs/30 §3.3). A template is a data definition: layer order, band, title
 * sources. Card text comes only from i18n keys; the name variable stands alone on its own line
 * (never placed where Turkish suffixes would be needed, K17), and the emblem is printed if it is not suitable.
 *
 * Note: docs/30 plans these as `content/share/cards/*.json`; they live here until the content schema
 * arrives (field names match the definition exactly).
 */

export type NameSource = "islandName" | "creationName";

export type TitleSpec =
  | { kind: "text"; key: string }
  | { kind: "name"; source: NameSource }
  | { kind: "none" };

export interface CardTemplate {
  id: string;
  ratios: readonly PhotoRatio[];
  /** Bottom band (height as a percentage of the card height); null = no band (emblem/watermark only). */
  band: { heightPct: number; paletteIndex: number; cornerPct: number } | null;
  title: TitleSpec;
  subtitle: TitleSpec;
  /** Text-free template: a large emblem instead of the band. */
  emblemOnly?: boolean;
}

export const CARD_TEMPLATES: readonly CardTemplate[] = [
  {
    id: "share.card.island_welcome_01",
    ratios: ["9:16", "1:1", "4:5", "16:9"],
    band: { heightPct: 20, paletteIndex: 0, cornerPct: 2.6 },
    title: { kind: "name", source: "islandName" },
    subtitle: { kind: "text", key: "share.card.island_welcome_01.subtitle" },
  },
  {
    id: "share.card.creation_made_01",
    ratios: ["9:16", "1:1", "4:5"],
    band: { heightPct: 22, paletteIndex: 3, cornerPct: 2.6 },
    title: { kind: "text", key: "share.card.creation_made_01.title" },
    subtitle: { kind: "name", source: "creationName" },
  },
  {
    id: "share.card.character_01",
    ratios: ["9:16", "1:1", "4:5"],
    band: { heightPct: 14, paletteIndex: 1, cornerPct: 2.6 },
    title: { kind: "name", source: "islandName" },
    subtitle: { kind: "none" },
  },
  {
    id: "share.card.zone_01",
    ratios: ["9:16", "1:1", "16:9"],
    band: { heightPct: 14, paletteIndex: 2, cornerPct: 2.6 },
    title: { kind: "text", key: "share.card.zone_01.title" },
    subtitle: { kind: "none" },
  },
  {
    id: "share.card.milestone_01",
    ratios: ["9:16", "1:1"],
    band: { heightPct: 14, paletteIndex: 4, cornerPct: 2.6 },
    title: { kind: "text", key: "share.card.milestone_01.title" },
    subtitle: { kind: "none" },
  },
  {
    id: "share.card.emblem_only_01",
    ratios: ["9:16", "1:1", "4:5", "16:9"],
    band: null,
    title: { kind: "none" },
    subtitle: { kind: "none" },
    emblemOnly: true,
  },
];

export function cardTemplate(id: string): CardTemplate | undefined {
  return CARD_TEMPLATES.find((t) => t.id === id);
}

/** All i18n keys used on the card (for the layout sweep and the locale pack check). */
export function cardKeys(): string[] {
  const keys = new Set<string>(["share.card.name", "share.watermark.name"]);
  for (const t of CARD_TEMPLATES) for (const s of [t.title, t.subtitle]) if (s.kind === "text") keys.add(s.key);
  return [...keys].sort();
}
