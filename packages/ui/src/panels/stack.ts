import type { PanelArgs } from "./registry";

export interface OpenPanel {
  readonly id: string;
  readonly args: PanelArgs;
}

/**
 * Open panels stack (pure; tested without Svelte). When the same ID is opened a second time, it
 * moves to the top with the new arguments; closing without an ID closes the top one.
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

  /** ID of the closed panel; null if it was not open. */
  close(id?: string): string | null {
    const target = id ?? this.top()?.id;
    if (target === undefined || !this.isOpen(target)) return null;
    this.set(this.items.filter((p) => p.id !== target));
    return target;
  }

  /** The subscriber immediately receives the current list. */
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
