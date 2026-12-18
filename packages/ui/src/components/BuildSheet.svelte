<script lang="ts">
  import { useModel } from "../context";
  import { costView, familyHasNew, filterFamilies, filterItems, filtersActive, groupVariants } from "../selectors";
  import type { FamilyView } from "../selectors";
  import type { CatalogCategory, CatalogItem } from "../types";
  import CatalogFilters from "./CatalogFilters.svelte";
  import CatalogTile from "./CatalogTile.svelte";
  import CreationTile from "./CreationTile.svelte";
  import IconButton from "./IconButton.svelte";

  /**
   * Build bottom sheet (plan §5.3, docs/35 §3.15): half / full / closed; tapping the handle cycles through
   * them in order (dragging works too, docs/44 §3.5). The background is not dimmed.
   */
  const m = useModel();
  const cat = m.deps.catalog;

  let dragH = $state<number | null>(null);
  let startY = 0;
  let startH = 0;
  let moved = false;
  let sheetEl: HTMLElement | undefined = $state();

  /** Creations and Blueprints live in the save, not the catalog: the shelf appears once the player has made something. */
  const CREATIONS: CatalogCategory = { id: "creations", icon: "cat.creations", labelKey: "ui.icon.cat.creations" };
  const PLANS: CatalogCategory = { id: "plans", icon: "cat.plans", labelKey: "ui.icon.cat.plans" };

  const categories = $derived([
    ...cat.categories.filter((c) => cat.items.some((i) => i.category === c.id)),
    ...(m.creations.length ? [CREATIONS] : []),
    ...(m.plans.length ? [PLANS] : []),
  ]);
  const shelf = $derived(m.category === "creations" || m.category === "plans" ? m.category : null);
  const active = $derived(filtersActive(m.filters));
  // Variants (`variantOf`) do not appear in the main grid but in a strip that opens when the family's tile is tapped.
  const families = $derived(affordableFamiliesFirst(sortFamilies(filterFamilies(groupVariants(cat.items.filter((i) => i.category === m.category)), m.filters, m.flags))));
  let openHead = $state<string | null>(null);
  const strip = $derived(families.find((f) => f.head.ref === openHead) ?? null);
  $effect(() => {
    void m.category;
    openHead = null;
  });
  // When the strip closes (another family, close button, category, page), the "new" dot of opened and seen variants goes out.
  $effect(() => {
    const opts = strip?.options ?? [];
    return () => {
      const seen = opts.filter((o) => m.flags.statuses[o.ref]?.isNew === true).map((o) => o.ref);
      if (seen.length) m.markSeen(seen);
    };
  });
  const favorites = $derived(filterItems(m.shelves.favorites.map((r) => m.itemsByRef.get(r)).filter((x): x is CatalogItem => x !== undefined), m.filters, m.flags));
  const recent = $derived(filterItems(m.shelves.recent.map((r) => m.itemsByRef.get(r)).filter((x): x is CatalogItem => x !== undefined), m.filters, m.flags));
  const showShelves = $derived(shelf === null && !active);

  function sortFamilies(list: FamilyView[]): FamilyView[] {
    void m.localeRev;
    return m.deps.i18n.sort(list, (f) => m.deps.i18n.t(f.head.nameKey));
  }

  /** Affordable ones first (stable order): the first tile a new player taps should be buildable. */
  function affordableFirst(list: CatalogItem[]): CatalogItem[] {
    const ok = (i: CatalogItem) => (m.flags.statuses[i.ref]?.phase === "locked" ? 2 : costView(i, m.balances, cat).affordable ? 0 : 1);
    return list.map((i, ix) => ({ i, ix, k: ok(i) })).sort((a, b) => a.k - b.k || a.ix - b.ix).map((x) => x.i);
  }

  function affordableFamiliesFirst(list: FamilyView[]): FamilyView[] {
    const heads = affordableFirst(list.map((f) => f.head));
    const byRef = new Map(list.map((f) => [f.head.ref, f]));
    return heads.map((h) => byRef.get(h.ref)!);
  }

  function cycle() {
    m.sheet = m.sheet === "half" ? "full" : m.sheet === "full" ? "closed" : "half";
  }

  function down(e: PointerEvent) {
    if (!sheetEl) return;
    startY = e.clientY;
    startH = sheetEl.getBoundingClientRect().height;
    moved = false;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent) {
    if (!(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return;
    const dy = startY - e.clientY;
    if (Math.abs(dy) > 8) moved = true;
    if (moved) dragH = Math.max(80, startH + dy);
  }

  function up(e: PointerEvent) {
    const el = e.currentTarget as HTMLElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (!moved) return;
    const vh = window.innerHeight;
    const h = dragH ?? startH;
    m.sheet = h < vh * 0.3 ? "closed" : h < vh * 0.62 ? "half" : "full";
    dragH = null;
  }

  function handleClick() {
    if (moved) {
      moved = false;
      return;
    }
    cycle();
  }
</script>

{#if m.sheet !== "closed"}
  <section
    bind:this={sheetEl}
    class="sheet {m.sheet}"
    class:dragging={dragH !== null}
    style:block-size={dragH !== null ? `${dragH}px` : undefined}
    aria-label={m.t("a11y.build.sheet")}
  >
    <div class="top">
      <button type="button" class="handle" aria-label={m.t("a11y.build.handle")} onclick={handleClick} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
        <span class="grip"></span>
      </button>
      <div class="close">
        <IconButton icon="close" size={48} aria={m.t("ui.icon.nav.close")} onpress={() => (m.sheet = "closed")} />
      </div>
    </div>
    <div class="head">
      <div class="cats" role="group" aria-label={m.t("a11y.build.categories")}>
        {#each categories as c (c.id)}
          <div class="cat" class:on={m.category === c.id}>
            <IconButton icon={c.icon} size={56} label={m.t(c.labelKey)} pressed={m.category === c.id} onpress={() => (m.category = c.id)} />
          </div>
        {/each}
      </div>
    </div>
    <!-- Filters only on the full sheet (or while the filter is open): the half sheet must not cover the play area. -->
    {#if shelf === null && (m.sheet === "full" || active)}<CatalogFilters />{/if}
    <div class="body">
      {#if shelf === "creations"}
        <div class="grid" style:--tile={m.easy ? "96px" : "72px"}>
          {#each m.creations as c (c.ref)}<CreationTile kind="creation" id={c.ref} name={c.name} emblem={c.emblem} />{/each}
        </div>
      {:else if shelf === "plans"}
        <div class="grid" style:--tile={m.easy ? "96px" : "72px"}>
          {#each m.plans as p (p.id)}<CreationTile kind="plan" id={String(p.id)} name={p.name} emblem={p.emblem} thumbRef={p.thumbRef} disabled={p.draft} />{/each}
        </div>
      {:else}
      {#if showShelves && favorites.length}
        <h3 class="shelf mi-label">{m.t("ui.build.shelf_favorites")}</h3>
        <div class="grid" style:--tile={m.easy ? "96px" : "72px"}>
          {#each favorites as item (item.ref)}<CatalogTile {item} />{/each}
        </div>
      {/if}
      {#if showShelves && recent.length}
        <h3 class="shelf mi-label">{m.t("ui.build.shelf_recent")}</h3>
        <div class="grid" style:--tile={m.easy ? "96px" : "72px"}>
          {#each recent as item (item.ref)}<CatalogTile {item} />{/each}
        </div>
      {/if}
      {#if strip}
        <div class="strip" role="group" aria-label={m.t("a11y.build.variant_strip", { name: m.t(strip.head.nameKey) })}>
          <div class="options" style:--tile={m.easy ? "96px" : "72px"}>
            {#each strip.options as option (option.ref)}<CatalogTile item={option} />{/each}
          </div>
          <IconButton icon="close" size={48} label={m.t("ui.icon.nav.close")} onpress={() => (openHead = null)} />
        </div>
      {/if}
      <div class="grid" style:--tile={m.easy ? "96px" : "72px"}>
        {#each families as fam (fam.head.ref)}
          <CatalogTile item={fam.head} options={fam.options.length} hasNew={familyHasNew(fam.options, m.flags)} open={openHead === fam.head.ref} onopen={() => (openHead = openHead === fam.head.ref ? null : fam.head.ref)} />
        {/each}
      </div>
      {/if}
    </div>
  </section>
{/if}

<style>
  .sheet {
    display: flex;
    flex-direction: column;
    pointer-events: auto;
    margin-inline: calc(-1 * var(--edge-inline, 12px));
    background: color-mix(in srgb, var(--paper) 96%, transparent);
    border-start-start-radius: 24px;
    border-start-end-radius: 24px;
    box-shadow: 0 -2px 8px rgba(74, 63, 58, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.6);
    overflow: hidden;
    transition: block-size 280ms cubic-bezier(0.2, 0.9, 0.3, 1.1);
    min-block-size: 0;
  }
  .sheet.half {
    block-size: min(40dvh, 360px);
  }
  .sheet.full {
    block-size: calc(100dvh - 150px - env(safe-area-inset-top));
  }
  .sheet.dragging {
    transition: none;
  }
  :global(.rm) .sheet {
    transition: none;
  }
  .top {
    flex: none;
    display: flex;
    align-items: center;
    padding-inline-end: 12px;
  }
  .handle {
    flex: 1;
    display: grid;
    place-items: center;
    block-size: 48px;
    min-block-size: 48px;
    min-inline-size: 0;
    border: 0;
    padding: 0;
    background: transparent;
    cursor: grab;
    touch-action: none;
  }
  .grip {
    inline-size: 36px;
    block-size: 4px;
    border-radius: 2px;
    background: var(--line);
  }
  .head {
    flex: none;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding-inline: 12px;
  }
  .cats {
    flex: 1;
    display: flex;
    gap: 8px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    padding-block-end: 4px;
  }
  .cat {
    flex: none;
    border-radius: 16px;
  }
  .cat.on :global(.mi-plate) {
    box-shadow: 0 0 0 3px var(--accent);
  }
  .close {
    flex: none;
  }
  .body {
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 4px 12px 16px;
  }
  .shelf {
    margin: 8px 4px 6px;
    text-align: start;
    color: var(--ink-soft);
  }
  .strip {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin-block: 4px 8px;
    padding: 8px;
    border-radius: 20px;
    background: var(--cream);
    box-shadow: var(--shadow);
  }
  .options {
    flex: 1;
    display: flex;
    gap: 8px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  .options > :global(.wrap) {
    flex: none;
    inline-size: calc(var(--tile) + 8px);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(calc(var(--tile) + 8px), 1fr));
    gap: 8px;
  }
</style>
