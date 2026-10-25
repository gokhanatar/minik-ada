import { ContentId, Deg, int, U, Uid, type EventDef, type EventInstance, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Reaction } from "../../commands/registry";
import type { Command, CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { idIndex, internId } from "../../shared/id-table";
import { r5g, themeSlot, validDate, weekOf, weekOfMs, type EventDate } from "./calendar";
import {
  activeInstance,
  balance,
  endedYear,
  eventDef,
  eventOfToken,
  eventsOf,
  hasMemory,
  instancesOf,
  islandLevel,
  memoryRate,
  openYear,
  owns,
  packageIds,
  recipeOf,
  SIKKE,
  tokenOf,
  tokenRate,
  weeklyDef,
  withEvents,
} from "./model";

/**
 * Etkinlik sistemi (docs/28, plan §3.11). Yaşam döngüsü: YOK -> ETKİN -> ANI (BİTTİ işlemleri tek
 * komutta). Tarih cihazın yerel takvim tarihidir; uygulama açılışta ve ön plana dönüşte
 * `pendingCommands` ile hesaplayıp komut yüküne yazar (core saate bakmaz, yeniden oynatma
 * belirleyici). Geri sayım, son gün, seri yoktur (K15): pencere yalnızca açılış/kapanış anını seçer.
 *
 * Sistemler birbirini içe aktarmaz: jeton/Sikke economy'nin, tarif ve hediye kopya crafting'in,
 * ada nesnesi placement'ın, CP progression'ın dalıdır; hepsi türetilmiş komuttur.
 * Açılış/kapanış ve tema ödülü geri alınmaz (görev teslimi gibi, docs/46 §3.3); dükkân alımı
 * geri alınır (docs/28 §3.5: palamut iade).
 */

const DateP = z
  .object({ year: int().min(2000).max(2200), month: int().min(1).max(12), day: int().min(1).max(31), hemisphere: z.enum(["north", "south"]).optional() })
  .refine((d) => validDate(d as EventDate), { message: "geçersiz tarih" });

const Place = z.object({ ref: ContentId, pos: z.tuple([U, U, U]), yaw: Deg });

const Open = z.object({
  event: ContentId,
  date: DateP,
  /** Jeton noktası ve geçici süs yerleri (uygulama boş hücre seçer); boşsa ada değişmez. */
  place: z.array(Place).max(16).default([]),
});
type Open = z.infer<typeof Open>;
const Close = z.object({ event: ContentId, date: DateP });
type Close = z.infer<typeof Close>;
const Buy = z.object({ event: ContentId, item: ContentId });
type Buy = z.infer<typeof Buy>;
/** Yalnızca ters komut: örnek/Anı Dükkânı alım kaydı. `year` yoksa Anı Dükkânı listesi. */
const ShopMark = z.object({ event: ContentId, item: ContentId, year: int().min(2000).max(2200).optional(), on: z.boolean() });
type ShopMark = z.infer<typeof ShopMark>;
const Hide = z.object({ event: ContentId, hidden: z.boolean() });
type Hide = z.infer<typeof Hide>;
const Mark = z.object({ key: z.string().regex(/^[a-z][a-z0-9_]{1,31}$/), date: DateP, photo: Uid.optional() });
type Mark = z.infer<typeof Mark>;

const pkg = (content: ContentLookup, id: string): EventDef | undefined => {
  const d = eventDef(content, id);
  return d && d.template !== "creative_week" ? d : undefined;
};

function putInstance(root: SaveRoot, inst: EventInstance): SaveRoot {
  const rest = eventsOf(root).instances.filter((i) => !(i.defIx === inst.defIx && i.year === inst.year));
  return withEvents(root, { instances: [...rest, inst] });
}

/** Geçici nesne izni: tanım başına `count` (jeton noktası + geçici süs). */
function placeQuota(def: EventDef): Map<string, number> {
  const m = new Map<string, number>();
  for (const n of [...(def.tokenNodes ?? []), ...(def.tempDecor ?? [])]) m.set(n.id, (m.get(n.id) ?? 0) + n.count);
  return m;
}

/** Jeton noktaları dolu belirir (docs/28 §3.5: 3 nokta x 3 şarj); şarj gather'ın dalıdır. */
function fillNodes(content: ContentLookup, place: readonly { ref: string }[], uids: readonly number[]): Command[] {
  const nodes: [string, number][] = [];
  place.forEach((pl, i) => {
    const max = content.get<{ gather?: { max: number } }>(pl.ref)?.gather?.max ?? 0;
    if (max > 0) nodes.push([String(uids[i]), max]);
  });
  return nodes.length ? [{ type: "gather.adjust", payload: { total: 0, work: 0, acc: [], nodes } }] : [];
}

// ---------------------------------------------------------------------------------------------

export const eventOpen: CommandHandler<Open> = {
  type: "event.open",
  schema: Open,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const def = pkg(ctx.content, p.event);
    if (!def) return reject("unknown_event", p.event);
    const y = openYear(def, p.date as EventDate);
    if (y === null) return reject("out_of_window", p.event);
    if (islandLevel(root) < (def.minAs ?? 1)) return reject("locked", String(def.minAs));
    const list = instancesOf(root, p.event);
    // Mandal: bu yılın ya da (saat geri alındıysa) daha sonraki bir yılın örneği varsa yeniden açılmaz.
    if (list.some((i) => i.year >= y)) return reject("already_opened", `${p.event}@${y}`);
    if (list.some((i) => i.state === "active")) return reject("previous_active", p.event);
    const quota = placeQuota(def);
    for (const pl of p.place) {
      const left = quota.get(pl.ref) ?? 0;
      if (left <= 0) return reject("bad_place", pl.ref);
      quota.set(pl.ref, left - 1);
    }
    return null;
  },
  apply(root, p, ctx) {
    const def = pkg(ctx.content, p.event)!;
    const year = openYear(def, p.date as EventDate)!;
    const { root: r0, ix } = internId(root, p.event);
    // Geçici nesneler etkinliğin armağanıdır: tarif bedeli ve CP yok. Uid'ler burada ayrılır ve
    // yerleştirme ham kipte (`undo`: bedel/CP türetmez, uygunluk yine denetlenir) bu uid'lerle yapılır.
    const uid0 = r0.meta.nextUid;
    const placed = p.place.map((_, i) => uid0 + i);
    const r1: SaveRoot = { ...r0, meta: { ...r0.meta, nextUid: uid0 + placed.length } };
    const inst: EventInstance = { defIx: ix, year, state: "active", shop: [], ...(placed.length ? { placed } : {}), converted: false };
    return {
      root: putInstance(r1, inst),
      events: [{ type: "event.opened", data: { event: p.event, year, look: def.theme?.look ?? null } }],
      inverse: [],
      derived: [...p.place.map((pl, i) => ({ type: "island.placeObject", payload: { ref: pl.ref, pos: pl.pos, yaw: pl.yaw, mode: "undo", uid: placed[i] } })), ...fillNodes(ctx.content, p.place, placed)],
    };
  },
};

