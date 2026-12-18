<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import Pic from "../book/Pic.svelte";
  import type { PanelProps } from "../registry";
  import CardChip from "./CardChip.svelte";
  import { isSource, PLAN_CATEGORY_ICON, type VisitsSource, type VisitsView } from "./model";

  // Visit list (docs/29 §3.3): read-only island snapshots of friends. After a
  // visit, a preset sticker can be left (no free text). Card: AS badge + object count. Friends' PUBLISHED blueprints are listed below:
  // "rafa al" ("add to shelf") puts a copy of the blueprint on the local shelf (with the source emblem; parent gate: blueprint import), report (docs/33 §3.5).
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<VisitsView>(args["source"]) ? (args["source"] as VisitsSource) : null));
  const TARGET = 64;

  let view = $state.raw<VisitsView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);
  let picked = $state<string | null>(null);

  async function go(ownerId: string) {
    if (!source || busy) return;
    busy = true;
    note = null;
    const r = await source.visit(ownerId);
    busy = false;
    if (r.ok) close();
    else note = r.code;
  }
  async function dismiss(id: string) {
    if (!source || busy) return;
    busy = true;
    const r = await source.dismissSticker(id);
    busy = false;
    note = r.ok ? "done" : r.code;
  }
  async function shelve(planId: string) {
    if (!source || busy) return;
    busy = true;
    const r = await source.shelvePlan(planId);
    busy = false;
    note = r.ok ? "done" : r.code;
  }
  async function stick(ownerId: string, n: number) {
    if (!source || busy) return;
    busy = true;
    const r = await source.leaveSticker(ownerId, n);
    busy = false;
    note = r.ok ? "done" : r.code;
    picked = null;
  }
</script>

<section class="visits" aria-label={m.t("ui.online.visits.title")} data-online="visits">
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /></div>
  {:else}
    {#if view.islands.length === 0 && view.plans.length === 0}
      <div class="empty" role="status"><Icon id="icon.book.empty" size={72} /><span class="sr-only">{m.t("ui.online.visits.empty")}</span></div>
    {:else if view.islands.length > 0}
      <ul class="cards">
        {#each view.islands as v (v.ownerId)}
          <li>
            <button type="button" class="card" aria-label={m.t("ui.online.visits.aria", { as: v.as, n: v.objectCount })} disabled={busy} onclick={() => go(v.ownerId)}>
              <Icon id="icon.world.sample" size={64} />
              <span class="as" aria-hidden="true"><Icon id="icon.hud.level" size={22} /><b dir="ltr">{m.number(v.as)}</b></span>
              <span class="glyphs" aria-hidden="true">{#each v.glyphs as g}<Icon id={g} size={24} />{/each}</span>
            </button>
            {#if view.stickers > 0}
              <button type="button" class="stk" aria-label={m.t("ui.online.visits.sticker")} aria-expanded={picked === v.ownerId} onclick={() => (picked = picked === v.ownerId ? null : v.ownerId)}>
                <Icon id="icon.book.sticker" size={32} />
              </button>
              {#if picked === v.ownerId}
                <div class="picker" role="group" aria-label={m.t("ui.online.visits.sticker")}>
                  {#each Array.from({ length: view.stickers }, (_, i) => i) as n (n)}
                    <IconButton icon="icon.book.sticker" size={48} label={m.t(`ui.online.sticker.${n}`)} sleep={busy} onpress={() => stick(v.ownerId, n)} />
                  {/each}
                </div>
              {/if}
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    {#if view.plans.length > 0}
      <h3 class="sec"><Icon id="icon.world.plan" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.visits.plans")}</span></h3>
      <ul class="plans" data-friend-plans>
        {#each view.plans as p (p.planId)}
          <li class="plan" data-friend-plan={p.planId}>
            <Pic action="creation_finish" size={48} />
            <span class="meta">
              <span class="parts" aria-hidden="true"><Icon id="icon.obj.thing" size={20} /><b dir="ltr">{m.number(p.parts)}</b><Icon id={PLAN_CATEGORY_ICON[p.category]} size={20} /></span>
              {#if p.name}<span class="mi-label" class:hidden={!m.settings.labels}>{p.name}</span>{/if}
              <CardChip card={p.card} />
            </span>
            <IconButton icon="icon.world.paste" size={48} label={p.shelved ? m.t("ui.online.shelve.done") : m.t("ui.online.shelve.go")} sleep={busy || p.shelved} onpress={() => shelve(p.planId)} />
            <IconButton icon="icon.place.warning" size={48} label={m.t("ui.online.report.title")} sleep={busy} onpress={() => source.reportPlan(p.planId)} />
          </li>
        {/each}
      </ul>
    {/if}
    {#if view.received > 0}
      <p class="note" role="status"><Icon id="icon.book.sticker" size={24} /><b dir="ltr">{m.number(view.received)}</b></p>
    {/if}
    {#if view.inbox.length > 0}
      <!-- Incoming stickers: remove or report (no parent gate needed; docs/33 §3.5). They carry no text. -->
      <ul class="inbox" data-inbox>
        {#each view.inbox as r (r.id)}
          <li class="in" data-reaction={r.id}>
            <Icon id="icon.book.sticker" size={40} />
            <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.sticker.${r.sticker}`)}</span>
            <IconButton icon="icon.place.warning" size={48} label={m.t("ui.online.report.title")} sleep={busy} onpress={() => source.reportSticker(r.id)} />
            <IconButton icon="icon.act.delete" size={48} label={m.t("ui.online.visits.dismiss")} sleep={busy} onpress={() => dismiss(r.id)} />
          </li>
        {/each}
      </ul>
    {/if}
    {#if note}
      <p class="note" role="status"><Icon id={note === "done" ? "icon.book.done" : "icon.place.blocked"} size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
    {/if}
  {/if}
  <div class="row"><IconButton icon="icon.nav.close" size={TARGET} label={m.t("ui.online.close")} onpress={close} /></div>
</section>

<style>
  .visits {
    display: grid;
    gap: 12px;
  }
  .cards {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
    gap: 10px;
  }
  .card {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 4px;
    inline-size: 100%;
    min-block-size: 112px;
    padding: 10px 6px;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    color: inherit;
    font: inherit;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .card:focus-visible,
  .stk:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .as {
    position: absolute;
    inset-block-start: 6px;
    inset-inline-end: 8px;
    display: inline-flex;
    align-items: center;
    gap: 1px;
  }
  .as b,
  .note b {
    font: 800 calc(14px * var(--ts)) / 1 var(--font-numeric);
  }
  .glyphs {
    display: inline-flex;
    gap: 2px;
  }
  .stk {
    display: block;
    margin: 4px auto 0;
    padding: 4px;
    border: 0;
    border-radius: 14px;
    background: var(--paper);
    box-shadow: var(--shadow);
    pointer-events: auto;
    touch-action: manipulation;
  }
  .picker {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    padding-block-start: 6px;
  }
  .row {
    display: flex;
    justify-content: center;
  }
  .sec {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 4px 0 0;
    font-size: 1em;
    color: var(--ink-soft);
  }
  .plans {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .plan {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .plan .meta {
    display: grid;
    gap: 2px;
    flex: 1;
    min-inline-size: 0;
  }
  .parts {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .parts b {
    font: 800 calc(14px * var(--ts)) / 1.25 var(--font-numeric);
  }
  .inbox {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .in {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 10px;
    border-radius: 18px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .in .mi-label {
    flex: 1;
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
