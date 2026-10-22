import { Capacitor, registerPlugin } from "@capacitor/core";
import { registerFeature, type GameContext } from "../../app/context";
import { SIM_HZ } from "../../app/loop";
import { thumbnails } from "../thumbs";
import { diagAdd, diagRead } from "./diag";
import { isDiagPersistEvent, isPersistFailEvent, isPersistOkEvent, memoryPressure, readMemory } from "./rules";

/**
 * Dayanıklılık (docs/66 İP-22; plan §7.8, docs/56):
 * 1. Tanılama: oyun günlüğü olayları cihaz içi halkaya da yazılır (dışarı veri çıkmaz).
 * 2. WebGL bağlam kaybı: oyun nazikçe durur (Babylon kare çizmez), uyuyan ada katmanı açılır;
 *    bağlam dönünce katman kapanır ve ada mesh'leri baştan kurulur.
 * 3. Kalıcı kayıt hatası: HUD'da küçük uyarı ikonu, sonraki başarılı yazmaya kadar; dokununca yeniden dener.
 * 4. Bellek baskısı (yığın oranı, arka plana geçiş, Capacitor pause): küçük resim ve mesh önbellekleri boşalır.
 */

const MEMORY_EVERY_TICKS = 5 * SIM_HZ;
const TRIM_COOLDOWN_TICKS = 30 * SIM_HZ;
const SLOT_ID = "health.persist";
const PAUSED = "health.paused";

interface AppPlugin {
  addListener(ev: "pause", fn: () => void): Promise<{ remove(): Promise<void> }>;
}

let off: Array<() => void> = [];
let restoreLog: (() => void) | null = null;

/** Önbellekleri boşaltır; nelerin boşaldığını günlüğe yazar. */
export function trimCaches(ctx: GameContext, why: string): void {
  let meshes = 0;
  let thumbs = 0;
  try {
    meshes = ctx.objects.lib.cache.size;
    ctx.objects.lib.cache.clear();
  } catch (e) {
    ctx.log.event("health", "trim_mesh_fail", { err: String(e).slice(0, 80) });
  }
  try {
    const t = thumbnails();
    if (t) {
      thumbs = t.cache.size;
      t.invalidate();
    }
  } catch (e) {
    ctx.log.event("health", "trim_thumb_fail", { err: String(e).slice(0, 80) });
  }
  ctx.log.event("health", "memory_trim", { why, meshes, thumbs });
}

registerFeature({
  id: "health",
  mount(ctx) {
    // 1) Günlük ucu: ctx.log aynı nesne olarak SaveManager ve diğerlerine de verildi; olay yönlendirmesi onu sarar.
    const inner = ctx.log.event.bind(ctx.log);
    let persistFailing = false;
    let syncSlot = () => {};
    const tee: typeof ctx.log.event = (sys, ev, data) => {
      inner(sys, ev, data);
      try {
        diagAdd(sys, ev, data, isDiagPersistEvent(sys, ev));
        if (isPersistFailEvent(sys, ev)) {
          persistFailing = true;
          syncSlot();
        } else if (isPersistOkEvent(sys, ev)) {
          persistFailing = false;
          syncSlot();
        }
      } catch {
        // Tanılama oyunu düşüremez.
      }
    };
    (ctx.log as { event: typeof ctx.log.event }).event = tee;
    restoreLog = () => {
      (ctx.log as { event: typeof ctx.log.event }).event = inner;
    };

    // 2) Kalıcı kayıt hatası ikonu.
    const save = ctx.services.save;
    let slotOn = false;
    const removeSlot = () => ctx.ui.hudSlots.remove(SLOT_ID);
    syncSlot = () => {
      const bad = persistFailing || save.health.lowDisk || save.health.journalFailing;
      if (bad === slotOn) return;
      slotOn = bad;
      if (!bad) return removeSlot();
      ctx.ui.hudSlots.add({
        id: SLOT_ID,
        area: "top",
        icon: "icon.place.warning",
        labelKey: "ui.health.persist",
        order: 900,
        attention: true,
        press: () => void save.flush().then(() => save.snapshot()),
      });
    };
    off.push(removeSlot, ctx.loop.onSimTick(() => syncSlot()));

    // 3) Bağlam kaybı / dönüşü.
    const engine = ctx.engine;
    const lost = engine.onContextLostObservable.add(() => {
      ctx.log.event("render", "context_lost", {});
      ctx.ui.open(PAUSED, {});
    });
    const back = engine.onContextRestoredObservable.add(() => {
      ctx.log.event("render", "context_restored", {});
      ctx.ui.close(PAUSED);
    });
    off.push(() => {
      engine.onContextLostObservable.remove(lost);
      engine.onContextRestoredObservable.remove(back);
    });

    // 4) Bellek baskısı.
    let lastTrim = -TRIM_COOLDOWN_TICKS;
    off.push(
      ctx.loop.onSimTick((tick) => {
        if (tick % MEMORY_EVERY_TICKS !== 0 || tick - lastTrim < TRIM_COOLDOWN_TICKS) return;
        if (!memoryPressure(readMemory())) return;
        lastTrim = tick;
        trimCaches(ctx, "heap");
      }),
    );
    const onHide = () => document.hidden && trimCaches(ctx, "hidden");
    document.addEventListener("visibilitychange", onHide);
    off.push(() => document.removeEventListener("visibilitychange", onHide));
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("App")) {
      const h = registerPlugin<AppPlugin>("App").addListener("pause", () => trimCaches(ctx, "pause"));
      off.push(() => void h.then((x) => x.remove()));
    }
    diagAdd("health", "mounted", { prior: diagRead().length });
  },
  dispose() {
    for (const f of off) f();
    off = [];
    restoreLog?.();
    restoreLog = null;
  },
});
