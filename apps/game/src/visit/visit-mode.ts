import { readMinikHeader, sampleToMinik, VisitSession, type ImportContent, type IslandSnapshot, type VisitView } from "@minik/core";
import { SAVE_VERSION, type SaveRoot } from "@minik/schema";

/**
 * Visit mode wiring (docs/29 §3.3-3.4): bundled sample islands and imported `.minik`
 * files are toured read-only. Nothing is written to player state; for display, a presentation root
 * that does not enter the store is built (the ID table is the snapshot's). The render side uses the existing island and
 * object views' input as is; the wiring sits in the composition root via the `present` hook.
 */

/** Sample island sources from the content pack (validated in the compiler). */
const SAMPLE_SOURCES = import.meta.glob("../../../../packages/content/islands/*.json", { eager: true, import: "default" });

export interface VisitModeOptions {
  content: ImportContent;
  contentVersion: string;
  /** Base for the presentation root's fields that do not belong to the player (read-only). */
  base: () => SaveRoot;
  /** If `root` is null, returns to the player's own island. */
  present: (root: SaveRoot | null, view: VisitView | null) => void;
}

export interface VisitMode {
  readonly samples: readonly string[];
  readonly active: boolean;
  enterSample(id?: string): boolean;
  enterFile(bytes: Uint8Array): boolean;
  leave(): void;
  toggle(): void;
}

/** Presentation root from a snapshot that is not written to the store. */
export function displayRoot(base: SaveRoot, snap: IslandSnapshot, view: VisitView): SaveRoot {
  return { ...base, idTable: [...snap.ids], islands: [view.island] };
}

export function createVisitMode(o: VisitModeOptions): VisitMode {
  const session = new VisitSession();
  const samples = new Map<string, Uint8Array>();
  for (const raw of Object.values(SAMPLE_SOURCES)) {
    const m = sampleToMinik(raw, { contentVersion: o.contentVersion, saveVersion: SAVE_VERSION });
    if (m.ok) samples.set(m.id, m.bytes);
  }
  const ctx = { content: o.content, contentVersion: o.contentVersion };

  const show = (r: ReturnType<VisitSession["open"]>): boolean => {
    if (!r.ok) return false;
    const root = displayRoot(o.base(), r.snapshot, r.view);
    o.present(root, r.view);
    return true;
  };

  const mode: VisitMode = {
    samples: [...samples.keys()].sort(),
    get active() {
      return session.phase === "active";
    },
    enterSample(id = mode.samples[0]) {
      const bytes = id ? samples.get(id) : undefined;
      if (!id || !bytes) return false;
      return show(session.open({ source: "sample", id }, bytes, ctx));
    },
    enterFile(bytes) {
      if (!readMinikHeader(bytes)) return false;
      return show(session.open({ source: "imported", localId: "file" }, bytes, ctx));
    },
    leave() {
      if (session.phase === "idle") return;
      session.command("visit.exit");
      session.leave();
      o.present(null, null);
    },
    toggle() {
      if (session.phase === "active") mode.leave();
      else mode.enterSample();
    },
  };
  return mode;
}
