import type { ContentDb } from "@minik/content";
import { TONES, type CatalogCategory, type CatalogItem, type CurrencyEntry, type MaterialEntry, type UiCatalog } from "@minik/ui";

/**
 * İçerikten UI kataloğu (docs/46 §3.1: UI içerik kimliği bilmez; uygulama veriyi taşır).
 * Kategori şeridi docs/35 §3.14 H grubundaki resimli kategorilere eşlenir.
 */

interface DecoDef {
  nameKey: string;
  category: string;
  recipe?: string;
  free?: boolean;
  material?: string;
}
interface RecipeDef {
  inputs: { id: string; n: number }[];
  coin?: number;
}
interface CurrencyDef {
  role: "soft" | "unlock" | "premium";
  nameKey: string;
}
interface ResourceDef {
  nameKey: string;
}

/** İçerik kategorisi -> katalog şeridi (docs/16 §3.1 kategorileri). */
const CATEGORY_OF: Record<string, string> = {
  plant: "plants",
  nature: "decor",
  path: "paths_fences",
  fence: "paths_fences",
  light: "lights",
  seat: "furniture",
  table: "furniture",
  rug: "furniture",
  water: "decor",
  bridge: "decor",
  statue: "decor",
  sign: "decor",
  prop: "decor",
  play: "decor",
  season: "decor",
};

const STRIP: CatalogCategory[] = ["plants", "decor", "furniture", "lights", "paths_fences"].map((id) => ({ id, icon: `cat.${id}`, labelKey: `ui.icon.cat.${id}` }));

/** Küçük resim yokken karonun palet tonu: malzemenin doğal rengi (D2). */
const TINT_OF: Record<string, string> = {
  wood: TONES.clay[1],
  plant: TONES.grass[1],
  stone: TONES.pebble[1],
  metal: TONES.sky[1],
  cloth: TONES.lilac[1],
  glass: TONES.lagoon[1],
  clay: TONES.apricot[1],
  crystal: TONES.lavender[1],
  fiber: TONES.sprout[1],
  plank: TONES.clay[0],
  brick: TONES.apricot[2],
};

const CURRENCY_ICON: Record<CurrencyDef["role"], string> = { soft: "sikke", unlock: "ilham", premium: "inci" };

/** `res.raw.wood_01` -> `wood` (malzeme ikon adı). */
const shortName = (id: string) => (id.split(".")[2] ?? id).replace(/_\d+$/, "");

export function buildCatalog(content: ContentDb): UiCatalog {
  const currencies: CurrencyEntry[] = [];
  for (const id of content.withPrefix("cur")) {
    const d = content.get<CurrencyDef>(id);
    if (!d) continue;
    const icon = CURRENCY_ICON[d.role];
    currencies.push({ id, role: d.role, icon, labelKey: `ui.icon.cur.${icon}`, a11yKey: `a11y.hud.${icon}` });
  }
  const order = { soft: 0, unlock: 1, premium: 2 };
  currencies.sort((a, b) => order[a.role] - order[b.role]);
  const soft = currencies.find((c) => c.role === "soft")?.id;

  const materials: MaterialEntry[] = content.withPrefix("res").flatMap((id) => {
    const d = content.get<ResourceDef>(id);
    if (!d) return [];
    const name = shortName(id);
    return [{ id, icon: `res.${name}`, nameKey: d.nameKey, tint: TINT_OF[name] ?? TONES.pebble[1] }];
  });

  const items: CatalogItem[] = content.withPrefix("deco").flatMap((ref) => {
    const d = content.get<DecoDef>(ref);
    if (!d) return [];
    const rcp = d.recipe && !d.free ? content.get<RecipeDef>(d.recipe) : undefined;
    const cost = [...(rcp?.inputs ?? []).map((i) => ({ id: i.id, n: i.n })), ...(rcp?.coin && soft ? [{ id: soft, n: rcp.coin }] : [])];
    return [{ ref, nameKey: d.nameKey, category: CATEGORY_OF[d.category] ?? "decor", tint: TINT_OF[d.material ?? ""] ?? TONES.clay[1], cost }];
  });

  return { categories: STRIP, items, currencies, materials };
}
