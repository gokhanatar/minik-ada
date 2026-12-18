<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import Pic from "../book/Pic.svelte";
  import type { PanelProps } from "../registry";
  import { readLevelUp } from "./model";

  // Island Level-up celebration (docs/24, docs/61): a large level badge, pictures of the things
  // unlocked; on tap the rewards fly to the level badge in the HUD and the celebration closes. It can be
  // skipped at any time (tap). The sound comes from the core event (AudioDirector); no timer.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const a = $derived(readLevelUp(args));
  let flying = $state(false);

  function done() {
    if (flying) return;
    // With reduced motion there is no flight: it closes directly.
    if (m.reducedMotion || a.unlocks.length === 0) {
      close();
      return;
    }
    flying = true;
  }

  function onEnd(e: AnimationEvent, last: boolean) {
    // The flight ends with the last reward (earlier ones are not cut off).
    if (flying && last && e.animationName.startsWith("lu-fly") && e.target === e.currentTarget) close();
  }
</script>

<div class="lu" class:flying role="dialog" aria-modal="true" aria-label={m.t("ui.levelup.title", { level: a.level })} data-levelup>
  <button type="button" class="veil" aria-label={m.t("ui.levelup.skip")} onclick={done}></button>
  <div class="stage">
    <div class="badge">
      <Icon id="icon.world.levelup" size={120} act={1} />
      <span class="num" dir="ltr">{m.number(a.level)}</span>
    </div>
    {#if a.unlocks.length > 0}
      <ul class="gifts">
        {#each a.unlocks as u, i (u.ref)}
          <li style:--i={i} onanimationend={(e) => onEnd(e, i === a.unlocks.length - 1)}>{#if u.icon}<Icon id={u.icon} size={56} />{:else}<Pic ref={u.ref} action="place" size={64} />{/if}</li>
        {/each}
      </ul>
    {/if}
    <IconButton icon="confirm" size={64} variant="confirm" label={m.t("ui.levelup.ok")} attention onpress={done} />
  </div>
</div>

<style>
  .lu {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    pointer-events: none;
  }
  .veil {
    position: absolute;
    inset: 0;
    border: 0;
    padding: 0;
    background: rgba(74, 63, 58, 0.45);
    pointer-events: auto;
    animation: lu-fade 240ms ease-out;
  }
  .flying .veil {
    opacity: 0;
    transition: opacity 500ms ease-in;
  }
  .stage {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 16px;
    pointer-events: none;
  }
  .stage :global(.mi-btn) {
    pointer-events: auto;
  }
  .badge {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: 160px;
    block-size: 160px;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: 0 0 0 6px var(--warn), var(--shadow);
    animation: lu-pop 520ms cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  .num {
    position: absolute;
    inset-block-end: 6px;
    inset-inline: 0;
    text-align: center;
    font: 900 calc(40px * var(--ts)) / 1 var(--font-numeric);
    color: var(--ink);
    text-shadow: 0 0 6px var(--paper), 0 0 12px var(--paper);
  }
  .gifts {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
    max-inline-size: 320px;
  }
  .gifts li {
    display: grid;
    place-items: center;
    inline-size: 72px;
    block-size: 72px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    animation: lu-in 420ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
    animation-delay: calc(var(--i) * 90ms + 200ms);
  }
  /* Reward flight: shrinks while moving toward the level badge in the HUD (top left). */
  .flying .gifts li {
    animation: lu-fly 650ms cubic-bezier(0.5, 0, 0.8, 0.4) both;
    animation-delay: calc(var(--i) * 60ms);
  }
  :global([dir="rtl"]) .flying .gifts li {
    animation-name: lu-fly-rtl;
  }
  :global(.minik-ui.rm) .badge,
  :global(.minik-ui.rm) .gifts li,
  :global(.minik-ui.rm) .veil {
    animation: none;
  }
  @keyframes lu-fade {
    from {
      opacity: 0;
    }
  }
  @keyframes lu-pop {
    0% {
      transform: scale(0.3);
    }
    60% {
      transform: scale(1.12);
    }
    100% {
      transform: none;
    }
  }
  @keyframes lu-in {
    from {
      transform: translateY(24px) scale(0.5);
      opacity: 0;
    }
  }
  @keyframes lu-fly-rtl {
    to {
      transform: translate(42vw, -42vh) scale(0.25);
      opacity: 0;
    }
  }
  @keyframes lu-fly {
    to {
      transform: translate(-42vw, -42vh) scale(0.25);
      opacity: 0;
    }
  }
</style>
