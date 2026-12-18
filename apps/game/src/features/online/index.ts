import { registerFeature } from "../../app/context";
import { flagOn } from "../services";
import { getOnlineHost } from "./host";

/**
 * The SINGLE composition point of the online layer (docs/40 §3.1, plan §7.10, K12). Unless all three conditions
 * hold, nothing is loaded or bundled:
 *  1. build variable `VITE_ONLINE=1` (undefined in the default build),
 *  2. the `flags.json` master flag `online: true`,
 *  3. Firebase configuration (`VITE_FIREBASE_*`) is present.
 * The first condition folds to a constant `false` at build time, so `import("./compose")` and what it
 * pulls in (`services-firebase` + Firebase SDK + QR library) are tree-shaken out of the production bundle.
 * (Verification: "firebase" must not appear in the `pnpm --filter @minik/game build` output.)
 */
const BUILD_ONLINE = import.meta.env.VITE_ONLINE === "1";

let teardown: (() => void) | null = null;

registerFeature({
  id: "online",
  async mount(ctx) {
    if (!BUILD_ONLINE) return;
    if (!flagOn("online")) return;
    const { composeOnline } = await import("./compose");
    teardown = await composeOnline(ctx);
  },
  dispose() {
    teardown?.();
    teardown = null;
  },
});

export { getOnlineHost };
