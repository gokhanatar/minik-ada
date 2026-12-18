<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import Btn from "./Btn.svelte";
  import Glyph from "./Glyph.svelte";
  import Need from "./Need.svelte";
  import { craftCmd, firstMissing, type BuildingSource, type BuildingView, type CraftRecipe, type NeedLine, type SubView } from "./model";
  import type { UiCommand } from "../../types";

  // Crafting (docs/22 §3.4): the station's recipes; craftable ones first, those with missing items next, locked
  // ones last. Card: output picture, inputs (what you have filled, missing ones a faded outline; tapping a missing
  // one leads to its source), Inspiration jar. `craft.make` applies immediately; for an item output the ghost comes to hand.
  interface Props {
    view: BuildingView;
    source: BuildingSource;
    send: (c: UiCommand) => boolean;
    back: () => void;
    goto: (s: SubView) => void;
  }
  let { view, source, send, back }: Props = $props();
  const m = useModel();

  const recipes = $derived(view.craft?.recipes ?? []);
  let sel = $state<string | null>(null);
  /** 1 / 5 / -1 (max). */
  let qty = $state(1);
  let made = $state<{ out: string } | null>(null);
  let popKey = $state(0);

  const cur = $derived(recipes.find((r) => r.id === sel) ?? null);
  const amount = $derived(cur && cur.outKind === "resource" ? (qty < 0 ? cur.maxQty : Math.min(qty, cur.maxQty)) : 1);

  function pic(r: CraftRecipe): { mat: string | null; thumb: string | null } {
    const mat = m.deps.catalog.materials.find((x) => x.id === r.out)?.icon ?? null;
    return { mat, thumb: mat ? null : m.thumbnail(r.out, 96) };
  }

  function missCost(line: NeedLine) {
    if (line.kind === "material") source.focusSource(line.id);
  }

  function make() {
    if (!cur) return;
    if (cur.state !== "ok" || amount < 1) {
      // Sleeping button: leads to the missing input.
      const miss = firstMissing(cur.inputs);
      if (miss) missCost(miss);
      return;
    }
    const out = cur.out;
    const kind = cur.outKind;
    if (send(craftCmd(cur.id, amount))) {
      popKey++;
      made = kind === "resource" ? null : { out };
    }
  }

  function pick(id: string) {
    sel = id;
    made = null;
    qty = 1;
  }

  $effect(() => {
    // When the recipe list changes (e.g. something was unlocked), the selection must stay valid.
    if (untrack(() => sel) && !recipes.some((r) => r.id === untrack(() => sel))) sel = null;
  });
</script>

