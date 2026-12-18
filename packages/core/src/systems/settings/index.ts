import { count, Player, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import { loosensSpendLimit, RELAXATIONS, SPEND_LIMIT_MAX, type Relaxation } from "../../shared/child-mode";

/**
 * Settings and the parent area (docs/46 §3.7 `settings`, docs/33 §3.2, docs/42 §3.3, K14).
 * `settings.set` applies a partial patch; a settings change does not go on the undo stack (docs/46 §3.4).
 *
 * Parent gate: a change that RELAXES protection (adding a relaxation, raising the spending limit or
 * turning it off) must carry `gate: "settings"`. The gate question and token live in the platform
 * (`parent-gate`); the app layer validates the token with `isGateTokenValid(token, "settings")` and
 * only then sets this flag. The token itself never enters the save/journal; the journal holds only
 * "gate passed" (replay produces the same result). Tightening protection
 * (resetting relaxations with one tap, lowering the limit) needs no gate.
 */

const SettingsShape = Player.shape.settings.shape;
const Patch = z.strictObject({ ...SettingsShape, monthlySpendLimit: count().max(SPEND_LIMIT_MAX) }).partial();

const SettingsSet = z.object({
  set: Patch,
  /** The editor tier is a player preference (docs/14 §3.3, docs/46 §3.7 `player.tier`); needs no gate. */
  tier: z.enum(["easy", "free", "master"]).optional(),
  gate: z.literal("settings").optional(),
});
type SettingsSet = z.infer<typeof SettingsSet>;

/** Relaxations are stored unique and in canonical order (byte-identical save). */
function canonRelaxations(list: readonly Relaxation[]): Relaxation[] {
  return RELAXATIONS.filter((r) => list.includes(r));
}

/** Whether this patch requires the parent gate. */
export function needsGate(root: SaveRoot, set: SettingsSet["set"]): boolean {
  const cur = root.player.settings;
  if (set.relaxations && set.relaxations.some((r) => !cur.relaxations.includes(r))) return true;
  if ("monthlySpendLimit" in set && loosensSpendLimit(cur.monthlySpendLimit, set.monthlySpendLimit)) return true;
  return false;
}

export const settingsSet: CommandHandler<SettingsSet> = {
  type: "settings.set",
  schema: SettingsSet,
  undoable: false,
  important: true,
  validate(root, p) {
    const keys = Object.keys(p.set);
    if (keys.length === 0 && !p.tier) return reject("bad_payload", "empty");
    if (needsGate(root, p.set) && p.gate !== "settings") return reject("gate_required", "settings");
    return null;
  },
  apply(root, p) {
    const cur = root.player.settings;
    const next: Record<string, unknown> = { ...cur };
    for (const [k, v] of Object.entries(p.set)) if (v !== undefined) next[k] = v;
    if (p.set.relaxations) next["relaxations"] = canonRelaxations(p.set.relaxations);
    const settings = next as SaveRoot["player"]["settings"];
    const tier = p.tier ?? root.player.tier;
    const keys = Object.keys(p.set);
    if (p.tier) keys.push("tier");
    return {
      root: { ...root, player: { ...root.player, settings, tier } },
      events: [{ type: "settings.changed", data: { keys: keys.sort() } }],
      inverse: [],
    };
  },
};

export const settingsHandlers = [settingsSet];
export { dataWipe } from "./wipe";
