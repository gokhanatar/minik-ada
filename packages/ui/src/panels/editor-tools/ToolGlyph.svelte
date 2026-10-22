<script lang="ts">
  import { GLYPHS, piePath } from "./glyphs";

  // Araç piktogramı: sabit SVG dizeleri (glyphs.ts); `pie` verilirse açı dilimi çizilir.
  interface Props {
    kind: string;
    size?: number;
    pie?: number;
  }
  let { kind, size = 28, pie }: Props = $props();
  const inner = $derived(pie !== undefined ? `<path d="${piePath(pie)}" fill="currentColor" opacity="0.85"/><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/>` : (GLYPHS[kind] ?? GLYPHS["plus"]!));
</script>

<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">{@html inner}</svg>
