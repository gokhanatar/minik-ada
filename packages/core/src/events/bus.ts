import type { DomainEvent } from "../commands/types";
import type { Log } from "../ports";

export type EventListener = (event: DomainEvent, origin: string) => void;

/**
 * Olay yolu (docs/46 §3.5): işlem tamamlandıktan sonra sıralı ve eşzamanlı teslim.
 * Bir abonenin istisnası diğerlerini etkilemez; tanılamaya yazılır.
 */
export class EventBus {
  private readonly listeners = new Set<EventListener>();

  constructor(private readonly log: Log) {}

  subscribe(fn: EventListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(events: readonly DomainEvent[], origin: string): void {
    for (const e of events) {
      for (const fn of this.listeners) {
        try {
          fn(e, origin);
        } catch (err) {
          this.log.event("core", "listener_error", { type: e.type, err: String(err) });
        }
      }
    }
  }
}
