<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import Pic from "../book/Pic.svelte";
  import type { PanelProps } from "../registry";
  import { isSource, PLAN_CATEGORY_ICON, PLAN_CATEGORY_VIEWS, type OnlineResult, type PlanCategoryView, type PublishCandidate, type PublishSource, type PublishStatusView, type PublishView } from "./model";

  // Blueprint publishing (docs/30 §3.9, docs/32, docs/33 §3.4; World > Blueprints > Publish). Pick a blueprint -> preview with the LOCAL thumbnail -> publish.
  // Name: under 13 and 13-17 a closed set (emblem only); an adult can add a free name (server filter + human review). Under 13 the
  // parent gate is in the source. The status shows in World: pending / published / rejected (category pictogram; no notification). Remove = instant.
  // The server is authoritative: this panel only requests. With the flag off, it cannot be opened from anywhere.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<PublishView>(args["source"]) ? (args["source"] as PublishSource) : null));
  const TARGET = 64;
  const POLL_MS = 4000;

  let view = $state.raw<PublishView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);
  let picked = $state<number | null>(null);
  let withName = $state(true);
  // Discover category (closed set; pictured choice). Default "decor".
  let category = $state<PlanCategoryView>("decor");

  const chosen = $derived<PublishCandidate | null>(view && picked !== null ? (view.candidates.find((c) => c.id === picked) ?? null) : null);
  const waiting = $derived(!!view?.published.some((p) => p.status === "pending" || p.status === "reviewing"));

  // While a blueprint is pending or under review, the status is polled now and then (so the moderator's decision shows in World; no notification).
  $effect(() => {
    if (!source || !waiting) return;
    const t = setInterval(() => void source.refresh(), POLL_MS);
    return () => clearInterval(t);
  });

  // `reviewing` (a blueprint hidden after a complaint) is NOT pending: a moderator is looking at it (magnifier icon).
  const STATUS_ICON: Record<PublishStatusView, string> = { pending: "icon.act.recent", approved: "icon.book.done", rejected: "icon.place.blocked", reviewing: "icon.world.discover" };

  async function run(fn: () => Promise<OnlineResult>, after?: () => void) {
    if (!source || busy) return;
    busy = true;
    note = null;
    const r = await fn();
    busy = false;
    note = r.ok ? "done" : r.code;
    if (r.ok) after?.();
  }
  const publish = () => chosen && run(() => source!.publish(chosen.id, { withName: view?.nameMode === "free" && withName && chosen.name !== null, category }), () => (picked = null));
</script>

