<script lang="ts">
  // Small pictograms specific to the Me panel (procedural geometry; no text/emoji, K14).
  // Affinity IDs are the schema's fixed list (AffinityId); an unknown ID draws a plain circle.
  interface Props {
    kind: string;
    size?: number;
    tint?: string;
  }
  let { kind, size = 32, tint = "currentColor" }: Props = $props();
</script>

<svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">
  {#if kind === "curious"}
    <circle cx="20" cy="20" r="11" fill="none" stroke={tint} stroke-width="6" />
    <line x1="28" y1="28" x2="40" y2="40" stroke={tint} stroke-width="7" stroke-linecap="round" />
  {:else if kind === "creative"}
    <circle cx="16" cy="18" r="7" fill={tint} />
    <circle cx="32" cy="16" r="6" fill={tint} opacity="0.75" />
    <circle cx="26" cy="32" r="8" fill={tint} opacity="0.55" />
  {:else if kind === "sporty"}
    <circle cx="24" cy="24" r="16" fill={tint} />
    <path d="M10 18 Q24 28 38 18 M10 30 Q24 20 38 30" fill="none" stroke="white" stroke-width="3" opacity="0.8" />
  {:else if kind === "musical"}
    <ellipse cx="17" cy="35" rx="8" ry="6" fill={tint} />
    <rect x="22" y="8" width="5" height="28" rx="2" fill={tint} />
    <path d="M27 8 Q38 12 36 22" fill="none" stroke={tint} stroke-width="5" stroke-linecap="round" />
  {:else if kind === "explorer"}
    <circle cx="24" cy="24" r="17" fill="none" stroke={tint} stroke-width="4" />
    <path d="M24 9 L29 24 L24 39 L19 24 Z" fill={tint} />
  {:else if kind === "collector"}
    <rect x="11" y="14" width="26" height="26" rx="7" fill={tint} />
    <rect x="15" y="8" width="18" height="7" rx="3" fill={tint} opacity="0.7" />
    <circle cx="20" cy="27" r="3" fill="white" opacity="0.7" />
  {:else if kind === "builder"}
    <rect x="8" y="26" width="16" height="14" rx="3" fill={tint} />
    <rect x="24" y="26" width="16" height="14" rx="3" fill={tint} opacity="0.75" />
    <rect x="16" y="11" width="16" height="14" rx="3" fill={tint} opacity="0.55" />
  {:else if kind === "foodie"}
    <path d="M8 22 H40 A16 16 0 0 1 8 22 Z" fill={tint} />
    <circle cx="19" cy="15" r="4" fill={tint} opacity="0.6" />
    <circle cx="29" cy="13" r="4" fill={tint} opacity="0.6" />
  {:else if kind === "scientist"}
    <path d="M19 8 H29 V18 L39 38 Q40 41 37 41 H11 Q8 41 9 38 L19 18 Z" fill={tint} />
    <circle cx="22" cy="33" r="3" fill="white" opacity="0.7" />
  {:else if kind === "artist"}
    <rect x="21" y="6" width="7" height="24" rx="3" fill={tint} transform="rotate(20 24 24)" />
    <path d="M14 32 Q10 42 18 42 Q24 42 22 34 Z" fill={tint} opacity="0.75" />
  {:else if kind === "follow"}
    <!-- come with me: large in front, small trail behind -->
    <circle cx="14" cy="24" r="9" fill={tint} />
    <circle cx="30" cy="28" r="6" fill={tint} opacity="0.7" />
    <circle cx="41" cy="31" r="4" fill={tint} opacity="0.45" />
  {:else if kind === "roam"}
    <!-- roam free: winding path -->
    <path d="M6 34 Q14 14 24 24 T42 14" fill="none" stroke={tint} stroke-width="6" stroke-linecap="round" />
    <circle cx="42" cy="14" r="5" fill={tint} />
  {:else if kind === "rest"}
    <!-- rest in the corner: cushion and crescent -->
    <rect x="6" y="30" width="36" height="10" rx="5" fill={tint} opacity="0.6" />
    <path d="M30 8 A11 11 0 1 0 40 22 A8 8 0 1 1 30 8 Z" fill={tint} />
  {:else if kind === "empty"}
    <circle cx="24" cy="24" r="15" fill="none" stroke={tint} stroke-width="4" stroke-dasharray="6 5" />
  {:else if kind === "lock"}
    <rect x="12" y="22" width="24" height="18" rx="5" fill={tint} />
    <path d="M17 22 V16 A7 7 0 0 1 31 16 V22" fill="none" stroke={tint} stroke-width="5" />
  {:else if kind === "stars"}
    <path d="M24 6 L29 19 L42 19 L31 27 L35 40 L24 32 L13 40 L17 27 L6 19 L19 19 Z" fill={tint} />
  {:else}
    <circle cx="24" cy="24" r="14" fill={tint} />
  {/if}
</svg>
