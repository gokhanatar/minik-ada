import type { SaveManager, Store } from "@minik/core";
import { expansion, world } from "@minik/core";

/**
 * Geliştirici menüsü (docs/51): yalnızca geliştirme derlemesinde ve `?debug=1` ile.
 * `debug.*` kökenli komutlar kayda `debugTouched` izi bırakır (docs/51 §3.6).
 */
export interface DebugInfo {
  fps(): number;
  drawCalls(): number;
  backend: string;
}

export function mountDebugMenu(root: HTMLElement, store: Store, save: SaveManager, info: DebugInfo): () => void {
  const panel = document.createElement("div");
  panel.style.cssText =
    "position:fixed;top:max(8px,env(safe-area-inset-top));right:8px;pointer-events:auto;background:rgba(251,245,234,.94);color:#4a3f3a;font:12px/1.4 system-ui,sans-serif;border-radius:12px;padding:8px 10px;min-width:180px;box-shadow:0 2px 10px rgba(0,0,0,.08)";
  const stats = document.createElement("div");
  const row = document.createElement("div");
  row.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:6px";
  const btn = (label: string, fn: () => void) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.style.cssText = "min-height:36px;border:0;border-radius:9px;background:#e2705f;color:#fff;font:600 12px system-ui;padding:0 10px";
    b.onclick = fn;
    row.appendChild(b);
  };
  btn("+100 Sikke", () => store.dispatch({ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n: 100, reason: "debug" } }, "debug"));
  btn("Geri al", () => store.dispatch({ type: "history.undo", payload: { stack: "island" } }));
  btn("Yinele", () => store.dispatch({ type: "history.redo", payload: { stack: "island" } }));
  btn("Kaydet", () => void save.snapshot());
  btn("Parsel aç", () => {
    const rules = expansion.parcelRules(store.content);
    const next = rules ? expansion.frontier(store.getRoot(), rules)[0] : undefined;
    if (next) store.dispatch({ type: "island.unlockParcel", payload: { px: next[0], pz: next[1] } }, "debug");
  });
  btn("Gök kadranı", () => {
    const cur = store.getRoot().meta.clock.phaseOverride;
    const order = ["auto", ...world.PHASES];
    const phase = order[(order.indexOf(cur ?? "auto") + 1) % order.length]!;
    store.dispatch({ type: "world.setSkyDial", payload: { phase, weather: "auto" } }, "debug");
  });
  panel.append(stats, row);
  root.appendChild(panel);

  const id = setInterval(() => {
    const r = store.getRoot();
    const sikkeIx = r.idTable.indexOf("cur.soft.sikke_01");
    const sikke = sikkeIx >= 0 ? r.wallet.currencies[String(sikkeIx)] ?? 0 : 0;
    stats.innerHTML = [
      `<b>${info.fps().toFixed(0)}</b> fps · çizim ${info.drawCalls()} · ${info.backend}`,
      `seq ${r.meta.seq} · AS ${r.islands[0]!.level} · Sikke ${sikke}`,
      `kayıt: son ${save.health.lastSnapshotSeq}${save.health.lowDisk ? " · DİSK DOLU" : ""}${save.health.journalFailing ? " · GÜNLÜK HATASI" : ""}`,
      `geri al ${r.undo.length} · karantina ${r.quarantine.length}`,
    ].join("<br>");
  }, 500);
  return () => {
    clearInterval(id);
    panel.remove();
  };
}
