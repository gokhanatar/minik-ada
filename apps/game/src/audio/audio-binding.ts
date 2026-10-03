import { AudioDirector, AudioEngine, fromSaveVolume, MusicPlayer, PHASES, sameVolume, type DayPhase, type DirectorLookup, type HistoryDir, type RefInfo } from "@minik/audio";
import type { DomainEvent, Log, Store } from "@minik/core";

/**
 * Ses bağlama (docs/34 §3.1): core olay yolunu AudioDirector'a, ayarları motora bağlar.
 * core sesi bilmez; burası yalnız dinler. Yeniden oynatma kökenli olaylar sessizdir.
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

  // Olaylar işlem (tx) başına toplanır: onCommit olaylardan hemen önce gelir; yeniden
  // oynatmada onCommit çağrılmaz, o olaylar "replay" kökenli olduğundan zaten sessizdir.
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

  // Ayarlara uyum: ses düzeyleri değişince motor ve müzik çalıcı güncellenir.
  const offState = store.subscribe((s) => {
    const v = fromSaveVolume(s.root.player.settings.volume);
    if (!sameVolume(v, volume)) {
      volume = v;
      engine.setVolume(v);
      music.refresh();
    }
    // Evre `world.sync`'in yazdığı anlık durumdan (doğal akış + Gök Kadranı).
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
