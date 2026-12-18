<script lang="ts">
  import { useModel } from "../context";
  import { jarFill } from "../selectors";
  import Icon from "./Icon.svelte";

  const m = useModel();
  const R = 23;
  const C = 2 * Math.PI * R;
  const hud = $derived(m.hud);
</script>

<div class="hud-top">
  {#if hud.showLevel}
    <div class="level" role="img" aria-label={m.t("a11y.hud.level", { level: hud.level })}>
      <svg class="ring" viewBox="0 0 52 52" aria-hidden="true">
        <circle cx="26" cy="26" r={R} class="track" />
        <circle cx="26" cy="26" r={R} class="fill" stroke-dasharray={`${C * hud.progress} ${C}`} />
      </svg>
      <Icon id="level" size={30} />
      <span class="num" dir="ltr">{m.number(hud.level)}</span>
    </div>
  {/if}
  {#each hud.currencies.filter((c) => c.visible) as c (c.entry.id)}
    <button type="button" class="chip" data-currency={c.entry.id} aria-label={m.t(c.entry.a11yKey, { amount: c.amount })} onclick={(e) => m.openHelp(c.entry.id, e.currentTarget)}>
      <Icon id={c.entry.icon} size={30} />
      <span class="amount">
        <span class="num" dir="ltr">{m.number(c.amount)}</span>
        <span class="jar" aria-hidden="true"><span class="jar-fill" style:inline-size={`${Math.round(jarFill(c.amount) * 100)}%`}></span></span>
      </span>
    </button>
  {/each}
</div>

<style>
  .hud-top {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    /* The level ring (52) and the 48 dp currency button share a row; at least 8 dp of space remains to the slots below. */
    min-block-size: 52px;
    pointer-events: none;
  }
  .level {
    position: relative;
    inline-size: 52px;
    block-size: 52px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .ring {
    position: absolute;
    inset: 0;
    transform: rotate(-90deg);
  }
  :global([dir="rtl"]) .ring {
    transform: scaleX(-1) rotate(-90deg);
  }
  .track {
    fill: none;
    stroke: var(--line);
    stroke-width: 4;
  }
  .fill {
    fill: none;
    stroke: var(--accent);
    stroke-width: 4;
    stroke-linecap: round;
    transition: stroke-dasharray 300ms ease-out;
  }
  .level .num {
    position: absolute;
    inset-block-end: -4px;
    inset-inline-end: -4px;
    min-inline-size: 20px;
    min-block-size: 20px;
    padding-inline: 4px;
    border-radius: 10px;
    background: var(--accent);
    color: var(--paper);
    font: 800 calc(12px * var(--ts)) / 1.4 var(--font-numeric);
    text-align: center;
  }
  .chip {
    border: 0;
    color: inherit;
    font: inherit;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
    display: flex;
    align-items: center;
    gap: 4px;
    min-block-size: 48px;
    padding-inline: 6px 8px;
    border-radius: 22px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .amount {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-inline-size: 32px;
  }
  .amount .num {
    font: 800 calc(15px * var(--ts) * var(--font-scale)) / 1.3 var(--font-numeric);
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }
  .jar {
    display: block;
    block-size: 5px;
    border-radius: 3px;
    background: var(--line);
    overflow: hidden;
  }
  .jar-fill {
    display: block;
    block-size: 100%;
    border-radius: 3px;
    background: var(--accent);
    transition: inline-size 300ms ease-out;
  }
</style>
