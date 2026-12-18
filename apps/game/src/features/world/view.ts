import { economyBalance, event } from "@minik/core";
import type { ContentLookup } from "@minik/core";
import type { Building, Condition, Decoration, EventDef, SaveRoot } from "@minik/schema";
import type { worldPanel as W } from "@minik/ui";

/**
 * World view (docs/29 §3.1, docs/28, docs/30): plain data from save + content. Pure (no Babylon,
 * Svelte or services); service data (sample island cards) is injected.
 */

export type ContentLike = ContentLookup & { withPrefix(prefix: string): string[] };

export const SIKKE = "cur.soft.sikke_01";

export type DateParts = event.EventDate;

export function today(d: Date): DateParts {
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
}

const nameKeyOf = (content: ContentLookup, id: string): string => content.get<{ nameKey?: string }>(id)?.nameKey ?? id;

export function planCards(root: SaveRoot): W.PlanCard[] {
  return root.blueprints.map((b) => ({ id: b.id, name: b.body[2], parts: b.body[5].length, draft: b.draft === true, imported: b.origin.kind === "import", from: b.origin.kind === "import" && b.origin.from ? b.origin.from : null }));
}

/** Event shop (token-based, ACTIVE events) + Memory Shop (Coins). */
export function buildShopView(root: SaveRoot, content: ContentLike): W.ShopView {
  const events: W.EventShopView[] = [];
  for (const id of content.withPrefix("evt")) {
    const def = content.get<EventDef>(id);
    if (!def || def.template === "creative_week" || !def.token || !event.activeInstance(root, id)) continue;
    const balance = economyBalance(root, def.token.currency);
    const items = event.shopView(root, content, id).map((s) => ({ event: id, id: s.id, nameKey: nameKeyOf(content, s.id), price: s.price, owned: s.owned, affordable: !s.owned && balance >= s.price }));
    events.push({ event: id, nameKey: def.nameKey, token: def.token.currency, balance, stall: def.stall ?? null, items });
  }
  const sikke = economyBalance(root, SIKKE);
  const memory = event.memoryShopView(root, content).map((s) => ({ event: s.event, id: s.id, nameKey: nameKeyOf(content, s.id), price: s.price, owned: s.owned, affordable: !s.owned && sikke >= s.price }));
  return { events, memory, sikke };
}

export interface WorldInputs {
  root: SaveRoot;
  content: ContentLike;
  date: DateParts;
  samples: readonly W.SampleCard[];
  visiting: boolean;
  friends: number;
  /** Flag name -> on?; unknown = off. */
  flag(name: string): boolean;
}

/** Sub-tabs: the first four are open in 1.0; those behind disabled flags are not listed at all (docs/29 §6). */
export function visibleTabs(flag: (name: string) => boolean): W.WorldTab[] {
  const tabs: W.WorldTab[] = ["islands", "plans", "theme", "event"];
  if (flag("online.friends")) tabs.push("friends");
  if (flag("world.map")) tabs.push("map");
  if (flag("online.discover")) tabs.push("discover");
  return tabs;
}

export function buildWorldView(i: WorldInputs): W.WorldView {
  return {
    tabs: visibleTabs(i.flag),
    visiting: i.visiting,
    samples: i.samples,
    plans: planCards(i.root),
    theme: event.themeAlbum(i.root, i.content, i.date),
    shop: buildShopView(i.root, i.content),
    friends: i.friends,
  };
}

/** Name key from a sample island ID: `sample.island.castle_01` -> `world.sample.castle_01.name`. */
export function sampleNameKey(id: string): string {
  return `world.sample.${id.replace(/^sample\.island\./, "")}.name`;
}

function asValue(c: Condition | undefined): number | null {
  if (!c) return null;
  if (c.type === "as_gte") return c.value;
  if (c.type === "all") for (const x of c.of) if (x.type === "as_gte") return x.value;
  return null;
}

/**
 * Things unlocked on AS level-up (celebration images): buttons (World AS 8, daily suggestion AS 6) and
 * buildings/decor unlocked at exactly this level. Purchase products and event assets excluded.
 */
export function unlocksAt(content: ContentLike, level: number): W.LevelUpUnlock[] {
  const out: W.LevelUpUnlock[] = [];
  if (level === 8) out.push({ ref: "nav.world", icon: "world" });
  if (level === 6) out.push({ ref: "nav.daily", icon: "icon.book.today" });
  for (const prefix of ["bld", "deco"]) {
    for (const id of content.withPrefix(prefix)) {
      const d = content.get<Building & Decoration & { origin?: string }>(id);
      if (!d || d.origin === "paid" || d.origin === "event") continue;
      if (asValue(d.unlock) === level) out.push({ ref: id, icon: null });
      if (out.length >= 6) return out;
    }
  }
  return out;
}
