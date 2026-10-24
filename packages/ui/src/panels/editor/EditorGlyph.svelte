<script lang="ts">
  // Editöre özgü piktogramlar (prosedürel geometri; yazı/emoji yok, K14).
  interface Props {
    kind: "parts" | "idea" | "jar" | "support" | "drop" | "free";
    size?: number;
    tint?: string;
    /** Kavanoz doluluğu, 0..1. */
    fill?: number;
    /** Kavanoz durumu: sakin, %90 sarı, dolu. */
    state?: "calm" | "warn" | "full";
  }
  let { kind, size = 40, tint = "currentColor", fill = 0, state = "calm" }: Props = $props();
  const level = $derived(Math.max(0, Math.min(1, fill)));
  const liquid = $derived(state === "calm" ? "var(--valid, #4fb86a)" : state === "warn" ? "var(--warn, #f2b632)" : "var(--accent, #e2705f)");
</script>

<svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">
  {#if kind === "parts"}
    <rect x="5" y="26" width="17" height="16" rx="4" fill="#e8975a" />
    <rect x="24" y="26" width="19" height="16" rx="4" fill="#5b95d6" />
    <rect x="13" y="8" width="18" height="16" rx="4" fill="#e2705f" />
    <circle cx="38" cy="14" r="5" fill="#e0b354" />
  {:else if kind === "idea"}
    <path d="M24 5 A14 14 0 0 1 32 31 V35 H16 V31 A14 14 0 0 1 24 5 Z" fill="#ffd978" stroke={tint} stroke-width="2.5" stroke-linejoin="round" />
    <rect x="17" y="37" width="14" height="4" rx="2" fill={tint} />
    <rect x="20" y="42" width="8" height="3" rx="1.5" fill={tint} />
    <path d="M24 14 V22 M20 18 H28" stroke={tint} stroke-width="2.5" stroke-linecap="round" />
  {:else if kind === "jar"}
    <rect x="14" y="4" width="20" height="6" rx="3" fill={tint} opacity="0.7" />
    <path d="M12 11 H36 V37 Q36 44 29 44 H19 Q12 44 12 37 Z" fill="var(--paper, #fffdf8)" stroke={tint} stroke-width="3" />
    {#if level > 0}
      <path d="M15 {42 - 28 * level} H33 V37 Q33 41 29 41 H19 Q15 41 15 37 Z" fill={liquid} />
    {/if}
  {:else if kind === "support"}
    <rect x="17" y="22" width="14" height="22" rx="3" fill="#b0886a" />
    <rect x="8" y="6" width="32" height="14" rx="4" fill="#8678cf" opacity="0.85" />
    <path d="M24 44 V26" stroke="white" stroke-width="2" opacity="0.6" />
  {:else if kind === "free"}
    <!-- Serbest Atölye: deneme tahtası (yarım dolu kum havuzu + ucu açık kurdele); ödül yok işareti olarak çizgili çerçeve -->
    <rect x="5" y="9" width="38" height="30" rx="7" fill="var(--paper, #fffdf8)" stroke={tint} stroke-width="3" stroke-dasharray="6 5" />
    <rect x="12" y="24" width="10" height="10" rx="2.5" fill="#5b95d6" />
    <rect x="23" y="17" width="10" height="10" rx="2.5" fill="#e8975a" />
    <circle cx="33" cy="31" r="4.5" fill="#e0b354" />
  {:else}
    <rect x="8" y="38" width="32" height="5" rx="2.5" fill="#cfc8bd" />
    <rect x="15" y="8" width="18" height="14" rx="4" fill="#8678cf" opacity="0.85" />
    <path d="M24 24 V34 M18 29 L24 35 L30 29" fill="none" stroke={tint} stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
  {/if}
</svg>
