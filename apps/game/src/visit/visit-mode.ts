import { readMinikHeader, sampleToMinik, VisitSession, type ImportContent, type VisitView } from "@minik/core";
import { SAVE_VERSION, type Island } from "@minik/schema";

/**
 * Ziyaret modu bağlantısı (docs/29 §3.3–3.4): gömülü örnek adalar ve içe aktarılan `.minik`
 * dosyaları salt-okunur gezilir. Oyuncu durumuna yazılmaz; çıkışta oyuncunun adası yeniden kurulur.
 * Render tarafı mevcut ada görünümünün girdisini (`build(island)`) aynen kullanır.
 */

/** Örnek ada kaynakları içerik paketinden (derleyicide doğrulanmış). */
const SAMPLE_SOURCES = import.meta.glob("../../../../packages/content/islands/*.json", { eager: true, import: "default" });

export interface IslandRenderer {
  build(island: Island): void;
}

export interface VisitModeOptions {
  view: IslandRenderer;
  /** Oyuncunun kendi adası (çıkışta yeniden somutlaşır). */
  home: () => Island;
  content: ImportContent;
  contentVersion: string;
  /** Ada yeniden kurulunca (kamera sınırları vb.). */
  onBuilt?: (view: VisitView | null) => void;
}

export interface VisitMode {
  readonly samples: readonly string[];
  readonly active: boolean;
  enterSample(id?: string): boolean;
  enterFile(bytes: Uint8Array): boolean;
  leave(): void;
  toggle(): void;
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
    o.view.build(r.view.island);
    o.onBuilt?.(r.view);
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
      o.view.build(o.home());
      o.onBuilt?.(null);
    },
    toggle() {
      if (session.phase === "active") mode.leave();
      else mode.enterSample();
    },
  };
  return mode;
}
