import type { SimConfig } from "./config";
import { buildCatalog, type Catalog } from "./catalog";
import { loadContent } from "./content";
import { runTask, type Scenario } from "./sim";

/** Child process: takes run jobs from the main process (sim.ts) and sends the results back. */

let cfg: SimConfig | null = null;
let list: Scenario[] = [];
let cat: Catalog | null = null;
let catEvent: Catalog | null = null;

process.on("message", (m: { type: string; cfg?: SimConfig; list?: Scenario[]; s?: number; run?: number }) => {
  try {
    if (m.type === "kur" && m.cfg && m.list) {
      cfg = m.cfg;
      list = m.list;
      const content = loadContent();
      cat = buildCatalog(cfg, content);
      const ev = structuredClone(cfg);
      ev.event.startDay = 0;
      catEvent = buildCatalog(ev, content);
      process.send?.({ type: "hazir" });
    } else if (m.type === "kos" && cfg && cat && m.s !== undefined && m.run !== undefined) {
      const result = runTask(cfg, cat, catEvent, list[m.s]!, m.run);
      process.send?.({ type: "sonuc", s: m.s, run: m.run, result });
    } else if (m.type === "bitir") process.exit(0);
  } catch (e) {
    process.send?.({ type: "hata", error: String(e instanceof Error ? e.stack : e) });
    process.exit(1);
  }
});
