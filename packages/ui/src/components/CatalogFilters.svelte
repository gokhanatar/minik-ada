<script lang="ts">
  import { useModel } from "../context";
  import { PALETTE_TONES, TONES } from "../icons/shapes";
  import type { ItemSize } from "../types";
  import IconButton from "./IconButton.svelte";

  /** Filtre şeridi (plan §5.4): renk daireleri + boyut silüetleri + yeni / favori / sahip olunan; yazı yok. */
  const m = useModel();
  const SIZES: ItemSize[] = ["small", "medium", "large"];
  const f = $derived(m.filters);
</script>

<div class="bar" role="group" aria-label={m.t("a11y.build.filters")}>
  <div class="colors">
    {#each PALETTE_TONES as tone, i (tone)}
      <button
        type="button"
        class="dot"
        class:on={f.color === i}
        style:--c={TONES[tone][1]}
        aria-pressed={f.color === i}
        aria-label={m.t(`ui.tone.${tone}`)}
        onclick={() => m.setFilters({ color: f.color === i ? null : i })}
      ></button>
    {/each}
  </div>
  <div class="sizes">
    {#each SIZES as s (s)}
      <IconButton icon={`filter.size_${s}`} size={44} aria={m.t(`a11y.build.size_${s}`)} pressed={f.size === s} onpress={() => m.setFilters({ size: f.size === s ? null : s })} />
    {/each}
  </div>
  <div class="flags">
    <IconButton icon="filter.new" size={44} aria={m.t("a11y.build.filter_new")} pressed={f.onlyNew} onpress={() => m.setFilters({ onlyNew: !f.onlyNew })} />
    <IconButton icon="favorite" size={44} aria={m.t("a11y.build.filter_fav")} pressed={f.onlyFav} onpress={() => m.setFilters({ onlyFav: !f.onlyFav })} />
    <IconButton icon="filter.owned" size={44} aria={m.t("a11y.build.filter_owned")} pressed={f.onlyOwned} onpress={() => m.setFilters({ onlyOwned: !f.onlyOwned })} />
  </div>
</div>

<style>
  .bar {
    display: flex;
    align-items: center;
    gap: 12px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    padding: 2px 12px 6px;
  }
  .colors,
  .sizes,
  .flags {
    flex: none;
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .dot {
    flex: none;
    inline-size: 44px;
    block-size: 44px;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    display: grid;
    place-items: center;
    touch-action: manipulation;
  }
  .dot::before {
    content: "";
    inline-size: 28px;
    block-size: 28px;
    border-radius: 50%;
    background: var(--c);
    box-shadow: inset 0 -3px 0 rgba(74, 63, 58, 0.14);
  }
  .dot.on::before {
    box-shadow: 0 0 0 3px var(--accent);
  }
  .dot:focus-visible {
    outline: 3px solid var(--accent);
    border-radius: 50%;
  }
</style>
