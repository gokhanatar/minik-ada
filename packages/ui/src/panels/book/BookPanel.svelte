<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import Pic from "./Pic.svelte";
  import {
    BOOK_TABS,
    claimAchievementCmd,
    claimPageCmd,
    claimQuestCmd,
    dots,
    EMPTY_BOOK,
    hideQuestCmd,
    isBookSource,
    pinQuestCmd,
    ratio,
    sortCategories,
    takeDailyCmd,
    type BookTab,
    type BookView,
    type CategoryView,
    type PageView,
    type QuestCardView,
    type RewardView,
  } from "./model";
  import type { UiCommand } from "../../types";

  // Notebook (docs/66 İP-12, docs/26, docs/27): Quests (3 daily suggestions + list), Collection (cover
  // rings, sticker pages, reward strip), Achievements, Portfolio. Completable without text:
  // every row is picture + ring + reward picture; core targets are 64 dp.
  let { args }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isBookSource(args["source"]) ? args["source"] : null));
  const TARGET = 64;
  const RING_R = 28;
  const RING_C = 2 * Math.PI * RING_R;

  let view = $state.raw<BookView>(source?.view() ?? EMPTY_BOOK);
  $effect(() => source?.subscribe(() => (view = source.view())));

  let tab = $state<BookTab>(untrack(() => (BOOK_TABS.includes(args["tab"] as BookTab) ? (args["tab"] as BookTab) : "quests")));
  let kind = $state<string | null>(null);

  const categories = $derived(sortCategories(view.categories));
  const category = $derived<CategoryView | null>(categories.find((c) => c.kind === kind) ?? categories[0] ?? null);
  const active = $derived(view.quests.filter((q) => !q.hidden));
  const hidden = $derived(view.quests.filter((q) => q.hidden));
  const claimQuests = $derived(view.quests.some((q) => q.status === "claimable"));
  const claimPages = $derived(view.categories.some((c) => c.pages.some((p) => p.claimable)));
  const claimAch = $derived(view.achievements.some((a) => a.reached > a.claimed));
  const tabIcon: Record<BookTab, string> = { quests: "icon.book.quests", collection: "icon.book.sticker", achievements: "icon.book.achievements" };
  const tabAttention = $derived<Record<BookTab, boolean>>({ quests: claimQuests, collection: claimPages, achievements: claimAch });

  function send(cmd: UiCommand): void {
    m.deps.controller.dispatch(cmd);
  }
  const ringDash = (n: number, of: number) => `${(RING_C * ratio(n, of)).toFixed(1)} ${RING_C.toFixed(1)}`;
  const rewardTop = (list: readonly RewardView[]): RewardView | null => list[0] ?? null;
  const pageRatio = (p: PageView) => ratio(p.found, p.total);
  const gridCols = (n: number) => (n <= 12 ? 4 : 6);
</script>

