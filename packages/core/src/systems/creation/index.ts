import type { Creation, SaveRoot } from "@minik/schema";
import type { CommandHandler } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { editHandlers } from "./commands";
import { creationIndex } from "./defs";
import { creationFromPlan } from "./from-plan";
import { graphFor } from "./model";
import { statusOf, type SupportStatus } from "./support";

/**
 * Yaratım Editörü çekirdeği (docs/14, docs/15 §3.7–3.13, plan §4): parça grafı, destek,
 * snap, bütçe, sağlık, modüller, Canlandır, bitir/pişirme girdisi.
 */
export const creationHandlers: readonly CommandHandler[] = [...(editHandlers as readonly CommandHandler[]), creationFromPlan as CommandHandler];

/** Parça başına destek durumu (UI mor hayalet ve banner için; türetilmiş). */
export function creationSupport(root: SaveRoot, content: ContentLookup, c: Creation): Map<number, SupportStatus> {
  const g = graphFor(root, content, c, creationIndex(root));
  const out = new Map<number, SupportStatus>();
  for (const pid of [...g.geoms.keys()].sort((a, b) => a - b)) out.set(pid, statusOf(g, pid));
  return out;
}

export { FLAG as PART_FLAG, PLACEHOLDER_ID, SOCKET_COMPAT_DEFAULT, SOCKET_TYPES } from "./defs";
export { finishIssue } from "./commands";
export { planStructureIssue } from "./from-plan";
export { creationHealth, type CreationHealth } from "./health";
export { ABS_MAX_FLAT, ABS_MAX_PARTS, EDITOR_BOX, FLAT_FACTOR, MAX_MOVING, MODULE_DEPTH_MAX, NAME_MAX_GRAPHEMES } from "./model";
export { embedIssue, moduleDepth } from "./modules";
export { checkName, graphemeCount } from "./naming";
export { MAGNET_DEFAULT, MAGNET_EASY, snapAngle, snapPart, type Magnet, type SnapInput, type SnapKind, type SnapResult } from "./snap";
export { bakedHashOf, creationSpace, flattenCreation, mergeBoxes, type CreationSpace, type FlatCreation, type FlatPart } from "./space";
export { buildGraph, graphSignature, statusOf, summarize, updateGraph, type SupportGraph, type SupportStatus } from "./support";
