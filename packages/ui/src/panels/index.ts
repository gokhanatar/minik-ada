import MePanel from "./me/MePanel.svelte";
import ParcelPanel from "./parcels/ParcelPanel.svelte";
import { registerPanel } from "./registry";
import SkyPanel from "./sky/SkyPanel.svelte";
import StorePanel from "./store/StorePanel.svelte";
import TerrainPanel from "./terrain/TerrainPanel.svelte";

/**
 * Yerleşik paneller: panel başına tek satır (paralel ajanlar yalnızca kendi satırını ekler).
 * `mountUi` bu modülü kabuk kurulmadan önce yükler.
 */
registerPanel({ id: "me", component: MePanel });
registerPanel({ id: "store", component: StorePanel });
registerPanel({ id: "terrain", component: TerrainPanel, layer: "overlay" });
registerPanel({ id: "parcels", component: ParcelPanel });
registerPanel({ id: "sky", component: SkyPanel });
