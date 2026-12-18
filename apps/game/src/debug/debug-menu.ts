import type { SaveManager, Store } from "@minik/core";
import { expansion, world } from "@minik/core";

/**
 * Developer menu (docs/51): only in the development build and with `?debug=1`.
 * Commands with `debug.*` origin leave a `debugTouched` mark in the save (docs/51 §3.6).
 */
export interface DebugInfo {
  fps(): number;
  drawCalls(): number;
  backend: string;
  /** Extra developer buttons (e.g. visit mode). */
  actions?: readonly { label: string; run: () => void }[];
  /** Extra line (object/chunk/triangle counters). */
  extra?: () => string;
  /** Cell under the camera focus (center of the terrain test brush). */
  focusCell?(): [number, number];
}

/** End-to-end placement test and performance benchmark (Phase 4). */
export interface PlacementDebugActions {
  placeRandom(): void;
  confirm(): void;
  cancel(): void;
  rotate(): void;
  remove(): void;
  addReal(n: number): { placed: number; stop: string };
  bench(n: number | null): void;
  overview(): void;
  onStatus(cb: (s: { status: string; reasons: string[]; fixes: string[]; selected: number | null; placing: string | null }) => void): () => void;
}

export function mountDebugMenu(root: HTMLElement, store: Store, save: SaveManager, info: DebugInfo, actions?: PlacementDebugActions): () => void {
  const panel = document.createElement("div");
  panel.style.cssText =
    "position:fixed;top:max(8px,env(safe-area-inset-top));right:8px;pointer-events:auto;background:rgba(251,245,234,.94);color:#4a3f3a;font:12px/1.4 system-ui,sans-serif;border-radius:12px;padding:8px 10px;min-width:180px;max-width:min(360px,calc(100vw - 16px));box-shadow:0 2px 10px rgba(0,0,0,.08)";
  const stats = document.createElement("div");
  const row = document.createElement("div");
  row.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:6px";
  const btn = (label: string, fn: () => void, parent: HTMLElement = row) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.style.cssText = "min-height:36px;border:0;border-radius:9px;background:#e2705f;color:#fff;font:600 12px system-ui;padding:0 10px";
    b.onclick = fn;
    parent.appendChild(b);
    return b;
  };
  btn("+100 Sikke", () => store.dispatch({ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n: 100, reason: "debug" } }, "debug"));
  btn("Geri al", () => store.dispatch({ type: "history.undo", payload: { stack: "island" } }));
  btn("Yinele", () => store.dispatch({ type: "history.redo", payload: { stack: "island" } }));
  btn("Kaydet", () => void save.snapshot());
  // Terrain test brush (docs/17): 3x3 around the focus cell; tool gates are skipped for the `debug` origin.
  const brush = (): [number, number][] => {
    const [fx, fz] = info.focusCell?.() ?? [0, 0];
    const out: [number, number][] = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) out.push([fx + dx, fz + dz]);
    return out;
  };
  let paint = 0;
  const terrain = (type: string, payload: object) => {
    const r = store.dispatch({ type, payload: { cells: brush(), ...payload } }, "debug");
    if (!r.ok) console.info(`[debug] ${type}: ${r.code} ${r.reasons.join(",")}`);
  };
  btn("Boya", () => terrain("terrain.paint", { layer: "base", paint: (paint = (paint + 1) % 8) }));
  btn("Patika", () => terrain("terrain.paint", { layer: "over", paint: 1 }));
  btn("Yükselt", () => terrain("terrain.setLevel", { delta: 1 }));
  btn("Alçalt", () => terrain("terrain.setLevel", { delta: -1 }));
  btn("Su yap", () => terrain("terrain.setLevel", { level: -1 }));
  btn("Kara yap", () => terrain("terrain.setLevel", { level: 0 }));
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
  for (const a of info.actions ?? []) btn(a.label, a.run);
  panel.append(stats, row);

  const disposers: Array<() => void> = [];
  if (actions) {
    const status = document.createElement("div");
    status.style.cssText = "margin-top:6px;font-size:11px;color:#8c7f77";
    const prow = document.createElement("div");
    prow.style.cssText = row.style.cssText;
    btn("Rastgele dekor", () => actions.placeRandom(), prow);
    btn("Onayla", () => actions.confirm(), prow);
    btn("İptal", () => actions.cancel(), prow);
    btn("Döndür", () => actions.rotate(), prow);
    btn("Sil", () => actions.remove(), prow);
    btn("Genel bakış", () => actions.overview(), prow);
    const brow = document.createElement("div");
    brow.style.cssText = row.style.cssText;
    const n = document.createElement("input");
    n.type = "number";
    n.value = "50";
    n.min = "1";
    n.style.cssText = "width:64px;min-height:32px;border:1px solid #e9dfcf;border-radius:8px;padding:0 6px";
    brow.appendChild(n);
    let note = "";
    btn("N nesne ekle", () => {
      const r = actions.addReal(Math.max(1, Math.floor(Number(n.value) || 1)));
      note = `eklendi ${r.placed} (${r.stop})`;
    }, brow);
    btn("Kıyas 1000", () => actions.bench(1000), brow);
    btn("Kıyas 3000", () => actions.bench(3000), brow);
    btn("Kıyas kapat", () => actions.bench(null), brow);
    panel.append(prow, brow, status);
    disposers.push(
      actions.onStatus((s) => {
        status.textContent = `yerleştirme: ${s.status}${s.placing ? ` ${s.placing}` : ""}${s.selected !== null ? ` · seçili ${s.selected}` : ""}${s.reasons.length ? ` · ${s.reasons.join(",")}` : ""}${s.fixes.length ? ` · düzelt: ${s.fixes.join(",")}` : ""}${note ? ` · ${note}` : ""}`;
      }),
    );
  }
  root.appendChild(panel);

  const id = setInterval(() => {
    const r = store.getRoot();
    const sikkeIx = r.idTable.indexOf("cur.soft.sikke_01");
    const sikke = sikkeIx >= 0 ? r.wallet.currencies[String(sikkeIx)] ?? 0 : 0;
    stats.innerHTML = [
      `<b>${info.fps().toFixed(0)}</b> fps · çizim ${info.drawCalls()} · ${info.backend}`,
      `seq ${r.meta.seq} · AS ${r.islands[0]!.level} · Sikke ${sikke} · detay ${r.islands[0]!.detail.used}/${r.islands[0]!.detail.cap}`,
      `kayıt: son ${save.health.lastSnapshotSeq}${save.health.lowDisk ? " · DİSK DOLU" : ""}${save.health.journalFailing ? " · GÜNLÜK HATASI" : ""}`,
      `geri al ${r.undo.length} · karantina ${r.quarantine.length}`,
      ...(info.extra ? [info.extra()] : []),
    ].join("<br>");
  }, 500);
  return () => {
    clearInterval(id);
    for (const d of disposers) d();
    panel.remove();
  };
}
