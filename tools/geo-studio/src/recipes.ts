import type { Recipe } from "@minik/geo";

// Recipes are collected from the file system: a new object = a new .geo.ts file, no code change.
const mods = import.meta.glob<Recipe>("../../../assets/src/*.geo.ts", { eager: true, import: "default" });
const raws = import.meta.glob<string>("../../../assets/src/*.geo.ts", { eager: true, import: "default", query: "?raw" });

export interface RecipeEntry {
  readonly recipe: Recipe;
  readonly source: string;
  readonly category: string;
}

export const RECIPES: readonly RecipeEntry[] = Object.entries(mods)
  .map(([path, recipe]) => ({ recipe, source: raws[path] ?? "", category: recipe.id.split(".")[1] ?? "" }))
  .sort((a, b) => a.recipe.id.localeCompare(b.recipe.id));

export function findRecipe(id: string | null | undefined): RecipeEntry | undefined {
  return RECIPES.find((e) => e.recipe.id === id);
}
