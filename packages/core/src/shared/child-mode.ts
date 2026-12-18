import type { SaveRoot } from "@minik/schema";

/**
 * Kid Mode (K14, docs/33 §3.2): not a separate switch but the default protection profile. An adult
 * who passes the parent gate adds relaxations one by one into `player.settings.relaxations`; an empty array
 * = full protection. Readers are pure and every system (creation name, sharing, import) uses the same ones;
 * writing happens only through `settings.set`.
 */

export type Relaxation = "freeTextNames" | "shareSheet" | "importExport";
export const RELAXATIONS: readonly Relaxation[] = ["freeTextNames", "shareSheet", "importExport"];

export function hasRelaxation(root: SaveRoot, r: Relaxation): boolean {
  return root.player.settings.relaxations.includes(r);
}

/** Full Kid Mode if there are no relaxations. */
export function isChildMode(root: SaveRoot): boolean {
  return root.player.settings.relaxations.length === 0;
}

/** Free-text (keyboard) name entry opens only with the `freeTextNames` relaxation (docs/32 §3.2). */
export function freeTextAllowed(root: SaveRoot): boolean {
  return hasRelaxation(root, "freeTextNames");
}

/** Monthly spending limit (docs/25 §3.9): integer in the main currency (TRY); 250 if unset; 0 = off. */
export const SPEND_LIMIT_DEFAULT = 250;
export const SPEND_LIMIT_OPTIONS = [0, 100, 250, 500] as const;
/** Upper bound of the "Custom" option (a sane cap against save corruption). */
export const SPEND_LIMIT_MAX = 100_000;

/** Effective limit; `null` = no limit. Same semantics as the platform's store check (`parent-gate-spend`). */
export function effectiveSpendLimit(setting: number | undefined): number | null {
  const v = setting ?? SPEND_LIMIT_DEFAULT;
  return v <= 0 ? null : v;
}

/** Whether the new limit relaxes protection (raising or turning it off). Lowering needs no gate. */
export function loosensSpendLimit(from: number | undefined, to: number | undefined): boolean {
  const a = effectiveSpendLimit(from);
  const b = effectiveSpendLimit(to);
  if (b === null) return a !== null;
  return a !== null && b > a;
}
