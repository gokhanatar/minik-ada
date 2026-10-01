import { CommandRegistry } from "../commands/registry";
import type { CommandHandler } from "../commands/types";
import { blueprintHandlers } from "./blueprint";
import { creationHandlers } from "./creation";
import { economyHandlers } from "./economy";
import { placementHandlers } from "./placement";
import { progressionHandlers } from "./progression";
import { walletHandlers } from "./wallet";

/**
 * Tüm sistemlerin komutları (docs/46 §3.7). Sistemler birbirini içe aktarmaz.
 * Yeni sistem: kendi klasöründe handler dizisi + aşağıdaki listeye TEK satır.
 */
const SYSTEMS: ReadonlyArray<readonly CommandHandler[]> = [
  economyHandlers as readonly CommandHandler[],
  walletHandlers as readonly CommandHandler[],
  placementHandlers as readonly CommandHandler[],
  progressionHandlers as readonly CommandHandler[],
  creationHandlers,
  blueprintHandlers,
];

export function createRegistry(): CommandRegistry {
  const r = new CommandRegistry();
  for (const list of SYSTEMS) for (const h of list) r.register(h);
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
