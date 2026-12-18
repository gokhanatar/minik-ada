<script lang="ts">
  import BottomNav from "./components/BottomNav.svelte";
  import CameraTools from "./components/CameraTools.svelte";
  import BuildSheet from "./components/BuildSheet.svelte";
  import HistoryButtons from "./components/HistoryButtons.svelte";
  import Hud from "./components/Hud.svelte";
  import HudSlotBar from "./components/HudSlotBar.svelte";
  import PanelHost from "./components/PanelHost.svelte";
  import PlaceDock from "./components/PlaceDock.svelte";
  import EconomyBubble from "./economy-help/EconomyBubble.svelte";
  import { provideModel } from "./context";
  import type { UiModel } from "./model.svelte";

  interface Props {
    model: UiModel;
  }
  let { model }: Props = $props();
  // The model is fixed for the lifetime of the shell (mountUi sets it up once).
  // svelte-ignore state_referenced_locally
  const m = model;
  provideModel(m);

  // Every button tap makes a sound; a sleeping (aria-disabled) button answers with the "nope" sound and a short shake
  // (so no button does nothing when tapped).
  function tapFeedback(e: MouseEvent) {
    const b = (e.target as Element | null)?.closest?.("button");
    if (!b) return;
    const denied = b.getAttribute("aria-disabled") === "true";
    const cue = denied ? "ui.denied" : b.classList.contains("mi-btn-cancel") ? "ui.cancel" : b.classList.contains("mi-btn-confirm") ? "ui.confirm" : b.closest(".cats") ? "ui.tab" : "ui.tap";
    m.deps.controller.sfx?.(cue);
    if (denied && !m.reducedMotion) b.animate([{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }], { duration: 320, easing: "ease-out" });
  }

  const style = $derived(
    Object.entries({ ...m.cssVars, "--ts": String(m.settings.textScale / 100) })
      .map(([k, v]) => `${k}:${v}`)
      .join(";"),
  );
</script>

<!-- Shell over the canvas (docs/46 §3.1): only buttons take touches; everything else passes through to the world. -->
<div
  class="minik-ui"
  class:rm={m.reducedMotion}
  class:hc={m.settings.highContrast}
  class:easy={m.easy}
  lang={m.lang}
  dir={m.dir}
  {style}
  onclickcapture={tapFeedback}
