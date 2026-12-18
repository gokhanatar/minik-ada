<script lang="ts">
  import { useModel } from "../context";
  import Icon from "../components/Icon.svelte";
  import WayGlyph from "./WayGlyph.svelte";
  import { bubblePlace, economyWays, trimWays, type HelpWay } from "./model";

  // "Where to find it" bubble: opens when tapping a missing resource or the currency in the HUD. Row = way type
  // pictogram + thumbnail (building/decor or input materials) + arrow + the wanted thing. Does not cover the
  // screen; tapping outside closes it. No timer.
  const m = useModel();
  const help = $derived(m.help);
  const ways = $derived(help ? trimWays(economyWays(help.id)) : []);
  const ROW = 76;
  // Currency card: tiles (no arrows); resource bubble: single-column rows (way -> resource arrow).
  const grid = $derived(!!help && m.deps.catalog.currencies.some((c) => c.id === help.id));
  // With large text, tiles and the bubble grow proportionally (labels are not truncated); three columns are kept, the bubble stays in view.
  const ts = $derived(Math.max(1, m.settings.textScale / 100));
  const tileW = $derived(Math.round(66 * (1 + 0.35 * (ts - 1))));
  const tileH = $derived(Math.round(100 + 24 * ts));
  // Four columns on a currency card with many ways: fewer rows, so the bubble does not overflow at the bottom on a narrow screen.
  const wantCols = $derived(ways.length > 6 ? 4 : 3);
  const W = $derived(grid ? Math.min(window.innerWidth - 16, Math.max(232, wantCols * (tileW + 4) + 12)) : 232);
  const cols = $derived(Math.max(1, Math.floor((W - 16 + 4) / (tileW + 4))));
  // The real height is measured: if long labels make a tile taller than estimated, the bubble is repositioned and stays in view.
  let boxH = $state(0);
  const size = $derived({ w: W, h: Math.max(boxH, 16 + (grid ? Math.ceil(Math.max(1, ways.length) / cols) * tileH : Math.max(1, ways.length) * ROW)) });
  const place = $derived(help ? bubblePlace(help.anchor, size, { w: window.innerWidth, h: window.innerHeight }) : null);

  function iconOfId(id: string): { icon: string; tint: string | null } | null {
    const c = m.deps.catalog;
    const mat = c.materials.find((x) => x.id === id);
    if (mat) return { icon: mat.icon, tint: mat.tint };
    const cur = c.currencies.find((x) => x.id === id);
    return cur ? { icon: cur.icon, tint: null } : null;
  }
  const target = $derived(help ? iconOfId(help.id) : null);
  const nameOf = (id: string) => {
    const c = m.deps.catalog;
    const key = c.materials.find((x) => x.id === id)?.nameKey ?? c.currencies.find((x) => x.id === id)?.labelKey;
    return key && m.has(key) ? m.t(key) : "";
  };
  const wayLabel = (w: HelpWay) => m.t(`ui.economy.way.${w.kind}`);
  const canGo = (w: HelpWay) => !!help?.go && w.here === true && (w.kind === "gather" || w.kind === "craft");

  function pressWay(w: HelpWay) {
    const go = help?.go;
    if (!go || !canGo(w)) return;
    m.closeHelp();
    go();
  }
</script>

