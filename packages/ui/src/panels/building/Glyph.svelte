<script lang="ts">
  // Pictograms specific to the building panel (procedural geometry; no text/emoji, K14). An unknown type draws a plain star.
  interface Props {
    kind: string;
    size?: number;
    tint?: string;
    /** Jar fill level, 0..1. */
    fill?: number;
  }
  let { kind, size = 32, tint = "currentColor", fill = 0 }: Props = $props();
  const level = $derived(Math.max(0, Math.min(1, fill)));
</script>

<svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">
  {#if kind === "upgrade"}
    <rect x="9" y="26" width="30" height="16" rx="4" fill={tint} opacity="0.55" />
    <path d="M24 5 L38 20 H29 V30 H19 V20 H10 Z" fill={tint} />
  {:else if kind === "craft"}
    <rect x="21" y="18" width="7" height="25" rx="3" fill={tint} opacity="0.7" transform="rotate(-30 24 30)" />
    <rect x="9" y="7" width="27" height="13" rx="4" fill={tint} transform="rotate(-30 24 14)" />
  {:else if kind === "research"}
    <path d="M6 12 Q15 8 24 13 Q33 8 42 12 V38 Q33 34 24 39 Q15 34 6 38 Z" fill={tint} opacity="0.65" />
    <path d="M24 13 V39" stroke="var(--paper)" stroke-width="3" />
    <circle cx="36" cy="9" r="4" fill="var(--honey, #f2b84b)" />
  {:else if kind === "market"}
    <path d="M6 18 L10 8 H38 L42 18 Z" fill={tint} />
    <rect x="9" y="18" width="30" height="5" fill={tint} opacity="0.5" />
    <rect x="9" y="23" width="30" height="16" rx="3" fill={tint} opacity="0.75" />
    <circle cx="24" cy="31" r="5" fill="var(--honey, #f2b84b)" />
  {:else if kind === "skin"}
    <rect x="7" y="25" width="34" height="16" rx="5" fill={tint} opacity="0.45" />
    <rect x="21" y="5" width="8" height="22" rx="4" fill={tint} transform="rotate(25 25 16)" />
    <circle cx="13" cy="33" r="4" fill={tint} />
  {:else if kind === "specialize"}
    <path d="M24 42 V26 M24 26 L12 10 M24 26 L36 10" fill="none" stroke={tint} stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="12" cy="9" r="4" fill={tint} />
    <circle cx="36" cy="9" r="4" fill={tint} />
  {:else if kind === "jar"}
    <rect x="15" y="5" width="18" height="6" rx="3" fill={tint} opacity="0.7" />
    <path d="M13 12 H35 V36 Q35 43 28 43 H20 Q13 43 13 36 Z" fill="none" stroke={tint} stroke-width="3" />
    <path d="M16 {43 - 28 * level} H32 V36 Q32 40 28 40 H20 Q16 40 16 36 Z" fill="var(--honey, #f2b84b)" opacity={level > 0 ? 1 : 0} />
  {:else if kind === "box"}
    <rect x="7" y="20" width="34" height="22" rx="4" fill={tint} />
    <rect x="5" y="13" width="38" height="9" rx="3" fill={tint} opacity="0.7" />
    <rect x="21" y="13" width="6" height="29" fill="var(--paper)" opacity="0.8" />
  {:else if kind === "lock"}
    <path d="M15 21 V15 A9 9 0 0 1 33 15 V21" fill="none" stroke={tint} stroke-width="5" />
    <rect x="9" y="21" width="30" height="20" rx="5" fill={tint} />
  {:else if kind === "check"}
    <path d="M9 25 L20 36 L40 12" fill="none" stroke={tint} stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
  {:else if kind === "as"}
    <rect x="10" y="5" width="5" height="39" rx="2" fill={tint} opacity="0.7" />
    <path d="M15 8 H40 L33 17 L40 26 H15 Z" fill={tint} />
  {:else if kind === "library"}
    <rect x="6" y="30" width="36" height="10" rx="3" fill={tint} />
    <rect x="9" y="19" width="30" height="10" rx="3" fill={tint} opacity="0.75" />
    <rect x="12" y="8" width="24" height="10" rx="3" fill={tint} opacity="0.5" />
  {:else if kind === "sell"}
    <circle cx="30" cy="30" r="12" fill="var(--honey, #f2b84b)" />
    <path d="M12 5 V22 M12 22 L5 14 M12 22 L19 14" fill="none" stroke={tint} stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  {:else if kind === "buy"}
    <path d="M8 18 H40 L36 40 H12 Z" fill={tint} opacity="0.75" />
    <path d="M16 18 Q24 2 32 18" fill="none" stroke={tint} stroke-width="4" />
    <circle cx="24" cy="29" r="5" fill="var(--honey, #f2b84b)" />
  {:else if kind === "trader"}
    <rect x="5" y="14" width="30" height="18" rx="4" fill={tint} opacity="0.75" />
    <path d="M35 20 H42 V32 H35 Z" fill={tint} />
    <circle cx="15" cy="36" r="6" fill={tint} />
    <circle cx="35" cy="36" r="6" fill={tint} />
  {:else if kind === "coin"}
    <circle cx="24" cy="24" r="17" fill="var(--honey, #f2b84b)" />
    <circle cx="24" cy="24" r="10" fill="none" stroke="white" stroke-width="3" opacity="0.7" />
  {:else if kind === "branch.yapi"}
    <rect x="6" y="28" width="16" height="13" rx="3" fill={tint} />
    <rect x="26" y="28" width="16" height="13" rx="3" fill={tint} opacity="0.75" />
    <rect x="16" y="12" width="16" height="13" rx="3" fill={tint} opacity="0.55" />
  {:else if kind === "branch.editor"}
    <rect x="21" y="5" width="8" height="28" rx="3" fill={tint} transform="rotate(35 25 19)" />
    <path d="M9 41 L14 29 L21 36 Z" fill={tint} />
  {:else if kind === "branch.renk"}
    <path d="M24 5 Q38 22 38 30 A14 14 0 0 1 10 30 Q10 22 24 5 Z" fill={tint} />
  {:else if kind === "branch.arazi"}
    <path d="M3 40 L17 15 L27 32 L33 23 L45 40 Z" fill={tint} />
  {:else if kind === "branch.doga"}
    <path d="M10 38 Q8 12 36 9 Q40 36 14 40 Z" fill={tint} />
    <path d="M10 38 L28 20" stroke="var(--paper)" stroke-width="3" />
  {:else if kind === "branch.yasam"}
    <path d="M24 41 Q4 28 8 16 Q13 6 24 15 Q35 6 40 16 Q44 28 24 41 Z" fill={tint} />
  {:else if kind === "family"}
    <rect x="6" y="6" width="16" height="16" rx="4" fill={tint} />
    <rect x="26" y="6" width="16" height="16" rx="4" fill={tint} opacity="0.7" />
    <rect x="6" y="26" width="16" height="16" rx="4" fill={tint} opacity="0.7" />
    <rect x="26" y="26" width="16" height="16" rx="4" fill={tint} opacity="0.45" />
  {:else if kind === "tool"}
    <circle cx="16" cy="16" r="10" fill="none" stroke={tint} stroke-width="6" />
    <rect x="22" y="22" width="8" height="22" rx="3" fill={tint} transform="rotate(-45 26 33)" />
  {:else if kind === "recipe"}
    <rect x="10" y="5" width="28" height="38" rx="5" fill={tint} opacity="0.6" />
    <path d="M16 15 H32 M16 23 H32 M16 31 H26" stroke="var(--paper)" stroke-width="3" stroke-linecap="round" />
  {:else if kind === "capacity"}
    <rect x="6" y="30" width="9" height="12" rx="2" fill={tint} opacity="0.5" />
    <rect x="19" y="20" width="9" height="22" rx="2" fill={tint} opacity="0.75" />
    <rect x="32" y="8" width="9" height="34" rx="2" fill={tint} />
  {:else if kind === "sparkle"}
    <path d="M24 3 L29 19 L45 24 L29 29 L24 45 L19 29 L3 24 L19 19 Z" fill={tint} />
  {:else if kind === "empty"}
    <circle cx="24" cy="24" r="15" fill="none" stroke={tint} stroke-width="4" stroke-dasharray="5 5" />
  {:else}
    <path d="M24 5 L29 18 L43 19 L32 28 L36 42 L24 34 L12 42 L16 28 L5 19 L19 18 Z" fill={tint} />
  {/if}
</svg>
