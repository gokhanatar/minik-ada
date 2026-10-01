import { readMinikHeader, sampleToMinik, VisitSession, type ImportContent, type IslandSnapshot, type VisitView } from "@minik/core";
import { SAVE_VERSION, type SaveRoot } from "@minik/schema";

/**
 * Ziyaret modu bağlantısı (docs/29 §3.3–3.4): gömülü örnek adalar ve içe aktarılan `.minik`
 * dosyaları salt-okunur gezilir. Oyuncu durumuna yazılmaz; görüntülemek için store'a girmeyen
 * bir gösterim kökü kurulur (kimlik tablosu anlık görüntününki). Render tarafı mevcut ada ve
 * nesne görünümlerinin girdisini aynen kullanır; bağlantı `present` kancasıyla bileşim kökündedir.
 */

/** Örnek ada kaynakları içerik paketinden (derleyicide doğrulanmış). */
const SAMPLE_SOURCES = import.meta.glob("../../../../packages/content/islands/*.json", { eager: true, import: "default" });

export interface VisitModeOptions {
  content: ImportContent;
  contentVersion: string;
  /** Gösterim kökünün oyuncuya ait olmayan alanları için taban (yalnızca okunur). */
  base: () => SaveRoot;
  /** `root` null ise oyuncunun kendi adasına dönülür. */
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

/** Anlık görüntüden store'a yazılmayan gösterim kökü. */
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