/**
 * BİTTİ işlemleri (docs/28 §3.3): kalan jeton -> Sikke, geçici nesneler kalkar, örnek ANI olur.
 * Oyuncunun kendi koyduğu nesneler, tezgah ve bitmemiş zincir yerinde kalır. Hiç açılmamış
 * (pencereden sonra kuran oyuncu) etkinlik için doğrudan ANI örneği yazar: Anı Dükkânı ve anı
 * zinciri ona da açılır.
 */
export const eventClose: CommandHandler<Close> = {
  type: "event.close",
  schema: Close,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const def = pkg(ctx.content, p.event);
    if (!def) return reject("unknown_event", p.event);
    const act = activeInstance(root, p.event);
    if (act) return openYear(def, p.date as EventDate) === act.year ? reject("still_open", p.event) : null;
    if (instancesOf(root, p.event).length > 0) return reject("already_closed", p.event);
    if (endedYear(def, p.date as EventDate) === null) return reject("nothing_to_close", p.event);
    return null;
  },
  apply(root, p, ctx) {
    const def = pkg(ctx.content, p.event)!;
    const act = activeInstance(root, p.event);
    if (!act) {
      const year = endedYear(def, p.date as EventDate)!;
      const { root: r0, ix } = internId(root, p.event);
      return {
        root: putInstance(r0, { defIx: ix, year, state: "memory", shop: [], converted: true, tokensConverted: 0 }),
        events: [{ type: "event.closed", data: { event: p.event, year, tokens: 0, coin: 0, seen: false } }],
        inverse: [],
      };
    }
    const cur = tokenOf(ctx.content, def);
    const tokens = def.token ? balance(root, def.token.currency) : 0;
    const { to, rate } = tokenRate(root, cur);
    const onIsland = new Set(root.islands[0]?.objects.map((o) => o[0]) ?? []);
    const present = (act.placed ?? []).filter((u) => onIsland.has(u));
    const { placed: _gone, ...rest } = act;
    const derived: Command[] = [];
    if (present.length > 0) derived.push({ type: "island.removeObjects", payload: { uids: present, mode: "undo" } });
    // Kalkan noktaların şarj kaydı da silinir (gather dalı; ham fark komutu).
    const charges = present.map((u) => [String(u), -(root.inventory.nodes[String(u)] ?? 0)] as [string, number]).filter(([, v]) => v < 0);
    if (charges.length > 0) derived.push({ type: "gather.adjust", payload: { total: 0, work: 0, acc: [], nodes: charges } });
    if (tokens > 0 && def.token) {
      derived.push({ type: "economy.spend", payload: { id: def.token.currency, n: tokens, reason: "event_end" } });
      derived.push({ type: "economy.grant", payload: { id: to, n: tokens * rate, reason: "event_end" } });
    }
    return {
      root: putInstance(root, { ...rest, state: "memory", converted: true, tokensConverted: tokens }),
      events: [{ type: "event.closed", data: { event: p.event, year: act.year, tokens, coin: tokens * rate, seen: true } }],
      inverse: [],
      derived,
    };
  },
};

