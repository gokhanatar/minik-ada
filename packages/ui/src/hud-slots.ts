/**
 * Extensible HUD slots (docs/66 İP-00): features add buttons without touching the shell.
 * A slot is data (icon concept + label key + action); drawing happens in `HudSlotBar`.
 */

/** `top`: the top strip (next to the HUD); `side`: a vertical column at the line-end edge. */
export type HudArea = "top" | "side";

/**
 * Quest bubble data (docs/27 §3.4): the slot carrying it draws a pictured bubble instead of a button. The content
 * ID is only a picture key (thumbnail / catalog icon); text comes via a key.
 */
export interface QuestBubbleData {
  id: string;
  nameKey: string;
  kind: string;
  status: "active" | "claimable";
  n: number;
  of: number;
  target: { ref: string | null; action: string };
  /** The most valuable reward (badge); null if none. */
  reward: { ref: string; n: number } | null;
}

export interface HudSlot {
  id: string;
  area: HudArea;
  /** Icon concept ID (`lexicon` alias or `icon.*`). */
  icon: string;
  labelKey: string;
  /** Smaller first; on ties, insertion order. */
  order?: number;
  attention?: boolean;
  /** If set, the slot is drawn as a quest bubble (docs/27 §3.4); `icon` is the fallback. */
  quest?: QuestBubbleData;
  press(): void;
}

export class HudSlots {
  private items: readonly HudSlot[] = [];
  private readonly listeners = new Set<(list: readonly HudSlot[]) => void>();

  /** Replaces an existing entry with the same ID. The returned function removes the slot. */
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

  /** The subscriber immediately receives the current list. */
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
