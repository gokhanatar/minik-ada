import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { cardButton, EMPTY_STORE_VIEW, readStoreView, whereKey, type StoreCard } from "./protocol";

const card = (state: StoreCard["state"]): StoreCard => ({ id: "p", nameKey: "n", descKey: null, picture: "icon.cat.decor", price: "79,99 TL", state, contents: [] });
const ready = { busy: false, status: "ready" as const };

describe("mağaza paneli sözleşmesi", () => {
  it("satın al düğmesi: hazırda uyanık; meşgulken (çift dokunma) ve sınır dolunca uyur (T-09, T-13)", () => {
    expect(cardButton(card("buy"), ready)).toEqual({ sleep: false, visible: true, labelKey: "ui.store.card.buy" });
    expect(cardButton(card("buy"), { busy: true, status: "ready" }).sleep).toBe(true);
    expect(cardButton(card("buy"), { busy: false, status: "offline" }).sleep).toBe(true);
    expect(cardButton(card("limit"), ready)).toEqual({ sleep: true, visible: true, labelKey: "ui.store.card.buy" });
    expect(cardButton(card("owned"), ready)).toMatchObject({ visible: false, labelKey: "ui.store.card.owned" });
    expect(cardButton(card("pending"), ready)).toMatchObject({ visible: false, labelKey: "ui.store.card.pending" });
  });

  it("görünüm okuma savunmacı; nerede bulunur anahtarı", () => {
    expect(readStoreView(null)).toBeNull();
    expect(readStoreView({ status: "nope", cards: [] })).toBeNull();
    expect(readStoreView({ status: "ready" })).toBeNull();
    expect(readStoreView(EMPTY_STORE_VIEW)).toEqual(EMPTY_STORE_VIEW);
    expect(whereKey("wardrobe")).toBe("ui.store.done.where_wardrobe");
    expect(whereKey("build")).toBe("ui.store.done.where_build");
  });

  it("karanlık desen yasakları kaynakta yok (docs/25 §3.10-2, 3, 10): sayaç, indirim, üstü çizili fiyat, kapısız satın alma", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = ["StorePanel.svelte", "protocol.ts"].map((f) => readFileSync(join(here, f), "utf8")).join("\n");
    expect(src).not.toMatch(/line-through|<s>|<del>|discount|countdown|setTimeout|setInterval|stock/i);
    // The panel only emits a purchase as an action; the gate and the purchase are in the game feature.
    expect(src).not.toMatch(/purchase\(/);
  });
});
