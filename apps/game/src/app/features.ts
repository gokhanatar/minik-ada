import { registeredFeatures, type GameContext } from "./context";

/**
 * Oyun Ã¶zellikleri listesi (docs/66 Ä°P-00): Ã¶zellik baÅŸÄ±na TEK satÄ±r, kayÄ±t sÄ±rasÄ± = kurulum
 * sÄ±rasÄ±. Her modÃ¼l `registerFeature({ id, mount, dispose? })` ile kendini kaydeder.
 */
import "../features/world-clock";
import "../features/save";
import "../features/settings";
import "../features/store";
import "../features/thumbs";
import "../features/terrain-tools";
import "../features/parcels";
import "../features/world-time";
import "../features/actors";
import "../features/avatar";
import "../features/me";
import "../features/buildings";
import "../features/editor";
import "../features/services";
import "../features/online";
import "../features/book";
import "../features/world";
import "../features/subject-view";
import "../features/economy-help";
import "../features/trash";
import "../features/health";
import "../features/minigames";
// Öğretici en sona: dokunuş sarmalayıcısı en dışta olsun (avatar'dan sonra), HUD yuvaları hazır olsun.
import "../features/tutorial";
import "../features/creation-motion";

/** KayÄ±tlÄ± Ã¶zellikleri sÄ±rayla kurar; biri hata verirse diÄŸerleri yine kurulur. DÃ¶nen fonksiyon hepsini sÃ¶ker. */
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
