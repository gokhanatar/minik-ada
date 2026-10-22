import { collection } from "@minik/core";
import type { QuestBubbleData } from "@minik/ui";
import { registerFeature, type GameContext } from "../../app/context";
import { createBookSource } from "./source";
import { bubbleView } from "./view";

/**
 * Defter ve görev balonu (docs/66 İP-12, docs/26, docs/27). Defter düğmesi `book` panelini
 * argümansız açar; bu özellik açılışı yakalayıp paneli görünüm kaynağıyla yeniden açar.
 * HUD'da tek görev balonu (`selectHudQuest`) bir HUD yuvası olarak durur; ödül hazırsa dokunuş
 * teslim eder, değilse Defter'i görevler sekmesinde açar. Günlük öneriler oturum başında
 * (`quest.refreshDaily`) yenilenir; AS 6 öncesi ve aynı gün istemci sessiz kalır.
 */

const PANEL = "book";
const SLOT = "quest";

let offs: Array<() => void> = [];

function mount(ctx: GameContext): void {
  const root = () => ctx.store.getRoot();
  const model = ctx.uiHandle.model;
  const source = createBookSource({ root, content: ctx.content, subscribe: (fn) => ctx.store.subscribe(() => fn()) });

  // --- Günlük öneriler: oturum başında ve ön plana dönüşte (gün sayacı değiştiyse) ---
  const refreshDaily = () => {
    const r = ctx.store.dispatch({ type: "quest.refreshDaily", payload: {} }, "system");
    if (!r.ok && r.code !== "locked" && r.code !== "same_day") ctx.log.event("book", "daily_rejected", { code: r.code });
  };
  refreshDaily();
  const onVisible = () => {
    if (!document.hidden) refreshDaily();
  };
  document.addEventListener("visibilitychange", onVisible);

  // --- Görev balonu ---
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

  // --- Defter noktası: yalnızca koleksiyon durumu değişince hesaplanır ---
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
    // Foto ve ziyaret modunda balon gizlenir (docs/27 §3.4).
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
      // Defter kapanınca alınan ödüller hemen diske (teslim komutları "önemli" değilse tampon beklemesin).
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
