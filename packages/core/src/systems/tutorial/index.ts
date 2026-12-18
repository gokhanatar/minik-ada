import { count, int, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import { internId } from "../../shared/id-table";

/**
 * Tutorial state (docs/61 §4, docs/66 İP-14). State lives in `player.flags`: HUD reveal flags
 * `hud.*`, step state `<adım>.done` / `<adım>.skip` / `<adım>.paid` (step), general keys
 * `tut.on` (on), `hud.all` (full HUD on; end of the core tutorial or "skip all"), `tut.core_done`
 * (core finished) and `tut.off` (tutorial fully off; contextual hints go quiet too). Commands do not go on the
 * undo stack: tutorial progress is not an action the player would undo.
 */

const KEY = /^(tut|hud)\.[a-z0-9_.]{1,64}$/;
const STEP = /^tut\.[a-z0-9]{2,16}\.[a-z0-9_]{3,40}$/;
const SOFT = "cur.soft.sikke_01";

const Flag = z.object({ key: z.string().regex(KEY), value: z.boolean() });
type Flag = z.infer<typeof Flag>;

function withFlags(root: SaveRoot, set: Record<string, boolean>): SaveRoot {
  return { ...root, player: { ...root.player, flags: { ...root.player.flags, ...set } } };
}

/** Writes a single flag (HUD reveal, `tut.on`, `hud.all`). Same value: no effect. */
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
 * Finishes or skips a step. The reward (only the step's own reward) is granted once, when `done`;
 * a step skipped and done later gets its reward then (docs/61 §3.7). `done` is permanent; `skipped`
 * can later become `done`, not the other way round.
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

const SEEDED = "tut.seeded";
const Seed = z.object({
  items: z
    .array(z.object({ ref: z.string().min(3).max(64), pos: z.tuple([int().min(-4096).max(4096), int().min(0).max(4096), int().min(-4096).max(4096)]), yaw: int().min(0).max(359) }))
    .min(1)
    .max(6),
});
type Seed = z.infer<typeof Seed>;

/**
 * Places gatherable nature objects (tree, rock) on a new profile's starting island once. Free
 * and gives no CP/EP; does not go on the undo stack. The `tut.seeded` flag prevents repeats. Position in 1/16 m.
 */
export const tutorialSeedIsland: CommandHandler<Seed> = {
  type: "tutorial.seedIsland",
  schema: Seed,
  undoable: false,
  important: false,
  validate(root, p, ctx) {
    if (!root.islands[0]) return reject("no_island");
    for (const it of p.items) if (!ctx.content.get(it.ref)) return reject("unknown_ref", it.ref);
    return null;
  },
  apply(root, p, ctx) {
    if (root.player.flags[SEEDED] === true) return { root, events: [], inverse: [] };
    let r = root;
    let uid = r.meta.nextUid;
    const objects = [...r.islands[0]!.objects];
    let cost = 0;
    for (const it of p.items) {
      const def = ctx.content.get<{ defaultColors?: number[]; spatial?: { cost?: number } }>(it.ref);
      const id = internId(r, it.ref);
      r = id.root;
      const c = def?.defaultColors ?? [];
      objects.push([uid++, id.ix, it.pos[0], it.pos[1], it.pos[2], it.yaw, 0, 4, 4, 4, c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, 0]);
      cost += def?.spatial?.cost ?? 0;
    }
    const island = r.islands[0]!;
    const next = withFlags(r, { [SEEDED]: true });
    return {
      root: {
        ...next,
        meta: { ...next.meta, nextUid: uid },
        islands: [{ ...island, objects, detail: { ...island.detail, used: island.detail.used + cost } }, ...next.islands.slice(1)],
      },
      events: [{ type: "tutorial.islandSeeded", data: { n: p.items.length } }],
      inverse: [],
    };
  },
};

export const tutorialHandlers = [tutorialFlag, tutorialFinish, tutorialSeedIsland];
