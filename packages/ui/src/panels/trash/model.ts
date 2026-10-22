import { TRASH_MAX, TRASH_WARN } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import type { UiCommand } from "../../types";

/**
 * Geri Dönüşüm Kutusu görünümü (docs/14 §3.21): her öğe küçük resim + amblemle durur, tek
 * dokunuşla geri gelir. Süre/geri sayım yok (K15 ruhu); doluluk yalnızca sarı rozetle belli olur.
 */

export type TrashKind = "creation" | "plan" | "drawing" | "object" | "other";

export interface TrashItem {
  uid: number;
  kind: TrashKind;
  /** Küçük resim ref'i (yaratım `-<id>`, ada nesnesinde içerik kimliği); yoksa simge gösterilir. */
  thumbRef: string | null;
  emblem: readonly number[] | null;
  name: string | null;
  /** Yedek simge kavramı (küçük resim yokken). */
  icon: string;
  /** Geri getiren komut; tanınmayan türde null (düğme çalışmaz, soluk görünür). */
  restore: UiCommand | null;
}

export interface TrashView {
  items: readonly TrashItem[];
  count: number;
  /** Rozet sarı: kutu dolmak üzere (en eski öğeler düşecek). */
  warn: boolean;
  max: number;
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const emblemOf = (v: unknown): readonly number[] | null => (Array.isArray(v) && v.every((x) => typeof x === "number") ? (v as number[]) : null);

function itemOf(root: SaveRoot, e: SaveRoot["trash"][number]): TrashItem {
  const d = obj(e.data);
  switch (e.kind) {
    case "creation":
      return {
        uid: e.uid,
        kind: "creation",
        thumbRef: String(-e.uid),
        emblem: emblemOf(d["emblem"]),
        name: typeof d["name"] === "string" ? d["name"] : null,
        icon: "cat.creations",
        restore: { type: "creation.untrash", payload: { creation: e.uid } },
      };
    case "blueprint": {
      const origin = obj(d["origin"]);
      const src = origin["kind"] === "self" && typeof origin["creation"] === "number" ? root.creations.find((c) => c.id === origin["creation"]) : undefined;
      return {
        uid: e.uid,
        kind: "plan",
        thumbRef: src ? String(-src.id) : null,
        emblem: src?.emblem ?? null,
        name: src?.name ?? null,
        icon: "cat.plans",
        restore: { type: "blueprint.untrash", payload: { blueprint: e.uid } },
      };
    }
    case "drawing":
      return { uid: e.uid, kind: "drawing", thumbRef: null, emblem: null, name: null, icon: "icon.act.stash", restore: { type: "drawing.untrash", payload: { id: e.uid } } };
    case "islandObject":
      return {
        uid: e.uid,
        kind: "object",
        thumbRef: typeof d["ref"] === "string" ? d["ref"] : null,
        emblem: null,
        name: null,
        icon: "icon.act.stash",
        restore: { type: "trash.restore", payload: { uid: e.uid, island: 0 } },
      };
    default:
      return { uid: e.uid, kind: "other", thumbRef: null, emblem: null, name: null, icon: "icon.act.stash", restore: null };
  }
}

/** Yeniden eskiye: en son silinen başta. */
export function selectTrash(root: SaveRoot): TrashView {
  const items = root.trash.map((e) => itemOf(root, e)).reverse();
  return { items, count: items.length, warn: items.length >= TRASH_WARN, max: TRASH_MAX };
}

/** Geri getirme reddinin kullanıcıya gösterilecek anahtarı. */
export function restoreErrorKey(code: string): string {
  return code === "not_in_trash" ? "ui.trash.error.gone" : "ui.trash.error.blocked";
}
