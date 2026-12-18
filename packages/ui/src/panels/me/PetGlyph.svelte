<script lang="ts">
  // Pet portrait: round geometry whose ears/beak change by species, in the pet's own colors.
  // A pet not yet befriended is drawn as a silhouette (faded outline).
  interface Props {
    species: string;
    colors: readonly string[];
    size?: number;
    silhouette?: boolean;
  }
  let { species, colors, size = 64, silhouette = false }: Props = $props();
  const c0 = $derived(silhouette ? "none" : (colors[0] ?? "#c9a27e"));
  const c1 = $derived(silhouette ? "none" : (colors[1] ?? c0));
  const c2 = $derived(silhouette ? "none" : (colors[2] ?? c1));
  const stroke = $derived(silhouette ? "var(--ink-soft)" : "none");
</script>

<svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false" class:sil={silhouette}>
  {#if species === "bird"}
    <ellipse cx="32" cy="38" rx="17" ry="14" fill={c0} stroke={stroke} stroke-width="2" />
    <circle cx="32" cy="22" r="11" fill={c0} stroke={stroke} stroke-width="2" />
    <path d="M42 22 L52 25 L42 28 Z" fill={c2} stroke={stroke} stroke-width="2" />
    <ellipse cx="25" cy="39" rx="9" ry="6" fill={c1} stroke={stroke} stroke-width="2" transform="rotate(-20 25 39)" />
    {#if !silhouette}<circle cx="35" cy="20" r="2.5" fill="#3b2f2a" />{/if}
  {:else}
    <ellipse cx="32" cy="44" rx="18" ry="13" fill={c0} stroke={stroke} stroke-width="2" />
    {#if species === "dog"}
      <ellipse cx="17" cy="24" rx="6" ry="11" fill={c1} stroke={stroke} stroke-width="2" transform="rotate(20 17 24)" />
      <ellipse cx="47" cy="24" rx="6" ry="11" fill={c1} stroke={stroke} stroke-width="2" transform="rotate(-20 47 24)" />
    {:else}
      <path d="M16 22 L19 6 L29 16 Z" fill={c1} stroke={stroke} stroke-width="2" />
      <path d="M48 22 L45 6 L35 16 Z" fill={c1} stroke={stroke} stroke-width="2" />
    {/if}
    <circle cx="32" cy="26" r="15" fill={c0} stroke={stroke} stroke-width="2" />
    {#if !silhouette}
      <circle cx="26" cy="25" r="2.5" fill="#3b2f2a" />
      <circle cx="38" cy="25" r="2.5" fill="#3b2f2a" />
      <ellipse cx="32" cy="31" rx="3" ry="2" fill={c2} />
    {/if}
  {/if}
</svg>

<style>
  .sil {
    opacity: 0.55;
  }
</style>
