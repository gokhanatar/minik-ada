import { ContentId, int, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import { idIndex, internId } from "../../shared/id-table";
import { evalCondition, stationOf, stock, storageCap, type RecipeDef } from "./read";

/**
 * Zanaat (docs/22): istasyonda anında üretim (K15). `resource` çıktısı (işlenmiş malzeme) depo
 * tavanına sığmalıdır; `placeable` çıktısı tarifi öğretir ve bir hazır kopya verir
 * (`Inventory.copies`). Girdi/çıktı economy'nin dalıdır: türetilmiş `economy.spend/grant`.
 * Geri alınır: çıktı hâlâ eldeyse girdiler döner (economy ters komutları), Emek Puanı geri alınır.
 */

const SIKKE = "cur.soft.sikke_01";
const ILHAM = "cur.unlock.ilham_01";

const Make = z.object({ recipe: ContentId, qty: int().min(1).max(100).default(1) });
type Make = z.infer<typeof Make>;

/** Yalnızca ters komut: hazır kopya farkı ve tarif öğrenme durumu. */
const Adjust = z.object({ recipe: ContentId, copies: int(), learn: int().min(-1).max(1) });
type Adjust = z.infer<typeof Adjust>;

const learned = (root: SaveRoot, id: string) => {
  const ix = idIndex(root, id);
  return ix >= 0 && root.inventory.recipes.includes(ix);
};

function recipeOf(content: { get<T>(id: string): T | undefined }, id: string): RecipeDef | undefined {
  const r = content.get<RecipeDef>(id);
  return r && typeof r.station === "string" && r.output ? r : undefined;
}

export const craftMake: CommandHandler<Make> = {
  type: "craft.make",
  schema: Make,
  undoable: true,
  important: false,
  labelKey: "undo.craft",
  validate(root, p, ctx) {
    const r = recipeOf(ctx.content, p.recipe);
    if (!r) return reject("unknown_recipe", p.recipe);
    // "none" tarifleri yerleştirme anında harcanır (katalog); istasyonda üretilmez.
    if (r.station === "none") return reject("not_station_recipe");
    const st = stationOf(root, r.station);
    if (!st) return reject("no_station", r.station);
    if (st.level < (r.stationLevel ?? 1)) return reject("station_level", String(r.stationLevel ?? 1));
    if (r.spec !== undefined && st.spec !== r.spec) return reject("spec", r.spec);
    const known = learned(root, p.recipe);
    if (!known && r.unlock && !evalCondition(r.unlock, root)) return reject("locked");
    if (r.output.kind !== "resource" && p.qty !== 1) return reject("bad_qty");
    for (const i of r.inputs) if (stock(root, i.id) < i.n * p.qty) return reject("insufficient", i.id);
    if (r.coin && stock(root, SIKKE) < r.coin * p.qty) return reject("insufficient", SIKKE);
    if (r.inspire && !known && stock(root, ILHAM) < r.inspire) return reject("insufficient", ILHAM);
    if (r.output.kind === "resource") {
      const out = r.output.n * p.qty;
      if (stock(root, r.output.id) + out > storageCap(root, ctx.content, r.output.id)) return reject("storage_full", r.output.id);
    }
    return null;
  },
  apply(root, p, ctx) {
    const r = recipeOf(ctx.content, p.recipe)!;
    const known = learned(root, p.recipe);
    const paid = !!r.inspire && !known;
    // İşleme tarifleri öğrenilmez; eşya ve İlham bedelli tarifler ilk üretimde öğrenilir.
    const learnNow = !known && (r.output.kind !== "resource" || paid);
    let next = root;
    if (learnNow) {
      const { root: r1, ix } = internId(next, p.recipe);
      next = { ...r1, inventory: { ...r1.inventory, recipes: [...r1.inventory.recipes, ix].sort((a, b) => a - b) } };
    }
    const copies = r.output.kind === "resource" ? 0 : r.output.n * p.qty;
    if (copies > 0) {
      const { root: r2, ix } = internId(next, r.output.id);
      const key = String(ix);
      const have = r2.inventory.copies ?? {};
      next = { ...r2, inventory: { ...r2.inventory, copies: { ...have, [key]: (have[key] ?? 0) + copies } } };
    }
    const derived: Command[] = r.inputs.map((i) => ({ type: "economy.spend", payload: { id: i.id, n: i.n * p.qty, reason: "craft" } }));
    if (r.coin) derived.push({ type: "economy.spend", payload: { id: SIKKE, n: r.coin * p.qty, reason: "craft" } });
    if (paid) derived.push({ type: "economy.spend", payload: { id: ILHAM, n: r.inspire!, reason: "recipe" } });
    if (r.output.kind === "resource") derived.push({ type: "economy.grant", payload: { id: r.output.id, n: r.output.n * p.qty, reason: "craft" } });
    // EP: işleme birim başına 1, eşya üretim başına 2 (docs/24 §3.8).
    derived.push({ type: "gather.effort", payload: { n: r.output.kind === "resource" ? p.qty : 2 * p.qty, cat: "craft" } });
    // Öğrenilmiş tarif geri alda öğrenilmiş kalır (docs/22 §3.4); İlham'ı iade edilen tarif ise unutulur.
    const undo = copies > 0 || (learnNow && paid) ? [{ type: "craft.adjust", payload: { recipe: p.recipe, copies: -copies, learn: learnNow && paid ? -1 : 0 } }] : [];
    return { root: next, events: [{ type: "craft.done", data: { recipe: p.recipe, qty: p.qty, firstTime: learnNow } }], inverse: undo, derived };
  },
};

export const craftAdjust: CommandHandler<Adjust> = {
  type: "craft.adjust",
  schema: Adjust,
  undoable: true,
  important: false,
  validate(root, p, ctx) {
    if (p.copies < 0) {
      const r = recipeOf(ctx.content, p.recipe);
      if (!r) return reject("unknown_recipe", p.recipe);
      const ix = idIndex(root, r.output.id);
      // Kopya yerleştirilmiş/harcanmışsa geri al durur (docs/22 §5).
      if (ix < 0 || (root.inventory.copies?.[String(ix)] ?? 0) < -p.copies) return reject("copy_used");
    }
    return null;
  },
  apply(root, p, ctx) {
    let next = root;
    if (p.copies !== 0) {
      const r = recipeOf(ctx.content, p.recipe)!;
      const { root: r1, ix } = internId(next, r.output.id);
      const key = String(ix);
      const copies = { ...(r1.inventory.copies ?? {}) };
      const v = Math.max(0, (copies[key] ?? 0) + p.copies);
      if (v === 0) delete copies[key];
      else copies[key] = v;
      next = { ...r1, inventory: { ...r1.inventory, copies } };
    }
    if (p.learn !== 0) {
      const { root: r2, ix } = internId(next, p.recipe);
      const has = r2.inventory.recipes.includes(ix);
      const recipes = p.learn > 0 ? (has ? r2.inventory.recipes : [...r2.inventory.recipes, ix].sort((a, b) => a - b)) : r2.inventory.recipes.filter((x) => x !== ix);
      next = { ...r2, inventory: { ...r2.inventory, recipes } };
    }
    return { root: next, events: [], inverse: [{ type: "craft.adjust", payload: { recipe: p.recipe, copies: -p.copies, learn: -p.learn } }] };
  },
};

export const craftingHandlers = [craftMake, craftAdjust];