{#if help && place && target}
  <button type="button" class="veil" aria-label={m.t("ui.economy.close")} onclick={() => m.closeHelp()}></button>
  <div
    class="bubble"
    class:above={!place.below}
    class:grid
    bind:clientHeight={boxH}
    role="group"
    aria-label={m.t("ui.economy.title", { name: nameOf(help.id) })}
    style:left="{place.left}px"
    style:top="{place.top}px"
    style:inline-size="{W}px"
    style:--tile-w="{tileW}px"
    style:--tile-h="{tileH - 4}px"
    style:--arrow="{place.arrow}px"
  >
    {#if ways.length === 0}
      <div class="none" role="img" aria-label={m.t("ui.economy.none")}><WayGlyph kind="explore" size={40} tint="var(--ink-soft)" /></div>
    {/if}
    {#each ways as w, i (i)}
      {#snippet row()}
        <span class="kind"><WayGlyph kind={w.kind} size={28} tint="var(--accent)" /></span>
        <span class="src">
          {#if w.inputs && w.inputs.length}
            {#each w.inputs as inp (inp)}
              {@const ic = iconOfId(inp)}
              {#if ic}<Icon id={ic.icon} size={30} />{/if}
            {/each}
          {:else if w.ref}
            {@const ic = iconOfId(w.ref)}
            {@const url = ic ? null : m.thumbnail(w.ref, 96)}
            {#if ic}<Icon id={ic.icon} size={40} />
            {:else if url}<img src={url} alt="" draggable="false" />
            {:else}<span class="blob"></span>{/if}
          {/if}
        </span>
        <svg class="arrow" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 12 H18 M12 6 L19 12 L12 18" fill="none" stroke="var(--ink-soft)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
        <span class="dst"><Icon id={target.icon} size={36} /></span>
        <span class="mi-label lab" class:hidden={!m.settings.labels} aria-hidden="true">{wayLabel(w)}</span>
      {/snippet}
      {#if canGo(w)}
        <button type="button" class="way go" aria-label={wayLabel(w)} onclick={() => pressWay(w)}>{@render row()}</button>
      {:else}
        <div class="way" class:far={w.here === false} role="img" aria-label={wayLabel(w)}>{@render row()}</div>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .veil {
    position: fixed;
    inset: 0;
    border: 0;
    background: transparent;
    pointer-events: auto;
    z-index: 40;
  }
  .bubble {
    position: fixed;
    z-index: 41;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: 0 4px 16px rgba(74, 63, 58, 0.25);
    pointer-events: auto;
  }
  .bubble::after {
    content: "";
    position: absolute;
    inset-inline-start: calc(var(--arrow) - 8px);
    inset-block-start: -7px;
    inline-size: 14px;
    block-size: 14px;
    background: var(--paper);
    transform: rotate(45deg);
    border-radius: 3px;
  }
  .bubble.above::after {
    inset-block-start: auto;
    inset-block-end: -7px;
  }
  .bubble.grid {
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px;
  }
  .grid .way {
    flex-direction: column;
    justify-content: center;
    inline-size: var(--tile-w, 66px);
    min-block-size: var(--tile-h, 80px);
    padding: 4px;
    gap: 2px;
  }
  .bubble.grid .lab {
    font-size: max(var(--label-min, 11px), calc(10px * var(--ts, 1)));
    max-inline-size: 100%;
    overflow-wrap: break-word;
  }
  .grid .arrow,
  .grid .dst {
    display: none;
  }
  .grid .src {
    flex: none;
  }
  .grid .lab {
    position: static;
    text-align: center;
  }
  .none {
    display: grid;
    place-items: center;
    min-block-size: 64px;
  }
  .way {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    min-block-size: 64px;
    padding: 4px 8px;
    border: 0;
    border-radius: 16px;
    background: var(--accent-soft);
    color: var(--ink);
    font: inherit;
    text-align: start;
    touch-action: manipulation;
  }
  .way.far {
    opacity: 0.6;
  }
  .way.go {
    cursor: pointer;
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .src {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-inline-size: 40px;
    flex: 1;
    justify-content: center;
  }
  .src img {
    inline-size: 44px;
    block-size: 44px;
    object-fit: contain;
  }
  .blob {
    inline-size: 32px;
    block-size: 32px;
    border-radius: 50%;
    background: var(--line);
  }
  .arrow {
    flex: none;
  }
  :global([dir="rtl"]) .arrow {
    transform: scaleX(-1);
  }
  .lab {
    position: absolute;
    inset-block-end: 0;
    inset-inline-start: 8px;
    font-size: calc(10px * var(--ts, 1));
    color: var(--ink-soft);
  }
</style>
