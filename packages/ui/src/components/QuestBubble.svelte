<script lang="ts">
  import { useModel } from "../context";
  import type { HudSlot } from "../hud-slots";
  import Pic from "../panels/book/Pic.svelte";
  import Icon from "./Icon.svelte";

  // Pictured quest bubble (docs/27 §3.4): a 64 dp circle, a picture of the goal, a filling ring around it,
  // a reward badge at the bottom right, a dot row for goals of 5 or fewer. Turns into a gift box when complete.
  // In Build mode it shrinks and becomes semi-transparent; it bounces once on a new quest (not under reduced motion).
  interface Props {
    slot: HudSlot;
  }
  let { slot }: Props = $props();
  const m = useModel();
  const R = 29;
  const C = 2 * Math.PI * R;
  const q = $derived(slot.quest!);
  const claim = $derived(q.status === "claimable");
  const frac = $derived(q.of <= 0 ? 0 : Math.min(1, q.n / q.of));
  const small = $derived(m.placement.mode !== "none");
  const dotsN = $derived(q.of >= 1 && q.of <= 5 ? q.of : null);
  const aria = $derived(m.t(claim ? "ui.quest.bubble.claim" : "ui.quest.bubble", { name: m.t(q.nameKey), n: q.n, of: q.of }));
</script>

<button type="button" class="bubble {q.kind}" class:claim class:small onclick={() => slot.press()} aria-label={aria} data-quest-bubble={q.id}>
  {#key q.id}
    <span class="face">
      <svg class="ring" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={R} class="track" />
        <circle cx="32" cy="32" r={R} class="fill" stroke-dasharray={`${(C * frac).toFixed(1)} ${C.toFixed(1)}`} />
      </svg>
      {#if claim}
        <Icon id="icon.book.gift" size={40} mode="attention" />
      {:else}
        <Pic ref={q.target.ref} action={q.target.action} size={40} />
      {/if}
      {#if q.reward}
        <span class="badge" aria-hidden="true"><Pic ref={q.reward.ref} size={22} /></span>
      {/if}
    </span>
  {/key}
  {#if dotsN !== null}
    <span class="dots" aria-hidden="true">{#each Array(dotsN) as _, k (k)}<span class="dot" class:on={k < q.n || claim}></span>{/each}</span>
  {:else if q.of > 5}
    <span class="num" dir="ltr" aria-hidden="true">{m.number(q.n)}/{m.number(q.of)}</span>
  {/if}
</button>

<style>
  .bubble {
    display: grid;
    justify-items: center;
    gap: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    pointer-events: auto;
    cursor: pointer;
    touch-action: manipulation;
    transform-origin: 0 0;
    transition: transform 200ms ease-out, opacity 200ms ease-out;
  }
  :global([dir="rtl"]) .bubble {
    transform-origin: 100% 0;
  }
  .bubble.small {
    /* 0.75: the shrunken tap target still stays 48 dp (64 x 0.75). */
    transform: scale(0.86);
    opacity: 0.6;
    /* The layout box follows the shrunken look: the gap to the neighboring button stays >= 8 dp (measure: box 48 dp, 56 x 0.86). */
    margin-block-end: -10px;
    margin-inline-end: -8px;
  }
  .bubble:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 3px;
    border-radius: 50%;
  }
  .face {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: 56px;
    block-size: 56px;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: var(--shadow);
    animation: qb-hop 520ms cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  :global(.minik-ui.rm) .face {
    animation: none;
  }
  .claim .face {
    box-shadow: 0 0 0 3px var(--warn), var(--shadow);
  }
  .ring {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    transform: rotate(-90deg);
  }
  :global([dir="rtl"]) .ring {
    transform: scaleX(-1) rotate(-90deg);
  }
  .track {
    fill: none;
    stroke: var(--line);
    stroke-width: 5;
  }
  .fill {
    fill: none;
    stroke: var(--ink-soft);
    stroke-width: 5;
    stroke-linecap: round;
    transition: stroke-dasharray 300ms ease-out;
  }
  /* Type color: color alone carries no meaning (there is also the picture and the ring). */
  .tutorial .fill {
    stroke: var(--accent);
  }
  .story .fill {
    stroke: var(--warn);
  }
  .season .fill {
    stroke: var(--float);
  }
  .claim .fill {
    stroke: var(--valid);
  }
  .badge {
    position: absolute;
    inset-block-end: -4px;
    inset-inline-end: -4px;
    display: grid;
    place-items: center;
    inline-size: 26px;
    block-size: 26px;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .dots {
    /* The dot row overlaps the bottom edge of the face: the bubble box gets shorter (HUD area budget). */
    position: relative;
    margin-block-start: -12px;
    display: inline-flex;
    gap: 3px;
    padding: 2px 5px;
    border-radius: 8px;
    background: var(--paper);
  }
  .dot {
    inline-size: 8px;
    block-size: 8px;
    border-radius: 50%;
    background: var(--line);
    box-shadow: inset 0 0 0 1.5px var(--ink-soft);
  }
  .dot.on {
    background: var(--valid);
    box-shadow: none;
  }
  .num {
    position: relative;
    margin-block-start: -12px;
    padding: 0 6px;
    border-radius: 8px;
    background: var(--paper);
    font: 800 calc(12px * var(--ts)) / 1.4 var(--font-numeric);
  }
  @keyframes qb-hop {
    0% {
      transform: translateY(-14px) scale(0.8);
    }
    60% {
      transform: translateY(0) scale(1.08);
    }
    100% {
      transform: none;
    }
  }
</style>
