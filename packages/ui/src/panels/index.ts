import BuildingPanel from "./building/BuildingPanel.svelte";
import EditorPanel from "./editor/EditorPanel.svelte";
import MePanel from "./me/MePanel.svelte";
import ParcelPanel from "./parcels/ParcelPanel.svelte";
import { registerPanel } from "./registry";
import SkyPanel from "./sky/SkyPanel.svelte";
import ParentPanel from "./parent/ParentPanel.svelte";
import SettingsPanel from "./settings/SettingsPanel.svelte";
import BackupPanel from "./save/BackupPanel.svelte";
import WipePanel from "./save/WipePanel.svelte";
import StorePanel from "./store/StorePanel.svelte";
import TerrainPanel from "./terrain/TerrainPanel.svelte";

/**
 * Yerleşik paneller: panel başına tek satır (paralel ajanlar yalnızca kendi satırını ekler).
 * `mountUi` bu modülü kabuk kurulmadan önce yükler.
 */
registerPanel({ id: "me", component: MePanel });
registerPanel({ id: "parent.backup", component: BackupPanel });
registerPanel({ id: "parent.wipe", component: WipePanel });
registerPanel({ id: "settings", component: SettingsPanel });
registerPanel({ id: "parent", component: ParentPanel });
registerPanel({ id: "store", component: StorePanel });
registerPanel({ id: "terrain", component: TerrainPanel, layer: "overlay" });
registerPanel({ id: "parcels", component: ParcelPanel });
registerPanel({ id: "sky", component: SkyPanel });
registerPanel({ id: "building", component: BuildingPanel });
registerPanel({ id: "editor", component: EditorPanel, layer: "overlay" });
