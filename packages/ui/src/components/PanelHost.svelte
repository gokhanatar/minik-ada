<script lang="ts">
  import { useModel } from "../context";
  import { getPanel, panelLayer } from "../panels/registry";
  import IconButton from "./IconButton.svelte";

  // The panel layer draws the topmost `panel` of the stack with a frame; the overlay layer draws all open `overlay`s.
  const m = useModel();
  const top = $derived([...m.panels].reverse().find((p) => panelLayer(p.id) === "panel" && getPanel(p.id)) ?? null);
  const overlays = $derived(m.panels.filter((p) => panelLayer(p.id) === "overlay" && getPanel(p.id)));
  const close = (id: string) => m.deps.controller.close(id);
</script>

{#if top}
  {@const Panel = getPanel(top.id)!.component}
  <div class="panel-layer">
    <button type="button" class="scrim" aria-label={m.t("ui.icon.nav.close")} onclick={() => close(top.id)}></button>
    <div class="panel" role="dialog" aria-modal="true" data-panel={top.id}>
      <div class="panel-close">
        <IconButton icon="close" size={48} variant="cancel" label={m.t("ui.icon.nav.close")} onpress={() => close(top.id)} />
      </div>
      {#key top}
        <Panel id={top.id} args={top.args} close={() => close(top.id)} />
      {/key}
    </div>
  </div>
{/if}

<div class="overlay-layer">
  {#each overlays as o (o.id)}
    {@const Overlay = getPanel(o.id)!.component}
    <div class="overlay" data-panel={o.id}>
      <Overlay id={o.id} args={o.args} close={() => close(o.id)} />
    </div>
  {/each}
</div>

<style>
  .panel-layer,
  .overlay-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
  }
  .panel-layer {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: inherit;
  }
  .scrim {
    position: absolute;
    inset: 0;
    border: 0;
    padding: 0;
    background: rgba(74, 63, 58, 0.25);
    pointer-events: auto;
  }
  .panel {
    position: relative;
    box-sizing: border-box;
    inline-size: min(100%, 560px);
    max-block-size: 80%;
    overflow: auto;
    padding: 16px;
    border-radius: 24px;
    background: var(--cream);
    box-shadow: var(--shadow);
    pointer-events: auto;
  }
  .panel-close {
    display: flex;
    justify-content: flex-end;
  }
  .overlay {
    position: absolute;
    inset: 0;
  }
</style>
