<script lang="ts">
  import { useModel } from "../context";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";

  /**
   * Undo / redo (plan §4.10): tap = 1 step; press-and-hold = a bubble showing what will be undone
   * (the core's `labelKey`). In RTL the icons and their positions are mirrored (docs/45 §3.9).
   * Redo appears at every tier only while there is an undone step (docs/14 §3.3; HUD area budget 15%).
   */
  const m = useModel();
  let bubble = $state<"undo" | "redo" | null>(null);

  const h = $derived(m.history);
  // Tile (label inside the box): the box is 56 x 56 for the HUD area budget (Easy Build included; target >= 48 dp).
  const size = 56;
  // The terrain tool mode's bar has its own undo/redo buttons: the pair at the top is hidden (so the two layers do not overlap).
  const terrainMode = $derived(m.panels.some((p) => p.id === "terrain"));
  const showRedo = $derived(h.redoCount > 0);

  function label(key: string | null): string {
    if (key && m.has(key)) return m.t(key);
    return m.t("ui.undo.generic");
  }
</script>

{#if h.visible && !terrainMode}
  <div class="history">
    <div class="slot">
      <IconButton
        icon="undo"
        tut="hud.undo"
        {size}
        tile
        label={m.t("ui.icon.act.undo")}
        aria={m.t("a11y.history.undo", { action: label(h.undoKey) })}
        sleep={h.undoCount === 0}
        onpress={() => h.undoCount > 0 && m.deps.controller.undo()}
        onhold={(on) => (bubble = on && h.undoCount > 0 ? "undo" : null)}
      />
      {#if bubble === "undo"}
        <div class="bubble" role="tooltip"><Icon id="undo" size={24} /><span>{label(h.undoKey)}</span></div>
      {/if}
    </div>
    {#if showRedo}
      <div class="slot">
        <IconButton
          icon="redo"
          {size}
          tile
          label={m.t("ui.icon.act.redo")}
          aria={m.t("a11y.history.redo", { action: label(h.redoKey) })}
          sleep={h.redoCount === 0}
          onpress={() => h.redoCount > 0 && m.deps.controller.redo()}
          onhold={(on) => (bubble = on && h.redoCount > 0 ? "redo" : null)}
        />
        {#if bubble === "redo"}
          <div class="bubble" role="tooltip"><Icon id="redo" size={24} /><span>{label(h.redoKey)}</span></div>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .history {
    display: flex;
    gap: 8px;
    pointer-events: auto;
    inline-size: max-content;
  }
  .slot {
    position: relative;
  }
  .bubble {
    position: absolute;
    inset-block-start: calc(100% + 6px);
    inset-inline-start: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px 6px 8px;
    border-radius: 16px;
    background: var(--paper);
    box-shadow: var(--shadow);
    font: 700 calc(14px * var(--ts) * var(--font-scale)) / var(--lh-label) var(--font-body);
    white-space: nowrap;
    max-inline-size: 70vw;
  }
  .bubble span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
