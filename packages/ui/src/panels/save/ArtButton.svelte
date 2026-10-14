<script lang="ts">
  import { useModel } from "../../context";
  import Art from "./Art.svelte";
  import type { SaveArtId } from "./art";

  // Resimli büyük düğme: motifler bir cümle kurar (ada -> ok -> dosya); etiket ikincildir.
  interface Props {
    art: readonly SaveArtId[];
    label: string;
    size?: number;
    variant?: "plain" | "confirm" | "danger";
    disabled?: boolean;
    testid?: string;
    onpress: () => void;
  }
  let { art, label, size = 56, variant = "plain", disabled = false, testid, onpress }: Props = $props();
  const m = useModel();
  let last = -1e9;
  // Art arda hızlı dokunuş koruması (docs/19 §3.7 kural 11).
  function click(e: MouseEvent) {
    if (disabled || e.timeStamp - last < 400) return;
    last = e.timeStamp;
    onpress();
  }
</script>

<button type="button" class="art-btn art-btn-{variant}" data-save={testid} aria-label={label} aria-disabled={disabled ? "true" : undefined} onclick={click}>
  <span class="art-row">
    {#each art as a, i (i)}
      <Art id={a} size={a === "arrow" ? Math.round(size * 0.6) : size} />
    {/each}
  </span>
  <span class="art-label" class:hidden={!m.settings.labels}>{label}</span>
</button>

<style>
  .art-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    inline-size: 100%;
    min-block-size: 72px;
    padding: 10px 8px;
    border: 3px solid var(--line);
    border-radius: 20px;
    background: var(--paper);
    color: var(--ink);
    font: 600 14px/1.2 system-ui, sans-serif;
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .art-btn:active {
    transform: scale(0.97);
  }
  .art-btn-confirm {
    border-color: var(--valid);
  }
  .art-btn-danger {
    border-color: var(--block);
  }
  .art-btn[aria-disabled="true"] {
    opacity: 0.5;
  }
  .art-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
  }
  .art-label.hidden {
    display: none;
  }
</style>
