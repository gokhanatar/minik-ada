<script lang="ts">
  import type { WayKind } from "./model";

  // Yol türü piktogramları (prosedürel geometri; yazı/emoji yok). Bilinmeyen tür yıldız çizer.
  interface Props {
    kind: WayKind;
    size?: number;
    tint?: string;
  }
  let { kind, size = 32, tint = "currentColor" }: Props = $props();
</script>

<svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">
  {#if kind === "gather"}
    <rect x="21" y="26" width="6" height="16" rx="3" fill={tint} opacity="0.7" />
    <circle cx="24" cy="18" r="13" fill={tint} />
    <circle cx="18" cy="14" r="4" fill="var(--paper)" opacity="0.5" />
  {:else if kind === "craft"}
    <rect x="21" y="18" width="7" height="25" rx="3" fill={tint} opacity="0.7" transform="rotate(-30 24 30)" />
    <rect x="9" y="7" width="27" height="13" rx="4" fill={tint} transform="rotate(-30 24 14)" />
  {:else if kind === "npc"}
    <circle cx="24" cy="13" r="8" fill={tint} opacity="0.75" />
    <path d="M9 42 Q9 24 24 24 Q39 24 39 42 Z" fill={tint} />
  {:else if kind === "market"}
    <path d="M6 18 L10 8 H38 L42 18 Z" fill={tint} />
    <rect x="9" y="18" width="30" height="5" fill={tint} opacity="0.5" />
    <rect x="9" y="23" width="30" height="16" rx="3" fill={tint} opacity="0.75" />
    <circle cx="24" cy="31" r="5" fill="var(--honey, #f2b84b)" />
  {:else if kind === "quest"}
    <rect x="12" y="5" width="5" height="38" rx="2.5" fill={tint} opacity="0.7" />
    <path d="M17 8 H40 L33 17 L40 26 H17 Z" fill={tint} />
  {:else if kind === "daily"}
    <circle cx="24" cy="24" r="10" fill="var(--honey, #f2b84b)" />
    <path d="M24 4 V10 M24 38 V44 M4 24 H10 M38 24 H44 M10 10 L14 14 M34 34 L38 38 M38 10 L34 14 M10 38 L14 34" stroke={tint} stroke-width="4" stroke-linecap="round" />
  {:else if kind === "collection"}
    <rect x="6" y="6" width="16" height="16" rx="4" fill={tint} />
    <rect x="26" y="6" width="16" height="16" rx="4" fill={tint} opacity="0.55" />
    <rect x="6" y="26" width="16" height="16" rx="4" fill={tint} opacity="0.55" />
    <rect x="26" y="26" width="16" height="16" rx="4" fill="var(--honey, #f2b84b)" />
  {:else if kind === "explore"}
    <path d="M24 44 C12 30 10 24 10 18 A14 14 0 0 1 38 18 C38 24 36 30 24 44 Z" fill={tint} />
    <circle cx="24" cy="18" r="5" fill="var(--paper)" />
  {:else if kind === "event"}
    <path d="M24 4 L29 17 L43 17 L32 26 L36 40 L24 32 L12 40 L16 26 L5 17 L19 17 Z" fill="var(--honey, #f2b84b)" />
    <circle cx="24" cy="24" r="4" fill={tint} />
  {:else if kind === "activity"}
    <circle cx="30" cy="9" r="5" fill={tint} />
    <path d="M30 16 L20 26 L28 32 L22 44 M20 26 L9 24 M30 16 L40 22" fill="none" stroke={tint} stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  {:else if kind === "social"}
    <circle cx="16" cy="16" r="7" fill={tint} />
    <circle cx="32" cy="16" r="7" fill={tint} opacity="0.6" />
    <path d="M4 40 Q4 26 16 26 Q28 26 28 40 Z" fill={tint} />
    <path d="M24 40 Q24 28 34 28 Q44 28 44 40 Z" fill={tint} opacity="0.6" />
  {:else}
    <path d="M24 4 L29 18 L44 18 L32 27 L36 42 L24 33 L12 42 L16 27 L4 18 L19 18 Z" fill={tint} />
  {/if}
</svg>
