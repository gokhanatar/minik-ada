<script lang="ts">
  import { useModel } from "../context";
  import { costView, dotCount, isProgressLocked, lockPercent } from "../selectors";
  import type { CatalogItem } from "../types";
  import { place } from "./balloon-place";
  import Icon from "./Icon.svelte";

  interface Props {
    item: CatalogItem;
    /** How many variants the family has (root included); if more than 1, the tile represents the family and tapping opens the strip. */
    options?: number;
    /** Whether the family strip currently belongs to this tile. */
    open?: boolean;
    onopen?: () => void;
    /** On a family tile: one of the variants was just unlocked and not seen yet ("new" dot). */
    hasNew?: boolean;
  }
  let { item, options = 1, open = false, onopen, hasNew = false }: Props = $props();
  const family = $derived(options > 1 && onopen !== undefined);
  const m = useModel();

  /** Catalog tile 72 dp, 96 dp in Easy Build (docs/19 §3.9). */
  const tile = $derived(m.easy ? 96 : 72);
  const status = $derived(m.flags.statuses[item.ref] ?? null);
  const locked = $derived(status?.phase === "locked");
  const placed = $derived(status?.phase === "built");
  const stored = $derived(status?.phase === "stored");
  // A locked variant is not a dead button: pressing opens an "almost there" bubble (progress bar); placement is not attempted.
  const earn = $derived(isProgressLocked(status));
  const pct = $derived(lockPercent(status?.gate));
  const fresh = $derived(status?.isNew === true || hasNew);
  let shown = $state(false);
  let btn: HTMLElement | undefined = $state();
  const fav = $derived(m.flags.favorites.has(item.ref));
  // A stored building is placed again for free; a locked silhouette shows the requirement instead of the cost.
  const cost = $derived(costView(stored ? { ...item, cost: [] } : item, m.balances, m.deps.catalog));
  const thumb = $derived(m.thumbnail(item.ref, tile * 2));
  const name = $derived(m.t(item.nameKey));
  const aria = $derived(
    family
      ? m.t(hasNew ? "a11y.build.tile_family_new" : "a11y.build.tile_family", { name, n: options })
      : earn
        ? m.t("a11y.build.tile_earn", { name, pct })
        : locked
          ? m.t("a11y.build.tile_locked", { name })
          : placed
            ? m.t("a11y.build.tile_placed", { name })
            : m.t(cost.affordable ? "a11y.build.tile_ready" : "a11y.build.tile_missing", { name }),
  );
  const firstMiss = $derived(cost.lines.find((l) => !l.enough) ?? null);
  // Closes when tapping anywhere outside the bubble (no timer).
  function away(e: PointerEvent) {
    if (shown && btn && !btn.contains(e.target as Node)) shown = false;
  }
  function press() {
    if (earn) {
      shown = !shown;
      return;
    }
    if (locked || placed) return;
    if (family) onopen?.();
    else m.beginPlace(item.ref);
  }
</script>

<svelte:window onpointerdown={away} onresize={() => (shown = false)} />

