/**
 * Genişletilebilir HUD yuvaları (docs/66 İP-00): özellikler kabuğa dokunmadan düğme ekler.
 * Yuva veridir (ikon kavramı + etiket anahtarı + eylem); çizim `HudSlotBar`'da.
 */

/** `top`: üst şerit (HUD'un yanında); `side`: satır sonu kenarında dikey sütun. */
export type HudArea = "top" | "side";

/**
 * Görev balonu verisi (docs/27 §3.4): taşıyan yuva düğme yerine resimli balon çizer. İçerik
 * kimliği yalnızca resim anahtarıdır (küçük resim / katalog ikonu); metin anahtarla gelir.
 */
export interface QuestBubbleData {
  id: string;
  nameKey: string;
  kind: string;
  status: "active" | "claimable";
  n: number;
  of: number;
  target: { ref: string | null; action: string };
  /** En değerli ödül (rozet); yoksa null. */
  reward: { ref: string; n: number } | null;
}

export interface HudSlot {
  id: string;
  area: HudArea;
  /** İkon kavram kimliği (`lexicon` takma adı ya da `icon.*`). */
  icon: string;
  labelKey: string;
  /** Küçük önce; eşitse ekleme sırası. */
  order?: number;
  attention?: boolean;
  /** Doluysa yuva görev balonu olarak çizilir (docs/27 §3.4); `icon` yedektir. */
  quest?: QuestBubbleData;
  press(): void;
}

export class HudSlots {
  private items: readonly HudSlot[] = [];
  private readonly listeners = new Set<(list: readonly HudSlot[]) => void>();

  /** Aynı kimlik varsa yerine koyar. Dönen fonksiyon yuvayı kaldırır. */
  add(slot: HudSlot): () => void {
    const rest = this.items.filter((s) => s.id !== slot.id);
    this.set([...rest, slot].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
    return () => this.remove(slot.id);
  }

  remove(id: string): void {
    if (this.items.some((s) => s.id === id)) this.set(this.items.filter((s) => s.id !== id));
  }

  list(area?: HudArea): readonly HudSlot[] {
    return area ? this.items.filter((s) => s.area === area) : this.items;
  }

  /** Abone hemen güncel listeyi alır. */
  subscribe(fn: (list: readonly HudSlot[]) => void): () => void {
    this.listeners.add(fn);
    fn(this.items);
    return () => this.listeners.delete(fn);
  }

  private set(next: readonly HudSlot[]): void {
    this.items = next;
    for (const fn of this.listeners) fn(next);
  }
}
