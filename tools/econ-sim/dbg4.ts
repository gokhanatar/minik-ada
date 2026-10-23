import { setup } from "./dbglib";

import { DEFAULT_CONFIG } from "./src/config";
import { createState } from "./src/state";
import { step } from "./src/policy";
import { runSeed } from "./src/rng";
import { updateEvent } from "./src/engine";
const { cfg, cat } = setup();
const prof = cfg.profiles.find((p) => p.id === "aktif")!;
const pol = cfg.policies.find((p) => p.id === "dengeli")!;
const s = createState(cfg, cat, pol, prof, runSeed(cfg.seed, "x", Number(process.argv[2] ?? 0)));
s.trace = [];
const buckets = new Map<number, Map<string, [number, number]>>();
let hLast = 0;
const maxH = Number(process.argv[3] ?? 14);
let cpPrev = 0;
outer: for (let day = 0; day < 60; day++) {
  s.day = day;
  updateEvent(s);
  const sessions = day === 0 ? prof.firstDay : s.rng.chance(prof.participation) ? prof.daily : [];
  s.dailyLeft = sessions.length > 0 ? cfg.income.dailyCount : 0;
  for (const m of sessions) {
    const end = s.t + m * 60 * (1 - 0.1 + 0.2 * s.rng.f());
    while (s.t < end) {
      const t0 = s.t;
      const n0 = s.trace.length;
      step(s);
      const lab = (s.trace[s.trace.length - 1] ?? "?").split(" ").slice(0, s.trace[s.trace.length - 1]?.startsWith("acq") ? 3 : 2).join(" ").replace(/:\d+/, "");
      const h = Math.floor(s.t / 3600);
      if (h >= maxH) break outer;
      const b = buckets.get(h) ?? new Map();
      buckets.set(h, b);
      const key = lab.startsWith("acq") ? `${lab}/u${(s.trace[s.trace.length - 1] ?? "").match(/unit (-?\d+)/)?.[1]}` : lab;
      const e = b.get(key) ?? [0, 0];
      e[0]++;
      e[1] += s.t - t0;
      b.set(key, e);
      void n0; void cpPrev;
    }
  }
  s.trace.length = 0;
}
for (const [h, b] of [...buckets.entries()].sort((a, c) => a[0] - c[0])) {
  console.log(`h${h}: ` + [...b.entries()].sort((a, c) => c[1][1] - a[1][1]).slice(0, 14).map(([k, v]) => `${k} ${v[0]}x/${Math.round(v[1] / 60)}m`).join(" | "));
}
