<script lang="ts">
  import { useModel } from "../../context";
  import IconButton from "../../components/IconButton.svelte";
  import { healthArt } from "./art";
  import type { PanelProps } from "../registry";

  // Gentle pause when the WebGL context is lost: a sleeping island. When the context returns, the game closes
  // this panel; if it does not, "try again" reloads the page (the save is safe on disk).
  // Frameless layer: no arguments; only the type of the panel contract.
  const { id }: PanelProps = $props();
  const m = useModel();
</script>

<div class="veil" role="alert" aria-label={m.t("ui.health.paused")} data-health="paused" data-panel={id}>
  <div class="card">
    <span class="art" aria-hidden="true">{@html healthArt("sleep")}</span>
    <IconButton icon="act.redo" size={64} variant="confirm" label={m.t("ui.health.retry")} onpress={() => location.reload()} />
  </div>
</div>

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 30;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, #d3e6fb 82%, transparent);
    pointer-events: auto;
  }
  .card {
    display: grid;
    justify-items: center;
    gap: 16px;
    padding: 20px;
    border-radius: 24px;
    background: #fbf5ea;
    box-shadow: 0 2px 8px rgba(74, 63, 58, 0.12);
  }
  .art {
    display: inline-block;
    inline-size: 128px;
    block-size: 128px;
  }
  .art :global(svg) {
    inline-size: 100%;
    block-size: 100%;
  }
</style>
