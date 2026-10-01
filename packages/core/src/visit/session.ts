import type { Reject } from "../commands/types";
import { importIsland, type ImportContext, type ImportReport } from "../save/snapshot-import";
import type { IslandSnapshot } from "../save/snapshot-island";
import { buildVisitView, type VisitView } from "./view";

/**
 * Ziyaret oturumu (`VisitSession`, docs/29 §3.3): oyuncu durumundan ayrı, salt-okunur.
 * Örnek ada, içe aktarılan dosya ve (1.5) uzak anlık görüntü aynı doğrulayıcıdan geçer.
 * Geçerli komut kümesi kapalı listedir; başka her komut `denied` ile reddedilir
 * (UI'da zaten düğmesi yoktur; bu ikinci savunmadır).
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

  /** Baytları doğrular (docs/41 §3.6) ve görünümü kurar. Yalnızca `island_snapshot` SNAP'ı okunur. */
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

  /** Ziyarette komut kapısı: kapalı liste dışı `denied`; `visit.exit` oturumu kapatır. */
  command(type: string): { ok: true } | Reject {
    if (this.phaseValue !== "active") return { ok: false, code: "denied", reasons: ["not_active"] };
    if (!VISIT_COMMANDS.has(type)) return { ok: false, code: "denied", reasons: [type] };
    if (type === "visit.exit") this.leave();
    return { ok: true };
  }

  /** Çıkış her an, tek adım; ziyaretin kalıcı durumu yoktur. */
  leave(): void {
    this.current = null;
    this.phaseValue = "idle";
  }
}