function shopEntry(def: EventDef, item: string) {
  return def.shop.find((s) => s.id === item);
}

function grantCommands(root: SaveRoot, content: ContentLookup, item: string, copies: number): Command[] {
  const recipe = recipeOf(content, item)!;
  const ix = idIndex(root, recipe);
  const known = ix >= 0 && root.inventory.recipes.includes(ix);
  return [{ type: "craft.adjust", payload: { recipe, copies, learn: known ? 0 : 1 } }];
}

/** Etkinlik dükkânı (docs/28 §3.5): jetonla tarif + hediye kopya; geri alınır (palamut iade). */
export const eventBuy: CommandHandler<Buy> = {
  type: "event.buy",
  schema: Buy,
  undoable: true,
  important: false,
  labelKey: "undo.event.buy",
  validate(root, p, ctx) {
    const def = pkg(ctx.content, p.event);
    if (!def || !def.token) return reject("unknown_event", p.event);
    if (!activeInstance(root, p.event)) return reject("not_active", p.event);
    const e = shopEntry(def, p.item);
    if (!e) return reject("not_in_shop", p.item);
    if (!recipeOf(ctx.content, p.item)) return reject("no_recipe", p.item);
    if (owns(root, ctx.content, p.item)) return reject("owned", p.item);
    if (balance(root, def.token.currency) < e.price) return reject("insufficient", def.token.currency);
    return null;
  },
  apply(root, p, ctx) {
    const def = pkg(ctx.content, p.event)!;
    const e = shopEntry(def, p.item)!;
    const act = activeInstance(root, p.event)!;
    const { root: r0, ix } = internId(root, p.item);
    return {
      root: putInstance(r0, { ...act, shop: [...act.shop, ix] }),
      events: [{ type: "event.bought", data: { event: p.event, item: p.item, price: e.price, currency: def.token!.currency } }],
      inverse: [{ type: "event.shopMark", payload: { event: p.event, item: p.item, year: act.year, on: false } }],
      derived: [{ type: "economy.spend", payload: { id: def.token!.currency, n: e.price, reason: "event_shop" } }, ...grantCommands(r0, ctx.content, p.item, e.giftCopies)],
    };
  },
};

/**
 * Anı Dükkânı (docs/28 §3.8): ANI'ya geçmiş etkinliklerin alınmamış ürünleri, hepsi her zaman;
 * fiyat Sikke `jetonFiyatı * r5(8 * g(AS))`. İnci ya da gerçek para istemez.
 */
