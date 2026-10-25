import { exportPlanCode, previewImport } from "@minik/core";
import { ParentGate } from "@minik/platform";
import type { worldPanel as W } from "@minik/ui";
import { registerFeature, type GameContext } from "../../app/context";
import { askParentGate } from "../../photo/gate-dialog";
import { getOnlineHost } from "../online/host";
import { flagOn, getServices } from "../services";
import { buildWorldView, sampleNameKey, today, unlocksAt } from "./view";

/**
 * Dünya (docs/66 İP-12, docs/29 §3.1): AS 8'de görünen sekme; Örnek Adalar (mevcut ziyaret modu,
 * eve dönüş HUD düğmesiyle), plan kodu dışa/içe aktarma (ebeveyn kapısı, `blueprint.import`),
 * haftalık tema (`event.markTheme`), etkinlik tezgahı dükkânı (`event.buy`) ve Anı Dükkânı
 * (`event.buyMemory`). AS atlama kutlaması (`progression.levelUp`) da burada açılır; ses
 * çekirdek olaydan AudioDirector'dan gelir (burada ayrıca çalınmaz).
 */

const PANEL = "world";
const HOME_SLOT = "visit.home";

let offs: Array<() => void> = [];

function mount(ctx: GameContext): void {
  const root = () => ctx.store.getRoot();
  const gate = new ParentGate({ now: () => Date.now(), random: Math.random });
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const fn of [...listeners]) fn();
  };

  // --- Örnek adalar (servis kaydından, bir kez) ---
  let samples: W.SampleCard[] = [];
  const svc = getServices();
  void svc?.social.listSampleIslands().then((r) => {
    if (!r.ok) return;
    samples = r.value.flatMap((c) => {
      if (c.ref.source !== "sample" || !c.header) return [];
      const emblem = c.header.island.name.emblem as readonly unknown[] | undefined;
      return [{ id: c.ref.id, nameKey: sampleNameKey(c.ref.id), as: c.header.as, objects: c.header.objectCount, emblem: emblem ? emblem.map(String) : null }];
    });
    notify();
  });

  // --- Eve dönüş düğmesi: ziyaretteyken HUD'da ---
  let homeOff: (() => void) | null = null;
  const syncHome = () => {
    const visiting = ctx.services.visit.active;
    if (visiting && !homeOff) {
      homeOff = ctx.ui.hudSlots.add({ id: HOME_SLOT, area: "top", icon: "icon.world.home", labelKey: "ui.world.home", order: 5, attention: true, press: () => leave() });
    } else if (!visiting && homeOff) {
      homeOff();
      homeOff = null;
    }
  };
  const leave = () => {
    ctx.services.visit.leave();
    syncHome();
    notify();
  };

  // --- Panel kaynağı ---
  let last: { root: unknown; day: number; samples: unknown; visiting: boolean; view: W.WorldView } | null = null;
  const dispatchOk = (type: string, payload: unknown): W.ActionResult => {
    const r = ctx.ui.dispatch({ type, payload });
    if (!r.ok) ctx.audio.director.rejected(r.code);
    return r;
  };
  const source: W.WorldSource = {
    // Çevrim içi düğmeleri yalnızca katman kurulduysa (VITE_ONLINE=1 + bayrak) vardır.
    get openOnline() {
      const h = getOnlineHost();
      return h ? (panel: W.WorldOnlinePanel) => h.open(panel) : undefined;
    },
    get onlineAvailable() {
      const h = getOnlineHost();
      return h ? (panel: W.WorldOnlinePanel) => h.available(panel) : undefined;
    },
    view() {
      const d = new Date();
      const day = d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
      const visiting = ctx.services.visit.active;
      if (!last || last.root !== root() || last.day !== day || last.samples !== samples || last.visiting !== visiting) {
        const view = buildWorldView({ root: root(), content: ctx.content, date: today(d), samples, visiting, friends: 0, flag: flagOn });
        last = { root: root(), day, samples, visiting, view };
      }
      return last.view;
    },
    subscribe(fn) {
      listeners.add(fn);
      const off = ctx.store.subscribe(() => fn());
      return () => {
        listeners.delete(fn);
        off();
      };
    },
    visit(id) {
      if (!ctx.services.visit.enterSample(id)) return { ok: false, code: "visit_failed" };
      void svc?.social.recordVisit({ source: "sample", id });
      syncHome();
      notify();
      return { ok: true };
    },
    leave,
    async exportPlan(id) {
      const tok = await askParentGate(ctx.uiHost, gate, "import_export");
      return tok ? exportPlanCode(root(), id) : null;
    },
    previewPlan(code) {
      const r = previewImport(root(), ctx.content, code);
      if ("code" in r) return { ok: false, code: r.code };
      return { ok: true, parts: r.parts, missing: r.missing.length, duplicate: r.duplicateOf !== null, name: r.body[2], legacy: r.legacy };
    },
    async importPlan(code) {
      const tok = await askParentGate(ctx.uiHost, gate, "import_export");
      if (!tok) return { ok: false, code: "gate" };
      return dispatchOk("blueprint.import", { code });
    },
    markTheme(key) {
      return dispatchOk("event.markTheme", { key, date: today(new Date()) });
    },
    buy(event, item) {
      const r = dispatchOk("event.buy", { event, item });
      if (r.ok) ctx.audio.director.cue("ui.reward");
      return r;
    },
    buyMemory(event, item) {
      const r = dispatchOk("event.buyMemory", { event, item });
      if (r.ok) ctx.audio.director.cue("ui.reward");
      return r;
    },
  };

  // --- Panelleri kaynakla aç (Dünya düğmesi / tezgah) ---
  offs.push(
    ctx.ui.onEvent((e) => {
      if (e.type !== "panel.opened" || (e.id !== PANEL && e.id !== "shop") || e.args["source"]) return;
      ctx.ui.open(e.id, { ...e.args, source });
    }),
  );

  // --- Etkinlik tezgahı: adadaki tezgaha dokun -> dükkân (docs/28 §3.5) ---
  const stalls = (): Set<string> => {
    const out = new Set<string>();
    for (const e of source.view().shop.events) if (e.stall) out.add(e.stall);
    return out;
  };
  offs.push(
    ctx.interactions.registerTapHandler(
      (t) => stalls().has(t.ref),
      () => {
        ctx.ui.open("shop");
        return true;
      },
    ),
  );

  // --- AS atlama kutlaması ---
  offs.push(
    ctx.store.events.subscribe((e, origin) => {
      if (e.type !== "progression.levelUp" || origin === "replay") return;
      const level = (e.data as { n?: number } | undefined)?.n;
      if (typeof level !== "number") return;
      ctx.ui.open("levelup", { level, unlocks: unlocksAt(ctx.content, level) });
      if (!ctx.store.getRoot().player.settings.reducedEffects) ctx.audio.director.cue("event.confetti");
    }),
    ctx.loop.onFrame(() => {
      if (ctx.services.visit.active !== !!homeOff) syncHome();
    }),
    () => homeOff?.(),
    ctx.ui.onEvent((e) => {
      if (e.type === "panel.closed" && (e.id === PANEL || e.id === "shop")) void ctx.services.save.flush();
    }),
  );
}

registerFeature({
  id: "world",
  mount,
  dispose() {
    for (const f of offs) f();
    offs = [];
  },
});
