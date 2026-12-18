import { ContentId, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler } from "../../commands/types";
import { internId } from "../../shared/id-table";

/**
 * One-off unlock rewards (docs/47 §3.5, docs/46 §3.7 `inventory`): recipe, item, character part,
 * emblem, card. Writes to the inventory's existing sorted defIx arrays (emblems and cards live as one-off
 * unlocks inside `items` until they get their own arrays). Quest and NPC rewards produce these commands
 * as derived commands; the inverse command undoes only what this transaction added.
 * An animal reward (`pet`) is not written to inventory: the animal system's `pet.adopt` command is derived
 * (befriending is one-way and not undoable; a second delivery has no effect).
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
    // An unlock already owned: no effect (idempotent), and no inverse command.
    const r = add(root, LIST[p.kind], p.id);
    if (!r) return { root, events: [], inverse: [] };
    return { root: r, events: [{ type: "reward.granted", data: { kind: p.kind, id: p.id } }], inverse: [{ type: "reward.revoke", payload: p }] };
  },
};

/** Inverse command only. */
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

/** NPC recipe reward (docs/20 §3.5) and other recipe unlocks. */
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

/** Inverse command only. */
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
