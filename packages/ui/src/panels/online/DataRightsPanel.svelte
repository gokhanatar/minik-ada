<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { isSource, type DataRightsSource, type DataRightsView, type OnlineResult } from "./model";

  // Parent area: data rights (compliance C-04, C-05; docs/33 §3.12): review data (summary on the server), export (download/share),
  // stop online (consent is withdrawn + cloud sync stops; local play continues), delete account (4-digit number + fresh parent
  // gate; 30-day undo window, the permanent deletion day is shown, no countdown: K15 safety delay). Each right
  // works independently of consent. With the flag off, it cannot be opened from anywhere.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<DataRightsView>(args["source"]) ? (args["source"] as DataRightsSource) : null));
  const TARGET = 64;

  let view = $state.raw<DataRightsView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);
  let typed = $state("");

  async function run(fn: () => Promise<OnlineResult>) {
    if (!source || busy) return;
    busy = true;
    note = null;
    const r = await fn();
    busy = false;
    note = r.ok ? "done" : r.code;
  }

  const COUNTS: ReadonlyArray<{ key: keyof NonNullable<DataRightsView["counts"]>; icon: string }> = [
    { key: "friends", icon: "icon.world.friends" },
    { key: "pendingRequests", icon: "icon.act.recent" },
    { key: "blocked", icon: "icon.place.blocked" },
    { key: "visitsMade", icon: "icon.obj.visit" },
    { key: "stickersReceived", icon: "icon.book.sticker" },
    { key: "reportsFiled", icon: "icon.place.warning" },
    { key: "backups", icon: "icon.world.cloud" },
  ];
  const day = (ms: number | null): string => (ms ? m.deps.i18n.date(ms, "long") : "");
</script>

<section class="dr" aria-label={m.t("ui.online.data.title")} data-online="data" data-consent={view?.consent} data-deletion={view?.deletion.state}>
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else}
    <h3 class="sec"><Icon id="icon.book.empty" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.data.review")}</span></h3>
    {#if view.counts}
      <ul class="counts" data-counts>
        {#each COUNTS as c (c.key)}
          <li data-count={c.key} aria-label={m.t(`ui.online.data.count.${c.key}`, { n: view.counts[c.key] })}>
            <Icon id={c.icon} size={32} />
            <b dir="ltr">{m.number(view.counts[c.key])}</b>
            <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.data.count.${c.key}`, { n: view.counts[c.key] })}</span>
          </li>
        {/each}
      </ul>
    {:else if view.loaded}
      <p class="none" role="status" data-empty><Icon id="icon.place.warning" size={36} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(view.error && m.has(`ui.online.note.${view.error}`) ? `ui.online.note.${view.error}` : "ui.online.data.empty")}</span></p>
    {/if}

    <div class="grid">
      <IconButton icon="icon.act.stash" size={TARGET} label={m.t("ui.online.data.export")} sleep={busy} onpress={() => run(() => source.exportData())} />
      {#if view.consent === "granted" || view.consent === "pending"}
        <IconButton icon="icon.act.cancel" size={TARGET} variant="danger" label={m.t("ui.online.data.stop")} sleep={busy} onpress={() => run(() => source.stopOnline())} />
      {:else}
        <p class="stopped mi-label" class:hidden={!m.settings.labels} role="status" data-stopped><Icon id="icon.st.locked" size={28} /> {m.t("ui.online.data.stopped")}</p>
      {/if}
    </div>

    <h3 class="sec"><Icon id="icon.act.delete" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.data.delete")}</span></h3>
    {#if view.deletion.state === "requested"}
      <div class="pending" role="status" data-deletion-pending>
        <Icon id="icon.act.delete" size={48} />
        <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.data.deleting", { day: day(view.deletion.executeAfter) })}</span>
        <IconButton icon="icon.act.undo" size={TARGET} variant="confirm" label={m.t("ui.online.data.undo")} attention sleep={busy} onpress={() => run(() => source.cancelDeletion())} />
      </div>
    {:else if view.confirmCode === null}
      <div class="grid">
        <IconButton icon="icon.act.delete" size={TARGET} variant="danger" label={m.t("ui.online.data.delete_ask")} sleep={busy} onpress={() => { typed = ""; source.beginDelete(); }} />
      </div>
    {:else}
      <div class="confirm" data-confirm>
        <p class="lead mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.data.delete_lead")}</p>
        <output class="code" dir="ltr" data-code aria-label={m.t("ui.online.data.code")}>{view.confirmCode}</output>
        <input type="text" inputmode="numeric" autocomplete="off" maxlength="4" aria-label={m.t("ui.online.data.type")} placeholder={m.t("ui.online.data.type")} bind:value={typed} data-confirm-input />
        <div class="grid">
          <IconButton icon="confirm" size={TARGET} variant="danger" label={m.t("ui.online.data.delete_do")} sleep={busy || typed.trim().length !== 4} onpress={() => run(() => source.deleteAccount(typed.trim()))} />
          <IconButton icon="icon.act.cancel" size={TARGET} variant="cancel" label={m.t("ui.online.backups.cancel")} sleep={busy} onpress={() => { typed = ""; source.cancelBeginDelete(); }} />
        </div>
      </div>
    {/if}
  {/if}
  {#if note}
    <p class="note" role="status" data-note={note}><Icon id={note === "done" ? "icon.book.done" : "icon.place.blocked"} size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
  {/if}
  <div class="grid">
    {#if source}<IconButton icon="icon.act.recent" size={TARGET} label={m.t("ui.online.consent.refresh")} sleep={busy} onpress={() => run(() => source.refresh())} />{/if}
    <IconButton icon="icon.nav.close" size={TARGET} label={m.t("ui.online.close")} onpress={close} />
  </div>
</section>

<style>
  .dr {
    display: grid;
    gap: 10px;
  }
  .sec {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 8px 0 0;
    font-size: 1em;
    color: var(--ink-soft);
  }
  .counts {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    gap: 8px;
  }
  .counts li {
    display: grid;
    justify-items: center;
    gap: 2px;
    padding: 8px;
    border-radius: 18px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .counts b {
    font: 800 calc(18px * var(--ts)) / 1 var(--font-numeric);
  }
  .grid {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 16px;
  }
  .stopped,
  .none,
  .note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  .pending,
  .confirm {
    display: grid;
    justify-items: center;
    gap: 10px;
    padding: 12px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .code {
    font: 800 calc(32px * var(--ts)) / 1 var(--font-numeric, monospace);
    letter-spacing: 8px;
  }
  .confirm input {
    box-sizing: border-box;
    inline-size: min(100%, 220px);
    padding: 10px;
    border: 2px solid var(--line);
    border-radius: 14px;
    background: var(--paper);
    color: var(--ink);
    font: 700 calc(20px * var(--ts)) / 1.3 var(--font-numeric, monospace);
    text-align: center;
    pointer-events: auto;
    user-select: text;
    -webkit-user-select: text;
  }
  .lead {
    margin: 0;
    text-align: center;
  }
  .empty {
    display: grid;
    place-items: center;
    padding: 16px;
  }
</style>
