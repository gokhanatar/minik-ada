import { CommandRegistry } from "../commands/registry";
import type { CommandHandler } from "../commands/types";
import { blueprintHandlers } from "./blueprint";
import { creationHandlers } from "./creation";
import { economyHandlers } from "./economy";
import { npcHandlers } from "./npc";
import { placementHandlers } from "./placement";
import { progressionHandlers } from "./progression";
import { terrainHandlers } from "./terrain";
import { walletHandlers } from "./wallet";
import { createBuildingHandlers } from "./building";
import { CONFIRMABLE as PLACE_OK, validatePlacement as placeValidator } from "./placement";
import { researchHandlers } from "./research";
import { craftingHandlers } from "./crafting";
import { gatherHandlers } from "./gather";
import { lifeHandlers } from "./life";
import { characterHandlers } from "./character";
import { rewardHandlers } from "./reward";
import { questHandlers, questReactions } from "./quest";
import { collectionHandlers, collectionReaction } from "./collection";
import { expansionHandlers } from "./expansion";
import { worldHandlers } from "./world";
import { drawingHandlers } from "./drawing";
import { petHandlers, petReactions } from "./pet";
import { marketHandlers } from "./market";
import { settingsHandlers } from "./settings";
import { eventHandlers, eventReaction } from "./event";
import { photoHandlers } from "./photo";
import { paletteHandlers } from "./palette";
import { tutorialHandlers } from "./tutorial";
import { trashHandlers } from "./trash";
import { minigameHandlers } from "./minigame";

/**
 * Commands of all systems (docs/46 §3.7). Systems do not import each other.
 * New system: a handler array in its own folder + ONE line in the list below.
 */
const SYSTEMS: ReadonlyArray<readonly CommandHandler[]> = [
  economyHandlers as readonly CommandHandler[],
  walletHandlers as readonly CommandHandler[],
  placementHandlers as readonly CommandHandler[],
  progressionHandlers as readonly CommandHandler[],
  creationHandlers,
  blueprintHandlers,
  npcHandlers as readonly CommandHandler[],
  createBuildingHandlers({ validate: placeValidator, confirmable: PLACE_OK }),
  researchHandlers as readonly CommandHandler[],
  craftingHandlers as readonly CommandHandler[],
  gatherHandlers as readonly CommandHandler[],
  lifeHandlers as readonly CommandHandler[],
  characterHandlers as readonly CommandHandler[],
  rewardHandlers as readonly CommandHandler[],
  questHandlers as readonly CommandHandler[],
  terrainHandlers as readonly CommandHandler[],
  collectionHandlers as readonly CommandHandler[],
  expansionHandlers as readonly CommandHandler[],
  worldHandlers as readonly CommandHandler[],
  drawingHandlers as readonly CommandHandler[],
  petHandlers as readonly CommandHandler[],
  marketHandlers as readonly CommandHandler[],
  settingsHandlers as readonly CommandHandler[],
  eventHandlers as readonly CommandHandler[],
  photoHandlers as readonly CommandHandler[],
  paletteHandlers as readonly CommandHandler[],
  tutorialHandlers as readonly CommandHandler[],
  trashHandlers as readonly CommandHandler[],
  minigameHandlers as readonly CommandHandler[],
];

/** Reaction rules (docs/46 §3.5): derived commands in the same transaction from transaction events. */
const REACTIONS = [...questReactions, ...petReactions];

export function createRegistry(): CommandRegistry {
  const r = new CommandRegistry();
  for (const list of SYSTEMS) for (const h of list) r.register(h);
  for (const fn of REACTIONS) r.addReaction(fn);
  r.addReaction(collectionReaction);
  r.addReaction(eventReaction);
  return r;
}

export { economyBalance } from "./economy";
export {
  CONFIRMABLE,
  footprintCells,
  islandIndex,
  spatialOf,
  validatePlacement,
  worldShape,
  type Candidate,
  type Fix,
  type PlacementStatus,
  type Reason,
  type Transform,
  type ValidationResult,
} from "./placement";
export { gatherNodes, storageCap, type NodeRef } from "./gather";
export { AFFINITY_THRESHOLDS, affinityLevel, ilhamCap } from "./life";
export { researchTier } from "./research";
