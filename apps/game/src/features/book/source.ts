import type { SaveRoot } from "@minik/schema";
import type { bookPanel as B } from "@minik/ui";
import { buildBookView, type ContentLike } from "./view";

export interface BookSourceDeps {
  root(): SaveRoot;
  content: ContentLike;
  /** Store change subscription. */
  subscribe(fn: () => void): () => void;
}

/** Caches the view by root identity (the root changes only via commands; docs/46 §3.6). */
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
