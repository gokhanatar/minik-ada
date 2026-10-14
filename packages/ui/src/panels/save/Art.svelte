<script lang="ts">
  import { saveArt, type SaveArtId } from "./art";

  let { id, size = 72 }: { id: SaveArtId; size?: number } = $props();
</script>

<span class="save-art" style:--art={`${size}px`} aria-hidden="true">{@html saveArt(id)}</span>

<style>
  .save-art {
    display: inline-block;
    inline-size: var(--art);
    block-size: var(--art);
    flex: none;
  }
  .save-art :global(svg) {
    inline-size: 100%;
    block-size: 100%;
  }
</style>