<section class="book" aria-label={m.t("ui.book.title")} data-book>
  <nav class="tabs" aria-label={m.t("ui.book.tabs")}>
    {#each BOOK_TABS as t (t)}
      <IconButton icon={tabIcon[t]} size={TARGET} label={m.t(`ui.book.tab.${t}`)} pressed={tab === t} attention={tabAttention[t] && tab !== t} onpress={() => (tab = t)} />
    {/each}
  </nav>

  {#if tab === "quests"}
    <div class="pane" data-pane="quests">
      {#if view.daily}
        <div class="daily" role="group" aria-label={m.t("ui.book.daily")}>
          <Icon id="icon.book.today" size={40} />
          {#each view.daily as o (o.id)}
            <button type="button" class="offer" class:taken={o.taken} aria-label={m.t(o.taken ? "ui.book.daily.taken" : "ui.book.daily.take", { name: m.t(o.nameKey) })} aria-disabled={o.taken ? "true" : undefined} onclick={() => !o.taken && send(takeDailyCmd(o.id))}>
              <Pic ref={o.target.ref} action={o.target.action} size={52} />
              {#if rewardTop(o.rewards)}
                {@const r = rewardTop(o.rewards)!}
                <span class="badge"><Pic ref={r.ref} size={24} /></span>
              {/if}
              {#if o.taken}<span class="check"><Icon id="icon.book.done" size={24} /></span>{/if}
              <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(o.nameKey)}</span>
            </button>
          {/each}
        </div>
      {/if}

      {#if active.length === 0 && !view.daily}
        <div class="empty" role="status"><Icon id="icon.book.empty" size={72} /><span class="sr-only">{m.t("ui.book.quests.empty")}</span></div>
      {/if}

      <ul class="list">
        {#each active as q (q.id)}
          {@render questRow(q)}
        {/each}
      </ul>

      {#if hidden.length > 0}
        <p class="sect"><Icon id="icon.book.hide" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.book.hidden")}</span></p>
        <ul class="list dim">
          {#each hidden as q (q.id)}
            {@render questRow(q)}
          {/each}
        </ul>
      {/if}

      {#if view.doneCount > 0}
        <p class="done" aria-label={m.t("ui.book.done", { n: view.doneCount })}>
          <Icon id="icon.book.done" size={32} />
          <b dir="ltr">{m.number(view.doneCount)}</b>
        </p>
      {/if}
    </div>
  {:else if tab === "collection"}
    <div class="pane" data-pane="collection">
      <div class="cats" role="tablist" aria-label={m.t("ui.book.cats")}>
        {#each categories as c (c.kind)}
          <button type="button" class="cat" class:on={category?.kind === c.kind} role="tab" aria-selected={category?.kind === c.kind} aria-label={m.t("ui.book.cat.aria", { name: m.t(`ui.book.kind.${c.kind}`), found: c.found, total: c.total })} onclick={() => (kind = c.kind)}>
            <span class="disc">
              <svg class="ring" viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r={RING_R} class="track" />
                <circle cx="32" cy="32" r={RING_R} class="fill" stroke-dasharray={ringDash(c.found, c.total)} />
              </svg>
              <Pic ref={c.pages[0]?.slots[0]?.ref ?? null} action="place" size={36} />
            </span>
            <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.book.kind.${c.kind}`)}</span>
          </button>
        {/each}
      </div>

      {#if category}
        {#each category.pages as p (p.id)}
          <article class="page" class:complete={p.complete} aria-label={m.t("ui.book.page.aria", { name: m.t(p.nameKey), found: p.found, total: p.total })}>
            <header>
              <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(p.nameKey)}</span>
              <span class="prog" aria-hidden="true"><span class="bar" style:inline-size={`${Math.round(pageRatio(p) * 100)}%`}></span></span>
            </header>
            <ul class="grid" style:--cols={gridCols(p.slots.length)}>
              {#each p.slots as s (s.ref)}
                <li class="slot" class:found={s.found}><Pic ref={s.ref} action="place" size={52} silhouette={!s.found} /></li>
              {/each}
            </ul>
            <footer class="strip">
              {#each p.rewards as r, i (i)}
                <span class="rw" class:dim={p.claimed}><Pic ref={r.ref} size={32} />{#if r.n > 0}<b dir="ltr">{m.number(r.n)}</b>{/if}</span>
              {/each}
              {#if p.claimed}
                <Icon id="icon.book.stamp" size={40} />
              {:else}
                <IconButton icon="icon.book.gift" size={TARGET} label={m.t("ui.book.claim")} sleep={!p.claimable} attention={p.claimable} onpress={() => p.claimable && send(claimPageCmd(p.id))} />
              {/if}
            </footer>
          </article>
        {/each}
      {:else}
        <div class="empty" role="status"><Icon id="icon.book.empty" size={72} /></div>
      {/if}

      <article class="page" aria-label={m.t("ui.book.portfolio.aria", { n: view.portfolio.finished })}>
        <header>
          <Icon id="icon.book.portfolio" size={36} />
          <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.book.portfolio")}</span>
          <b dir="ltr">{m.number(view.portfolio.finished)}</b>
        </header>
        <ul class="stamps">
          {#each view.portfolio.marks as mark (mark)}
            <li class:on={view.portfolio.stamps.includes(mark)} aria-label={m.t(view.portfolio.stamps.includes(mark) ? "ui.book.stamp.on" : "ui.book.stamp.off", { n: mark })}>
              <Icon id="icon.book.stamp" size={36} mode={view.portfolio.stamps.includes(mark) ? "idle" : "missing"} />
              <b dir="ltr">{m.number(mark)}</b>
            </li>
          {/each}
        </ul>
      </article>
    </div>
  {:else}
    <div class="pane" data-pane="achievements">
      {#if view.achievements.length === 0}
        <div class="empty" role="status"><Icon id="icon.book.empty" size={72} /></div>
      {/if}
      <ul class="list">
        {#each view.achievements as a (a.id)}
          {@const ready = a.reached > a.claimed}
          <li class="ach" class:ready aria-label={m.t("ui.book.ach.aria", { name: m.t(a.nameKey), count: a.count, claimed: a.claimed })}>
            <Pic action={a.type} size={52} />
            <div class="mid">
              <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(a.nameKey)}</span>
              <ol class="tiers">
                {#each a.tiers as t, i (i)}
                  <li class:got={i < a.claimed} class:now={i === a.claimed && ready} aria-hidden="true">
                    <Pic ref="cur.premium.inci_01" size={24} silhouette={i >= a.reached} />
                    <b dir="ltr">{m.number(t.inci)}</b>
                  </li>
                {/each}
              </ol>
              <span class="count" aria-hidden="true"><span class="bar" style:inline-size={`${Math.round(ratio(a.count, a.next ?? a.tiers[a.tiers.length - 1]?.at ?? 1) * 100)}%`}></span></span>
            </div>
            {#if ready}
              <IconButton icon="icon.book.gift" size={TARGET} label={m.t("ui.book.claim")} attention onpress={() => send(claimAchievementCmd(a.id))} />
            {/if}
          </li>
        {/each}
      </ul>
    </div>
  {/if}
</section>

{#snippet questRow(q: QuestCardView)}
  {@const claim = q.status === "claimable"}
  {@const top = rewardTop(q.rewards)}
  <li class="quest" class:claim class:pinned={q.pinned} data-quest={q.id} aria-label={m.t(claim ? "ui.book.quest.aria_claim" : "ui.book.quest.aria", { name: m.t(q.nameKey), n: q.n, of: q.of })}>
    <span class="bubble">
      <svg class="ring" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={RING_R} class="track" />
        <circle cx="32" cy="32" r={RING_R} class="fill {q.kind}" stroke-dasharray={ringDash(q.n, q.of)} />
      </svg>
      {#if claim}<Icon id="icon.book.gift" size={40} mode="attention" />{:else}<Pic ref={q.target.ref} action={q.target.action} size={40} />{/if}
      {#if top}<span class="badge"><Pic ref={top.ref} size={22} /></span>{/if}
    </span>
    <div class="mid">
      <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(q.nameKey)}</span>
      <ul class="rows">
        {#each q.rows as r, i (i)}
          <li class:okrow={r.n >= r.of}>
            <Pic ref={r.ref} action={r.action} size={28} />
            {#if dots(r.of) !== null}
              <span class="dots" aria-hidden="true">{#each Array(r.of) as _, k (k)}<span class="dot" class:on={k < r.n}></span>{/each}</span>
            {:else}
              <span class="num" dir="ltr">{m.number(r.n)}/{m.number(r.of)}</span>
            {/if}
          </li>
        {/each}
      </ul>
      {#if q.steps > 1}
        <span class="steps" aria-hidden="true">{#each Array(q.steps) as _, k (k)}<span class="dot" class:on={k < q.step || (claim && k === q.step)}></span>{/each}</span>
      {/if}
    </div>
    <div class="acts">
      {#if claim}
        <IconButton icon="icon.book.gift" size={TARGET} variant="confirm" label={m.t("ui.book.claim")} attention onpress={() => send(claimQuestCmd(q.id))} />
      {:else}
        <IconButton icon="icon.book.pin" size={56} label={m.t(q.pinned ? "ui.book.unpin" : "ui.book.pin")} pressed={q.pinned} onpress={() => send(pinQuestCmd(q.pinned ? null : q.id))} />
      {/if}
      {#if q.canHide && !claim}
        <IconButton icon={q.hidden ? "icon.book.show" : "icon.book.hide"} size={56} label={m.t(q.hidden ? "ui.book.show" : "ui.book.hide")} onpress={() => send(hideQuestCmd(q.id, !q.hidden))} />
      {/if}
    </div>
  </li>
{/snippet}

<style>
  .book {
    display: grid;
    gap: 12px;
  }
  .tabs {
    display: flex;
    justify-content: center;
    gap: 12px;
  }
  .pane {
    display: grid;
    gap: 12px;
    align-content: start;
  }
  .list,
  .rows,
  .grid,
  .stamps,
  .tiers {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .list {
    display: grid;
    gap: 10px;
  }
  .list.dim {
    opacity: 0.7;
  }
  .daily {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 8px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .offer {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 2px;
    min-inline-size: 72px;
    min-block-size: 72px;
    padding: 8px 6px;
    border: 0;
    border-radius: 16px;
    background: var(--cream);
    color: inherit;
    font: inherit;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .offer.taken {
    opacity: 0.55;
  }
  .offer:focus-visible,
  .cat:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
    border-radius: 16px;
  }
  .badge {
    position: absolute;
    inset-block-end: 0;
    inset-inline-end: 0;
    display: grid;
    place-items: center;
    inline-size: 26px;
    block-size: 26px;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .check {
    position: absolute;
    inset-block-start: 2px;
    inset-inline-start: 2px;
  }
  .quest,
  .ach {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .quest.claim,
  .ach.ready {
    box-shadow: 0 0 0 3px var(--warn), var(--shadow);
  }
  .quest.pinned {
    box-shadow: 0 0 0 3px var(--accent-soft), var(--shadow);
  }
  .bubble {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: 64px;
    block-size: 64px;
    flex: none;
  }
  .ring {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    transform: rotate(-90deg);
  }
  :global([dir="rtl"]) .ring {
    transform: scaleX(-1) rotate(-90deg);
  }
  .track {
    fill: none;
    stroke: var(--line);
    stroke-width: 5;
  }
  .fill {
    fill: none;
    stroke: var(--ink-soft);
    stroke-width: 5;
    stroke-linecap: round;
    transition: stroke-dasharray 300ms ease-out;
  }
  .fill.tutorial {
    stroke: var(--accent);
  }
  .fill.story {
    stroke: var(--warn);
  }
  .fill.season {
    stroke: var(--float);
  }
  .mid {
    display: grid;
    gap: 4px;
    flex: 1;
    min-inline-size: 0;
  }
  .rows {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
  }
  .rows li {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .rows li.okrow {
    opacity: 0.6;
  }
  .num {
    font: 800 calc(14px * var(--ts)) / 1.25 var(--font-numeric);
  }
  .dots,
  .steps {
    display: inline-flex;
    gap: 3px;
  }
  .dot {
    inline-size: 9px;
    block-size: 9px;
    border-radius: 50%;
    background: var(--line);
    box-shadow: inset 0 0 0 1.5px var(--ink-soft);
  }
  .dot.on {
    background: var(--valid);
    box-shadow: none;
  }
  .acts {
    display: grid;
    gap: 6px;
    justify-items: center;
  }
  .sect,
  .done {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  .done b {
    font: 800 calc(16px * var(--ts)) / 1 var(--font-numeric);
  }
  .empty {
    display: grid;
    place-items: center;
    padding: 16px;
    opacity: 0.8;
  }
  .cats {
    display: flex;
    flex-wrap: wrap;
    /* The label sits in the flow below the circle: rows never collide, however many lines it takes. */
    gap: 8px;
    justify-content: center;
  }
  .cat {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 2px;
    min-inline-size: 64px;
    max-inline-size: 72px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .disc {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: 64px;
    block-size: 64px;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .cat .mi-label {
    max-inline-size: 72px;
  }
  .cat.on .disc {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .cat .fill {
    stroke: var(--valid);
  }
  .page {
    display: grid;
    gap: 8px;
    padding: 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .page.complete {
    box-shadow: 0 0 0 3px var(--warn), var(--shadow);
  }
  .page header {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .prog,
  .count {
    display: block;
    flex: 1;
    block-size: 8px;
    border-radius: 4px;
    background: var(--line);
    overflow: hidden;
  }
  .bar {
    display: block;
    block-size: 100%;
    border-radius: 4px;
    background: var(--valid);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: 6px;
  }
  .slot {
    display: grid;
    place-items: center;
    min-block-size: 60px;
    border-radius: 14px;
    background: var(--cream);
  }
  .slot.found {
    background: var(--paper);
    box-shadow: inset 0 0 0 2px var(--accent-soft);
  }
  .strip {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
  }
  .rw {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }
  .rw.dim {
    opacity: 0.5;
  }
  .rw b,
  .tiers b,
  .stamps b,
  .page header b {
    font: 800 calc(14px * var(--ts)) / 1.25 var(--font-numeric);
  }
  .stamps {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-around;
    gap: 8px;
  }
  .stamps li {
    display: grid;
    justify-items: center;
    gap: 2px;
  }
  .tiers {
    display: flex;
    gap: 14px;
  }
  .tiers li {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    opacity: 0.6;
  }
  .tiers li.got,
  .tiers li.now {
    opacity: 1;
  }
</style>
