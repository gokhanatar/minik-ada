import { registeredFeatures, type GameContext } from "./context";

/**
 * Game feature list (docs/66 İP-00): ONE line per feature, registration order = setup
 * order. Each module registers itself with `registerFeature({ id, mount, dispose? })`.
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
// Tutorial last: its tap wrapper must be outermost (after avatar), and the HUD slots must be ready.
import "../features/tutorial";
import "../features/creation-motion";

/** Sets up the registered features in order; if one fails, the others are still set up. The returned function tears them all down. */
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
