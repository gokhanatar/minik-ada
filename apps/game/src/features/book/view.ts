import { collection, quest } from "@minik/core";
import type { Achievement, Collection, Objective, Quest, Reward, SaveRoot } from "@minik/schema";
import type { bookPanel as B } from "@minik/ui";

/**
 * Notebook view (docs/26, docs/27): plain data from save + content. Pure (no Babylon/Svelte);
 * the panel receives it via `BookSource`. Selectors come from core (`quest.questView`, `collection.*`).
 */

export type ContentLike = collection.ContentCatalog;

const REWARD_ORDER: Record<string, number> = { recipe: 0, item: 1, cpart: 1, emblem: 1, card: 1, pet: 1, cp: 4 };

/** Rewards in value order: recipe > cosmetic > Pearls > Coins/material > CP (docs/27 §3.4). */
export function rewardViews(rewards: readonly Reward[]): B.RewardView[] {
  const rank = (r: B.RewardView): number => (r.ref.startsWith("cur.premium.") ? 2 : (REWARD_ORDER[r.kind] ?? 3));
  const out: B.RewardView[] = [];
  for (const r of rewards) {
    if (r.kind === "currency" || r.kind === "material") out.push({ ref: r.id, n: r.n, kind: r.kind });
    else if (r.kind === "cp") out.push({ ref: "cp", n: r.n, kind: "cp" });
    else if (r.kind === "affinity_xp") continue;
    else out.push({ ref: r.id, n: 0, kind: r.kind });
  }
  return out.sort((a, b) => rank(a) - rank(b));
}

/** Quest rewards: last step + quest reward (those granted on claim). */
export function questRewards(def: Quest): B.RewardView[] {
  return rewardViews([...(def.steps[def.steps.length - 1]?.rewards ?? []), ...def.rewards]);
}

const pic = (o: Pick<Objective, "type" | "id">): B.PicView => ({ ref: o.id ?? null, action: o.type });

function targetOf(def: Quest): B.PicView {
  const t = def.picture.target;
  return /^[a-z]+\./.test(t) ? { ref: t, action: def.steps[0]?.objectives[0]?.type ?? "place" } : { ref: null, action: t };
}

export function questCard(root: SaveRoot, content: ContentLike, id: string): B.QuestCardView | null {
  const q = quest.questsOf(root);
  const e = q.active.find((x) => x.id === id);
  const def = content.get<Quest>(id);
  if (!e || !def) return null;
  const v = quest.questView(root, content, e);
  if (!v) return null;
  const step = def.steps[Math.min(e.step, def.steps.length - 1)]!;
  return {
    id,
    nameKey: def.nameKey,
    kind: def.kind,
    status: v.status === "claimable" ? "claimable" : "active",
    step: v.step,
    steps: v.steps,
    n: v.n,
    of: v.of,
    rows: step.objectives.map((o, i) => ({ ...pic(o), n: v.rows[i]?.[0] ?? 0, of: v.rows[i]?.[1] ?? o.count })),
    pinned: v.pinned,
    hidden: v.hidden,
    canHide: def.kind === "creative" || def.kind === "daily",
    target: targetOf(def),
    rewards: questRewards(def),
  };
}

function pageView(root: SaveRoot, content: ContentLike, id: string, found: Set<string>): B.PageView | null {
  const def = content.get<Collection>(id);
  const p = collection.pageProgress(root, content, id, found);
  if (!def || !p || def.dynamic || p.total === 0) return null;
  return { id, nameKey: def.nameKey, found: p.found, total: p.total, complete: p.complete, claimed: p.claimed, claimable: p.claimable, slots: p.slots, rewards: rewardViews(def.rewards) };
}

export function buildBookView(root: SaveRoot, content: ContentLike): B.BookView {
  const q = quest.questsOf(root);
  const cards = q.active.map((e) => questCard(root, content, e.id)).filter((c): c is B.QuestCardView => !!c);
  // Reward-pending first, then pinned; the rest by priority (ID order is stable).
  const prio = (c: B.QuestCardView) => content.get<Quest>(c.id)?.priority ?? 0;
  cards.sort((a, b) => Number(b.status === "claimable") - Number(a.status === "claimable") || Number(b.pinned) - Number(a.pinned) || prio(b) - prio(a) || (a.id < b.id ? -1 : 1));

  let daily: B.DailyOfferView[] | null = null;
  if ((root.islands[0]?.level ?? 1) >= quest.DAILY_MIN_AS && q.daily) {
    daily = [];
    for (const id of q.daily.offers) {
      const def = content.get<Quest>(id);
      if (!def) continue;
      daily.push({ id, nameKey: def.nameKey, taken: q.daily.taken.includes(id) || q.active.some((e) => e.id === id), target: targetOf(def), rewards: questRewards(def) });
    }
  }

  const found = collection.foundIds(root);
  const byKind = new Map<string, B.PageView[]>();
  for (const id of content.withPrefix("col")) {
    const pv = pageView(root, content, id, found);
    const kind = content.get<Collection>(id)?.kind;
    if (!pv || !kind) continue;
    byKind.set(kind, [...(byKind.get(kind) ?? []), pv]);
  }
  const categories: B.CategoryView[] = [...byKind].map(([kind, pages]) => ({
    kind,
    found: pages.reduce((s, p) => s + p.found, 0),
    total: pages.reduce((s, p) => s + p.total, 0),
    pages,
  }));

  const achievements: B.AchievementView[] = [];
  for (const id of content.withPrefix("ach")) {
    const def = content.get<Achievement>(id);
    const p = collection.achievementProgress(root, content, id, found);
    if (!def || !p) continue;
    achievements.push({ id, nameKey: def.nameKey, type: def.counter.type, count: p.count, claimed: p.claimed, reached: p.reached, next: p.next ?? null, tiers: def.tiers });
  }

  const pf = collection.portfolio(root);
  return {
    dot: collection.ledgerBadge(root, content).dot,
    quests: cards,
    daily,
    doneCount: q.done.length,
    categories,
    achievements,
    portfolio: { finished: pf.finished, count: pf.uids.length, stamps: pf.stamps, marks: collection.PORTFOLIO_STAMPS },
  };
}

/** Data for the single quest bubble in the HUD (core `selectHudQuest`); null if there is no quest. */
export function bubbleView(root: SaveRoot, content: ContentLike): { card: B.QuestCardView; reason: string } | null {
  const h = quest.selectHudQuest(root, content);
  if (!h) return null;
  const card = questCard(root, content, h.id);
  return card ? { card, reason: h.reason } : null;
}
