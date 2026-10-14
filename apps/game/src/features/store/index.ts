import { FakeIap, ParentGate, type Iap } from "@minik/platform";
import { registerFeature } from "../../app/context";
import { STORE_ACTION_EVENT, STORE_PANEL_ID, STORE_VIEW_EVENT, type StoreAction } from "../../../../../packages/ui/src/panels/store/protocol";
import { StoreFlow } from "./flow";

/**
 * Mağaza ekranı (docs/66 İP-03). Panel `store` ebeveyn alanından açılır (İP-02); HUD'da mağaza
 * düğmesi yoktur (docs/25 §3.10-7). Görünüm `store.view`, panel eylemleri `store.action` özel
 * olaylarıyla taşınır. Geliştirici derlemesinde FakeIap hata enjeksiyonu panelde açılır.
 */

let off: Array<() => void> = [];

registerFeature({
  id: "store",
  mount(ctx) {
    const ent = ctx.services.entitlements;
    // Mağaza örneği StoreEntitlements'in içindedir; yalnızca geliştirici kipinde sahte mağazaya erişilir.
    const iap = (ent as unknown as { iap?: Iap }).iap;
    const fake = (ctx.dev || ctx.params.get("iapdev") === "1") && iap instanceof FakeIap ? iap : null;
    const flow = new StoreFlow({
      entitlements: ent,
      gate: new ParentGate({ now: () => Date.now(), random: Math.random }),
      root: () => ctx.store.getRoot(),
      subscribe: (fn) => ctx.store.subscribe(() => fn()),
      content: ctx.content,
      productIds: ctx.content.withPrefix("iap."),
      now: () => Date.now(),
      tzOffsetMin: () => -new Date().getTimezoneOffset(),
      ...(iap ? { available: () => iap.isAvailable() } : {}),
      fake,
      log: (ev, data) => ctx.log.event("store", ev, data),
    });
    const run = (p: Promise<void>) => void p.catch((e: unknown) => ctx.log.event("store", "flow_error", { err: String(e) }));
    off = [
      flow.onChange((v) => ctx.ui.emit(STORE_VIEW_EVENT, v as unknown as Record<string, unknown>)),
      ctx.ui.onEvent((e) => {
        if (e.type === "panel.opened" && e.id === STORE_PANEL_ID) run(flow.open());
        else if (e.type === "panel.closed" && e.id === STORE_PANEL_ID) flow.close();
        else if (e.type === "custom" && e.name === STORE_ACTION_EVENT) {
          const a = e.data as unknown as StoreAction;
          if (a.kind === "open_parent") {
            // Sınırı değiştirme yolu ebeveyn alanındadır (kapı arkasında; docs/25 §3.9-2).
            ctx.ui.close(STORE_PANEL_ID);
            ctx.ui.open("parent", { focus: "spend_limit" });
          } else run(flow.act(a));
        }
      }),
    ];
  },
  dispose() {
    for (const f of off) f();
    off = [];
  },
});