>
  <div class="top">
    <Hud />
    <HudSlotBar area="top" />
    <HistoryButtons />
  </div>
  <HudSlotBar area="side" />
  <CameraTools />
  <div class="dock">
    {#if m.placement.mode === "none"}
      <BuildSheet />
      {#if m.sheet === "closed"}<BottomNav />{/if}
    {:else}
      <PlaceDock />
    {/if}
  </div>
  <!-- Panel + overlay layers (docs/66 İP-00): the components in panels/registry. -->
  <PanelHost />
  <EconomyBubble />
</div>

<style>
  .minik-ui {
    --cream: #fbf5ea;
    --paper: #fffdf8;
    --line: #e9dfcf;
    --ink: #4a3f3a;
    --ink-soft: #8c7f77;
    --accent: #e2705f;
    --accent-soft: #ffd9d0;
    --valid: #4fb86a;
    --warn: #f2b632;
    --block: #d9483f;
    --float: #8e63d9;
    --shadow: 0 2px 8px rgba(74, 63, 58, 0.12);
    --edge-inline: max(12px, env(safe-area-inset-left), env(safe-area-inset-right));
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-sizing: border-box;
    /* The safe area uses physical edges (notch, home indicator); content flows with logical properties. */
    padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
    pointer-events: none;
    color: var(--ink);
    font-family: var(--font-body, system-ui, sans-serif);
    font-size: calc(16px * var(--ts) * var(--font-scale, 1));
    line-height: var(--lh-body, 1.3);
    letter-spacing: var(--letter-spacing, 0);
    word-break: var(--word-break, normal);
    line-break: var(--line-break, auto);
    overflow-wrap: anywhere;
    hyphens: manual;
    font-synthesis: none;
    font-feature-settings: "liga" 0;
    -webkit-tap-highlight-color: transparent;
    user-select: none;
    -webkit-user-select: none;
    text-align: start;
  }
  @media (prefers-color-scheme: dark) {
    .minik-ui {
      --cream: #2e2a33;
      --paper: #3a3540;
      --line: #4a4450;
      --ink: #f3ece2;
      --ink-soft: #c9bfb5;
      --accent: #ff9e8a;
      --shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
    }
  }
  .minik-ui.hc {
    --ink: #2b2320;
    --ink-soft: #4a3f3a;
    --line: #8c7f77;
  }
  .top {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    /* 12 dp: even if the coin chip grows a few dp while bouncing/while the font loads, the gap to the neighboring target stays >= 8 dp. */
    gap: 12px;
    min-block-size: 0;
  }
  .dock {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    min-block-size: 0;
  }

  /* --- Shared button and icon styles (docs/35 §3.15) --- */
  .minik-ui :global(.mi-btn) {
    /* Single-column grid: width = fit-content(base + 24 dp x text scale). The label wraps once it fits this width; if the longest
       WORD does not fit, the button widens up to that word (min-content), and the word is never split ("yönlendirm|e" bug). */
    display: inline-grid;
    grid-template-columns: fit-content(calc(var(--btn) + 24px * var(--ts, 1)));
    justify-items: center;
    align-content: start;
    gap: 2px;
    min-inline-size: var(--btn);
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .minik-ui :global(.mi-plate) {
    display: grid;
    place-items: center;
    inline-size: var(--btn);
    block-size: var(--btn);
    border-radius: 50%;
    background: var(--paper);
    box-shadow: var(--shadow), inset 0 1px 0 rgba(255, 255, 255, 0.6);
    transition: transform 220ms cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  /* Round button label: `break-word` (NOT anywhere) -> min-content is the longest word; the button widens up to the word and the
     word is not split. Upper bound 45vw: an absurdly long word (pseudo-long) must not fill the screen; only then does it break inside a word. */
  .minik-ui :global(.mi-btn:not(.tile) .mi-label) {
    max-inline-size: min(100%, 45vw);
    overflow-wrap: break-word;
  }
  /* Tile (bottom bar): base + icon + label in a single 64 dp box; the label under the icon does not stretch the box (HUD area budget, docs/66 İP-24). */
  .minik-ui :global(.mi-btn.tile) {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    box-sizing: border-box;
    inline-size: var(--btn);
    max-inline-size: none;
    min-block-size: var(--btn);
    justify-content: center;
    gap: 0;
    padding-block: 4px 3px;
    padding-inline: 2px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow), inset 0 1px 0 rgba(255, 255, 255, 0.6);
  }
  .minik-ui :global(.mi-btn.tile .mi-plate) {
    inline-size: auto;
    block-size: auto;
    border-radius: 0;
    background: none;
    box-shadow: none;
  }
  .minik-ui :global(.mi-btn.tile .mi-label) {
    line-height: 1.1;
  }
  .minik-ui :global(.mi-btn.tile.sleep) {
    filter: saturate(0.4);
    opacity: 0.75;
  }
  .minik-ui :global(.mi-btn.tile.sleep .mi-plate) {
    filter: none;
    opacity: 1;
    transform: none;
  }
  .minik-ui :global(.mi-btn.tile:focus-visible) {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .minik-ui :global(.mi-btn:active .mi-plate) {
    transform: scale(0.92);
    transition-duration: 80ms;
  }
  .minik-ui.rm :global(.mi-btn:active .mi-plate) {
    transform: none;
    opacity: 0.7;
  }
  .minik-ui :global(.mi-btn:focus-visible .mi-plate) {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .minik-ui.hc :global(.mi-plate) {
    box-shadow: 0 0 0 2px var(--ink);
  }
  .minik-ui :global(.mi-btn-confirm .mi-plate) {
    background: var(--valid);
  }
  .minik-ui :global(.mi-btn-cancel .mi-plate) {
    border-radius: 16px;
    background: var(--line);
  }
  .minik-ui :global(.mi-btn-danger.armed .mi-plate) {
    background: var(--accent-soft);
    box-shadow: 0 0 0 3px var(--block);
    animation: mi-armed 900ms ease-in-out infinite;
  }
  .minik-ui :global(.mi-btn.sleep .mi-plate) {
    filter: saturate(0.4);
    opacity: 0.75;
    transform: rotate(4deg);
  }
  .minik-ui :global(.mi-label) {
    /* No line limit: long/large text is not truncated, the container grows (overflow gate: a truncated label is a finding). */
    display: block;
    max-inline-size: 100%;
    font-family: var(--font-body, system-ui, sans-serif);
    font-size: max(var(--label-min, 11px), calc(13px * var(--ts) * var(--font-scale, 1)));
    line-height: var(--lh-label, 1.2);
    font-weight: 700;
    text-align: center;
    color: var(--ink);
    text-shadow: 0 0 3px var(--paper), 0 0 6px var(--paper);
  }
  /* "Show labels" off: the space is preserved and the icon does not shift (docs/44 §3.1). Empty pack: the row collapses. */
  .minik-ui :global(.mi-label.hidden) {
    visibility: hidden;
  }
  .minik-ui :global(.mi-label:empty) {
    display: none;
  }
  .minik-ui :global(.sr-only) {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .minik-ui :global(.mi-icon) {
    display: inline-grid;
    place-items: center;
    inline-size: var(--mi-size);
    block-size: var(--mi-size);
    flex: none;
  }
  .minik-ui :global(.mi-icon > .mi-svg) {
    inline-size: 100%;
    block-size: 100%;
    overflow: visible;
  }
  .minik-ui :global(.mi-svg g[class^="p-"]) {
    transform-box: fill-box;
    transform-origin: center;
  }
  /* Directional icons are mirrored in RTL (docs/45 §3.9). */
  .minik-ui[dir="rtl"] :global(.mi-mirror > .mi-svg) {
    transform: scaleX(-1);
  }
  .minik-ui :global(.mi-missing) {
    opacity: 0.45;
    filter: grayscale(1);
  }
  .minik-ui :global(.mi-attention > .mi-svg) {
    animation: mi-a-attention 2s ease-in-out infinite;
  }
  .minik-ui.rm :global(.mi-attention > .mi-svg) {
    animation: none;
  }

  /* --- act animations (docs/35 §3.11): <= 600 ms, input is not blocked --- */
  .minik-ui :global(.mi-act.mi-anim-pop > .mi-svg),
  .minik-ui :global(.mi-act.mi-anim-none > .mi-svg) {
    animation: mi-a-pop 360ms cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  .minik-ui :global(.mi-act.mi-anim-nod > .mi-svg) {
    animation: mi-a-nod 480ms ease-out;
  }
  .minik-ui :global(.mi-act.mi-anim-shake > .mi-svg) {
    animation: mi-a-shake 420ms ease-out;
  }
  .minik-ui :global(.mi-act.mi-anim-spin .p-a) {
    animation: mi-a-spin 480ms cubic-bezier(0.3, 1.4, 0.5, 1);
  }
  .minik-ui :global(.mi-act.mi-anim-drop .p-a) {
    animation: mi-a-drop 420ms cubic-bezier(0.3, 1.4, 0.5, 1);
  }
  .minik-ui :global(.mi-act.mi-anim-lift .p-a) {
    animation: mi-a-lift 480ms ease-in-out;
  }
  .minik-ui :global(.mi-act.mi-anim-slideL .p-a) {
    animation: mi-a-slide-l 420ms ease-out;
  }
  .minik-ui :global(.mi-act.mi-anim-slideR .p-a) {
    animation: mi-a-slide-r 420ms ease-out;
  }
  .minik-ui :global(.mi-act.mi-anim-slideOut .p-a) {
    animation: mi-a-slide-out 420ms cubic-bezier(0.3, 1.4, 0.5, 1);
  }
  .minik-ui :global(.mi-act.mi-anim-wave .p-a) {
    animation: mi-a-wave 560ms ease-in-out;
    transform-origin: 0% 100%;
  }
  .minik-ui :global(.mi-act.mi-anim-scatter .p-a) {
    animation: mi-a-scatter-a 480ms ease-out;
  }
  .minik-ui :global(.mi-act.mi-anim-scatter .p-b) {
    animation: mi-a-scatter-b 480ms ease-out;
  }
  .minik-ui :global(.mi-act.mi-anim-scatter .p-c) {
    animation: mi-a-scatter-c 480ms ease-out;
  }
  .minik-ui :global(.mi-act.mi-anim-bob .p-a),
  .minik-ui :global(.mi-act.mi-anim-bob .p-b),
  .minik-ui :global(.mi-act.mi-anim-bob .p-c) {
    animation: mi-a-lift 480ms ease-in-out;
  }
  .minik-ui :global(.mi-act.mi-anim-bob .p-b) {
    animation-delay: 80ms;
  }
  .minik-ui :global(.mi-act.mi-anim-bob .p-c) {
    animation-delay: 160ms;
  }
  /* Reduced motion: a cross-fade between two frames instead of motion. */
  .minik-ui.rm :global(.mi-act > .mi-svg),
  .minik-ui.rm :global(.mi-act .p-a),
  .minik-ui.rm :global(.mi-act .p-b),
  .minik-ui.rm :global(.mi-act .p-c) {
    animation: mi-a-fade 300ms ease-out !important;
  }

  /* --- Status pictogram cycles (docs/35 §3.12; 1.2-2.0 s) --- */
  .minik-ui :global(.mi-loop-valid .p-a) {
    animation: mi-l-settle 1.4s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-valid .p-b) {
    animation: mi-l-ring 1.4s ease-out infinite;
  }
  .minik-ui :global(.mi-loop-warning .p-a) {
    animation: mi-l-in-r 1.6s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-warning .p-c) {
    animation: mi-l-in-l 1.6s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-warning .p-b) {
    animation: mi-l-squeeze 1.6s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-overlapping .p-a) {
    animation: mi-l-in-r 1.8s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-overlapping .p-b) {
    animation: mi-l-in-l 1.8s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-intersecting .p-a) {
    animation: mi-l-hit-r 1.4s ease-in infinite;
  }
  .minik-ui :global(.mi-loop-intersecting .p-b) {
    animation: mi-l-hit-l 1.4s ease-in infinite;
  }
  .minik-ui :global(.mi-loop-intersecting .p-c) {
    animation: mi-l-flash 1.4s linear infinite;
  }
  .minik-ui :global(.mi-loop-occupied .p-a) {
    animation: mi-l-bounce-off 1.4s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-reserved .p-a) {
    animation: mi-l-sway 2s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-blocked .p-a) {
    animation: mi-l-walk 1.8s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-outside .p-a) {
    animation: mi-l-slide-back 1.8s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-outside .p-b) {
    animation: mi-l-drift 1.8s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-floating .p-a) {
    animation: mi-l-float 1.6s ease-in-out infinite;
  }
  .minik-ui :global(.mi-loop-unsupported .p-a) {
    animation: mi-l-blink 1.33s steps(2, jump-none) infinite;
  }
  .minik-ui :global(.mi-loop-unsupported .p-b) {
    animation: mi-l-tremble 0.8s ease-in-out infinite;
  }
  /* Reduced motion: 2 frames, 1 s apart (docs/44 §3.7). */
  .minik-ui.rm :global(.mi-loop *) {
    animation-timing-function: steps(2, jump-none) !important;
    animation-duration: 2s !important;
  }

  @keyframes -global-mi-a-pop {
    40% { transform: scale(1.18); }
    100% { transform: scale(1); }
  }
  @keyframes -global-mi-a-nod {
    25% { transform: translateY(-4px); }
    50% { transform: translateY(0); }
    75% { transform: translateY(-3px); }
  }
  @keyframes -global-mi-a-shake {
    20% { transform: translateX(-4px); }
    40% { transform: translateX(4px); }
    60% { transform: translateX(-3px); }
    80% { transform: translateX(2px); }
  }
  @keyframes -global-mi-a-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(90deg); }
  }
  @keyframes -global-mi-a-drop {
    0% { transform: translateY(-10px); }
    60% { transform: translateY(0) scale(1.1, 0.88); }
    100% { transform: none; }
  }
  @keyframes -global-mi-a-lift {
    50% { transform: translateY(-7px); }
  }
  @keyframes -global-mi-a-slide-l {
    50% { transform: translateX(-6px); }
  }
  @keyframes -global-mi-a-slide-r {
    50% { transform: translateX(6px); }
  }
  @keyframes -global-mi-a-slide-out {
    0% { transform: translate(-9px, 9px); }
    100% { transform: none; }
  }
  @keyframes -global-mi-a-wave {
    25% { transform: rotate(-22deg); }
    50% { transform: rotate(10deg); }
    75% { transform: rotate(-18deg); }
  }
  @keyframes -global-mi-a-scatter-a {
    60% { transform: translate(-6px, -3px) scale(0.7); opacity: 0.3; }
  }
  @keyframes -global-mi-a-scatter-b {
    60% { transform: translate(0, -7px) scale(0.7); opacity: 0.3; }
  }
  @keyframes -global-mi-a-scatter-c {
    60% { transform: translate(6px, -2px) scale(0.7); opacity: 0.3; }
  }
  @keyframes -global-mi-a-fade {
    50% { opacity: 0.4; }
  }
  @keyframes -global-mi-a-attention {
    0%, 70%, 100% { transform: translateY(0); }
    80% { transform: translateY(-6px); }
    90% { transform: translateY(0) scale(1.04, 0.96); }
  }
  @keyframes -global-mi-armed {
    50% { transform: scale(1.06); }
  }
  @keyframes -global-mi-l-settle {
    0%, 30% { transform: translateY(-6px); }
    45% { transform: translateY(0) scale(1.06, 0.94); }
    60%, 100% { transform: none; }
  }
  @keyframes -global-mi-l-ring {
    0%, 40% { transform: scale(0.6); opacity: 0; }
    60% { opacity: 1; }
    100% { transform: scale(1.15); opacity: 0; }
  }
  @keyframes -global-mi-l-in-r {
    50% { transform: translateX(3px); }
  }
  @keyframes -global-mi-l-in-l {
    50% { transform: translateX(-3px); }
  }
  @keyframes -global-mi-l-squeeze {
    50% { transform: scaleX(0.8); }
  }
  @keyframes -global-mi-l-hit-r {
    0%, 20% { transform: translateX(-4px); }
    45% { transform: translateX(3px) scaleX(0.85); }
    70%, 100% { transform: translateX(-4px); }
  }
  @keyframes -global-mi-l-hit-l {
    0%, 20% { transform: translateX(4px); }
    45% { transform: translateX(-3px) scaleX(0.85); }
    70%, 100% { transform: translateX(4px); }
  }
  @keyframes -global-mi-l-flash {
    0%, 38% { opacity: 0; }
    45%, 60% { opacity: 1; }
    70%, 100% { opacity: 0; }
  }
  @keyframes -global-mi-l-bounce-off {
    0% { transform: translateY(-4px); }
    40% { transform: translateY(6px); }
    60% { transform: translateY(-6px); }
    100% { transform: translateY(-4px); }
  }
  @keyframes -global-mi-l-sway {
    25% { transform: translateX(-1.5px); }
    75% { transform: translateX(1.5px); }
  }
  @keyframes -global-mi-l-walk {
    0%, 10% { transform: translateX(0); }
    45% { transform: translateX(5px); }
    55% { transform: translateX(3px); }
    100% { transform: translateX(0); }
  }
  @keyframes -global-mi-l-slide-back {
    0%, 15% { transform: translateX(0); }
    45% { transform: translateX(-6px); }
    100% { transform: translateX(0); }
  }
  @keyframes -global-mi-l-drift {
    50% { transform: translateX(4px); }
  }
  @keyframes -global-mi-l-float {
    50% { transform: translateY(-3px); }
  }
  @keyframes -global-mi-l-blink {
    50% { opacity: 0.15; }
  }
  @keyframes -global-mi-l-tremble {
    25% { transform: rotate(-3deg); }
    75% { transform: rotate(3deg); }
  }
</style>
