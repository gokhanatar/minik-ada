<script lang="ts">
  import { pips } from "./model";

  // Dots instead of numbers (K18): filled dots are what you have, faded outlines what is missing.
  interface Props {
    have: number;
    need: number;
    tint?: string;
    cap?: number;
  }
  let { have, need, tint = "var(--accent)", cap = 8 }: Props = $props();
  const p = $derived(pips(have, need, cap));
</script>

<span class="pips" aria-hidden="true" style:--tint={tint}>
  {#each Array(p.total) as _, i (i)}<span class="pip" class:on={i < p.filled}></span>{/each}
</span>

<style>
  .pips {
    display: inline-flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 3px;
    max-inline-size: 64px;
  }
  .pip {
    inline-size: 8px;
    block-size: 8px;
    border-radius: 50%;
    box-sizing: border-box;
    border: 1.5px dashed var(--ink-soft);
    opacity: 0.55;
  }
  .pip.on {
    border: 0;
    background: var(--tint);
    opacity: 1;
  }
</style>
