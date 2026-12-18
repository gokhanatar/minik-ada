import type { Intent, Point } from "@minik/input";

/**
 * Object tap router (docs/66 İP-00): a single tap on an unselected object is offered to the registered
 * handlers BEFORE the placement controller (building -> panel, gather node -> gather).
 * The first handler that matches and returns `true` consumes the tap; if none consumes it,
 * behavior is unchanged (the controller selects the object). No routing happens while a ghost exists,
 * in visit/benchmark mode, or on a double tap.
 */

export interface TapTarget {
  uid: number;
  /** Definition ID (`bld.art.music_studio_01`). */
  ref: string;
  /** First segment of the ID (`bld`). */
  prefix: string;
  /** Tags of the content definition (`building`, ...). */
  tags: readonly string[];
  at: Point;
}

export type TapPredicate = (t: TapTarget) => boolean;
/** `true`: the tap was consumed (the object is not selected). `false`: move on to the next handler / selection. */
export type TapHandler = (t: TapTarget) => boolean;

export const byPrefix =
  (...prefixes: string[]): TapPredicate =>
  (t) =>
    prefixes.includes(t.prefix);

export const byTag =
  (...tags: string[]): TapPredicate =>
  (t) =>
    tags.some((x) => t.tags.includes(x));

export interface InteractionsDeps {
  /** Object at the screen point (same pick rules as the placement controller). */
  pick(p: Point): { uid: number; ref: string } | null;
  tagsOf(ref: string): readonly string[];
  /** Whether routing is currently off (ghost present, visit/photo/benchmark mode). */
  blocked(): boolean;
}

export class Interactions {
  private readonly handlers: Array<{ when: TapPredicate; run: TapHandler }> = [];

  constructor(private readonly d: InteractionsDeps) {}

  /** Registration order is priority. The returned function removes the registration. */
  registerTapHandler(when: TapPredicate, run: TapHandler): () => void {
    const h = { when, run };
    this.handlers.push(h);
    return () => {
      const i = this.handlers.indexOf(h);
      if (i >= 0) this.handlers.splice(i, 1);
    };
  }

  /** The "tap" branch of applyIntent; true if consumed. */
  handleIntent(i: Intent): boolean {
    if (i.type !== "tap" || i.double || i.target !== "object" || this.handlers.length === 0 || this.d.blocked()) return false;
    const hit = this.d.pick(i.at);
    if (!hit) return false;
    const t: TapTarget = { uid: hit.uid, ref: hit.ref, prefix: hit.ref.split(".")[0] ?? "", tags: this.d.tagsOf(hit.ref), at: i.at };
    for (const h of [...this.handlers]) if (h.when(t) && h.run(t)) return true;
    return false;
  }
}
