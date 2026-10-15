import type { MessageArgs } from "@minik/i18n";
import {
  selectBalances,
  selectHistory,
  selectHud,
  selectNav,
  selectSettings,
  selectShelves,
  type HistoryView,
  type HudView,
  type NavView,
  type SettingsView,
  type ShelvesView,
} from "./selectors";
import type { HudSlot } from "./hud-slots";
import { PanelStack, type OpenPanel } from "./panels/stack";
import { NO_PLACEMENT, type CatalogItem, type PlacementView, type RotateAnchor, type UiDeps } from "./types";

export type SheetState = "closed" | "half" | "full";

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * Svelte köprüsü (docs/46 §3.6 `fromStore`): depo değişince seçiciler yeniden hesaplanır,
 * yalnızca değişen dilim rune durumuna yazılır; bileşen kullandığı dilim değişince çizilir.
 * UI'nın kendi geçici hali (sayfa açık mı, seçili kategori) burada; oyun durumu değil.
 */
export class UiModel {
  hud = $state.raw<HudView>({ level: 1, cp: 0, progress: 0, showLevel: false, currencies: [] });
  nav = $state.raw<NavView>({ build: true, me: true, book: false, world: false });
  history = $state.raw<HistoryView>({ undoKey: null, redoKey: null, undoCount: 0, redoCount: 0, visible: false });
  settings = $state.raw<SettingsView>({ labels: true, handed: "right", textScale: 100, reducedMotion: false, reducedEffects: false, highContrast: false, tier: "easy" });
  balances = $state.raw<Record<string, number>>({});
  shelves = $state.raw<ShelvesView>({ favorites: [], recent: [] });
  placement = $state.raw<PlacementView>(NO_PLACEMENT);
  /** Döndürme halkasının çapası (nesnenin ekran izdüşümü); kamera oynadıkça güncellenir. */
  rotateAnchor = $state.raw<RotateAnchor | null>(null);
  localeRev = $state(0);
  thumbRev = $state(0);
  systemReducedMotion = $state(false);
  sheet = $state<SheetState>("closed");
  category = $state<string | null>(null);
  /** Son başlatılan yerleştirmenin tanımı (onay düğmesinin uyuma hali için). */
  placingRef = $state<string | null>(null);
  /** Açık paneller (denetleyicinin panel olaylarından tutulan ayna; en üstteki son). */
  panels = $state.raw<readonly OpenPanel[]>([]);
  hudSlots = $state.raw<readonly HudSlot[]>([]);
  /** Defter düğmesindeki tek nokta (alınabilir sayfa/başarım); Defter özelliği yazar. */
  bookDot = $state(false);
  private readonly panelMirror = new PanelStack();

  readonly itemsByRef: ReadonlyMap<string, CatalogItem>;

  constructor(readonly deps: UiDeps) {
    this.itemsByRef = new Map(deps.catalog.items.map((i) => [i.ref, i]));
    this.category = deps.catalog.categories.find((c) => deps.catalog.items.some((i) => i.category === c.id))?.id ?? null;
  }

  /** Abonelikleri kurar; dönen fonksiyon hepsini kaldırır. */
  start(): () => void {
    const { store, i18n, controller, thumbnails } = this.deps;
    const pull = () => {
      const s = store.getState();
      const root = s.root;
      const hud = selectHud(root, this.deps.catalog);
      if (!same(this.hud, hud)) this.hud = hud;
      const nav = selectNav(root);
      if (!same(this.nav, nav)) this.nav = nav;
      const history = selectHistory(s);
      if (!same(this.history, history)) this.history = history;
      const settings = selectSettings(root);
      if (!same(this.settings, settings)) this.settings = settings;
      const balances = selectBalances(root, this.deps.catalog);
      if (!same(this.balances, balances)) this.balances = balances;
      const shelves = selectShelves(root, this.deps.catalog);
      if (!same(this.shelves, shelves)) this.shelves = shelves;
    };
    pull();
    const offs: Array<() => void> = [
      store.subscribe(pull),
      i18n.onChange(() => this.localeRev++),
      controller.onPlacement((v) => {
        if (!same(this.placement, v)) this.placement = v;
        if (v.mode === "none") this.placingRef = null;
        else if (v.ref) this.placingRef = v.ref;
      }),
      controller.onEvent((e) => {
        if (e.type === "panel.opened") this.panelMirror.open(e.id, e.args);
        else if (e.type === "panel.closed") this.panelMirror.close(e.id);
      }),
      this.panelMirror.subscribe((list) => (this.panels = list)),
      controller.hudSlots.subscribe((list) => (this.hudSlots = list)),
    ];
    if (controller.onAnchor) offs.push(controller.onAnchor((a) => (this.rotateAnchor = a)));
    if (thumbnails?.onChange) offs.push(thumbnails.onChange(() => this.thumbRev++));
    if (typeof matchMedia === "function") {
      const mq = matchMedia("(prefers-reduced-motion: reduce)");
      this.systemReducedMotion = mq.matches;
      const onMq = () => (this.systemReducedMotion = mq.matches);
      mq.addEventListener("change", onMq);
      offs.push(() => mq.removeEventListener("change", onMq));
    }
    return () => {
      for (const off of offs) off();
    };
  }

  /** Çeviri; dil değişince bağlı şablonlar yeniden çizilir. */
  t = (key: string, args?: MessageArgs): string => {
    void this.localeRev;
    return this.deps.i18n.t(key, args);
  };

  number = (n: number): string => {
    void this.localeRev;
    return this.deps.i18n.number(n);
  };

  has = (key: string): boolean => {
    void this.localeRev;
    return this.deps.i18n.has(key);
  };

  get dir(): "ltr" | "rtl" {
    void this.localeRev;
    return this.deps.i18n.dir;
  }

  get lang(): string {
    void this.localeRev;
    return this.deps.i18n.lang;
  }

  get cssVars(): Record<string, string> {
    void this.localeRev;
    return this.deps.i18n.cssVars();
  }

  get reducedMotion(): boolean {
    return this.settings.reducedMotion || this.systemReducedMotion;
  }

  get easy(): boolean {
    return this.settings.tier === "easy";
  }

  thumbnail(ref: string, px: number): string | null {
    void this.thumbRev;
    return this.deps.thumbnails?.url(ref, px) ?? null;
  }

  beginPlace(ref: string): void {
    this.placingRef = ref;
    this.sheet = "closed";
    this.deps.controller.beginPlace(ref);
  }
}
