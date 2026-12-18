import type { Recipe } from "@minik/geo";
import type { RecipeSource } from "@minik/render";

// Recipes are collected from the file system at build time (same source as geo-studio):
// a new object = a new .geo.ts file; render does not know the asset path.
const mods = import.meta.glob<Recipe>("../../../../assets/src/*.geo.ts", { eager: true, import: "default" });

const byId = new Map<string, Recipe>();
for (const r of Object.values(mods)) byId.set(r.id, r);

export const recipeSource: RecipeSource = {
  recipe: (id) => byId.get(id),
};

export const recipeIds = (): string[] => [...byId.keys()].sort();
