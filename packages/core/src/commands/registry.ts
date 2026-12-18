import type { SaveRoot } from "@minik/schema";
import type { Command, CommandHandler, Ctx, DomainEvent } from "./types";

/**
 * Reaction rule (docs/46 §3.5): produces derived commands within the same transaction from its events
 * (e.g. placement -> quest progress). Pure; yields the same result on replay.
 */
export type Reaction = (root: SaveRoot, events: readonly DomainEvent[], ctx: Ctx) => Command[];

/** Command type -> handler. Each command type has a single owner (docs/46 §3.3). */
export class CommandRegistry {
  private readonly handlers = new Map<string, CommandHandler>();
  readonly reactions: Reaction[] = [];

  addReaction(fn: Reaction): this {
    this.reactions.push(fn);
    return this;
  }

  register<P>(handler: CommandHandler<P>): this {
    if (this.handlers.has(handler.type)) throw new Error(`komut iki kez kaydedildi: ${handler.type}`);
    if (!/^[a-z]+\.[a-zA-Z]+$/.test(handler.type)) throw new Error(`komut adı "alan.eylem" biçiminde olmalı: ${handler.type}`);
    this.handlers.set(handler.type, handler as CommandHandler);
    return this;
  }

  get(type: string): CommandHandler | undefined {
    return this.handlers.get(type);
  }

  types(): string[] {
    return [...this.handlers.keys()].sort();
  }
}
