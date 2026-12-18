<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import CardChip from "./CardChip.svelte";
  import { isSource, type GuestbookSource, type GuestbookView, type OnlineResult } from "./model";

  // Guestbook (docs/29 §3.10): stickers left on your island. Who: friend emblem + name according to the band rule (the server card
  // already goes through the band filter: no free name goes to an under-13 viewer); when: date; remove; report (no parent gate needed,
  // docs/33 §3.5). A sticker is just a pictogram + a preset label: no text, no reward. Only the owner sees it.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<GuestbookView>(args["source"]) ? (args["source"] as GuestbookSource) : null));
  const TARGET = 64;

  let view = $state.raw<GuestbookView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);

  async function run(fn: () => Promise<OnlineResult>) {
    if (!source || busy) return;
    busy = true;
    note = null;
    const r = await fn();
    busy = false;
    note = r.ok ? "done" : r.code;
  }
</script>

<section class="gb" aria-label={m.t("ui.online.guestbook.title")} data-online="guestbook" data-enabled={view?.enabled}>
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else if !view.enabled}
    <div class="empty" role="status" data-disabled><Icon id="icon.st.locked" size={72} /><span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.guestbook.disabled")}</span></div>
  {:else}
    {#if view.loaded && view.items.length === 0}
      <div class="empty" role="status" data-empty><Icon id="icon.world.guestbook" size={72} /><span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.guestbook.empty")}</span></div>
    {/if}
    <ul class="list" data-entries>
      {#each view.items as r (r.id)}
        <li class="entry" data-reaction={r.id} data-sticker={r.sticker}>
          <Icon id="icon.book.sticker" size={48} />
          <span class="who">
            <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.sticker.${r.sticker}`)}</span>
            <CardChip card={r.card} />
            {#if r.at !== null}<time class="when" datetime={new Date(r.at).toISOString()}>{m.date(r.at)}</time>{/if}
          </span>
          <IconButton icon="icon.place.warning" size={TARGET} label={m.t("ui.online.report.title")} sleep={busy || !r.fromPlayerId} onpress={() => source.report(r.id)} />
          <IconButton icon="icon.act.delete" size={TARGET} label={m.t("ui.online.visits.dismiss")} sleep={busy} onpress={() => run(() => source.remove(r.id))} />
        </li>
      {/each}
    </ul>
  {/if}
  {#if note}
    <p class="note" role="status" data-note={note}><Icon id={note === "done" ? "icon.book.done" : "icon.place.blocked"} size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
  {/if}
  <div class="actions">
    {#if source && view?.enabled}<IconButton icon="icon.act.recent" size={TARGET} label={m.t("ui.online.consent.refresh")} sleep={busy} onpress={() => run(() => source.refresh())} />{/if}
    <IconButton icon="icon.nav.close" size={TARGET} label={m.t("ui.online.close")} onpress={close} />
  </div>
</section>

<style>
  .gb {
    display: grid;
    gap: 10px;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .entry {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .who {
    display: grid;
    gap: 2px;
    flex: 1;
    min-inline-size: 0;
  }
  .when {
    font: 600 calc(13px * var(--ts)) / 1.2 var(--font-numeric);
    color: var(--ink-soft);
  }
  .note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  .actions {
    display: flex;
    justify-content: center;
    gap: 16px;
  }
  .empty {
    display: grid;
    place-items: center;
    gap: 6px;
    padding: 16px;
    text-align: center;
  }
</style>
