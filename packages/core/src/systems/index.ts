import { CommandRegistry } from "../commands/registry";
import { economyHandlers } from "./economy";
import { walletHandlers } from "./wallet";

/** Tüm sistemlerin komutlarını kaydeder. Sistemler birbirini içe aktarmaz (docs/46 §3.7). */
export function createRegistry(): CommandRegistry {
  const r = new CommandRegistry();
  for (const h of [...economyHandlers, ...walletHandlers]) r.register(h);
  return r;
}

export { economyBalance } from "./economy";
