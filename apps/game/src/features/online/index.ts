import { registerFeature } from "../../app/context";
import { flagOn } from "../services";
import { getOnlineHost } from "./host";

/**
 * Çevrim içi katmanın TEK bileşim noktası (docs/40 §3.1, plan §7.10, K12). Üç koşul birlikte
 * sağlanmadıkça hiçbir şey yüklenmez ve paketlenmez:
 *  1. derleme değişkeni `VITE_ONLINE=1` (varsayılan derlemede tanımsız),
 *  2. `flags.json` ana bayrağı `online: true`,
 *  3. Firebase yapılandırması (`VITE_FIREBASE_*`) mevcut.
 * Birinci koşul derleme sırasında sabit `false`'a katlanır; böylece `import("./compose")` ve onun
 * çektiği `services-firebase` + Firebase SDK + QR kütüphanesi üretim paketinden ağaç sarsılarak atılır.
 * (Doğrulama: `pnpm --filter @minik/game build` çıktısında "firebase" geçmemeli.)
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
