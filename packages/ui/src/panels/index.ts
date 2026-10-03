import MePanel from "./me/MePanel.svelte";
import { registerPanel } from "./registry";
import BackupPanel from "./save/BackupPanel.svelte";
import WipePanel from "./save/WipePanel.svelte";

/**
 * Yerleşik paneller: panel başına tek satır (paralel ajanlar yalnızca kendi satırını ekler).
 * `mountUi` bu modülü kabuk kurulmadan önce yükler.
 */
registerPanel({ id: "me", component: MePanel });
registerPanel({ id: "parent.backup", component: BackupPanel });
registerPanel({ id: "parent.wipe", component: WipePanel });