export const eventBuyMemory: CommandHandler<Buy> = {
  type: "event.buyMemory",
  schema: Buy,
  undoable: true,
  important: false,
  labelKey: "undo.event.buy",
  validate(root, p, ctx) {
    const def = pkg(ctx.content, p.event);
    if (!def) return reject("unknown_event", p.event);
    if (!hasMemory(root, p.event)) return reject("no_memory", p.event);
    const e = shopEntry(def, p.item);
    if (!e) return reject("not_in_shop", p.item);
    if (!recipeOf(ctx.content, p.item)) return reject("no_recipe", p.item);
    if (owns(root, ctx.content, p.item)) return reject("owned", p.item);
    if (balance(root, SIKKE) < e.price * memoryRate(root, def)) return reject("insufficient", SIKKE);
    return null;
  },
  apply(root, p, ctx) {
    const def = pkg(ctx.content, p.event)!;
    const e = shopEntry(def, p.item)!;
    const price = e.price * memoryRate(root, def);
    const { root: r0, ix } = internId(root, p.item);
    const memory = eventsOf(r0).memory;
    return {
      root: withEvents(r0, { memory: memory.includes(ix) ? memory : [...memory, ix] }),
      events: [{ type: "event.memoryBought", data: { event: p.event, item: p.item, price } }],
      inverse: [{ type: "event.shopMark", payload: { event: p.event, item: p.item, on: false } }],
      derived: [{ type: "economy.spend", payload: { id: SIKKE, n: price, reason: "memory_shop" } }, ...grantCommands(r0, ctx.content, p.item, e.giftCopies)],
    };
  },
};

export const eventShopMark: CommandHandler<ShopMark> = {
  type: "event.shopMark",
  schema: ShopMark,
  undoable: true,
  important: false,
  validate: () => null,
  apply(root, p) {
    const { root: r0, ix } = internId(root, p.item);
    const back: Command[] = [{ type: "event.shopMark", payload: { ...p, on: !p.on } }];
    if (p.year === undefined) {
      const memory = eventsOf(r0).memory.filter((x) => x !== ix);
      return { root: withEvents(r0, { memory: p.on ? [...memory, ix] : memory }), events: [], inverse: back };
    }
    const inst = instancesOf(r0, p.event).find((i) => i.year === p.year);
    if (!inst) return { root, events: [], inverse: [] };
    const shop = inst.shop.filter((x) => x !== ix);
    return { root: putInstance(r0, { ...inst, shop: p.on ? [...shop, ix] : shop }), events: [], inverse: back };
  },
};

/** "Gizle" (docs/28 §3.5): balondan ve görünümden çıkarır; ilerleme durur, hiçbir şey kaybolmaz. */
export const eventHide: CommandHandler<Hide> = {
  type: "event.hide",
  schema: Hide,
  undoable: false,
  important: false,
  validate(root, p) {
    return activeInstance(root, p.event) ? null : reject("not_active", p.event);
  },
  apply(root, p) {
    const act = activeInstance(root, p.event)!;
    const { hidden: _h, ...rest } = act;
    return { root: putInstance(root, p.hidden ? { ...rest, hidden: true } : rest), events: [{ type: "event.hidden", data: { event: p.event, hidden: p.hidden } }], inverse: [] };
  },
};

// ---------------------------------------------------------------------------------------------
// Haftalık yaratıcı tema (docs/28 §3.7).

export interface WeeklyTheme {
  key: string;
  picture: string;
  /** Sürekli hafta indeksi (1970-01-05 epoklu). */
  week: number;
  slot: number;
}

/** Bu haftanın teması: `floor(gün farkı / 7) mod liste`; aynı hafta herkes aynı temayı görür. */
export function weeklyTheme(content: ContentLookup, date: EventDate): WeeklyTheme | undefined {
  const list = weeklyDef(content)?.weeklyThemes ?? [];
  if (list.length === 0 || !validDate(date)) return undefined;
  const week = weekOf(date);
  const slot = themeSlot(week, list.length);
  return { key: list[slot]!.key, picture: list[slot]!.picture, week, slot };
}

/**
 * Sürekli hafta indeksi (sunucu vitrin haftası, `weekOfMs`) -> o haftanın teması (`mod 52`). Vitrin ve arşiv, sunucunun yazdığı haftayı
 * tema anahtarına çevirir; sunucu tema anahtarı bilmez (docs/28 §3.7, B5). Liste yoksa undefined.
 */
