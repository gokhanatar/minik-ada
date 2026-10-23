
import { CHANNELS } from "./src/config";
import { setup } from "./dbglib";
import { createState } from "./src/state";
import { step } from "./src/policy";
import { runSeed } from "./src/rng";
import { updateEvent } from "./src/engine";
const { cfg, cat } = setup();
const prof = cfg.profiles.find((p) => p.id === (process.argv[3] ?? "aktif"))!;
const pol = cfg.policies.find((p) => p.id === (process.argv[4] ?? "dengeli"))!;
const N = Number(process.argv[2] ?? 8);
const marks = [0.17, 0.5, 1, 3, 4, 7, 13, 30, 47.5];
const acc: number[][] = marks.map(() => new Array(CHANNELS.length + 4).fill(0));
for (let k = 0; k < N; k++) {
  const s = createState(cfg, cat, pol, prof, runSeed(cfg.seed, "x", k));
  let mi = 0;
  for (let day = 0; day < 60 && mi < marks.length; day++) {
    s.day = day;
    updateEvent(s);
    const sessions = day === 0 ? prof.firstDay : s.rng.chance(prof.participation) ? prof.daily : [];
    s.dailyLeft = sessions.length > 0 ? cfg.income.dailyCount : 0;
    for (const m of sessions) {
      const end = s.t + m * 60 * (1 - 0.1 + 0.2 * s.rng.f());
      while (s.t < end) {
        step(s);
        while (mi < marks.length && s.t / 3600 >= marks[mi]!) {
          const a = acc[mi]!;
          CHANNELS.forEach((_, i) => (a[i]! += s.stats.cpCh[i]!));
          a[CHANNELS.length]! += s.as;
          a[CHANNELS.length + 1]! += s.sikke;
          a[CHANNELS.length + 2]! += s.parcels;
          mi++;
        }
      }
    }
  }
}
console.log("h     AS  sikke parc | " + CHANNELS.map((c) => c.replace("cp.", "").slice(0, 7)).join(" "));
marks.forEach((h, i) => {
  const a = acc[i]!;
  console.log(String(h).padEnd(5), (a[CHANNELS.length]! / N).toFixed(1).padStart(5), String(Math.round(a[CHANNELS.length + 1]! / N)).padStart(6), (a[CHANNELS.length + 2]! / N).toFixed(1).padStart(4), "|", CHANNELS.map((_, j) => String(Math.round(a[j]! / N)).padStart(7)).join(" "));
});
