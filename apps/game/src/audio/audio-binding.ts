import { AudioDirector, AudioEngine, fromSaveVolume, MusicPlayer, PHASES, sameVolume, type DayPhase, type DirectorLookup, type HistoryDir, type RefInfo } from "@minik/audio";
import type { DomainEvent, Log, Store } from "@minik/core";

/**
 * Audio binding (docs/34 §3.1): connects the core event bus to the AudioDirector and the settings to the engine.
 * core knows nothing about audio; this module only listens. Replay-origin events are silent.
 */

export interface AudioDeps {
  store: Store;
  content: { get<T = Record<string, unknown>>(id: string): T | undefined };
  log?: Log;
  doc?: Document;
}

export interface AudioBinding {
  engine: AudioEngine;
  director: AudioDirector;
  music: MusicPlayer;
  dispose(): void;
}

interface PendingTx {
  events: DomainEvent[];
  origin: string;
  history: HistoryDir;
}

function phaseOf(x: unknown): DayPhase {
  return typeof x === "string" && (PHASES as readonly string[]).includes(x) ? (x as DayPhase) : "day";
}

export function mountAudio({ store, content, log, doc = document }: AudioDeps): AudioBinding {
  const root = store.getRoot();
  let volume = fromSaveVolume(root.player.settings.volume);
  const engine = new AudioEngine({ volume, log: (ev, data) => log?.event("audio", ev, data) });
  const offUnlock = engine.attachUnlock(doc);
  const offLife = engine.attachLifecycle(doc);

  const lookup: DirectorLookup = {
    ref: (ref) => content.get<RefInfo>(ref),
    refOfUid: (uid, island) => {
      const r = store.getRoot();
      const o = r.islands[island]?.objects.find((t) => t[0] === uid);
      return o ? r.idTable[o[1]] : undefined;
    },
  };
  const director = new AudioDirector(
    { play: (id, params, opts) => void engine.play(id, params, opts ?? {}), duck: (kind, hold) => engine.duck(kind, hold) },
    lookup,
    () => performance.now() / 1000,
  );

  // Events are collected per transaction (tx): onCommit arrives right before the events; during
  // replay onCommit is not called, and those events are silent anyway because their origin is "replay".
  let pending: PendingTx | null = null;
  let history: HistoryDir = null;
  let scheduled = false;
  const flush = (): void => {
    scheduled = false;
    const p = pending;
    pending = null;
    if (p) director.handleTx(p.events, p.origin, p.history);
  };
  const offCommit = store.onCommit((rec) => {
    flush();
    history = rec.kind === 4 ? (rec.dir === 0 ? "undo" : "redo") : null;
  });
  const offEvents = store.events.subscribe((e, origin) => {
    if (pending && pending.origin !== origin) flush();
    if (!pending) pending = { events: [], origin, history: origin === "replay" ? null : history };
    pending.events.push(e);
    if (!scheduled) {
      scheduled = true;
      queueMicrotask(flush);
    }
  });

  const music = new MusicPlayer(engine, {
    seed: root.meta.rng.seed,
    context: { zone: "island", phase: phaseOf(root.meta.clock.phaseOverride), activity: null, editor: false },
  });
  music.start();

  // Follow settings: when volume levels change, the engine and the music player are updated.
  const offState = store.subscribe((s) => {
    const v = fromSaveVolume(s.root.player.settings.volume);
    if (!sameVolume(v, volume)) {
      volume = v;
      engine.setVolume(v);
      music.refresh();
    }
    // Phase comes from the snapshot written by `world.sync` (natural flow + Sky Dial).
    music.setContext({ phase: phaseOf((s.root.world as { dayPhase?: string }).dayPhase ?? s.root.meta.clock.phaseOverride) });
  });

  return {
    engine,
    director,
    music,
    dispose() {
      offState();
      offEvents();
      offCommit();
      offUnlock();
      offLife();
      music.dispose();
      engine.dispose();
    },
  };
}
