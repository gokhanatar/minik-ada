import type { OutfitInput, PartDef, Slot } from "@minik/character";
import { BATCH } from "@minik/core";
import { registerFeature, type GameContext } from "../../app/context";
import { focusOf, ThumbBaker } from "./thumbs";
import { buildMeView, DEFAULT_PARTS, outfitInput, type MeViewData } from "./view";
import { createMeSource, type MeSourceImpl } from "./source";

/**
 * Me panel feature (docs/66 İP-05): the Me button opens the `me` panel without arguments; this feature
 * intercepts the open and reopens the panel with the view source (`source`). The source produces the view
 * from the save and bakes part/outfit thumbnails in an offscreen preview scene.
 */

const LOOK_PX = 256;
const PART_PX = 160;

let offs: Array<() => void> = [];
let baker: ThumbBaker | null = null;

/** Part thumbnail: starting look + that part (slot-focused camera). */
function partInput(ctx: GameContext, id: string): { input: OutfitInput; slot: Slot } | null {
  const def = ctx.content.get<PartDef>(id);
  if (!def) return null;
  const parts: Partial<Record<Slot, PartDef>> = {};
  for (const [s, pid] of Object.entries(DEFAULT_PARTS) as [Slot, string][]) {
    const d = ctx.content.get<PartDef>(pid);
    if (d) parts[s] = d;
  }
  parts[def.slot] = def;
  return { input: { parts }, slot: def.slot };
}

function mount(ctx: GameContext): void {
  const b = new ThumbBaker(ctx.engine, (key, err) => ctx.log.event("me", "thumb_failed", { key, err }));
  baker = b;
  const looks = new Map<string, OutfitInput>();

  const compute = (): MeViewData => {
    const root = ctx.store.getRoot();
    const v = buildMeView(root, ctx.content);
    looks.set(v.mirror, outfitInput(root, ctx.content));
    (root.character.outfits ?? []).forEach((o, i) => {
      const k = v.outfits[i]?.thumb;
      if (k) looks.set(k, outfitInput(root, ctx.content, o));
    });
    // Bake the mirror first (it is visible right away when the outfit changes).
    const mi = looks.get(v.mirror);
    if (mi) b.request(v.mirror, mi, "full", LOOK_PX, true);
    return v;
  };

  const thumb = (key: string): string | null => {
    const url = b.url(key);
    if (url || b.has(key)) return url;
    if (key.startsWith("part:")) {
      const p = partInput(ctx, key.slice(5));
      if (p) b.request(key, p.input, focusOf(p.slot), PART_PX);
    } else if (key.startsWith("look:")) {
      const input = looks.get(key);
      if (input) b.request(key, input, "full", LOOK_PX);
    }
    return null;
  };

  const source: MeSourceImpl = createMeSource({ compute, subscribe: (fn) => ctx.store.subscribe(fn), thumb, onThumb: (fn) => b.onChange(fn) });

  offs.push(
    ctx.loop.onFrame(() => b.pump()),
    ctx.ui.onEvent((e) => {
      // When the wardrobe closes, choices go to disk immediately (outfit commands are not "important"; do not wait in the buffer).
      if (e.type === "panel.closed" && e.id === "me") void ctx.services.save.flush();
      if (e.type !== "panel.opened" || e.id !== "me" || e.args["source"]) return;
      // If there is no outfit entry at all, the starting look is written to the save: so hair/shoes are not lost on the first choice.
      if (!ctx.store.getRoot().character.current) {
        const commands = Object.entries(DEFAULT_PARTS)
          .filter(([, id]) => ctx.content.get(id))
          .map(([slot, part]) => ({ type: "character.equip", payload: { slot, part } }));
        if (commands.length) {
          const r = ctx.store.dispatch({ type: BATCH, payload: { commands } }, "system");
          if (!r.ok) ctx.log.event("me", "seed_rejected", { code: r.code });
        }
      }
      ctx.ui.open("me", { ...e.args, source });
    }),
    () => source.dispose(),
  );
  // Warm up the strip images before the wardrobe opens (so empty tiles do not show on first open).
  for (const s of source.view().slots) thumb(s.thumb);
}

registerFeature({
  id: "me",
  mount,
  dispose() {
    for (const f of offs) f();
    offs = [];
    baker?.dispose();
    baker = null;
  },
});
