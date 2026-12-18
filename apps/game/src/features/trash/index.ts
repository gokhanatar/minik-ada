import { registerFeature, type GameContext } from "../../app/context";
import { needsStamp, slotState } from "./logic";

/**
 * Recycle Bin (docs/66 İP-20, docs/14 §3.21). (1) On cold start `trash.sweep`: items older than 7 days
 * by device date are discarded; if the clock was turned back, no cleanup happens on that launch.
 * (2) New entries in the bin get a device clock stamp (`trash.stamp`; core knows nothing about `Date`).
 * (3) A bin button in the HUD: absent while the bin is empty, yellow when nearly full. No time/countdown is shown.
 */
const SLOT = "trash";

let off: Array<() => void> = [];

function mount(ctx: GameContext): void {
  const sweep = ctx.store.dispatch({ type: "trash.sweep", payload: { nowMs: Date.now() } }, "system");
  if (!sweep.ok) ctx.log.event("trash", "sweep_rejected", { code: sweep.code });

  let lastTrash: unknown = null;
  let shown = "";
  const sync = () => {
    const trash = ctx.store.getRoot().trash;
    if (trash === lastTrash) return;
    lastTrash = trash;
    if (needsStamp(trash)) {
      const r = ctx.store.dispatch({ type: "trash.stamp", payload: { nowMs: Date.now() } }, "system");
      if (!r.ok) ctx.log.event("trash", "stamp_rejected", { code: r.code });
      return; // the stamp produces a new root; the button syncs on the next tick
    }
    const st = slotState(trash.length);
    const key = `${st.show}:${st.attention}`;
    if (key === shown) return;
    shown = key;
    if (!st.show) ctx.ui.hudSlots.remove(SLOT);
    else ctx.ui.hudSlots.add({ id: SLOT, area: "side", icon: "delete", labelKey: "ui.trash.hud", order: 80, attention: st.attention, press: () => ctx.ui.open("trash", {}) });
  };
  sync();
  off = [ctx.loop.onSimTick(() => sync()), () => ctx.ui.hudSlots.remove(SLOT)];
}

registerFeature({
  id: "trash",
  mount,
  dispose() {
    for (const f of off) f();
    off = [];
  },
});
