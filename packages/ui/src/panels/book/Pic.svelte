<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import { actionIcon, refIcon } from "./icons";

  // Pictured goal (docs/27 §3.4, docs/26 §3.1): first the catalog icon (currency/material), then the object
  // thumbnail, then the action/type icon. Silhouette = an undiscovered sticker. No text.
  interface Props {
    ref?: string | null;
    action?: string;
    size?: number;
    /** Undiscovered: dark silhouette. */
    silhouette?: boolean;
  }
  let { ref = null, action = "place", size = 48, silhouette = false }: Props = $props();
  const m = useModel();

  const cat = $derived.by(() => {
    if (!ref) return null;
    if (ref === "cp") return "level";
    const c = m.deps.catalog;
    return c.materials.find((x) => x.id === ref)?.icon ?? c.currencies.find((x) => x.id === ref)?.icon ?? null;
  });
  const thumb = $derived(ref && !cat ? m.thumbnail(ref, Math.round(size * 2)) : null);
  const fallback = $derived(ref && !cat ? refIcon(ref) : actionIcon(action));
</script>

<span class="pic" class:sil={silhouette} style:--pic={`${size}px`} aria-hidden="true">
  {#if cat}
    <Icon id={cat} size={Math.round(size * 0.82)} />
  {:else if thumb}
    <img src={thumb} alt="" draggable="false" />
  {:else}
    <Icon id={fallback} size={Math.round(size * 0.78)} />
  {/if}
</span>

<style>
  .pic {
    display: inline-grid;
    place-items: center;
    inline-size: var(--pic);
    block-size: var(--pic);
    flex: none;
  }
  img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: contain;
    pointer-events: none;
  }
  .sil {
    filter: brightness(0) opacity(0.22);
  }
</style>
