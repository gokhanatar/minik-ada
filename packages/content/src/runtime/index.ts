/**
 * Runtime content database (docs/46 §3.1 `ContentDb`). Loads compiled bundles;
 * does no IO (the caller provides the bundle bytes). The remap table is applied at load time.
 */

export interface ContentPack {
  contentVersion: string;
  rules?: Record<string, unknown>;
  defs: Array<{ id: string; tags?: string[]; deprecated?: boolean; remapTo?: { id: string } } & Record<string, unknown>>;
}

export class ContentDb {
  private readonly byId = new Map<string, ContentPack["defs"][number]>();
  private readonly byTag = new Map<string, string[]>();
  private readonly rules = new Map<string, unknown>();
  readonly contentVersion: string;

  constructor(packs: readonly ContentPack[]) {
    this.contentVersion = packs[0]?.contentVersion ?? "0.0.0";
    for (const p of packs) {
      for (const [k, v] of Object.entries(p.rules ?? {})) this.rules.set(k, v);
      for (const d of p.defs) {
        this.byId.set(d.id, d);
        for (const t of d.tags ?? []) {
          const list = this.byTag.get(t) ?? [];
          list.push(d.id);
          this.byTag.set(t, list);
        }
      }
    }
  }

  rule<T = unknown>(name: string): T | undefined {
    return this.rules.get(name) as T | undefined;
  }

  get<T = Record<string, unknown>>(id: string): T | undefined {
    return this.byId.get(id) as T | undefined;
  }

  /** Resolves a removed ID to its live counterpart (at most 4 steps); undefined if not found. */
  resolve(id: string): string | undefined {
    let cur = id;
    for (let i = 0; i < 5; i++) {
      const d = this.byId.get(cur);
      if (!d) return undefined;
      if (!d.deprecated || !d.remapTo) return cur;
      cur = d.remapTo.id;
    }
    return undefined;
  }

  withPrefix(prefix: string): string[] {
    return [...this.byId.keys()].filter((id) => id.startsWith(`${prefix}.`)).sort();
  }

  withTag(tag: string): string[] {
    return [...(this.byTag.get(tag) ?? [])].sort();
  }

  get size(): number {
    return this.byId.size;
  }
}

export { BUILDING_ACTION_ROUTES, PANEL_TARGETS, VIEW_TARGETS, isDeferredAction, parseActionRoute, type BuildingActionRoute } from "../building-actions";
