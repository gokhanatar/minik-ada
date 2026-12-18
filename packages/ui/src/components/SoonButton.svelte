<script lang="ts">
  import { useModel } from "../context";
  import { soonFeature, type SoonId } from "../soon";
  import { place } from "./balloon-place";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";

  /**
   * "Yakında" ("Coming soon") placeholder button (features that need a server, docs/64). It looks faded and
   * carries a sprout badge in its corner (an icon for children who cannot read); pressing it opens an icon +
   * "Yakında" bubble. No network, account or data. If the setting is off (`VITE_SOON_FEATURES=0`) it is not
   * drawn at all. `row`: a parent area row; default: an icon button.
   */
  interface Props {
    id: SoonId;
    size?: number;
    row?: boolean;
  }
  let { id, size = 64, row = false }: Props = $props();
  const m = useModel();
  const f = $derived(soonFeature(id));
  const label = $derived(m.t(f.labelKey));
  let shown = $state(false);
  let box: HTMLElement | undefined = $state();

  const press = () => (shown = !shown);

  // Closes when tapping anywhere outside the bubble (no timer).
  function away(e: PointerEvent) {
    if (shown && box && !box.contains(e.target as Node)) shown = false;
  }
</script>

<svelte:window onpointerdown={away} onresize={() => (shown = false)} />

{#if m.soonOn}
  <span class="soon" class:row bind:this={box} data-soon={id}>
    {#if row}
      <button type="button" class="wide" aria-label="{label}, {m.t('ui.soon.badge')}" aria-describedby={shown ? `soon-b-${id}` : undefined} onclick={press}>
        <Icon id={f.icon} size={32} mode="sleep" />
        <span class="txt">{label}</span>
        <span class="badge" aria-hidden="true"><Icon id="icon.world.soon" size={26} /></span>
      </button>
    {:else}
      <IconButton icon={f.icon} {size} {label} aria="{label}, {m.t('ui.soon.badge')}" onpress={press} />
      <span class="badge corner" aria-hidden="true"><Icon id="icon.world.soon" size={Math.round(size * 0.4)} /></span>
    {/if}
    {#if shown}
      <span class="balloon" id="soon-b-{id}" role="status" data-soon-balloon use:place={box}>
        <Icon id="icon.world.soon" size={32} />
        <b>{m.t("ui.soon.badge")}</b>
      </span>
    {/if}
  </span>
{/if}

<style>
  .soon {
    position: relative;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
  }
  .soon.row {
    display: flex;
    align-items: stretch;
  }
  .soon :global(.mi-btn) {
    opacity: 0.55;
  }
  .badge {
    display: inline-flex;
    pointer-events: none;
  }
  .corner {
    position: absolute;
    inset-block-start: -4px;
    inset-inline-end: -4px;
    background: var(--paper);
    border-radius: 50%;
    box-shadow: 0 0 0 2px var(--line);
  }
  .wide {
    display: flex;
    align-items: center;
    gap: 8px;
    inline-size: 100%;
    min-block-size: 48px;
    padding: 0 14px;
    font: inherit;
    font-weight: 700;
    color: inherit;
    text-align: start;
    cursor: pointer;
    touch-action: manipulation;
    border: 2px dashed var(--line);
    border-radius: 16px;
    background: var(--paper);
  }
  .wide .txt {
    flex: 1 1 auto;
    opacity: 0.6;
  }
  .wide :global(.mi-icon) {
    opacity: 0.55;
  }
  /* Moved to the shell root (action); position and size limits are computed in the action. */
  .balloon {
    position: fixed;
    z-index: 60;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border: 2px solid var(--line);
    border-radius: 18px;
    background: var(--paper);
    color: var(--ink);
    font-weight: 700;
    box-shadow: 0 2px 8px rgb(0 0 0 / 18%);
    pointer-events: none;
  }
  :global(.minik-ui.hc) .wide,
  :global(.minik-ui.hc) .balloon {
    border-color: var(--ink);
  }
</style>
