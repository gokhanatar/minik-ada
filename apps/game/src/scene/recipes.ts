import type { Recipe } from "@minik/geo";
import type { RecipeSource } from "@minik/render";

// Reçeteler derleme zamanında dosya sisteminden toplanır (geo-studio ile aynı kaynak):
// yeni nesne = yeni .geo.ts dosyası; render varlık yolunu bilmez.
const mods = import.meta.glob<Recipe>("../../../../assets/src/*.geo.ts", { eager: true, import: "default" });

const byId = new Map<string, Recipe>();
for (const r of Object.values(mods)) byId.set(r.id, r);

export const recipeSource: RecipeSource = {
  recipe: (id) => byId.get(id),
};

export const recipeIds = (): string[] => [...byId.keys()].sort();
