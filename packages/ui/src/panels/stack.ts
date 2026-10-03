import type { PanelArgs } from "./registry";

export interface OpenPanel {
  readonly id: string;
  readonly args: PanelArgs;
}

/**
 * Açık paneller yığını (saf; Svelte'siz test edilir). Aynı kimlik ikinci kez açılınca
 * yeni argümanlarla en üste taşınır; kapatma kimliksizse en üsttekini kapatır.
 */
export class PanelStack {
  private items: readonly OpenPanel[] = [];
  private readonly listeners = new Set<(list: readonly OpenPanel[]) => void>();

  get list(): readonly OpenPanel[] {
    return this.items;
  }

  top(): OpenPanel | null {
    return this.items[this.items.length - 1] ?? null;
  }

  isOpen(id: string): boolean {
    return this.items.some((p) => p.id === id);
  }

  open(id: string, args: PanelArgs = {}): void {
    this.set([...this.items.filter((p) => p.id !== id), { id, args }]);
  }

  /** Kapatılan panelin kimliği; açık değilse null. */
  close(id?: string): string | null {
    const target = id ?? this.top()?.id;
    if (target === undefined || !this.isOpen(target)) return null;
    this.set(this.items.filter((p) => p.id !== target));
    return target;
  }

  /** Abone hemen güncel listeyi alır. */
  subscribe(fn: (list: readonly OpenPanel[]) => void): () => void {
    this.listeners.add(fn);
    fn(this.items);
    return () => this.listeners.delete(fn);
  }

  private set(next: readonly OpenPanel[]): void {
    this.items = next;
    for (const fn of this.listeners) fn(next);
  }
}
