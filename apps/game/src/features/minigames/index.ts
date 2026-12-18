import { PAD_COUNT, rhythmPattern, ZONES, type MusicPrefs } from "@minik/audio";
import { minigame, world } from "@minik/core";
import type { minigamePanel as P } from "@minik/ui";
import { registerFeature, type GameContext } from "../../app/context";
import { deviceDate } from "../world-time/events";

/**
 * Minigames (docs/66 İP-19): fish/shells at the Pier, rhythm/drum and record
 * choice at the Music Studio. The building action strip sends the `minigame.open` event; the panel port is set up here. Games
 * have no time limit and no penalty (K15): every tap advances, there are no misses. core decides the outcome
 * (`minigame.reel` / `minigame.rhythm`); sound and visuals are this feature's job only.
 * The island music preference (`Island.audio`) is passed to the music player on every save change.
 */

const PANEL = "minigame";
type Game = "fish" | "shell" | "rhythm" | "pads" | "studio";
const GAMES: readonly string[] = ["fish", "shell", "rhythm", "pads", "studio"];
const STEPS = 3;

let offs: Array<() => void> = [];

const suffix = (id: string): number => Number(id.slice(-2)) - 1;

function iconOf(id: string): string {
  const n = suffix(id);
  return id.includes(".fish_") ? `icon.mg.fish.${n}` : id.includes(".shell_") ? `icon.mg.shell.${n}` : `icon.mg.record.${n}`;
}

function toPrefs(a: { base: number; zone: number; phase: number; event: number }): MusicPrefs {
  return { base: a.base < 0 ? null : a.base, zone: a.zone < 0 ? null : (ZONES[a.zone] ?? null), phase: a.phase === 1, event: a.event === 1 };
}