export function weeklyThemeOfWeek(content: ContentLookup, week: number): WeeklyTheme | undefined {
  const list = weeklyDef(content)?.weeklyThemes ?? [];
  if (list.length === 0 || !Number.isInteger(week)) return undefined;
  const slot = themeSlot(week, list.length);
  return { key: list[slot]!.key, picture: list[slot]!.picture, week, slot };
}

/**
 * Tema Albümü: kayıt kurulduğu haftadan bugüne gelmiş bütün haftaların temaları (her zaman
 * yapılabilir); gelecek haftalar görünmez. Bu haftanınki her zaman listededir.
 */
export function themeAlbum(root: SaveRoot, content: ContentLookup, date: EventDate): { key: string; picture: string; done: boolean; current: boolean }[] {
  const list = weeklyDef(content)?.weeklyThemes ?? [];
  if (list.length === 0 || !validDate(date)) return [];
  const w = weekOf(date);
  const first = Math.max(weekOfMs(root.meta.createdAt), w - list.length + 1);
  const slots = new Set<number>([themeSlot(w, list.length)]);
  for (let k = first; k <= w; k++) slots.add(themeSlot(k, list.length));
  const done = new Set(eventsOf(root).weekly.done);
  const cur = themeSlot(w, list.length);
  return [...slots].sort((a, b) => a - b).map((s) => ({ key: list[s]!.key, picture: list[s]!.picture, done: done.has(list[s]!.key), current: s === cur }));
}

/** "Bu haftanın temasına ekle": doğrulama yok (oyun fotoğrafı yargılamaz); tema başına bir ödül. */
export const eventMarkTheme: CommandHandler<Mark> = {
  type: "event.markTheme",
  schema: Mark,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const wd = weeklyDef(ctx.content);
    if (!wd?.weeklyThemes) return reject("no_weekly");
    const t = themeAlbum(root, ctx.content, p.date as EventDate).find((x) => x.key === p.key);
    if (!t) return reject(wd.weeklyThemes.some((x) => x.key === p.key) ? "future_theme" : "unknown_theme", p.key);
    if (t.done) return reject("already_marked", p.key);
    return null;
  },
  apply(root, p, ctx) {
    const wd = weeklyDef(ctx.content)!;
    const reward = wd.weeklyReward ?? { coinK: 30, cp: 25 };
    const coin = r5g(islandLevel(root), reward.coinK);
    const derived: Command[] = [{ type: "economy.grant", payload: { id: SIKKE, n: coin, reason: "weekly_theme" } }];
    if (reward.cp > 0) derived.push({ type: "progression.grantCp", payload: { n: reward.cp, island: 0, reason: "weekly_theme" } });
    return {
      root: withEvents(root, { weekly: { done: [...eventsOf(root).weekly.done, p.key] } }),
      events: [{ type: "event.themeMarked", data: { key: p.key, week: weekOf(p.date as EventDate), ...(p.photo !== undefined ? { photo: p.photo } : {}) } }],
      inverse: [],
      derived,
    };
  },
};

// ---------------------------------------------------------------------------------------------
// Tepki: anı zincirinde jeton ödülü yerine Sikke (docs/28 §3.3-4).

/**
 * Etkinlik ANI iken gelen jeton (anı zinciri ödülü, oyuncunun kendi jeton noktası) aynı işlemde
 * bitiş kuruyla Sikke'ye çevrilir: jeton yalnızca etkinlik ETKİN iken birikir.
 */
export const eventReaction: Reaction = (root, events, ctx) => {
  const out: Command[] = [];
  for (const e of events) {
    if (e.type !== "economy.granted") continue;
    const d = (e.data ?? {}) as { id?: unknown; n?: unknown };
    if (typeof d.id !== "string" || typeof d.n !== "number" || !d.id.startsWith("cur.event.")) continue;
    const def = eventOfToken(ctx.content, d.id);
    if (!def || activeInstance(root, def.id) || !hasMemory(root, def.id)) continue;
    const { to, rate } = tokenRate(root, ctx.content.get(d.id));
    out.push({ type: "economy.spend", payload: { id: d.id, n: d.n, reason: "event_memory" } });
    out.push({ type: "economy.grant", payload: { id: to, n: d.n * rate, reason: "event_memory" } });
  }
  return out;
};

