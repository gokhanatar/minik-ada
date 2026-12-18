import { decodePlanFile, encodePlanFile, exportPlanFile } from "@minik/core";
import type { PlanBody } from "@minik/schema";
import { creationFixture } from "../creation-fixture";

/**
 * Valid Blueprint files for the Blueprint publishing contract (`MNKP` envelope, docs/30 §3.4). Generated from a real Creation (same code path:
 * `blueprint.save` -> `exportPlanFile`); the name and emblem are changed afterwards, so the server validator sees a real Blueprint.
 */
let body: PlanBody | null = null;

function baseBody(): PlanBody {
  if (body) return body;
  const fx = creationFixture({ copies: 0 });
  const r = fx.store.dispatch({ type: "blueprint.save", payload: { creation: fx.creation } });
  if (!r.ok) throw new Error(`plan fixture: ${r.code}`);
  const root = fx.store.getRoot();
  const dec = decodePlanFile(exportPlanFile(root, root.blueprints[root.blueprints.length - 1]!.id)!);
  if (!dec.ok) throw new Error(`plan fixture decode: ${dec.code}`);
  body = dec.body;
  return body;
}

/** A valid Blueprint file; unnamed (emblem only) when `name` is null. */
export function planFileBytes(name: string | null): Uint8Array {
  const b = baseBody();
  return encodePlanFile([b[0], b[1], name, b[3], b[4], b[5], b[6], b[7], b[8], b[9]]);
}

/** Number of top-level parts in the body (same as the server's `parts` field). */
export const planPartCount = (): number => baseBody()[5].length;
