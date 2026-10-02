import { ContentId, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler } from "../../commands/types";
import { internId } from "../../shared/id-table";

/**
 * Tekil açılım ödülleri (docs/47 §3.5, docs/46 §3.7 `inventory`): tarif, eşya, karakter parçası,
 * amblem, kart. Envanterin mevcut sıralı defIx dizilerine yazar (amblem ve kart kendi dizileri
 * gelene kadar `items` içinde tekil açılım olarak durur). Görev ve NPC ödülleri bu komutları
 * türetilmiş olarak üretir; ters komut yalnızca bu işlemin eklediğini geri alır.
 * Hayvan ödülü (`pet`) envantere yazılmaz: hayvan sisteminin `pet.adopt` komutu türetilir
 * (dost olma tek yönlüdür, geri alınmaz; ikinci teslim etkisizdir).
 */

export const UNIQUE_REWARD_KINDS = ["recipe", "item", "cpart", "emblem", "card"] as const;
type Kind = (typeof UNIQUE_REWARD_KINDS)[number];
type ListKey = "recipes" | "items" | "cparts";

const LIST: Record<Kind, ListKey> = { recipe: "recipes", item: "items", cpart: "cparts", emblem: "items", card: "items" };

const Grant = z.object({ kind: z.enum([...UNIQUE_REWARD_KINDS, "pet"]), id: ContentId });
type Grant = z.infer<typeof Grant>;
const RecipeOnly = z.object({ id: ContentId });
type RecipeOnly = z.infer<typeof RecipeOnly>;

function add(root: SaveRoot, key: ListKey, id: string): SaveRoot | null {
  const { root: r, ix } = internId(root, id);
  if (r.inventory[key].includes(ix)) return null;
  return { ...r, inventory: { ...r.inventory, [key]: [...r.inventory[key], ix].sort((a, b) => a - b) } };
}

function remove(root: SaveRoot, key: ListKey, id: string): SaveRoot | null {
  const ix = root.idTable.indexOf(id);
  if (ix < 0 || !root.inventory[key].includes(ix)) return null;
  return { ...root, inventory: { ...root.inventory, [key]: root.inventory[key].filter((x) => x !== ix) } };
}

export const rewardGrant: CommandHandler<Grant> = {
  type: "reward.grant",
  schema: Grant,
  undoable: true,
  important: false,
  validate: () => null,
  apply(root, p) {
    if (p.kind === "pet") return { root, events: [], inverse: [], derived: [{ type: "pet.adopt", payload: { pet: p.id, source: "reward" } }] };
    // Zaten sahip olunan açılım: etkisiz (idempotent), ters komut da yok.
    const r = add(root, LIST[p.kind], p.id);
    if (!r) return { root, events: [], inverse: [] };
    return { root: r, events: [{ type: "reward.granted", data: { kind: p.kind, id: p.id } }], inverse: [{ type: "reward.revoke", payload: p }] };
  },
};

/** Yalnızca ters komut. */
export const rewardRevoke: CommandHandler<Grant> = {
  type: "reward.revoke",
  schema: Grant,
  undoable: true,
  important: false,
  validate: () => null,
  apply(root, p) {
    if (p.kind === "pet") return { root, events: [], inverse: [] };
    const r = remove(root, LIST[p.kind], p.id);
    if (!r) return { root, events: [], inverse: [] };
    return { root: r, events: [], inverse: [{ type: "reward.grant", payload: p }] };
  },
};

/** NPC tarif ödülü (docs/20 §3.5) ve diğer tarif açılımları. */
export const inventoryGrantRecipe: CommandHandler<RecipeOnly> = {
  type: "inventory.grantRecipe",
  schema: RecipeOnly,
  undoable: true,
  important: false,
  validate: () => null,
  apply(root, p) {
    const r = add(root, "recipes", p.id);
    if (!r) return { root, events: [], inverse: [] };
    return { root: r, events: [{ type: "inventory.recipeGranted", data: { id: p.id } }], inverse: [{ type: "inventory.revokeRecipe", payload: p }] };
  },
};

/** Yalnızca ters komut. */
export const inventoryRevokeRecipe: CommandHandler<RecipeOnly> = {
  type: "inventory.revokeRecipe",
  schema: RecipeOnly,
  undoable: true,
  important: false,
  validate: () => null,
  apply(root, p) {
    const r = remove(root, "recipes", p.id);
    if (!r) return { root, events: [], inverse: [] };
    return { root: r, events: [], inverse: [{ type: "inventory.grantRecipe", payload: p }] };
  },
};

export const rewardHandlers = [rewardGrant, rewardRevoke, inventoryGrantRecipe, inventoryRevokeRecipe];
