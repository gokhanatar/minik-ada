<script lang="ts">
  import { useModel } from "../context";
  import { costView, dotCount } from "../selectors";
  import type { CatalogItem } from "../types";
  import Icon from "./Icon.svelte";

  interface Props {
    item: CatalogItem;
  }
  let { item }: Props = $props();
  const m = useModel();

  /** Katalog karosu 72 dp, Kolay Yapı'da 96 dp (docs/19 §3.9). */
  const tile = $derived(m.easy ? 96 : 72);
  const cost = $derived(costView(item, m.balances, m.deps.catalog));
  const thumb = $derived(m.thumbnail(item.ref, tile * 2));
  const name = $derived(m.t(item.nameKey));
  const aria = $derived(m.t(cost.affordable ? "a11y.build.tile_ready" : "a11y.build.tile_missing", { name }));
  function press() {
    m.beginPlace(item.ref);
  }
</script>

<button type="button" class="tile" class:short={!cost.affordable} style:--tile={`${tile}px`} aria-label={aria} onclick={press}>
  <span class="thumb">
    {#if thumb}
      <img src={thumb} alt="" draggable="false" />
    {:else}
      <!-- Küçük resim yoksa palet renginde yuvarlak karo (metin/emoji yok). -->
      <span class="blob" style:background={item.tint}></span>
    {/if}
  </span>
  <span class="name mi-label" class:hidden={!m.settings.labels}>{name}</span>
  <span class="cost" aria-hidden="true">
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
  </span>
</button>

<style>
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
    font: 700 calc(11px * var(--ts)) / 1 var(--font-numeric);
    color: var(--ink-soft);
  }
  .missing .n {
    opacity: 0.6;
  }
</style>
