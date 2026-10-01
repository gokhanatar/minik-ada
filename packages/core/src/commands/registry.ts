import type { CommandHandler } from "./types";

/** Komut tipi -> handler. Bir komut tipinin tek sahibi vardır (docs/46 §3.3). */
export class CommandRegistry {
  private readonly handlers = new Map<string, CommandHandler>();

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
