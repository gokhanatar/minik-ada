import { world } from "@minik/core";
import { registerFeature } from "../../app/context";
import { SIM_HZ } from "../../app/loop";

/**
 * Clock synchronization (docs/08 §3.12): `world.sync` at startup, on return to foreground and once every
 * game minute (via the sim tick; sparse, so the log is not written on every tick). The season view
 * comes from the device date (`world.season`).
 */
const EVERY_TICKS = 60 * SIM_HZ;

let off: Array<() => void> = [];

registerFeature({
  id: "world-clock",
  mount(ctx) {
    const sync = () => {
      const d = new Date();
      const look = world.season(ctx.store.getRoot(), { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }).look;
      const r = ctx.store.dispatch({ type: "world.sync", payload: { look } }, "system");
      if (!r.ok) ctx.log.event("world", "sync_rejected", { code: r.code });
    };
    sync();
    const onVisible = () => {
      if (!document.hidden) sync();
    };
    document.addEventListener("visibilitychange", onVisible);
    off = [ctx.loop.onSimTick((tick) => tick % EVERY_TICKS === 0 && sync()), () => document.removeEventListener("visibilitychange", onVisible)];
  },
  dispose() {
    for (const f of off) f();
    off = [];
  },
});
