import { parseSprite, type IconSprite } from "@minik/ui";

/**
 * Prosedürel ikonlar (`assets/icons/sprite.svg` + `lexicon.json`, tools/icon-forge çıktısı).
 * Dosyalar yoksa null döner ve UI geometrik yedeği çizer.
 */
const sprites = import.meta.glob("../../../../assets/icons/sprite.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const lexicons = import.meta.glob("../../../../assets/icons/lexicon.json", { import: "default", eager: true }) as Record<string, unknown>;

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

/** Sözlükten RTL aynalama bayrakları (`{ icons: [{ id, mirrorInRtl }] }`). */
function mirrorTable(lexicon: unknown): Map<string, boolean> {
  const out = new Map<string, boolean>();
  const list = isRec(lexicon) && Array.isArray(lexicon["icons"]) ? lexicon["icons"] : Array.isArray(lexicon) ? lexicon : [];
  for (const e of list) if (isRec(e) && typeof e["id"] === "string") out.set(e["id"], e["mirrorInRtl"] === true);
  return out;
}

export function loadIconSprite(): IconSprite | null {
  const text = Object.values(sprites)[0];
  if (!text) return null;
  return parseSprite(text, mirrorTable(Object.values(lexicons)[0]));
}
