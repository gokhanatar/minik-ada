<script lang="ts">
  import { pictShapes } from "./pict";

  // Emblem pictogram (docs/14 §3.14); not decoration but a text-free name. The caller provides the screen reader label.
  interface Props {
    kind: string;
    size?: number;
  }
  let { kind, size = 48 }: Props = $props();
  const shapes = $derived(pictShapes(kind));
</script>

<svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">
  {#each shapes as s, i (i)}
    {#if s.k === "c"}
      <circle cx={s.x} cy={s.y} r={s.r} fill={s.f} />
    {:else if s.k === "e"}
      <ellipse cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} fill={s.f} />
    {:else if s.k === "r"}
      <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} fill={s.f} />
    {:else if s.k === "l"}
      <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={s.s} stroke-width={s.w} stroke-linecap="round" />
    {:else}
      <path d={s.d} fill={s.f ?? "none"} stroke={s.s ?? "none"} stroke-width={s.w ?? 0} stroke-linecap="round" stroke-linejoin="round" />
    {/if}
  {/each}
</svg>