<div class="craft">
  <div class="top">
    <IconButton icon="undo" size={48} variant="cancel" label={m.t("ui.building.back")} onpress={back} />
    <Glyph kind="craft" size={40} tint="var(--accent)" />
  </div>

  <div class="grid" role="listbox" aria-label={m.t("ui.building.craft.title")}>
    {#each recipes as r (r.id)}
      {@const p = pic(r)}
      <button type="button" role="option" class="tile" class:on={sel === r.id} class:poor={r.state === "poor"} class:locked={r.state === "locked"} aria-selected={sel === r.id} aria-label={m.t(r.nameKey)} onclick={() => pick(r.id)}>
        {#if p.mat}<Icon id={p.mat} size={44} />
        {:else if p.thumb}<img src={p.thumb} alt="" draggable="false" />
        {:else}<Glyph kind="family" size={36} tint="var(--ink-soft)" />{/if}
        {#if r.state === "locked"}<span class="badge"><Glyph kind="lock" size={20} tint="var(--ink-soft)" /></span>{/if}
        {#if r.copies > 0}<span class="copies" aria-hidden="true">{#each Array(Math.min(r.copies, 4)) as _, i (i)}<span></span>{/each}</span>{/if}
      </button>
    {/each}
  </div>

  {#if cur}
    {@const p = pic(cur)}
    <div class="card">
      {#key popKey}
        <div class="out" class:pop={popKey > 0}>
          {#if p.mat}<Icon id={p.mat} size={72} />
          {:else if p.thumb}<img src={p.thumb} alt="" draggable="false" />
          {:else}<Glyph kind="family" size={56} tint="var(--ink-soft)" />{/if}
        </div>
      {/key}

      {#if cur.state === "locked"}
        <div class="needs" role="img" aria-label={m.t("ui.building.craft.locked")}>
          <Glyph kind="lock" size={40} tint="var(--ink-soft)" />
          {#if cur.needLevel > 0}<span class="lv">{#each Array(cur.needLevel) as _, i (i)}<span class="dot" class:on={i < (view.craft?.stationLevel ?? 0)}></span>{/each}</span>{/if}
        </div>
      {:else}
        <div class="needs" role="group" aria-label={m.t("ui.building.cost")}>
          {#each cur.inputs as c (c.id)}<Need line={c} times={amount || 1} onmiss={missCost} />{/each}
          {#if cur.coin}<Need line={cur.coin} times={amount || 1} />{/if}
          {#if cur.inspire}<Need line={cur.inspire} />{/if}
        </div>

        {#if cur.outKind === "resource"}
          <div class="qty" role="radiogroup" aria-label={m.t("ui.building.craft.qty")}>
            <button type="button" role="radio" class="q" aria-checked={qty === 1} aria-label={m.t("ui.building.craft.qty_one")} onclick={() => (qty = 1)}>
              <span class="qd"></span>
            </button>
            <button type="button" role="radio" class="q" aria-checked={qty === 5} aria-label={m.t("ui.building.craft.qty_five")} onclick={() => (qty = 5)}>
              <span class="qd"></span><span class="qd"></span><span class="qd"></span><span class="qd"></span><span class="qd"></span>
            </button>
            <button type="button" role="radio" class="q" aria-checked={qty === -1} aria-label={m.t("ui.building.craft.qty_max")} onclick={() => (qty = -1)}>
              <Glyph kind="jar" size={32} tint="var(--ink-soft)" fill={1} />
            </button>
          </div>
          {#if cur.storageFull}<span class="full" role="img" aria-label={m.t("ui.building.craft.full")}><Glyph kind="capacity" size={32} tint="var(--warn)" /></span>{/if}
        {/if}

        <div class="acts">
          <Btn aria={m.t("ui.building.craft.make")} variant="confirm" sleep={cur.state !== "ok" || amount < 1} bounce={cur.state === "ok" && amount >= 1} onpress={make}>
            <Glyph kind="craft" size={40} tint="white" />
          </Btn>
          {#if made || cur.copies > 0}
            <Btn aria={m.t("ui.building.craft.place")} onpress={() => source.place(cur.out)}><Glyph kind="upgrade" size={40} tint="var(--accent)" /></Btn>
          {/if}
          {#if made}
            <Btn aria={m.t("ui.building.craft.later")} variant="cancel" onpress={() => (made = null)}><Icon id="cancel" size={36} /></Btn>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .craft {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
    gap: 8px;
  }
  .tile {
    position: relative;
    display: grid;
    place-items: center;
    min-inline-size: 64px;
    min-block-size: 64px;
    padding: 4px;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
    overflow: hidden;
  }
  .tile img {
    inline-size: 56px;
    block-size: 56px;
    object-fit: contain;
  }
  .tile.on {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .tile.poor {
    opacity: 0.6;
  }
  .tile.locked {
    opacity: 0.4;
    filter: grayscale(1);
  }
  .badge {
    position: absolute;
    inset-block-end: 2px;
    inset-inline-end: 2px;
  }
  .copies {
    position: absolute;
    inset-block-start: 4px;
    inset-inline-start: 4px;
    display: flex;
    gap: 2px;
  }
  .copies span {
    inline-size: 7px;
    block-size: 7px;
    border-radius: 50%;
    background: var(--valid);
  }
  .card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border-radius: 24px;
    background: var(--paper);
  }
  .out {
    display: grid;
    place-items: center;
    inline-size: 96px;
    block-size: 96px;
  }
  .out img {
    inline-size: 96px;
    block-size: 96px;
    object-fit: contain;
  }
  .out.pop {
    animation: bld-craft-pop 0.45s ease-out;
  }
  .needs,
  .qty,
  .acts {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 10px;
  }
  .lv {
    display: inline-flex;
    gap: 5px;
  }
  .dot {
    inline-size: 12px;
    block-size: 12px;
    border-radius: 50%;
    box-sizing: border-box;
    border: 2px dashed var(--ink-soft);
  }
  .dot.on {
    border: 0;
    background: var(--accent);
  }
  .q {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 3px;
    inline-size: 64px;
    block-size: 64px;
    padding: 8px;
    border: 0;
    border-radius: 20px;
    background: var(--cream);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .q[aria-checked="true"] {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .qd {
    inline-size: 10px;
    block-size: 10px;
    border-radius: 50%;
    background: var(--ink-soft);
  }
  @keyframes bld-craft-pop {
    0% {
      transform: scale(0.4);
    }
    70% {
      transform: scale(1.2);
    }
    100% {
      transform: scale(1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .out.pop {
      animation: none;
    }
  }
</style>
