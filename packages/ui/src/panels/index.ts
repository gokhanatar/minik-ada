import MePanel from "./me/MePanel.svelte";
import { registerPanel } from "./registry";
import StorePanel from "./store/StorePanel.svelte";

/**
 * Yerleşik paneller: panel başına tek satır (paralel ajanlar yalnızca kendi satırını ekler).
 * `mountUi` bu modülü kabuk kurulmadan önce yükler.
 */
registerPanel({ id: "me", component: MePanel });
registerPanel({ id: "store", component: StorePanel });
