import { conditions, type ContentLookup } from "@minik/core";
import type { SaveRoot, Tutorial } from "@minik/schema";

/**
 * Öğretici mantığı (docs/61, docs/66 İP-14): saf ve DOM'suz; birim testlenir. Adım durumu
 * `player.flags` içindedir (`<adım>.done`, `<adım>.skip`); koşullar çekirdeğin koşul dilidir
 * (`conditions.evalCondition`). Adımlar duruma bağlıdır, birbirine değil (docs/61 §3.7):
 * oyuncu ipucundan önce yaparsa adım sessizce `done` olur, sıra dışı oynama adımları atlatır.
 */

/** İki HUD öğesinin belirmesi arası en az oynanan süre (`tut.hud.reveal_min_gap_sec`). */
export const REVEAL_GAP_MS = 20_000;
/** Kamera adımının geçme eşiği (`tut.camera.pass_zoom_delta`): uzaklıkta %20 değişim. */
export const CAMERA_PASS_DELTA = 0.2;

/** Bağlamsal ipucu en çok bu kadar saniye görünür (hedef ekranda ve oyuncu meşgul değilken), sonra tek seferlik sayılıp kapanır. */
export const CONTEXT_SHOW_SEC = 12;
/** Kapanan bir bağlamsal ipucundan sonra sıradakinin çıkması için en az oynanan süre (ipucu yağmuru olmasın). */
export const CONTEXT_GAP_MS = 60_000;
/** Çekirdek bitince yazılan bayrak (bağlamsal başlangıç koşulu). */
export const CORE_DONE_FLAG = "tut.core_done";

export type StepState = "done" | "skipped" | "open";

export const stepState = (flags: Readonly<Record<string, boolean>>, id: string): StepState => (flags[`${id}.done`] === true ? "done" : flags[`${id}.skip`] === true ? "skipped" : "open");

/** Kimliğin son iki hanesi adım sırasıdır (`tut.arrive.bottle_01`). */
export const stepNo = (id: string): number => Number(id.slice(-2));

/** İçerikten adımlar, sıraya göre. */
export function loadSteps(content: { withPrefix(p: string): string[]; get<T>(id: string): T | undefined }): Tutorial[] {
  return content
    .withPrefix("tut")
    .map((id) => content.get<Tutorial>(id))
    .filter((d): d is Tutorial => !!d)
    .sort((a, b) => stepNo(a.id) - stepNo(b.id));
}

export interface Caps {
  /** Yaratım editörü paneli kayıtlı mı (D bölümü). */
  editor: boolean;
  /** Örnek ada gezisi mümkün mü (örnek ada verisi var mı). */
  sampleIsland: boolean;
}

export interface Finish {
  id: string;
  state: "done" | "skipped";
}

export interface Plan {
  finish: Finish[];
  /** Şu an ipucu verilen sıradaki adım; yoksa null (öğretici bitti ya da bekleme). */
  active: Tutorial | null;
}

/**
 * Bir değerlendirme turu. `signals`: bu turdan önce gelen kenar olayları (depo olayı, `panel:<kimlik>`,
 * `tut.*` oyun olayları); yalnızca adım uygunken (`startWhen` doğru) sayılır.
 * Sonuç tek turdur: çağıran `finish` listesini işler; depo değişince yeniden planlar.
 *
 * İki katman (docs/61 §0): `core` adımlar sıralıdır ve sıra dışı oynamada öncekiler atlanır;
 * `context` adımlar birbirinden bağımsızdır, yalnızca kendi koşulu doğruysa ipucu verir ve
 * hiçbir zaman başka adımı atlatmaz. `contextOk`: bağlamsal ipucu şu an çıkabilir mi (aralık doldu mu).
 */