<section class="pub" aria-label={m.t("ui.online.publish.title")} data-online="publish" data-mode={view?.nameMode} data-enabled={view?.enabled}>
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else if !view.enabled}
    <!-- Consent off: publishing needs a grown-up's consent (verified parental consent under 13). The consent panel is behind the gate. -->
    <div class="empty" role="status" data-disabled>
      <Icon id="icon.st.locked" size={72} />
      <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.publish.disabled")}</span>
      <IconButton icon="icon.nav.me" size={TARGET} variant="confirm" label={m.t("ui.online.publish.ask_parent")} attention sleep={busy} onpress={() => run(() => source.openConsent())} />
    </div>
  {:else}
    {#if chosen}
      <!-- Preview: LOCAL thumbnail (not sent to the server); the name appears only for adults and only if explicitly chosen. -->
      <article class="preview" data-preview={chosen.id}>
        <span class="thumb big">
          {#if chosen.thumbRef && m.thumbnail(chosen.thumbRef, 192)}
            <img src={m.thumbnail(chosen.thumbRef, 192)} alt="" draggable="false" />
          {:else}
            <Pic action="creation_finish" size={96} />
          {/if}
        </span>
        <span class="parts" aria-label={m.t("ui.world.plan.aria", { name: chosen.name ?? "", n: chosen.parts })}><Icon id="icon.obj.thing" size={24} /><b dir="ltr">{m.number(chosen.parts)}</b></span>
        {#if view.nameMode === "free" && chosen.name}
          <button type="button" class="toggle" aria-pressed={withName} data-with-name={withName} onclick={() => (withName = !withName)}>
            <Icon id={withName ? "icon.book.done" : "icon.act.cancel"} size={28} />
            <span class="mi-label" class:hidden={!m.settings.labels}>{withName ? chosen.name : m.t("ui.online.publish.emblem_only")}</span>
          </button>
        {:else}
          <span class="mi-label" class:hidden={!m.settings.labels} data-emblem-only>{m.t("ui.online.publish.emblem_only")}</span>
        {/if}
        <!-- Category: closed set, pictured (no free text/tags); used for browsing in Discover. -->
        <div class="cats" role="group" aria-label={m.t("ui.online.category.title")} data-categories>
          {#each PLAN_CATEGORY_VIEWS as c (c)}
            <IconButton icon={PLAN_CATEGORY_ICON[c]} size={48} label={m.t(`ui.online.category.${c}`)} pressed={category === c} onpress={() => (category = c)} />
          {/each}
        </div>
        <div class="row">
          <IconButton icon="confirm" size={TARGET} variant="confirm" label={m.t("ui.online.publish.go")} attention sleep={busy} onpress={publish} />
          <IconButton icon="icon.act.cancel" size={TARGET} variant="cancel" label={m.t("ui.online.publish.back")} sleep={busy} onpress={() => (picked = null)} />
        </div>
        {#if view.needsGate}<p class="small"><Icon id="icon.nav.me" size={24} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.publish.gate")}</span></p>{/if}
      </article>
    {:else}
      <h3 class="sec"><Icon id="icon.world.plan" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.publish.pick")}</span></h3>
      {#if view.loaded && view.candidates.length === 0}
        <p class="none" role="status" data-empty="candidates"><Icon id="icon.book.empty" size={36} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.publish.none")}</span></p>
      {/if}
      <ul class="cards" data-candidates>
        {#each view.candidates as c (c.id)}
          <li>
            <button type="button" class="card" disabled={c.draft || busy} data-candidate={c.id} data-draft={c.draft} aria-label={m.t("ui.world.plan.aria", { name: c.name ?? "", n: c.parts })} onclick={() => (picked = c.id)}>
              <span class="thumb">
                {#if c.thumbRef && m.thumbnail(c.thumbRef, 96)}
                  <img src={m.thumbnail(c.thumbRef, 96)} alt="" draggable="false" />
                {:else}
                  <Pic action="creation_finish" size={48} />
                {/if}
              </span>
              <span class="parts" aria-hidden="true"><Icon id="icon.obj.thing" size={20} /><b dir="ltr">{m.number(c.parts)}</b></span>
              {#if c.draft}<Icon id="icon.place.warning" size={24} />{/if}
            </button>
          </li>
        {/each}
      </ul>
    {/if}

    <h3 class="sec"><Icon id="icon.world.cloud" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.publish.mine")}</span></h3>
    {#if view.loaded && view.published.length === 0}
      <p class="none" role="status" data-empty="published"><Icon id="icon.book.empty" size={36} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.publish.none_published")}</span></p>
    {/if}
    <ul class="list" data-published-list>
      {#each view.published as p (p.planId)}
        <li class="row-item" data-published={p.planId} data-status={p.status} data-reason={p.reason ?? ""} data-uploading={p.uploading}>
          <span class="thumb">
            {#if p.thumbRef && m.thumbnail(p.thumbRef, 96)}
              <img src={m.thumbnail(p.thumbRef, 96)} alt="" draggable="false" />
            {:else if p.thumbData}
              <img src={p.thumbData} alt="" draggable="false" data-thumb-cached />
            {:else}
              <Pic action="creation_finish" size={48} />
            {/if}
          </span>
          <span class="mid">
            <span class="status" role="status" aria-label={m.t(`ui.online.publish.status.${p.status}`)}>
              <Icon id={STATUS_ICON[p.status]} size={32} />
              <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.publish.status.${p.status}`)}</span>
            </span>
            {#if p.status === "rejected" && p.reason}
              <span class="reason" data-reason-kind={p.reason}><Icon id="icon.place.warning" size={24} /><span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.publish.reason.${p.reason}`)}</span></span>
            {/if}
            <span class="parts" aria-hidden="true"><Icon id="icon.obj.thing" size={20} /><b dir="ltr">{m.number(p.parts)}</b>{#if p.category}<Icon id={PLAN_CATEGORY_ICON[p.category]} size={20} />{/if}</span>
          </span>
          <IconButton icon="icon.act.delete" size={TARGET} label={m.t("ui.online.publish.remove")} sleep={busy || p.uploading} onpress={() => run(() => source.unpublish(p.planId))} />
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
  .pub {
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
  .cards,
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: 10px;
  }
  .card {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 4px;
    inline-size: 100%;
    min-block-size: 96px;
    padding: 8px 6px;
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
  .card:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .card:focus-visible,
  .toggle:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .thumb {
    display: grid;
    place-items: center;
    inline-size: 56px;
    block-size: 56px;
    border-radius: 14px;
    overflow: hidden;
  }
  .thumb img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: contain;
  }
  .thumb.big {
    inline-size: 128px;
    block-size: 128px;
    border-radius: 20px;
  }
  .parts {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .parts b {
    font: 800 calc(14px * var(--ts)) / 1.25 var(--font-numeric);
  }
  .preview {
    display: grid;
    justify-items: center;
    gap: 10px;
    padding: 14px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-block-size: 48px;
    padding: 6px 12px;
    border: 2px solid var(--line);
    border-radius: 16px;
    background: transparent;
    color: inherit;
    font: inherit;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .row {
    display: flex;
    justify-content: center;
    gap: 16px;
  }
  .cats {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }
  .small {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: 0.9em;
  }
  .list {
    display: grid;
    gap: 8px;
  }
  .row-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .mid {
    display: grid;
    gap: 4px;
    flex: 1;
    min-inline-size: 0;
  }
  .status,
  .reason {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .none,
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
    gap: 8px;
    padding: 16px;
    text-align: center;
  }
</style>
