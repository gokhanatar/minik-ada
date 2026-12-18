<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { isSource, playBar, sizeClass, type BackupRow, type BackupsSource, type BackupsView, type OnlineResult } from "./model";

  // Cloud backups (docs/40 §3.3, §3.5; parent area): each row carries the SAME objective indicators as the Conflict screen
  // (device, Island Level, playtime bar, object count silhouette) + the day of the last change. A child's tap does not restore:
  // first a confirmation step, then a fresh parent gate. On restore, the current island is backed up on this device FIRST; the
  // chosen backup becomes the new head (the server does not change files). The day is shown, there is no countdown (K15). While
  // the flag is off, it cannot be opened from anywhere.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<BackupsView>(args["source"]) ? (args["source"] as BackupsSource) : null));
  const TARGET = 64;

  let view = $state.raw<BackupsView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);
  /** Row awaiting restore confirmation (the first tap only selects it). */
  let asking = $state<string | null>(null);

  async function run(fn: () => Promise<OnlineResult>) {
    if (!source || busy) return;
    busy = true;
    note = null;
    const r = await fn();
    busy = false;
    note = r.ok ? "done" : r.code;
  }
  async function restore(id: string) {
    asking = null;
    await run(() => source!.restore(id));
  }
  const iconSize = (n: number) => (sizeClass(n) === "s" ? 20 : sizeClass(n) === "m" ? 28 : 36);
  const day = (ms: number): string => (ms > 0 ? m.deps.i18n.date(ms, "short") : "");
  const aria = (b: BackupRow): string => m.t(`ui.online.backups.item.${b.device}`, { as: b.as, n: b.objectCount });
</script>

<section class="bk" aria-label={m.t("ui.online.backups.title")} data-online="backups">
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else if !view.enabled}
    <div class="empty" role="status" data-disabled><Icon id="icon.st.locked" size={72} /><span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.backups.disabled")}</span></div>
  {:else}
    <p class="lead mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.backups.lead")}</p>
    {#if view.loaded && view.items.length === 0}
      <div class="empty" role="status" data-empty><Icon id="icon.book.empty" size={72} /><span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.backups.empty")}</span></div>
    {/if}
    <ul class="cards" data-backups>
      {#each view.items as b (b.id)}
        <li class="card" data-backup={b.id} data-kind={b.kind} data-device={b.device} aria-label={aria(b)}>
          <span class="dev" aria-hidden="true"><Icon id="icon.nav.me" size={28} /><b>{b.device === "this" ? 1 : 2}</b></span>
          {#if b.kind === "conflict"}<span class="kind" aria-hidden="true"><Icon id="icon.place.warning" size={24} /></span>{/if}
          <span class="as" aria-hidden="true"><Icon id="icon.hud.level" size={28} /><b dir="ltr">{m.number(b.as)}</b></span>
          <span class="bar" aria-hidden="true"><i style:inline-size="{Math.round(playBar(b.playTimeSec) * 100)}%"></i></span>
          <span class="size" data-size={sizeClass(b.objectCount)} aria-hidden="true"><Icon id="icon.obj.thing" size={iconSize(b.objectCount)} /><b dir="ltr">{m.number(b.objectCount)}</b></span>
          <span class="day" dir="ltr" data-day>{day(b.at)}</span>
          <span class="acts">
            {#if asking === b.id}
              <IconButton icon="confirm" size={TARGET} variant="confirm" label={m.t("ui.online.backups.confirm")} attention sleep={busy} onpress={() => restore(b.id)} />
              <IconButton icon="icon.act.cancel" size={TARGET} variant="cancel" label={m.t("ui.online.backups.cancel")} sleep={busy} onpress={() => (asking = null)} />
            {:else}
              <IconButton icon="icon.act.undo" size={TARGET} label={m.t("ui.online.backups.restore")} sleep={busy} onpress={() => (asking = b.id)} />
            {/if}
          </span>
          {#if asking === b.id}
            <p class="ask mi-label" class:hidden={!m.settings.labels} role="status" data-ask>{m.t("ui.online.backups.ask")}</p>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#if note}
    <p class="note" role="status" data-note={note}><Icon id={note === "done" ? "icon.book.done" : "icon.place.blocked"} size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
  {/if}
  <div class="actions">
    {#if source}<IconButton icon="icon.act.recent" size={TARGET} label={m.t("ui.online.consent.refresh")} sleep={busy} onpress={() => run(() => source.refresh())} />{/if}
    <IconButton icon="icon.nav.close" size={TARGET} label={m.t("ui.online.close")} onpress={close} />
  </div>
</section>

<style>
  .bk {
    display: grid;
    gap: 12px;
  }
  .lead {
    margin: 0;
    text-align: center;
  }
  .cards {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 12px;
  }
  .card {
    position: relative;
    display: grid;
    gap: 8px;
    padding: 12px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .dev,
  .as,
  .size {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .dev b,
  .as b,
  .size b {
    font: 800 calc(14px * var(--ts)) / 1 var(--font-numeric);
  }
  .kind {
    position: absolute;
    inset-block-start: 8px;
    inset-inline-end: 10px;
  }
  .bar {
    display: block;
    block-size: 10px;
    border-radius: 6px;
    background: color-mix(in srgb, currentColor 14%, transparent);
    overflow: hidden;
  }
  .bar i {
    display: block;
    block-size: 100%;
    background: var(--accent, #7bbf8e);
  }
  .day {
    font: 600 calc(13px * var(--ts)) / 1.2 var(--font-numeric);
    color: var(--ink-soft);
  }
  .acts {
    display: flex;
    justify-content: center;
    gap: 12px;
  }
  .ask {
    margin: 0;
    text-align: center;
  }
  .actions {
    display: flex;
    justify-content: center;
    gap: 16px;
  }
  .note {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin: 0;
  }
  .empty {
    display: grid;
    place-items: center;
    gap: 6px;
    padding: 16px;
  }
</style>