export function plan(root: SaveRoot, steps: readonly Tutorial[], signals: ReadonlySet<string>, caps: Caps, content: ContentLookup, contextOk = true): Plan {
  const flags = root.player.flags;
  const holds = (c: Tutorial["startWhen"]) => conditions.evalCondition(root, c, content);
  const finish: Finish[] = [];
  const closed = new Set<string>();
  const capsOkOf = (s: Tutorial) => (s.needs ?? []).every((n) => (n === "editor" ? caps.editor : caps.sampleIsland));
  const seq = steps.filter((s) => s.mode !== "reactive" && s.tier === "core");
  const ctx = steps.filter((s) => s.mode !== "reactive" && s.tier === "context");
  let maxDone = -1;

  // Her adım için ortak bitiş denetimi (durum ya da olay). Bitiyorsa true.
  const settle = (s: Tutorial, st: StepState): boolean => {
    const eligible = s.startWhen === undefined || holds(s.startWhen);
    const byState = s.doneWhen !== undefined && holds(s.doneWhen);
    const byEvent = eligible && (s.doneOn ?? []).some((e) => signals.has(e));
    if (byState || byEvent) {
      finish.push({ id: s.id, state: "done" });
      closed.add(s.id);
      return true;
    }
    if (st === "skipped") closed.add(s.id);
    return false;
  };

  seq.forEach((s, i) => {
    const st = stepState(flags, s.id);
    if (st === "done") {
      maxDone = Math.max(maxDone, i);
      return;
    }
    if (!capsOkOf(s)) {
      if (st === "open") finish.push({ id: s.id, state: "skipped" });
      closed.add(s.id);
      return;
    }
    if (settle(s, st)) maxDone = Math.max(maxDone, i);
  });

  // Daha sonraki bir adım bittiyse öncekiler atlanır ("sıra dışı oynama", docs/61 §3.7).
  seq.forEach((s, i) => {
    if (i < maxDone && !closed.has(s.id) && stepState(flags, s.id) === "open") {
      finish.push({ id: s.id, state: "skipped" });
      closed.add(s.id);
    }
  });

  for (const s of ctx) {
    const st = stepState(flags, s.id);
    if (st === "done") continue;
    if (!capsOkOf(s)) {
      if (st === "open") finish.push({ id: s.id, state: "skipped" });
      closed.add(s.id);
      continue;
    }
    settle(s, st);
  }

  const pick = (list: readonly Tutorial[]) =>
    list.find((s) => {
      if (closed.has(s.id) || stepState(flags, s.id) !== "open") return false;
      return s.startWhen === undefined || holds(s.startWhen);
    }) ?? null;
  const active = pick(seq) ?? (contextOk ? pick(ctx) : null);
  return { finish, active };
}

/** Çekirdek adımların hepsi bitti ya da atlandı mı (bitince tüm temel HUD açılır). */
export function coreClosed(root: SaveRoot, steps: readonly Tutorial[]): boolean {
  return steps.every((s) => s.mode === "reactive" || s.tier !== "core" || stepState(root.player.flags, s.id) !== "open");
}

/** Tüm sıralı adımlar (çekirdek + bağlamsal) bitti ya da atlandı mı (öğretici tümüyle sonu). */
export function allClosed(root: SaveRoot, steps: readonly Tutorial[]): boolean {
  return steps.every((s) => s.mode === "reactive" || stepState(root.player.flags, s.id) !== "open");
}

/** Adım için ödül bilgisi (yalnızca `done` iken verilir; çekirdek tek sefer öder). */
export const rewardOf = (s: Tutorial): { cp?: number; coins?: number } => ({ ...(s.reward?.cp ? { cp: s.reward.cp } : {}), ...(s.reward?.coins ? { coins: s.reward.coins } : {}) });

// ---------------------------------------------------------------- ipucu merdiveni

export type Hint = Tutorial["hints"][number];

/**
 * Boşta süre sayacı (docs/61 §3.2): oyuncu bir komut verince sıfırlanır; oyuncu meşgulken
 * (yerleştiriyor, panelde, kamera çeviriyor) ilerlemez. Saniye cinsinden, kare dt'siyle.
 */
export class Ladder {
  idle = 0;

  tick(dtSec: number, busy: boolean): void {
    if (!busy) this.idle += dtSec;
  }

  reset(): void {
    this.idle = 0;
  }

  /** Eşiği geçmiş basamaklar (`idle` dahil). */
  reached(hints: readonly Hint[]): Hint[] {
    return hints.filter((h) => h.afterIdleSec <= this.idle);
  }

  /** Son tikte eşiği yeni geçenler (tek seferlik basamaklar: karakter işareti, kamera kayması). */
  crossed(hints: readonly Hint[], prevIdle: number): Hint[] {
    return hints.filter((h) => h.afterIdleSec > prevIdle && h.afterIdleSec <= this.idle);
  }
}

// ---------------------------------------------------------------- HUD belirme kuyruğu

