import { count, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";

/**
 * Öğretici durumu (docs/61 §4, docs/66 İP-14). Durum `player.flags` içinde durur: HUD açılış
 * bayrakları `hud.*`, adım durumu `<adım>.done` / `<adım>.skip` / `<adım>.paid`, genel anahtarlar
 * `tut.on` (açık) ve `hud.all` (tüm HUD açık; "hepsini atla" ve öğretici sonu). Komutlar geri al
 * yığınına girmez: öğretici ilerlemesi oyuncunun geri alacağı bir eylem değildir.
 */

const KEY = /^(tut|hud)\.[a-z0-9_.]{1,64}$/;
const STEP = /^tut\.[a-z0-9]{2,16}\.[a-z0-9_]{3,40}$/;
const SOFT = "cur.soft.sikke_01";

const Flag = z.object({ key: z.string().regex(KEY), value: z.boolean() });
type Flag = z.infer<typeof Flag>;

function withFlags(root: SaveRoot, set: Record<string, boolean>): SaveRoot {
  return { ...root, player: { ...root.player, flags: { ...root.player.flags, ...set } } };
}

/** Tek bayrak yazar (HUD açılışı, `tut.on`, `hud.all`). Aynı değer: etkisiz. */
export const tutorialFlag: CommandHandler<Flag> = {
  type: "tutorial.flag",
  schema: Flag,
  undoable: false,
  important: false,
  validate: () => null,
  apply(root, p) {
    if (root.player.flags[p.key] === p.value) return { root, events: [], inverse: [] };
    return { root: withFlags(root, { [p.key]: p.value }), events: [{ type: "tutorial.flagSet", data: { key: p.key, value: p.value } }], inverse: [] };
  },
};

const Finish = z.object({
  id: z.string().regex(STEP),
  state: z.enum(["done", "skipped"]),
  cp: count().optional(),
  coins: count().optional(),
});
type Finish = z.infer<typeof Finish>;

/**
 * Adımı bitirir ya da atlar. Ödül (yalnızca adımın kendi ödülü) `done` iken ve bir kez verilir;
 * atlanıp sonradan yapılan adım ödülünü o zaman alır (docs/61 §3.7). `done` kalıcıdır; `skipped`
 * sonradan `done` olabilir, tersi olmaz.
 */
export const tutorialFinish: CommandHandler<Finish> = {
  type: "tutorial.finish",
  schema: Finish,
  undoable: false,
  important: true,
  validate(root, p) {
    if (root.player.flags[`${p.id}.done`] === true && p.state === "skipped") return reject("already_done", p.id);
    return null;
  },
  apply(root, p) {
    const f = root.player.flags;
    const wasDone = f[`${p.id}.done`] === true;
    const set: Record<string, boolean> = {};
    if (p.state === "done") set[`${p.id}.done`] = true;
    else set[`${p.id}.skip`] = true;
    const pay = p.state === "done" && f[`${p.id}.paid`] !== true && ((p.cp ?? 0) > 0 || (p.coins ?? 0) > 0);
    if (pay) set[`${p.id}.paid`] = true;
    if (wasDone || (p.state === "skipped" && f[`${p.id}.skip`] === true)) return { root, events: [], inverse: [] };
    const derived: { type: string; payload: unknown }[] = [];
    if (pay && p.cp) derived.push({ type: "progression.grantCp", payload: { n: p.cp, island: 0, reason: "tutorial" } });
    if (pay && p.coins) derived.push({ type: "economy.grant", payload: { id: SOFT, n: p.coins, reason: "tutorial" } });
    return { root: withFlags(root, set), events: [{ type: "tutorial.stepFinished", data: { id: p.id, state: p.state } }], inverse: [], ...(derived.length ? { derived } : {}) };
  },
};

export const tutorialHandlers = [tutorialFlag, tutorialFinish];
