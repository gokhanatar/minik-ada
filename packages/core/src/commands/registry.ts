import type { SaveRoot } from "@minik/schema";
import type { Command, CommandHandler, Ctx, DomainEvent } from "./types";

/**
 * Tepki kuralı (docs/46 §3.5): işlemin olaylarından aynı işlem içinde türetilmiş komut üretir
 * (ör. yerleştirme -> görev ilerlemesi). Saf; yeniden oynatmada aynı sonucu verir.
 */
export type Reaction = (root: SaveRoot, events: readonly DomainEvent[], ctx: Ctx) => Command[];

/** Komut tipi -> handler. Bir komut tipinin tek sahibi vardır (docs/46 §3.3). */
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