/**
 * HUD öğeleri: aynı anda en çok 1 yeni öğe, iki belirme arası en az `REVEAL_GAP_MS` oynanan süre
 * (docs/61 §3.3). `now` (adımın birincil öğesi) aralığa takılmaz ama sayacı sıfırlar.
 */
/** Tüm adımların açtığı HUD bayrakları (atlama = bitirme: aynı bayraklar konur; sıra kararlı). */
export function allRevealKeys(steps: readonly Tutorial[]): string[] {
  const out = new Set<string>();
  for (const s of steps) for (const k of [...s.reveals, ...s.revealNow]) out.add(k);
  return [...out];
}

export class RevealQueue {
  private pending: string[] = [];
  private lastAt: number | null = null;

  /** Açık olmayan ve kuyrukta olmayan anahtarları kuyruğa ekler. */
  enqueue(keys: readonly string[], isOpen: (k: string) => boolean): void {
    for (const k of keys) if (!isOpen(k) && !this.pending.includes(k)) this.pending.push(k);
  }

  get size(): number {
    return this.pending.length;
  }

  /** Aralık dolduysa sıradakini çıkarır. */
  next(playMs: number, isOpen: (k: string) => boolean): string | null {
    while (this.pending.length && isOpen(this.pending[0]!)) this.pending.shift();
    if (!this.pending.length) return null;
    if (this.lastAt !== null && playMs - this.lastAt < REVEAL_GAP_MS) return null;
    this.lastAt = playMs;
    return this.pending.shift() ?? null;
  }

  /** Birincil öğe: hemen belirir. */
  now(key: string, playMs: number): string {
    this.pending = this.pending.filter((k) => k !== key);
    this.lastAt = playMs;
    return key;
  }
}

// ---------------------------------------------------------------- hedef çözümü

export interface HintTarget {
  kind: "prop" | "ui" | "object" | "tag";
  key: string;
}

/** `prop` | `ui:<anahtar>` | `object:<ref>` | `tag:<etiket>`. */
export function parseTarget(t: string | undefined): HintTarget | null {
  if (!t) return null;
  if (t === "prop") return { kind: "prop", key: "" };
  const i = t.indexOf(":");
  if (i < 0) return null;
  const kind = t.slice(0, i);
  const key = t.slice(i + 1);
  return (kind === "ui" || kind === "object" || kind === "tag") && key ? { kind, key } : null;
}

/** Arayüz hedefi için `data-tut` adayları (düğmenin kendisi ya da özellik yuvası). */
export function uiSelectors(key: string): string[] {
  const bare = key.replace(/^hud\./, "");
  return [`[data-tut="${key}"]`, `[data-tut="slot.tut.${bare}"]`, `[data-tut="slot.${bare}"]`];
}

// ---------------------------------------------------------------- dünya nesneleri

export interface WantedProp {
  key: string;
  kind: NonNullable<Tutorial["spawn"]>["kind"];
  at: string;
  asset?: string | undefined;
}

export const specKey = (kind: string, at: string, asset?: string): string => `${kind}:${at}:${asset ?? ""}`;

/**
 * Şu an dünyada durması gereken öğretici nesneleri: adım açık ve uygunsa; atlanmış ama ödülü
 * hâlâ ödenmemişse de kalır ("atlanan hedef kaybolmaz", docs/61 §3.7). Biten adımın nesnesi kalkar.
 */
export function wantedProps(root: SaveRoot, steps: readonly Tutorial[], caps: Caps, content: ContentLookup): WantedProp[] {
  const flags = root.player.flags;
  const out = new Map<string, WantedProp>();
  for (const s of steps) {
    if (!s.spawn || s.mode === "reactive") continue;
    if ((s.needs ?? []).some((n) => (n === "editor" ? !caps.editor : !caps.sampleIsland))) continue;
    const st = stepState(flags, s.id);
    if (st === "done") continue;
    const unpaid = !!s.reward && flags[`${s.id}.paid`] !== true;
    const eligible = s.startWhen === undefined || conditions.evalCondition(root, s.startWhen, content);
    if (st === "open" ? !eligible : !unpaid) continue;
    const key = specKey(s.spawn.kind, s.spawn.at, s.spawn.asset);
    out.set(key, { key, kind: s.spawn.kind, at: s.spawn.at, asset: s.spawn.asset });
  }
  return [...out.values()];
}
