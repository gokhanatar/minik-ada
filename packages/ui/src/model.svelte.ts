import type { MessageArgs } from "@minik/i18n";
import {
  NO_FILTERS,
  NO_FLAGS,
  selectBalances,
  selectCreations,
  selectFlags,
  selectGate,
  selectHistory,
  selectHud,
  selectNav,
  selectPlans,
  selectSettings,
  selectShelves,
  type CatalogFilters,
  type CatalogFlags,
  type GateView,
  type CreationEntry,
  type HistoryView,
  type PlanEntry,
  type HudView,
  type NavView,
  type SettingsView,
  type ShelvesView,
} from "./selectors";
import type { HudSlot } from "./hud-slots";
import type { Box } from "./economy-help/model";
import { PanelStack, type OpenPanel } from "./panels/stack";
import { NO_PLACEMENT, type CatalogItem, type PlacementView, type RotateAnchor, type UiDeps } from "./types";

export type SheetState = "closed" | "half" | "full";

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const flagsKey = (f: CatalogFlags) => ({ s: f.statuses, f: [...f.favorites], o: [...f.owned], n: [...f.fresh] });

/**
 * Svelte köprüsü (docs/46 §3.6 `fromStore`): depo değişince seçiciler yeniden hesaplanır,
 * yalnızca değişen dilim rune durumuna yazılır; bileşen kullandığı dilim değişince çizilir.
 * UI'nın kendi geçici hali (sayfa açık mı, seçili kategori) burada; oyun durumu değil.
 */
export class UiModel {
  hud = $state.raw<HudView>({ level: 1, cp: 0, progress: 0, showLevel: false, currencies: [] });
  nav = $state.raw<NavView>({ build: true, me: true, book: false, world: false });
  /** Öğretici HUD kapısı (docs/61 §3.3): açıkken yalnızca `hud.*` bayrağı açılmış öğeler görünür. */
  gate = $state.raw<GateView>({ on: false, open: [] });
  history = $state.raw<HistoryView>({ undoKey: null, redoKey: null, undoCount: 0, redoCount: 0, visible: false });
  settings = $state.raw<SettingsView>({ labels: true, handed: "right", textScale: 100, reducedMotion: false, reducedEffects: false, highContrast: false, tier: "easy" });
  balances = $state.raw<Record<string, number>>({});
  shelves = $state.raw<ShelvesView>({ favorites: [], recent: [] });
  flags = $state.raw<CatalogFlags>(NO_FLAGS);
  creations = $state.raw<readonly CreationEntry[]>([]);
  plans = $state.raw<readonly PlanEntry[]>([]);
  filters = $state.raw<CatalogFilters>(NO_FILTERS);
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
  /** Açık "nereden bulunur" balonu: kaynak/para kimliği, çapa kutusu, varsa kamera eylemi. */
  help = $state.raw<{ id: string; anchor: Box; go: (() => void) | null } | null>(null);
  private readonly panelMirror = new PanelStack();
  private lastCreations: unknown = null;
  private lastBlueprints: unknown = null;
  private lastCreationsForPlans: unknown = null;

  /** "Yakında" yer tutucuları görünsün mü (VITE_SOON_FEATURES, docs/64). */
  get soonOn(): boolean {
    return this.deps.soon ? this.deps.soon() : true;
  }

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
      const gate = selectGate(root);
      if (!same(this.gate, gate)) this.gate = gate;
      const history = selectHistory(s);
      if (!same(this.history, history)) this.history = history;
      const settings = selectSettings(root);
      if (!same(this.settings, settings)) this.settings = settings;
      const balances = selectBalances(root, this.deps.catalog);
      if (!same(this.balances, balances)) this.balances = balances;
      const shelves = selectShelves(root, this.deps.catalog);
      if (!same(this.shelves, shelves)) this.shelves = shelves;
      const flags = selectFlags(root, this.deps.catalog);
      if (!same(flagsKey(this.flags), flagsKey(flags))) this.flags = flags;
      // Yaratım ve plan dizileri kök değişmedikçe aynı kalır: yalnızca değişince yeniden hesapla.
      if (root.creations !== this.lastCreations) {
        this.lastCreations = root.creations;
        this.creations = selectCreations(root);
      }
      if (root.blueprints !== this.lastBlueprints || root.creations !== this.lastCreationsForPlans) {
        this.lastBlueprints = root.blueprints;
        this.lastCreationsForPlans = root.creations;
        this.plans = selectPlans(root);
      }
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

  /** Tarih (ms ya da Date), etkin dilin kısa biçimiyle. Ziyaretçi defteri tarihi. */
  date = (d: number | Date): string => {
    void this.localeRev;
    return this.deps.i18n.date(d, "short");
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
    // Son kullanılan rafı (yaratım ref'i `-<id>` envanterde tutulmaz).
    if (!ref.startsWith("-")) this.deps.controller.dispatch({ type: "inventory.touchRecent", payload: { ref } });
  }

  /** Açılmış varyantların "yeni" noktasını söndürür (görüldü). */
  markSeen(refs: string[]): void {
    if (refs.length) this.deps.controller.dispatch({ type: "inventory.markSeen", payload: { refs } });
  }

  /** Eksik kaynağa/paraya dokunuşta balonu açar; aynı kimliğe ikinci dokunuş kapatır. */
  openHelp(id: string, el: Element, go: (() => void) | null = null): void {
    if (this.help?.id === id) {
      this.help = null;
      return;
    }
    const r = el.getBoundingClientRect();
    this.help = { id, anchor: { x: r.left, y: r.top, w: r.width, h: r.height }, go };
  }

  closeHelp(): void {
    this.help = null;
  }

  /** Kayıtlı planı yaratıma çevirip adaya hayalet olarak getirir. */
  placePlan(id: number): void {
    this.sheet = "closed";
    this.deps.controller.placePlan?.(id);
  }

  /** Katalog nesnesini editörde aç ve değiştir olarak açar; yapı çekmecesi kapanır. */
  editDef(ref: string): void {
    this.sheet = "closed";
    this.deps.controller.editDef?.(ref);
  }

  toggleFavorite(ref: string): void {
    this.deps.controller.dispatch({ type: "inventory.toggleFavorite", payload: { ref } });
  }

  setFilters(f: Partial<CatalogFilters>): void {
    this.filters = { ...this.filters, ...f };
  }
}
