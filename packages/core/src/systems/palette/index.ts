import { ColorIx, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";

/**
 * My palette (docs/14 §3.7): saved palettes of at most 8 colors, at most 12 per player.
 * The editor's paint strip shows saved palettes; save/delete go on the editor stack, not the island
 * stack (they move together with editor undo).
 */

export const PALETTE_SLOTS = 12;
export const PALETTE_COLORS = 8;

const Save = z.object({ colors: z.array(ColorIx).min(1).max(PALETTE_COLORS) });
const Delete = z.object({ index: z.number().int().min(0).max(PALETTE_SLOTS - 1) });
const Restore = z.object({ index: z.number().int().min(0).max(PALETTE_SLOTS - 1), colors: z.array(ColorIx).min(1).max(PALETTE_COLORS) });

type Pal = { colors: number[] };
const listOf = (root: SaveRoot): Pal[] => root.palettes as unknown as Pal[];
const put = (root: SaveRoot, list: Pal[]): SaveRoot => ({ ...root, palettes: list as unknown as SaveRoot["palettes"] });
const cmd = (type: string, payload: unknown): Command => ({ type, payload });
const sameColors = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export const paletteSave: CommandHandler<z.infer<typeof Save>> = {
  type: "palette.save",
  schema: Save,
  undoable: true,
  important: false,
  stack: "editor",
  labelKey: "undo.palette.save",
  validate(root, p) {
    const list = listOf(root);
    if (list.length >= PALETTE_SLOTS) return reject("palettes_full");
    if (list.some((x) => sameColors(x.colors, p.colors))) return reject("duplicate_palette");
    return null;
  },
  apply(root, p) {
    const list = [...listOf(root), { colors: [...p.colors] }];
    return { root: put(root, list), events: [{ type: "palette.saved", data: { index: list.length - 1 } }], inverse: [cmd("palette.delete", { index: list.length - 1 })] };
  },
};

export const paletteDelete: CommandHandler<z.infer<typeof Delete>> = {
  type: "palette.delete",
  schema: Delete,
  undoable: true,
  important: false,
  stack: "editor",
  labelKey: "undo.palette.delete",
  validate(root, p) {
    return listOf(root)[p.index] ? null : reject("unknown_palette", String(p.index));
  },
  apply(root, p) {
    const list = listOf(root);
    const gone = list[p.index]!;
    return {
      root: put(root, list.filter((_, i) => i !== p.index)),
      events: [{ type: "palette.deleted", data: { index: p.index } }],
      inverse: [cmd("palette.restore", { index: p.index, colors: gone.colors })],
    };
  },
};

/** Inverse command path: puts a deleted palette back at the same position. */
export const paletteRestore: CommandHandler<z.infer<typeof Restore>> = {
  type: "palette.restore",
  schema: Restore,
  undoable: true,
  important: false,
  stack: "editor",
  labelKey: "undo.palette.save",
  validate(root, p) {
    const list = listOf(root);
    if (list.length >= PALETTE_SLOTS) return reject("palettes_full");
    if (p.index > list.length) return reject("bad_payload", "index");
    return null;
  },
  apply(root, p) {
    const list = [...listOf(root)];
    list.splice(p.index, 0, { colors: [...p.colors] });
    return { root: put(root, list), events: [{ type: "palette.saved", data: { index: p.index } }], inverse: [cmd("palette.delete", { index: p.index })] };
  },
};

export const paletteHandlers = [paletteSave, paletteDelete, paletteRestore];

/** Saved palettes (UI read surface). */
export function savedPalettes(root: SaveRoot): readonly (readonly number[])[] {
  return listOf(root).map((p) => p.colors);
}
