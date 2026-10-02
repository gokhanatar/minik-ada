import { QUEST_ACTIVE_MAX, type Npc, type Quest, type QuestEntry, type QuestState, type Reward, type SaveRoot } from "@minik/schema";
import type { Command } from "../../commands/types";
import { evalCondition } from "../../conditions";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";

/**
 * Görev modeli (docs/27 §3.2, docs/47 §4.1.9 / §4.2.11): durum okuma, kanonik yazım,
 * içerik taraması, öykü bağı ve ödül -> türetilmiş komut eşlemesi.
 */

export const DAILY_OFFERS = 3;
/** Günlük öneriler AS 6'da açılır (docs/27 §3.5). */
export const DAILY_MIN_AS = 6;
/** Otomatik açılım günlük önerilere yer bırakır (docs/47 QUEST_ACTIVE_MAX = 12). */
export const AUTO_ACTIVE_MAX = QUEST_ACTIVE_MAX - DAILY_OFFERS;

/** Kayıttaki görev dalını eksik alanları varsayılanla doldurarak okur (eski kayıtlar `{}`). */
export function questsOf(root: SaveRoot): QuestState {
  const q = (root.quests ?? {}) as Partial<QuestState>;
  return writeState({
    active: q.active ?? [],
    done: q.done ?? [],
    skipped: q.skipped ?? [],
    hidden: q.hidden ?? [],
    ...(q.pinned !== undefined ? { pinned: q.pinned } : {}),
    ...(q.daily !== undefined ? { daily: q.daily } : {}),
  });
}

/**
 * Kanonik anahtar sırası (şema sırası): kayıt kodlayıcı anahtarları sıralamaz; diskten açılan
 * durumla bellekteki durum bayt-eşit kalsın diye nesneler hep aynı sırayla kurulur.
 */
export function writeState(q: QuestState): QuestState {
  return {
    active: [...q.active].map(writeEntry).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    done: [...q.done].sort((a, b) => a - b),
    skipped: [...q.skipped].sort((a, b) => a - b),
    hidden: [...q.hidden].sort(),
    ...(q.pinned !== undefined ? { pinned: q.pinned } : {}),
    ...(q.daily !== undefined ? { daily: { day: q.daily.day, offers: [...q.daily.offers], taken: [...q.daily.taken] } } : {}),
  };
}

export function writeEntry(e: QuestEntry): QuestEntry {
  return {
    id: e.id,
    step: e.step,
    status: e.status,
    progress: [...e.progress],
    ...(e.seen !== undefined && e.seen.some((s) => s.length > 0) ? { seen: e.seen.map((s) => [...s]) } : {}),
    startedSeq: e.startedSeq,
    lastSeq: e.lastSeq,
    ...(e.daily ? { daily: true as const } : {}),
  };
}

export const withQuests = (root: SaveRoot, q: QuestState): SaveRoot => ({ ...root, quests: writeState(q) });

export const sameEntry = (a: QuestEntry | undefined, b: QuestEntry | undefined): boolean => JSON.stringify(a && writeEntry(a)) === JSON.stringify(b && writeEntry(b));

export function questDef(content: ContentLookup, id: string): Quest | undefined {
  const d = content.get<Quest>(id);
  return d && Array.isArray(d.steps) && d.steps.length > 0 ? d : undefined;
}

const indexCache = new WeakMap<ContentLookup, readonly string[]>();

/** Tüm görev tanımları (sıralı). İçerik listelemeyi desteklemiyorsa boş: görev sistemi susar. */
export function questIds(content: ContentLookup): readonly string[] {
  let ids = indexCache.get(content);
  if (!ids) {
    ids = content.withPrefix ? content.withPrefix("qst") : [];
    indexCache.set(content, ids);
  }
  return ids;
}

export const isDone = (root: SaveRoot, q: QuestState, id: string): boolean => {
  const ix = idIndex(root, id);
  return ix >= 0 && q.done.includes(ix);
};

export const activeEntry = (q: QuestState, id: string): QuestEntry | undefined => q.active.find((e) => e.id === id);

/** Görev açılabilir mi: kilit koşulu, tekrar türü, alınmamış ve etkin değil. */
export function unlockOk(root: SaveRoot, content: ContentLookup, def: Quest): boolean {
  return evalCondition(root, def.unlock, content);
}

/**
 * Öykü bağı (docs/20 §3.6, docs/27 §3.1): NPC öykü adımı `quest` alanıyla bu göreve bağlıysa
 * görev, adım NPC'de ilerletildiğinde tamamlanır; adımın ödülünü NPC verir (görev ödülü boştur).
 * Dönen değer: bağlı adım indeksi ve tamamlanmış olup olmadığı; bağ yoksa undefined.
 */
export function storyBinding(root: SaveRoot, content: ContentLookup, def: Quest): { step: number; done: boolean } | undefined {
  if (!def.giver) return undefined;
  const npc = content.get<Npc>(def.giver);
  const step = npc?.story?.findIndex((s) => s.quest === def.id) ?? -1;
  if (step < 0) return undefined;
  const ix = idIndex(root, def.giver);
  const entry = ix < 0 ? undefined : root.npcs.find((e) => e.defIx === ix && !e.visit);
  return { step, done: !!entry && entry.storyStep > step };
}

const PEARL = /^cur\.premium\./;

/**
 * Ödül -> sahibi olan sistemin türetilmiş komutu (sistemler birbirini içe aktarmaz).
 * Hayvan ve Eğilim XP ödülleri sahipleri gelene kadar atlanır; içerik doğrulayıcı görevlerde
 * bunları zaten reddeder (V-Q04).
 */
export function rewardCommands(rewards: readonly Reward[] | undefined, reason: string, island = 0): Command[] {
  const out: Command[] = [];
  for (const r of rewards ?? []) {
    switch (r.kind) {
      case "currency":
        out.push({ type: PEARL.test(r.id) ? "wallet.earnPearls" : "economy.grant", payload: { id: r.id, n: r.n, reason } });
        break;
      case "material":
        out.push({ type: "economy.grant", payload: { id: r.id, n: r.n, reason } });
        break;
      case "cp":
        out.push({ type: "progression.grantCp", payload: { n: r.n, island, reason } });
        break;
      case "recipe":
      case "item":
      case "cpart":
      case "emblem":
      case "card":
      case "pet":
        out.push({ type: "reward.grant", payload: { kind: r.kind, id: r.id } });
        break;
      default:
        break;
    }
  }
  return out;
}

/** Son adım ödülü + görev ödülü (teslimde verilir). */
export function finalRewards(def: Quest): Reward[] {
  return [...(def.steps[def.steps.length - 1]!.rewards ?? []), ...def.rewards];
}
