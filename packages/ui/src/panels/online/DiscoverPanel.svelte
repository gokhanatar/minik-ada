<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import Pic from "../book/Pic.svelte";
  import type { PanelProps } from "../registry";
  import CardChip from "./CardChip.svelte";
  import { isSource, PLAN_CATEGORY_ICON, PLAN_CATEGORY_VIEWS, type DiscoverSource, type DiscoverView, type OnlineResult } from "./model";

  // Discover (ADR 0010, docs/29 §3.11, docs/32 §3.7): only moderation-APPROVED, published blueprints. NO SEARCH, NO free text:
  // browsing is by pictured categories. The server decides the audience: under 13 only curated ("suitable for children") + friends' blueprints; adult
  // curated + `public` approved. No score/ranking/votes. "Rafa al" ("Add to shelf") puts a copy of the blueprint on the local shelf (with the source emblem); report (B3).
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<DiscoverView>(args["source"]) ? (args["source"] as DiscoverSource) : null));
  const TARGET = 64;

  let view = $state.raw<DiscoverView | null>(source?.view() ?? null);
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

<section class="ds" aria-label={m.t("ui.online.discover.title")} data-online="discover" data-enabled={view?.enabled} data-category={view?.category ?? ""}>
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else if !view.enabled}
    <div class="empty" role="status" data-disabled>
      <Icon id="icon.st.locked" size={72} />
      <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.discover.disabled")}</span>
      <IconButton icon="icon.nav.me" size={TARGET} variant="confirm" label={m.t("ui.online.publish.ask_parent")} attention sleep={busy} onpress={() => run(() => source.openConsent())} />
    </div>
  {:else}
    <!-- Categories: closed set, pictured; "all" = clear the selection. There is no search box. -->
    <div class="cats" role="group" aria-label={m.t("ui.online.category.title")} data-categories>
      <IconButton icon="icon.world.discover" size={48} label={m.t("ui.online.category.all")} pressed={view.category === null} sleep={busy} onpress={() => run(() => source.pick(null))} />
      {#each PLAN_CATEGORY_VIEWS as c (c)}
        <IconButton icon={PLAN_CATEGORY_ICON[c]} size={48} label={m.t(`ui.online.category.${c}`)} pressed={view.category === c} sleep={busy} onpress={() => run(() => source.pick(c))} />
      {/each}
    </div>

    {#if view.loaded && view.items.length === 0}
      <div class="empty" role="status" data-empty="items"><Icon id="icon.book.empty" size={72} /><span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.discover.empty")}</span></div>
    {/if}
    <ul class="items" data-discover-list>
      {#each view.items as it (it.planId)}
        <li class="item" data-discover-item={it.planId} data-category={it.category} data-curated={it.curated} data-friend={it.friend}>
          <span class="art"><Pic action="creation_finish" size={56} /></span>
          <span class="meta">
            <span class="parts" aria-hidden="true"><Icon id="icon.obj.thing" size={20} /><b dir="ltr">{m.number(it.parts)}</b><Icon id={PLAN_CATEGORY_ICON[it.category]} size={20} />{#if it.curated}<Icon id="icon.book.stamp" size={20} />{/if}</span>
            {#if it.name}<span class="mi-label" class:hidden={!m.settings.labels}>{it.name}</span>{/if}
          </span>
          <CardChip card={it.card} />
          <div class="acts">
            <IconButton icon="icon.world.paste" size={48} label={it.shelved ? m.t("ui.online.shelve.done") : m.t("ui.online.shelve.go")} sleep={busy || it.shelved} onpress={() => run(() => source.shelve(it.planId))} />
            <IconButton icon="icon.place.warning" size={48} label={m.t("ui.online.report.title")} sleep={busy} onpress={() => source.report(it.planId)} />
          </div>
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
  .ds {
    display: grid;
    gap: 10px;
  }
  .cats {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }
  .items {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 10px;
  }
  .item {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 6px;
    padding: 10px 6px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    min-inline-size: 0;
  }
  .art {
    display: grid;
    place-items: center;
    inline-size: 72px;
    block-size: 64px;
  }
  .meta {
    display: grid;
    justify-items: center;
    gap: 2px;
  }
  .parts {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .parts b {
    font: 800 calc(14px * var(--ts)) / 1.25 var(--font-numeric);
  }
  .acts {
    display: flex;
    gap: 8px;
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
    gap: 8px;
    padding: 16px;
    text-align: center;
  }
</style>
