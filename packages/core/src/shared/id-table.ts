import type { SaveRoot } from "@minik/schema";

/**
 * Kimlik tablosu (docs/47 §3.7): kayıtta içerik kimlikleri tekrar etmesin diye
 * nesneler tabloya indeksle bakar. Tablo yalnızca büyür.
 */
export function idIndex(root: SaveRoot, id: string): number {
  return root.idTable.indexOf(id);
}

export function internId(root: SaveRoot, id: string): { root: SaveRoot; ix: number } {
  const ix = root.idTable.indexOf(id);
  if (ix >= 0) return { root, ix };
  return { root: { ...root, idTable: [...root.idTable, id] }, ix: root.idTable.length };
}
