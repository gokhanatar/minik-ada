<script lang="ts">
  import { useModel } from "../context";
  import { NO_HINT, SKIP_ALL_HOLD_MS, type HintSource, type HintView } from "../hint";
  import type { PanelProps } from "../panels/registry";

  /**
   * Tutorial hint layer (docs/61 §3.1-3.2): text-free. A semi-transparent finger ghost (tap, drag, pinch),
   * a ring at the target's base, a "do it for me" pictogram and a small skip button in the corner. Skip: tap =
   * the active step, hold for 1 s = the whole tutorial. Only shapes are drawn (no emoji, letters or arrow
   * characters); the overlay passes touches through to the world and only holds its own buttons.
   */
  let { args }: PanelProps = $props();
  const m = useModel();
  const source = $derived(args["source"] as HintSource | undefined);

  let view = $state.raw<HintView>(NO_HINT);
  $effect(() => {
    const src = source;
    if (!src) return;
    view = src.view();
    return src.subscribe(() => {
      view = src.view();
    });
  });

  // Skip button: short tap = step, press-and-hold = all. Hold progress fills as a ring.
  let holding = $state(false);
  let held = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  function down(e: PointerEvent) {
    if (e.button > 0) return;
    held = false;
    holding = true;
    timer = setTimeout(() => {
      held = true;
      holding = false;
      source?.skip(true);
    }, SKIP_ALL_HOLD_MS);
  }
  function up() {
    if (timer) clearTimeout(timer);
    timer = null;
    holding = false;
  }
  function click() {
    if (held) {
      held = false;
      return;
    }
    source?.skip(false);
  }

  const at = $derived(view.at);
  const to = $derived(view.to);
  const rm = $derived(m.reducedMotion);
  // The fingertip is at point (24, 6) of the shape.
  const style = (p: { x: number; y: number } | null) => (p ? `--x:${Math.round(p.x)};--y:${Math.round(p.y)}` : "");
</script>

