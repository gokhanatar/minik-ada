<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { isSource, REPORT_CATEGORIES_UI, type OnlineResult, type ReportCategoryName, type ReportSource, type ReportView } from "./model";

  // Report / block (docs/33 §3.5): on a visited island and on an incoming sticker. Two preset pictured categories (hurtful/inappropriate,
  // bothering me) + block. A child does NOT need the parent gate (asking for help is never blocked); there is no free text field
  // (under 13 and teen). An optional 200-character note is asked only on an adult profile. After sending: "büyüğüne de söyle" ("tell a grown-up too").
  // Only the parent area removes a block. With the flag off, it cannot be opened from anywhere.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<ReportView>(args["source"]) ? (args["source"] as ReportSource) : null));
  const TARGET = 72;

  let view = $state.raw<ReportView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);
  let text = $state("");

  const ICON: Record<ReportCategoryName, string> = { offensive: "icon.place.warning", bothering: "icon.place.occupied" };

  async function run(fn: () => Promise<OnlineResult>) {
    if (!source || busy) return;
    busy = true;
    note = null;
    const r = await fn();
    busy = false;
    note = r.ok ? "done" : r.code;
  }
</script>

<section class="rp" aria-label={m.t("ui.online.report.title")} data-online="report" data-target={view?.target} data-sent={view?.sent} data-blocked={view?.blocked}>
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else if view.sent || view.blocked}
    <div class="thanks" role="status" data-thanks>
      <Icon id="icon.book.done" size={72} />
      <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(view.blocked ? "ui.online.report.blocked" : "ui.online.report.thanks")}</span>
      <!-- "Büyüğüne de söyle" ("Tell a grown-up too"): the child asks for help; a summary goes to the parent. -->
      <span class="tell" aria-label={m.t("ui.online.report.tell")}><Icon id="icon.nav.me" size={48} /><Icon id="icon.nav.me" size={64} /></span>
    </div>
  {:else}
    <p class="lead mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.report.lead")}</p>
    <div class="choices">
      {#each REPORT_CATEGORIES_UI as c (c)}
        <IconButton icon={ICON[c]} size={TARGET} label={m.t(`ui.online.report.${c}`)} sleep={busy} onpress={() => run(() => source.report(c, view?.allowNote ? text.trim() || undefined : undefined))} />
      {/each}
      <IconButton icon="icon.place.blocked" size={TARGET} variant="danger" label={m.t("ui.online.report.block")} sleep={busy} onpress={() => run(() => source.block())} />
    </div>
    {#if view.allowNote}
      <textarea rows="2" maxlength="200" aria-label={m.t("ui.online.report.note")} placeholder={m.t("ui.online.report.note")} bind:value={text} data-report-note></textarea>
    {/if}
  {/if}
  {#if note && note !== "done"}
    <p class="note" role="status" data-note={note}><Icon id="icon.place.blocked" size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
  {/if}
  <div class="row"><IconButton icon="icon.nav.close" size={64} label={m.t("ui.online.close")} onpress={close} /></div>
</section>

<style>
  .rp {
    display: grid;
    gap: 12px;
  }
  .lead {
    margin: 0;
    text-align: center;
  }
  .choices,
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 16px;
  }
  .thanks {
    display: grid;
    justify-items: center;
    gap: 8px;
    padding: 16px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .tell {
    display: inline-flex;
    align-items: flex-end;
    gap: 6px;
  }
  textarea {
    box-sizing: border-box;
    inline-size: 100%;
    padding: 10px;
    border: 2px solid var(--line);
    border-radius: 14px;
    background: var(--paper);
    color: var(--ink);
    font: inherit;
    pointer-events: auto;
    user-select: text;
    -webkit-user-select: text;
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
    padding: 16px;
  }
</style>
