import type { PhotoRatio } from "../photo/ratio";

/**
 * Paylaşım kartı şablonları (docs/30 §3.3). Şablon veri tanımıdır: katman sırası, bant, başlık
 * kaynakları. Kartta yazı yalnızca i18n anahtarlarından gelir; ad değişkeni kendi satırında yalın
 * durur (Türkçe ek gerektiren konuma konmaz, K17), uygun değilse amblem basılır.
 *
 * Not: docs/30 bunları `content/share/cards/*.json` olarak öngörür; içerik şeması gelene dek
 * burada tutulur (alan adları tanımla birebir).
 */

export type NameSource = "islandName" | "creationName";

export type TitleSpec =
  | { kind: "text"; key: string }
  | { kind: "name"; source: NameSource }
  | { kind: "none" };

export interface CardTemplate {
  id: string;
  ratios: readonly PhotoRatio[];
  /** Alt bant (yüksekliği kart yüksekliğinin yüzdesi); null = bantsız (yalnız amblem/filigran). */
  band: { heightPct: number; paletteIndex: number; cornerPct: number } | null;
  title: TitleSpec;
  subtitle: TitleSpec;
  /** Yazısız şablon: bant yerine büyük amblem. */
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

/** Kartta kullanılan bütün i18n anahtarları (yerleşim taraması ve dil paketi denetimi için). */
export function cardKeys(): string[] {
  const keys = new Set<string>(["share.card.name", "share.watermark.name"]);
  for (const t of CARD_TEMPLATES) for (const s of [t.title, t.subtitle]) if (s.kind === "text") keys.add(s.key);
  return [...keys].sort();
}
