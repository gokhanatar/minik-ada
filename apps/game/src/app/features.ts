import { registeredFeatures, type GameContext } from "./context";

/**
 * Oyun özellikleri listesi (docs/66 İP-00): özellik başına TEK satır, kayıt sırası = kurulum
 * sırası. Her modül `registerFeature({ id, mount, dispose? })` ile kendini kaydeder.
 */
import "../features/world-clock";
import "../features/save";
import "../features/settings";
import "../features/store";
import "../features/terrain-tools";
import "../features/parcels";
import "../features/world-time";
import "../features/avatar";
import "../features/me";

/** Kayıtlı özellikleri sırayla kurar; biri hata verirse diğerleri yine kurulur. Dönen fonksiyon hepsini söker. */
export async function mountFeatures(ctx: GameContext): Promise<() => void> {
  const mounted: Array<{ dispose?(): void }> = [];
  for (const f of registeredFeatures()) {
    try {
      await f.mount(ctx);
      mounted.push(f);
      ctx.log.event("app", "feature_mounted", { id: f.id });
    } catch (e) {
      ctx.log.event("app", "feature_failed", { id: f.id, err: String((e as Error)?.stack ?? e) });
    }
  }
  return () => {
    for (const f of mounted.reverse()) f.dispose?.();
  };
}
