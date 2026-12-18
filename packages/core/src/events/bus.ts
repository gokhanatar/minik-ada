import type { DomainEvent } from "../commands/types";
import type { Log } from "../ports";

export type EventListener = (event: DomainEvent, origin: string) => void;

/**
 * Event bus (docs/46 §3.5): ordered, synchronous delivery after the transaction completes.
 * An exception in one subscriber does not affect the others; it is written to diagnostics.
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
