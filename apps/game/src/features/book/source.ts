import type { SaveRoot } from "@minik/schema";
import type { bookPanel as B } from "@minik/ui";
import { buildBookView, type ContentLike } from "./view";

export interface BookSourceDeps {
  root(): SaveRoot;
  content: ContentLike;
  /** Depo değişim aboneliği. */
  subscribe(fn: () => void): () => void;
}

/** Görünümü kök kimliğine göre önbelleğe alır (kök yalnızca komutla değişir; docs/46 §3.6). */
export function createBookSource(d: BookSourceDeps): B.BookSource {
  let lastRoot: SaveRoot | null = null;
  let last: B.BookView | null = null;
  return {
    view() {
      const r = d.root();
      if (!last || r !== lastRoot) {
        lastRoot = r;
        last = buildBookView(r, d.content);
      }
      return last;
    },
    subscribe: (fn) => d.subscribe(fn),
  };
}
