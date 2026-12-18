import type { Reject } from "../commands/types";
import { importIsland, type ImportContext, type ImportReport } from "../save/snapshot-import";
import type { IslandSnapshot } from "../save/snapshot-island";
import { buildVisitView, type VisitView } from "./view";

/**
 * Visit session (`VisitSession`, docs/29 §3.3): separate from player state, read-only.
 * Sample islands, imported files and (1.5) remote snapshots pass through the same validator.
 * The valid command set is a closed list; any other command is rejected with `denied`
 * (the UI has no button for it anyway; this is the second line of defense).
 */

export type VisitRef = { source: "sample"; id: string } | { source: "imported"; localId: string } | { source: "remote"; ownerId: string; snapshotVer: number };

export type VisitPhase = "idle" | "validating" | "rejected" | "active";

export const VISIT_COMMANDS: ReadonlySet<string> = new Set(["visit.move", "visit.emote", "visit.photo", "visit.save_plan", "visit.leave_sticker", "visit.exit"]);

export type VisitOpen = { ok: true; view: VisitView; snapshot: IslandSnapshot; report: ImportReport } | { ok: false; report: ImportReport };

export class VisitSession {
  private phaseValue: VisitPhase = "idle";
  private current: { ref: VisitRef; view: VisitView; snapshot: IslandSnapshot; report: ImportReport } | null = null;
  private lastReport: ImportReport | null = null;

  get phase(): VisitPhase {
    return this.phaseValue;
  }

  get ref(): VisitRef | null {
    return this.current?.ref ?? null;
  }

  get view(): VisitView | null {
    return this.current?.view ?? null;
  }

  get report(): ImportReport | null {
    return this.current?.report ?? this.lastReport;
  }

  /** Validates the bytes (docs/41 §3.6) and builds the view. Only the SNAP of an `island_snapshot` is read. */
  open(ref: VisitRef, bytes: Uint8Array, ctx: ImportContext): VisitOpen {
    this.phaseValue = "validating";
    this.current = null;
    const res = importIsland(bytes, ctx);
    this.lastReport = res.report;
    if (!res.ok) {
      this.phaseValue = "rejected";
      return { ok: false, report: res.report };
    }
    const view = buildVisitView(res.snapshot, res.report);
    this.current = { ref, view, snapshot: res.snapshot, report: res.report };
    this.phaseValue = "active";
    return { ok: true, view, snapshot: res.snapshot, report: res.report };
  }

  /** Command gate during a visit: anything outside the closed list is `denied`; `visit.exit` closes the session. */
  command(type: string): { ok: true } | Reject {
    if (this.phaseValue !== "active") return { ok: false, code: "denied", reasons: ["not_active"] };
    if (!VISIT_COMMANDS.has(type)) return { ok: false, code: "denied", reasons: [type] };
    if (type === "visit.exit") this.leave();
    return { ok: true };
  }

  /** Exit is available at any time, in one step; a visit has no persistent state. */
  leave(): void {
    this.current = null;
    this.phaseValue = "idle";
  }
}