// ---------------------------------------------------------------------------------------------
// Okumalar (uygulama/arayüz).

export interface EventStatus {
  id: string;
  template: EventDef["template"];
  state: "none" | "active" | "memory";
  year: number | null;
  inWindow: boolean;
  /** AS `minAs`'e ulaştı mı (ulaşmadıysa pencere açık olsa da başlamaz). */
  eligible: boolean;
  hidden: boolean;
  look: string | null;
}

export function eventStatus(root: SaveRoot, content: ContentLookup, date: EventDate): EventStatus[] {
  return packageIds(content).map((id) => {
    const def = eventDef(content, id)!;
    const list = instancesOf(root, id);
    const act = list.find((i) => i.state === "active");
    const last = [...list].sort((a, b) => b.year - a.year)[0];
    return {
      id,
      template: def.template,
      state: act ? "active" : last ? "memory" : "none",
      year: act?.year ?? last?.year ?? null,
      inWindow: validDate(date) && openYear(def, date) !== null,
      eligible: islandLevel(root) >= (def.minAs ?? 1),
      hidden: act?.hidden === true,
      look: act && !act.hidden ? def.theme?.look ?? null : null,
    };
  });
}

/**
 * Açılışta/ön plana dönüşte gönderilecek komutlar (docs/28 §3.3 tarih kuralı 2): önce kapanış,
 * sonra açılış. Oyun sırasında gece yarısı geçilirse uygulama bunu yeniden çağırmaz.
 * Açılış komutuna jeton noktası yerlerini (`place`) uygulama ekler.
 */
export function pendingCommands(root: SaveRoot, content: ContentLookup, date: EventDate): Command[] {
  if (!validDate(date)) return [];
  const closes: Command[] = [];
  const opens: Command[] = [];
  const d = { year: date.year, month: date.month, day: date.day, ...(date.hemisphere ? { hemisphere: date.hemisphere } : {}) };
  for (const id of packageIds(content)) {
    const def = eventDef(content, id)!;
    const list = instancesOf(root, id);
    const act = list.find((i) => i.state === "active");
    const y = openYear(def, date);
    if (act && y !== act.year) closes.push({ type: "event.close", payload: { event: id, date: d } });
    const canOpen = y !== null && islandLevel(root) >= (def.minAs ?? 1) && !list.some((i) => i.year >= y);
    if (canOpen) opens.push({ type: "event.open", payload: { event: id, date: d, place: [] } });
    else if (list.length === 0 && endedYear(def, date) !== null) closes.push({ type: "event.close", payload: { event: id, date: d } });
  }
  return [...closes, ...opens];
}

export interface ShopItem {
  id: string;
  price: number;
  currency: string;
  owned: boolean;
}

/** Etkinlik dükkânı (jeton fiyatlı; sahip olunanlar işaretli). */
export function shopView(root: SaveRoot, content: ContentLookup, event: string): ShopItem[] {
  const def = pkg(content, event);
  if (!def?.token) return [];
  const cur = def.token.currency;
  return def.shop.map((s) => ({ id: s.id, price: s.price, currency: cur, owned: owns(root, content, s.id) }));
}

/** Anı Dükkânı: ANI'ya geçmiş etkinliklerin alınmamış ürünleri, Sikke fiyatıyla; dönen raf yok. */
export function memoryShopView(root: SaveRoot, content: ContentLookup): (ShopItem & { event: string })[] {
  const out: (ShopItem & { event: string })[] = [];
  for (const id of packageIds(content)) {
    if (!hasMemory(root, id)) continue;
    const def = eventDef(content, id)!;
    const rate = memoryRate(root, def);
    for (const s of def.shop) if (!owns(root, content, s.id)) out.push({ event: id, id: s.id, price: s.price * rate, currency: SIKKE, owned: false });
  }
  return out;
}

export const eventHandlers = [eventOpen, eventClose, eventBuy, eventBuyMemory, eventShopMark, eventHide, eventMarkTheme];

export { dayNumber, gQ16, r5g, themeSlot, validDate, weekOf, weekOfMs, windowYearAt, type EventDate } from "./calendar";
export { activeInstance, eventsOf, hasMemory, instancesOf, memoryRate, tokenRate } from "./model";