<div class="hint" class:rm aria-hidden="true">
  {#key view.key}
    {#if at && view.ring}
      <div class="ring" style={style(at)}><span class="r1"></span><span class="r2"></span></div>
    {/if}
    {#if at && view.finger === "tap"}
      <div class="hand tap" style={style(at)}>{@render hand()}</div>
    {:else if at && view.finger === "drag" && to}
      <div class="hand drag" style={`${style(at)};--tx:${Math.round(to.x)};--ty:${Math.round(to.y)}`}>{@render hand()}</div>
    {:else if at && view.finger === "pinch"}
      <div class="hand pinch a" style={style(at)}>{@render hand()}</div>
      <div class="hand pinch b" style={style(at)}>{@render hand()}</div>
    {/if}
  {/key}
  {#if at && view.doIt}
    <button type="button" class="doit" style={style(at)} tabindex="-1" aria-label={m.t("a11y.tutorial.doit")} onclick={() => source?.doIt()}>
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <rect x="24" y="26" width="18" height="14" rx="3" class="box" />
        <rect x="22" y="22" width="22" height="6" rx="2" class="lid" />
        <rect x="6" y="20" width="10" height="20" rx="5" class="arm" />
        <circle cx="11" cy="12" r="6" class="head" />
      </svg>
    </button>
  {/if}
  {#if view.skip}
    <button
      type="button"
      class="skip"
      class:bounce={view.skipBounce}
      class:holding
      tabindex="-1"
      aria-label={m.t("a11y.tutorial.skip")}
      onpointerdown={down}
      onpointerup={up}
      onpointercancel={up}
      onpointerleave={up}
      onclick={click}
      oncontextmenu={(e) => e.preventDefault()}
    >
      <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
        <circle cx="18" cy="18" r="16" class="track" />
        <circle cx="18" cy="18" r="16" class="fill" />
        <polygon points="11,10 19,18 11,26" class="mark" />
        <polygon points="19,10 27,18 19,26" class="mark" />
      </svg>
    </button>
  {/if}
</div>

{#snippet hand()}
  <svg viewBox="0 0 48 60" width="48" height="60" aria-hidden="true">
    <rect x="12" y="28" width="26" height="28" rx="11" class="palm" />
    <rect x="19" y="2" width="11" height="34" rx="5.5" class="index" />
    <circle cx="24.5" cy="8" r="3" class="tip" />
  </svg>
{/snippet}

<style>
  .hint {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
  }
  .hand {
    position: absolute;
    inset-inline-start: 0;
    inset-block-start: 0;
    inline-size: 48px;
    block-size: 60px;
    transform: translate(calc(var(--x) * 1px - 24px), calc(var(--y) * 1px - 8px));
    opacity: 0.85;
    filter: drop-shadow(0 2px 3px rgba(74, 63, 58, 0.35));
  }
  .hand :global(.palm),
  .hand :global(.index) {
    fill: #fffdf8;
    stroke: #8c7f77;
    stroke-width: 2;
  }
  .hand :global(.tip) {
    fill: #e2705f;
    opacity: 0.55;
  }
  .hand.tap {
    animation: tut-tap 1.6s ease-in-out infinite;
  }
  .hand.drag {
    animation: tut-drag 2.2s ease-in-out infinite;
  }
  .hand.pinch.a {
    animation: tut-pinch-a 1.8s ease-in-out infinite;
  }
  .hand.pinch.b {
    animation: tut-pinch-b 1.8s ease-in-out infinite;
    transform-origin: 24px 8px;
  }
  .ring {
    position: absolute;
    inset-inline-start: 0;
    inset-block-start: 0;
    inline-size: 0;
    block-size: 0;
    transform: translate(calc(var(--x) * 1px), calc(var(--y) * 1px));
  }
  .ring span {
    position: absolute;
    inline-size: 64px;
    block-size: 64px;
    margin: -32px 0 0 -32px;
    border-radius: 50%;
    border: 4px solid #e2705f;
    opacity: 0;
    animation: tut-ring 1.8s ease-out infinite;
  }
  .ring .r2 {
    animation-delay: 0.9s;
  }
  .doit {
    position: absolute;
    inset-inline-start: 0;
    inset-block-start: 0;
    inline-size: 56px;
    block-size: 56px;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: #fffdf8;
    box-shadow: 0 2px 8px rgba(74, 63, 58, 0.25);
    transform: translate(calc(var(--x) * 1px - 28px), calc(var(--y) * 1px - 92px));
    display: grid;
    place-items: center;
    pointer-events: auto;
    touch-action: manipulation;
    animation: tut-pop 2s ease-in-out infinite;
  }
  .doit .box {
    fill: #e2a35f;
  }
  .doit .lid {
    fill: #e2705f;
  }
  .doit .arm {
    fill: #f2c9a8;
  }
  .doit .head {
    fill: #f2c9a8;
  }
  .skip {
    position: absolute;
    inset-inline-end: max(10px, env(safe-area-inset-right));
    inset-block-end: max(88px, calc(env(safe-area-inset-bottom) + 76px));
    inline-size: 44px;
    block-size: 44px;
    padding: 4px;
    margin: 0;
    border: 0;
    border-radius: 50%;
    background: rgba(255, 253, 248, 0.82);
    box-shadow: 0 1px 5px rgba(74, 63, 58, 0.2);
    pointer-events: auto;
    touch-action: manipulation;
    opacity: 0.8;
  }
  .skip .track {
    fill: none;
    stroke: #e9dfcf;
    stroke-width: 3;
  }
  .skip .fill {
    fill: none;
    stroke: #e2705f;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-dasharray: 100.5;
    stroke-dashoffset: 100.5;
    transform: rotate(-90deg);
    transform-origin: 18px 18px;
  }
  .skip.holding .fill {
    stroke-dashoffset: 0;
    transition: stroke-dashoffset 1000ms linear;
  }
  .skip .mark {
    fill: #8c7f77;
  }
  .skip.bounce {
    animation: tut-bounce 700ms cubic-bezier(0.3, 1.6, 0.5, 1) 1;
  }

  @keyframes tut-tap {
    0%, 55%, 100% { transform: translate(calc(var(--x) * 1px - 24px), calc(var(--y) * 1px + 10px)); }
    25% { transform: translate(calc(var(--x) * 1px - 24px), calc(var(--y) * 1px - 8px)); }
  }
  @keyframes tut-drag {
    0%, 12% { transform: translate(calc(var(--x) * 1px - 24px), calc(var(--y) * 1px - 8px)); }
    70%, 100% { transform: translate(calc(var(--tx) * 1px - 24px), calc(var(--ty) * 1px - 8px)); }
  }
  @keyframes tut-pinch-a {
    0%, 15% { transform: translate(calc(var(--x) * 1px - 24px - 10px), calc(var(--y) * 1px - 8px + 10px)) rotate(-30deg); }
    75%, 100% { transform: translate(calc(var(--x) * 1px - 24px - 38px), calc(var(--y) * 1px - 8px + 34px)) rotate(-30deg); }
  }
  @keyframes tut-pinch-b {
    0%, 15% { transform: translate(calc(var(--x) * 1px - 24px + 10px), calc(var(--y) * 1px - 8px - 10px)) rotate(150deg); }
    75%, 100% { transform: translate(calc(var(--x) * 1px - 24px + 38px), calc(var(--y) * 1px - 8px - 34px)) rotate(150deg); }
  }
  @keyframes tut-ring {
    0% { transform: scale(0.4); opacity: 0.8; }
    100% { transform: scale(1.5); opacity: 0; }
  }
  @keyframes tut-pop {
    0%, 70%, 100% { transform: translate(calc(var(--x) * 1px - 28px), calc(var(--y) * 1px - 92px)) scale(1); }
    80% { transform: translate(calc(var(--x) * 1px - 28px), calc(var(--y) * 1px - 98px)) scale(1.1); }
  }
  @keyframes tut-bounce {
    0% { transform: translateY(0); }
    40% { transform: translateY(-14px); }
    70% { transform: translateY(0) scale(1.08, 0.92); }
    100% { transform: none; }
  }
  /* Reduced motion: a cross-fade between two frames instead of motion (docs/44 §3.7). */
  .hint.rm .hand,
  .hint.rm .ring span,
  .hint.rm .doit,
  .hint.rm .skip {
    animation: tut-fade 2s steps(2, jump-none) infinite;
  }
  .hint.rm .hand.drag {
    transform: translate(calc(var(--x) * 1px - 24px), calc(var(--y) * 1px - 8px));
  }
  .hint.rm .ring span {
    opacity: 0.6;
    transform: none;
  }
  @keyframes tut-fade {
    50% { opacity: 0.35; }
  }
</style>
