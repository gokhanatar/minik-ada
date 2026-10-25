import PausedPanel from "./health/Paused.svelte";
import HintLayer from "../components/HintLayer.svelte";
import BookPanel from "./book/BookPanel.svelte";
import BuildingPanel from "./building/BuildingPanel.svelte";
import EditorPanel from "./editor/EditorPanel.svelte";
import BoardPanel from "./editor-tools/BoardPanel.svelte";
import MePanel from "./me/MePanel.svelte";
import ParcelPanel from "./parcels/ParcelPanel.svelte";
import { registerPanel } from "./registry";
import AccountPanel from "./online/AccountPanel.svelte";
import AgeGatePanel from "./online/AgeGatePanel.svelte";
import BackupsPanel from "./online/BackupsPanel.svelte";
import DataRightsPanel from "./online/DataRightsPanel.svelte";
import ParentFriendsPanel from "./online/ParentFriendsPanel.svelte";
import ReportPanel from "./online/ReportPanel.svelte";
import ConsentPanel from "./online/ConsentPanel.svelte";
import ConflictPanel from "./online/ConflictPanel.svelte";
import FriendsPanel from "./online/FriendsPanel.svelte";
import VisitsPanel from "./online/VisitsPanel.svelte";
import SkyPanel from "./sky/SkyPanel.svelte";
import MinigamePanel from "./minigame/MinigamePanel.svelte";
import ParentPanel from "./parent/ParentPanel.svelte";
import SettingsPanel from "./settings/SettingsPanel.svelte";
import BackupPanel from "./save/BackupPanel.svelte";
import WipePanel from "./save/WipePanel.svelte";
import StorePanel from "./store/StorePanel.svelte";
import TerrainPanel from "./terrain/TerrainPanel.svelte";
import TrashPanel from "./trash/TrashPanel.svelte";
import LevelUpPanel from "./world/LevelUpPanel.svelte";
import ShopPanel from "./world/ShopPanel.svelte";
import WorldPanel from "./world/WorldPanel.svelte";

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
registerPanel({ id: "editor.board", component: BoardPanel, layer: "overlay" });
registerPanel({ id: "book", component: BookPanel });
registerPanel({ id: "world", component: WorldPanel });
registerPanel({ id: "shop", component: ShopPanel });
registerPanel({ id: "levelup", component: LevelUpPanel, layer: "overlay" });
registerPanel({ id: "hint", component: HintLayer, layer: "overlay" });
registerPanel({ id: "trash", component: TrashPanel });
registerPanel({ id: "health.paused", component: PausedPanel, layer: "overlay" });
// Çevrim içi paneller (docs/40, docs/29): bayrak + derleme değişkeni kapalıyken hiçbir yerden açılmaz.
registerPanel({ id: "online.account", component: AccountPanel });
registerPanel({ id: "online.agegate", component: AgeGatePanel });
registerPanel({ id: "online.consent", component: ConsentPanel });
registerPanel({ id: "online.conflict", component: ConflictPanel });
registerPanel({ id: "online.friends", component: FriendsPanel });
registerPanel({ id: "online.visits", component: VisitsPanel });
registerPanel({ id: "online.parent.friends", component: ParentFriendsPanel });
registerPanel({ id: "online.parent.backups", component: BackupsPanel });
registerPanel({ id: "online.parent.data", component: DataRightsPanel });
registerPanel({ id: "online.report", component: ReportPanel });
registerPanel({ id: "minigame", component: MinigamePanel });
