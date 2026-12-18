import { collection } from "@minik/core";
import type { QuestBubbleData } from "@minik/ui";
import { registerFeature, type GameContext } from "../../app/context";
import { createBookSource } from "./source";
import { bubbleView } from "./view";

/**
 * Notebook and quest bubble (docs/66 İP-12, docs/26, docs/27). The Notebook button opens the `book` panel
 * without arguments; this feature intercepts the open and reopens the panel with the view source.
 * A single quest bubble (`selectHudQuest`) sits in the HUD as a HUD slot; if the reward is ready a tap
 * claims it, otherwise it opens the Notebook on the quests tab. Daily suggestions are refreshed at session start
 * (`quest.refreshDaily`); before AS 6 and on the same day the client stays silent.
 */

const PANEL = "book";
const SLOT = "quest";

let offs: Array<() => void> = [];

function mount(ctx: GameContext): void {
  const root = () => ctx.store.getRoot();
  const model = ctx.uiHandle.model;
  const source = createBookSource({ root, content: ctx.content, subscribe: (fn) => ctx.store.subscribe(() => fn()) });

  // --- Daily suggestions: at session start and on return to foreground (if the day counter changed) ---
  const refreshDaily = () => {
    const r = ctx.store.dispatch({ type: "quest.refreshDaily", payload: {} }, "system");
    if (!r.ok && r.code !== "locked" && r.code !== "same_day") ctx.log.event("book", "daily_rejected", { code: r.code });
  };
  refreshDaily();
  const onVisible = () => {
    if (!document.hidden) refreshDaily();
  };
  document.addEventListener("visibilitychange", onVisible);

  // --- Quest bubble ---
  let shown: string | null = null;
  let hidden = false;
  const press = (id: string, claimable: boolean) => () => {
    if (claimable) {
      const r = ctx.ui.dispatch({ type: "quest.claim", payload: { quest: id } });
      if (r.ok) {
        ctx.audio.director.cue("ui.reward");
        navigator.vibrate?.(12);
      } else ctx.audio.director.rejected(r.code);
      return;
    }
    ctx.ui.open(PANEL, { tab: "quests", focus: id });
  };
  const syncBubble = () => {
    const v = hidden ? null : bubbleView(root(), ctx.content);
    if (!v) {
      if (shown !== null) {
        ctx.ui.hudSlots.remove(SLOT);
        shown = null;
      }
      return;
    }
    const top = v.card.rewards[0];
    const data: QuestBubbleData = {
      id: v.card.id,
      nameKey: v.card.nameKey,
      kind: v.card.kind,
      status: v.card.status,
      n: v.card.n,
      of: v.card.of,
      target: v.card.target,
      reward: top ? { ref: top.ref, n: top.n } : null,
    };
    const key = JSON.stringify(data);
    if (key === shown) return;
    shown = key;
    ctx.ui.hudSlots.add({ id: SLOT, area: "top", icon: "book", labelKey: "ui.quest.bubble", order: -10, quest: data, press: press(data.id, data.status === "claimable") });
  };

  // --- Notebook dot: computed only when the collection state changes ---
  let lastCollections: unknown = null;
  const syncDot = () => {
    const c = root().collections;
    if (c === lastCollections) return;
    lastCollections = c;
    model.bookDot = collection.ledgerBadge(root(), ctx.content).dot;
  };

  const sync = () => {
    syncBubble();
    syncDot();
  };
  sync();

  offs.push(
    () => document.removeEventListener("visibilitychange", onVisible),
    ctx.store.subscribe(sync),
    // The bubble is hidden in photo and visit modes (docs/27 §3.4).
    ctx.loop.onFrame(() => {
      const h = ctx.services.visit.active || ctx.services.photo.active;
      if (h !== hidden) {
        hidden = h;
        syncBubble();
      }
    }),
    () => ctx.ui.hudSlots.remove(SLOT),
    ctx.ui.onEvent((e) => {
      if (e.type !== "panel.opened" || e.id !== PANEL || e.args["source"]) return;
      ctx.ui.open(PANEL, { ...e.args, source });
    }),
    ctx.ui.onEvent((e) => {
      // When the Notebook closes, claimed rewards go to disk immediately (so they do not wait in the buffer if the claim commands are not "important").
      if (e.type === "panel.closed" && e.id === PANEL) void ctx.services.save.flush();
    }),
  );
}

registerFeature({
  id: "book",
  mount,
  dispose() {
    for (const f of offs) f();
    offs = [];
  },
});
