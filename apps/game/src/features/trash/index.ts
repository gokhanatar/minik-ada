import { registerFeature, type GameContext } from "../../app/context";
import { needsStamp, slotState } from "./logic";

/**
 * Geri Dönüşüm Kutusu (docs/66 İP-20, docs/14 §3.21). (1) Soğuk açılışta `trash.sweep`: cihaz
 * tarihine göre 7 günden eski öğeler atılır; saat geri alınmışsa o açılışta temizlik yapılmaz.
 * (2) Kutuya yeni girenlere cihaz saati damgası (`trash.stamp`; çekirdek `Date` bilmez).
 * (3) HUD'da kutu düğmesi: kutu boşken yok, dolmak üzereyken sarı. Süre/geri sayım gösterilmez.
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
      return; // damga yeni kök üretir; bir sonraki tikte düğme eşitlenir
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
