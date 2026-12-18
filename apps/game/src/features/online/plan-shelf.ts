import { encodePlanFile } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import type { onlinePanel as O } from "@minik/ui";

/**
 * Publishing candidates and blueprint file (docs/30 §3.4/§3.9, B4). Pure: reads from the save root, changes nothing and never touches the network.
 * The thumbnail ref is the LOCAL creation ref (`-<id>`); it never goes to the server (SHR-C05).
 */

/** Local blueprint shelf: each blueprint is a candidate. An imported blueprint has no creation (no thumbnail; the fallback image shows). */
export function planShelf(root: SaveRoot): O.PublishCandidate[] {
  const live = new Set(root.creations.map((c) => c.id));
  return root.blueprints.map((b) => ({
    id: b.id,
    name: b.body[2],
    parts: b.body[5].length,
    thumbRef: b.origin.kind === "self" && live.has(b.origin.creation) ? `-${b.origin.creation}` : null,
    draft: b.draft === true,
  }));
}

/**
 * Blueprint file (`MNKP` envelope). If `withName` is false the name is stripped from the body (emblem only): for under-13 and 13-17 the server
 * enforces the same; an adult may optionally keep the name. A draft (with unsupported parts) or unknown blueprint cannot be published: null.
 */
export function planFileOf(root: SaveRoot, id: number, withName: boolean): Uint8Array | null {
  const b = root.blueprints.find((x) => x.id === id);
  if (!b || b.draft === true) return null;
  const body = b.body;
  return encodePlanFile(withName ? body : [body[0], body[1], null, body[3], body[4], body[5], body[6], body[7], body[8], body[9]]);
}
