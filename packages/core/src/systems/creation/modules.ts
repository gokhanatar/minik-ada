import type { Creation } from "@minik/schema";
import { MODULE_DEPTH_MAX, moduleIds } from "./model";

/**
 * Nested modules (docs/14 §3.10): a creation can be a part of another creation.
 * Depth <= 3 (street -> house -> window; a leaf creation has depth 1), cycles forbidden.
 * The check runs at "add module" time with a DFS over the whole dependency graph; ancestors count too.
 */

type Extra = readonly [host: number, child: number] | undefined;

function children(byId: ReadonlyMap<number, Creation>, id: number, extra: Extra): number[] {
  const c = byId.get(id);
  const out = c ? moduleIds(c) : [];
  if (extra && extra[0] === id && !out.includes(extra[1])) out.push(extra[1]);
  return out;
}

/** Module depth of the creation; Infinity on a cycle. */
export function moduleDepth(byId: ReadonlyMap<number, Creation>, id: number, extra?: Extra, memo = new Map<number, number>(), stack = new Set<number>()): number {
  const hit = memo.get(id);
  if (hit !== undefined) return hit;
  if (stack.has(id)) return Infinity;
  stack.add(id);
  let d = 1;
  for (const ch of children(byId, id, extra)) d = Math.max(d, 1 + moduleDepth(byId, ch, extra, memo, stack));
  stack.delete(id);
  memo.set(id, d);
  return d;
}

/** Whether a `moduleId` instance can be added inside `hostId`; otherwise a reason code. */
export function embedIssue(byId: ReadonlyMap<number, Creation>, hostId: number, moduleId: number): string | null {
  const m = byId.get(moduleId);
  if (!m) return "unknown_module";
  if (m.state !== "finished" || !m.space) return "module_not_finished";
  if (moduleId === hostId) return "module_cycle";
  const memo = new Map<number, number>();
  const extra = [hostId, moduleId] as const;
  for (const id of byId.keys()) {
    const d = moduleDepth(byId, id, extra, memo);
    if (d === Infinity) return "module_cycle";
    if (d > MODULE_DEPTH_MAX) return "module_depth";
  }
  return null;
}

/** Creations that use this creation as a module. */
export function usersOf(byId: ReadonlyMap<number, Creation>, id: number): number[] {
  const out: number[] = [];
  for (const c of byId.values()) if (c.id !== id && c.parts.some((t) => t[1] === -id)) out.push(c.id);
  return out.sort((a, b) => a - b);
}