function mount(ctx: GameContext): void {
  const { store } = ctx;
  const dateOverride = ctx.dev ? ctx.params.get("date") : null;
  const foundIds = (): Set<number> => new Set(store.getRoot().collections.found ?? []);
  const isFound = (id: string): boolean => foundIds().has(store.getRoot().idTable.indexOf(id));
  const recordsFound = (): number => Array.from({ length: minigame.RECORD_COUNT }, (_, i) => minigame.recordId(i)).filter(isFound).length;
  const nameOf = (id: string): string => ctx.i18n.t(`item.${id}.name`);
  const cue = (id: Parameters<typeof ctx.audio.director.cue>[0], params: Parameters<typeof ctx.audio.director.cue>[1] = {}) => ctx.audio.director.cue(id, params);

  // --- Island music preference -> music player ---
  let lastPrefs = "";
  const syncPrefs = () => {
    const a = minigame.islandAudio(store.getRoot(), 0);
    const key = JSON.stringify(a);
    if (key === lastPrefs) return;
    lastPrefs = key;
    ctx.audio.music.setPrefs(toPrefs(a));
  };
  syncPrefs();
  offs.push(store.subscribe(syncPrefs));

  // --- Port builders ---
  function fishingPort(kind: "fish" | "shell", uid: number): P.MinigamePort {
    let stage: 0 | 1 | 2 = 0;
    let result: P.FoundView | null = null;
    const listeners = new Set<(v: P.MinigameView) => void>();
    const view = (): P.FishingView => {
      const root = store.getRoot();
      const w = root.world as { dayPhase?: P.GamePhase; weather?: P.GameWeather };
      const table = kind === "fish" ? minigame.FISH : minigame.SHELLS;
      return { kind, stage, steps: STEPS, phase: w.dayPhase ?? "day", weather: w.weather ?? "clear", found: table.filter((d) => isFound(d.id)).length, total: table.length, result };
    };
    const emit = () => {
      const v = view();
      for (const fn of listeners) fn(v);
    };
    return {
      subscribe(fn) {
        listeners.add(fn);
        fn(view());
        return () => listeners.delete(fn);
      },
      tap() {
        if (result) return;
        if (stage < 2) {
          cue(stage === 0 ? "game.cast" : "game.tug");
          stage = (stage + 1) as 1 | 2;
          emit();
          return;
        }
        const season = world.SEASONS.indexOf(world.season(store.getRoot(), deviceDate(new Date(), dateOverride)).season);
        const r = store.dispatch({ type: "minigame.reel", payload: { kind, uid, island: 0, season: Math.max(0, season) } }, "player");
        if (!r.ok) {
          ctx.audio.director.rejected(r.code);
          return;
        }
        const caught = r.events.find((e) => e.type === "minigame.caught")?.data as { item: string; isNew: boolean } | undefined;
        if (!caught) return;
        result = { icon: iconOf(caught.item), name: nameOf(caught.item), isNew: caught.isNew };
        cue("game.catch");
        void ctx.services.save.flush();
        emit();
      },
      pad() {},
      drum() {},
      again() {
        stage = 0;
        result = null;
        cue("ui.select");
        emit();
      },
      pickBase() {},
      pickZone() {},
      setLayer() {},
      openCollection() {
        ctx.ui.open("book", { tab: "collection" });
      },
    };
  }

  function rhythmPort(free: boolean, uid: number): P.MinigamePort {
    let pattern = 0;
    let steps: number[] = [];
    let step = 0;
    let lastPad = -1;
    let taps = 0;
    let cycle = 0;
    let record: P.FoundView | null = null;
    const listeners = new Set<(v: P.MinigameView) => void>();
    const choose = () => {
      let p = -1;
      for (let i = 0; i < minigame.RECORD_COUNT; i++)
        if (!isFound(minigame.recordId(i))) {
          p = i;
          break;
        }
      pattern = p >= 0 ? p : cycle++ % minigame.RECORD_COUNT;
      steps = free ? [] : rhythmPattern(pattern);
      step = 0;
      record = null;
    };
    choose();
    const view = (): P.RhythmView => ({ kind: free ? "pads" : "rhythm", pattern: steps, step, lastPad, tapCount: taps, record, recordsFound: recordsFound(), recordsTotal: minigame.RECORD_COUNT });
    const emit = () => {
      const v = view();
      for (const fn of listeners) fn(v);
    };
    return {
      subscribe(fn) {
        listeners.add(fn);
        fn(view());
        return () => listeners.delete(fn);
      },
      tap() {},
      pad(i) {
        if (i < 0 || i >= PAD_COUNT || record) return;
        cue("game.pad", { pad: i });
        lastPad = i;
        taps++;
        // A wrong pad only plays its own sound: no order, countdown or penalty.
        if (!free && steps[step] === i) step++;
        if (!free && step >= steps.length) {
          const r = store.dispatch({ type: "minigame.rhythm", payload: { pattern, uid, island: 0 } }, "player");
          if (r.ok) {
            const rec = minigame.recordId(pattern);
            const isNew = r.events.some((e) => e.type === "record.found");
            record = { icon: iconOf(rec), name: nameOf(rec), isNew };
            cue("game.record");
            void ctx.services.save.flush();
          } else ctx.audio.director.rejected(r.code);
        }
        emit();
      },
      drum() {
        cue("game.drum");
        taps++;
        emit();
      },
      again() {
        choose();
        cue("ui.select");
        emit();
      },
      pickBase() {},
      pickZone() {},
      setLayer() {},
      openCollection() {
        ctx.ui.open("book", { tab: "collection" });
      },
    };
  }

  function studioPort(uid: number): P.MinigamePort {
    const listeners = new Set<(v: P.MinigameView) => void>();
    const view = (): P.StudioView => {
      const root = store.getRoot();
      const a = minigame.islandAudio(root, 0);
      return {
        kind: "studio",
        base: a.base,
        zone: a.zone,
        phase: a.phase === 1,
        event: a.event === 1,
        bases: Array.from({ length: 6 }, (_, ix) => ({ ix, icon: `icon.mg.record.${ix}`, open: minigame.audioChoiceOpen(root, "base", ix), labelKey: `ui.minigame.studio.base.${ix}` })),
        zones: minigame.NIGHT_ZONES.map((ix, n) => ({ ix, icon: `icon.mg.record.${6 + n}`, open: minigame.audioChoiceOpen(root, "zone", ix), labelKey: `ui.minigame.studio.zone.${ix}` })),
        recordsFound: recordsFound(),
        recordsTotal: minigame.RECORD_COUNT,
      };
    };
    const emit = () => {
      const v = view();
      for (const fn of listeners) fn(v);
    };
    const set = (patch: Partial<{ base: number; zone: number; phase: number; event: number }>): boolean => {
      const a = { ...minigame.islandAudio(store.getRoot(), 0), ...patch };
      const r = store.dispatch({ type: "minigame.setAudio", payload: { island: 0, ...a } }, "player");
      if (!r.ok) {
        ctx.audio.director.rejected(r.code);
        return false;
      }
      cue("ui.select");
      void ctx.services.save.flush();
      return true;
    };
    // Option whose record has not been found: leads to the rhythm game (where the record is found), so there is no dead button.
    const toRhythm = () => ctx.ui.open(PANEL, { game: "rhythm", uid, port: rhythmPort(false, uid) });
    return {
      subscribe(fn) {
        listeners.add(fn);
        fn(view());
        const off = store.subscribe(emit);
        return () => {
          listeners.delete(fn);
          off();
        };
      },
      tap() {},
      pad() {},
      drum() {},
      again() {},
      pickBase(ix) {
        if (ix >= 0 && !minigame.audioChoiceOpen(store.getRoot(), "base", ix)) return toRhythm();
        set({ base: ix });
      },
      pickZone(ix) {
        if (ix >= 0 && !minigame.audioChoiceOpen(store.getRoot(), "zone", ix)) return toRhythm();
        set({ zone: ix });
      },
      setLayer(which, on) {
        set({ [which]: on ? 1 : 0 });
      },
      openCollection() {
        ctx.ui.open("book", { tab: "collection" });
      },
    };
  }

  const start = (game: Game, uid: number) => {
    const port = game === "fish" || game === "shell" ? fishingPort(game, uid) : game === "studio" ? studioPort(uid) : rhythmPort(game === "pads", uid);
    ctx.ui.open(PANEL, { game, uid, port });
  };

  offs.push(
    ctx.ui.onEvent((ev) => {
      if (ev.type === "custom" && ev.name === "minigame.open") {
        const d = ev.data as { uid?: unknown; game?: unknown };
        if (typeof d.uid === "number" && typeof d.game === "string" && GAMES.includes(d.game)) start(d.game as Game, d.uid);
        return;
      }
      if (ev.type === "panel.closed" && ev.id === PANEL) void ctx.services.save.flush();
    }),
  );
}

registerFeature({
  id: "minigames",
  mount,
  dispose() {
    for (const f of offs) f();
    offs = [];
  },
});
