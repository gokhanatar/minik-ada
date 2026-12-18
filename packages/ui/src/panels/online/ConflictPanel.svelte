<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { isSource, playBar, sizeClass, type ConflictCardView, type ConflictSource, type ConflictView } from "./model";

  // Cloud save conflict (docs/40 §3.5): two cards stacked (side by side on tablet). No card is
  // preselected, there is no "recommended" badge; only objective indicators. The choice needs no parent
  // gate and can be undone (the one not chosen is kept as a backup for 30 days). The time indicator is a
  // filling path bar (not an hourglass, K15).
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<ConflictView | null>(args["source"]) ? (args["source"] as ConflictSource) : null));
  const TARGET = 64;

  let view = $state.raw<ConflictView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let failed = $state<string | null>(null);

  async function pick(which: "local" | "remote") {
    if (!source || busy) return;
    busy = true;
    failed = null;
    const r = await source.choose(which);
    busy = false;
    if (r.ok) close();
    else failed = r.code;
  }
  async function look(which: "local" | "remote") {
    if (!source || busy) return;
    const r = await source.preview(which);
    failed = r.ok ? null : r.code;
    if (r.ok) close();
  }
  function later() {
    source?.defer();
    close();
  }

  const cards = $derived(view ? ([view.local, view.remote] as const) : null);
  const which = (c: ConflictCardView): "local" | "remote" => (c.device === "this" ? "local" : "remote");
  const iconSize = (n: number) => (sizeClass(n) === "s" ? 20 : sizeClass(n) === "m" ? 28 : 36);
</script>

<section class="conflict" aria-label={m.t("ui.online.conflict.title")} data-online="conflict">
  {#if !source || !cards}
    <div class="empty" role="status"><Icon id="icon.book.empty" size={72} /></div>
  {:else}
    <div class="head" aria-hidden="true"><Icon id="icon.world.sample" size={48} /><Icon id="icon.place.warning" size={36} /><Icon id="icon.world.sample" size={48} /></div>
    <p class="sr-only">{m.t("ui.online.conflict.lead")}</p>
    <ul class="cards">
      {#each cards as c (c.device)}
        <li class="card" data-device={c.device} aria-label={m.t(`ui.online.conflict.card.${c.device}`, { as: c.as, n: c.objectCount })}>
          <span class="dev" aria-hidden="true"><Icon id="icon.nav.me" size={28} /><b>{c.device === "this" ? 1 : 2}</b></span>
          <span class="as" aria-hidden="true"><Icon id="icon.hud.level" size={28} /><b dir="ltr">{m.number(c.as)}</b></span>
          <span class="bar" aria-hidden="true"><i style:inline-size="{Math.round(playBar(c.playTimeSec) * 100)}%"></i></span>
          <span class="size" data-size={sizeClass(c.objectCount)} aria-hidden="true"><Icon id="icon.obj.thing" size={iconSize(c.objectCount)} /><b dir="ltr">{m.number(c.objectCount)}</b></span>
          {#if c.newer}<span class="newer" aria-hidden="true"><Icon id="icon.cat.lights" size={24} /></span>{/if}
          <span class="acts">
            <IconButton icon="icon.obj.visit" size={TARGET} label={m.t("ui.online.conflict.look")} sleep={busy} onpress={() => look(which(c))} />
            <IconButton icon="confirm" size={TARGET} variant="confirm" label={m.t("ui.online.conflict.use")} sleep={busy} onpress={() => pick(which(c))} />
          </span>
        </li>
      {/each}
    </ul>
    {#if failed}
      <p class="note" role="status"><Icon id="icon.place.blocked" size={24} /> {m.t("ui.online.note.generic")}</p>
    {/if}
    <div class="row"><IconButton icon="icon.nav.close" size={TARGET} label={m.t("ui.online.conflict.later")} onpress={later} /></div>
  {/if}
</section>

<style>
  .conflict {
    display: grid;
    gap: 12px;
  }
  .head {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 12px;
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
  .bar {
    display: block;
    block-size: 10px;
    border-radius: 6px;
    background: var(--line);
    overflow: hidden;
  }
  .bar i {
    display: block;
    block-size: 100%;
    background: var(--accent);
  }
  .newer {
    position: absolute;
    inset-block-start: 8px;
    inset-inline-end: 10px;
  }
  .acts,
  .row {
    display: flex;
    justify-content: center;
    gap: 16px;
  }
  .note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  .empty {
    display: grid;
    place-items: center;
    padding: 16px;
  }
</style>