<div class="wrap" style:--tile={`${tile}px`}>
<button type="button" class="tile" bind:this={btn} data-ref={item.ref} data-earn={earn ? "" : undefined} data-new={fresh ? "" : undefined} class:short={!cost.affordable && !locked} class:locked class:earn class:placed class:family aria-disabled={(locked && !earn) || placed} aria-label={aria} aria-expanded={family ? open : undefined} onclick={press}>
  <span class="thumb">
    {#if thumb}
      <img src={thumb} alt="" draggable="false" />
    {:else}
      <!-- Without a thumbnail, a round tile in the palette color (no text/emoji). -->
      <span class="blob" style:background={item.tint}></span>
    {/if}
    {#if family}
      <!-- Variant stack: two stacked tile outlines + a count; no text. -->
      <span class="stack" aria-hidden="true"><span class="n" dir="ltr">{m.number(options)}</span></span>
    {/if}
    {#if fresh}
      <!-- "New" dot: text-free; stays until seen (strip closed or placed). -->
      <span class="newdot" aria-hidden="true"></span>
    {/if}
    {#if locked}
      <span class="badge"><Icon id="st.locked" size={24} mode="sleep" /></span>
    {:else if placed}
      <span class="badge ok"><Icon id="confirm" size={24} /></span>
    {/if}
  </span>
  <span class="name mi-label" class:hidden={!m.settings.labels}>{name}</span>
  <span class="cost" aria-hidden="true">
    {#if locked && status?.gate?.kind === "as"}
      <!-- Lock requirement: Island Level icon + number (no reading needed: icon first, number secondary). -->
      <span class="line"><Icon id="level" size={20} /><span class="n" dir="ltr">{m.number(status.gate.n)}</span></span>
    {:else if locked}
      <Icon id="st.locked" size={20} mode="sleep" />
    {:else if !placed}
    {#each cost.lines as line (line.id)}
      <span class="line" class:missing={!line.enough}>
        <Icon id={line.icon} size={20} mode={line.enough ? "idle" : "missing"} />
        {#if dotCount(line.need) !== null}
          <span class="dots">{#each Array(line.need) as _, i (i)}<span class="dot" class:on={i < line.have}></span>{/each}</span>
        {:else}
          <span class="n" dir="ltr">{m.number(line.need)}</span>
        {/if}
      </span>
    {/each}
    {/if}
  </span>
</button>
{#if shown && earn}
  <span class="balloon" role="status" data-earn-balloon use:place={btn}>
    <Icon id="st.locked" size={28} />
    <span class="bar" aria-hidden="true"><span class="fill" style:inline-size="{pct}%"></span></span>
    <b>{m.t("ui.build.variant_earn")}</b>
  </span>
{/if}
{#if !locked && !placed && firstMiss}
  <button type="button" class="where" aria-label={m.t("ui.economy.where")} onclick={(e) => m.openHelp(firstMiss.id, e.currentTarget)}>
    <Icon id={firstMiss.icon} size={20} mode="missing" />
  </button>
{/if}
{#if item.editable && !locked && m.deps.controller.editDef}
  <button type="button" class="edit" aria-label={m.t("a11y.build.open_editor", { name })} onclick={() => m.editDef(item.ref)}>
    <Icon id="icon.nav.build" size={20} />
  </button>
{/if}
{#if !locked}
  <button type="button" class="fav" class:on={fav} aria-pressed={fav} aria-label={m.t(fav ? "a11y.build.fav_remove" : "a11y.build.fav_add", { name })} onclick={() => m.toggleFavorite(item.ref)}>
    <Icon id="favorite" size={20} mode={fav ? "idle" : "sleep"} />
  </button>
{/if}
</div>

<style>
  .wrap {
    position: relative;
    inline-size: 100%;
  }
  .fav {
    position: absolute;
    inset-block-start: 2px;
    inset-inline-end: 2px;
    display: grid;
    place-items: center;
    inline-size: 36px;
    block-size: 36px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    cursor: pointer;
    touch-action: manipulation;
  }
  .where,
  .edit {
    position: absolute;
    inset-block-start: 2px;
    inset-inline-start: 2px;
    display: grid;
    place-items: center;
    inline-size: 36px;
    block-size: 36px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: color-mix(in srgb, var(--paper) 80%, transparent);
    cursor: pointer;
    touch-action: manipulation;
  }
  .edit {
    inset-block-start: auto;
    inset-block-end: 2px;
  }
  .where:focus-visible,
  .edit:focus-visible,
  .fav:focus-visible {
    outline: 3px solid var(--accent);
  }
  .fav.on {
    background: color-mix(in srgb, var(--paper) 80%, transparent);
  }
  .tile.locked .thumb > :global(.blob),
  .tile.locked .thumb > :global(img) {
    filter: brightness(0.25) saturate(0);
    opacity: 0.45;
  }
  /* Variant still to earn: not a silhouette; its color shows but faded (a reachable goal). */
  .tile.earn .thumb > :global(.blob),
  .tile.earn .thumb > :global(img) {
    filter: saturate(0.4);
    opacity: 0.5;
  }
  .tile.earn {
    cursor: pointer;
  }
  .tile.locked:not(.earn),
  .tile.placed {
    cursor: default;
  }
  .newdot {
    position: absolute;
    inset-block-start: 2px;
    inset-inline-end: 2px;
    inline-size: 14px;
    block-size: 14px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 2px var(--paper);
    pointer-events: none;
  }
  /* Moved to the shell root (place action); position and size limits are computed there. */
  .balloon {
    position: fixed;
    z-index: 60;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border: 2px solid var(--line);
    border-radius: 18px;
    background: var(--paper);
    color: var(--ink);
    font-weight: 700;
    box-shadow: 0 2px 8px rgb(0 0 0 / 18%);
    pointer-events: none;
  }
  .bar {
    display: inline-block;
    inline-size: 56px;
    block-size: 10px;
    border-radius: 5px;
    background: var(--line);
    overflow: hidden;
  }
  .fill {
    display: block;
    block-size: 100%;
    background: var(--accent);
  }
  :global(.minik-ui.hc) .balloon {
    border-color: var(--ink);
  }
  .tile.placed {
    opacity: 0.7;
  }
  .tile.family[aria-expanded="true"] {
    box-shadow: 0 0 0 3px var(--accent);
  }
  .stack {
    position: absolute;
    inset-block-start: 4px;
    inset-inline-start: 4px;
    display: grid;
    place-items: center;
    min-inline-size: 22px;
    block-size: 22px;
    padding-inline: 5px;
    border-radius: 11px;
    background: color-mix(in srgb, var(--paper) 88%, transparent);
    box-shadow: 3px 3px 0 -1px var(--line), 0 0 0 1.5px var(--line);
  }
  .badge {
    position: absolute;
    inset-block-end: 4px;
    inset-inline-end: 4px;
  }
  .thumb {
    position: relative;
  }
  .tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    inline-size: 100%;
    min-inline-size: var(--tile);
    padding: 6px 4px 8px;
    border: 0;
    border-radius: 16px;
    background: var(--paper);
    box-shadow: var(--shadow);
    color: inherit;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
    transition: transform 120ms ease-out;
  }
  .tile:active {
    transform: scale(0.96);
  }
  .tile:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .thumb {
    inline-size: var(--tile);
    block-size: var(--tile);
    display: grid;
    place-items: center;
    border-radius: 16px;
    background: var(--cream);
    overflow: hidden;
  }
  .thumb img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: contain;
  }
  .blob {
    inline-size: 62%;
    block-size: 62%;
    border-radius: 50%;
    box-shadow: inset 0 -6px 0 rgba(74, 63, 58, 0.14), inset 0 3px 0 rgba(255, 255, 255, 0.45);
  }
  .name {
    max-inline-size: 100%;
  }
  .cost {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 2px 6px;
    min-block-size: 22px;
  }
  .line {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }
  .dots {
    display: inline-flex;
    flex-direction: column;
    gap: 2px;
  }
  .dot {
    inline-size: 5px;
    block-size: 5px;
    border-radius: 50%;
    border: 1.5px solid var(--ink-soft);
    box-sizing: border-box;
  }
  .dot.on {
    background: var(--valid);
    border-color: var(--valid);
  }
  .n {
    font: 700 calc(11px * var(--ts)) / 1.3 var(--font-numeric);
    color: var(--ink-soft);
  }
  .missing .n {
    opacity: 0.6;
  }
</style>
