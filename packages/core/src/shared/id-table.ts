import type { SaveRoot } from "@minik/schema";

/**
 * ID table (docs/47 §3.7): objects reference the table by index so content IDs
 * are not repeated in the save. The table only grows.
 */
export function idIndex(root: SaveRoot, id: string): number {
  return root.idTable.indexOf(id);
}

export function internId(root: SaveRoot, id: string): { root: SaveRoot; ix: number } {
  const ix = root.idTable.indexOf(id);
  if (ix >= 0) return { root, ix };
  return { root: { ...root, idTable: [...root.idTable, id] }, ix: root.idTable.length };
}
