<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import Btn from "./Btn.svelte";
  import Glyph from "./Glyph.svelte";
  import { researchCmd, type BuildingSource, type BuildingView, type ResearchNode, type SubView } from "./model";
  import type { UiCommand } from "../../types";

  // Research (docs/65 §3.2, §3.7): 6 branches fanning out from the trunk; tiers go from bottom to top (I at the bottom).
  // A node is a round leaf: a picture of what it unlocks. A locked node is a silhouette + lock; tapping shows the
  // missing requirements in pictures. The cost is the Inspiration jar. `research.unlock` is instant; the leaf opens.
  interface Props {
    view: BuildingView;
    source: BuildingSource;
    send: (c: UiCommand) => boolean;
    back: () => void;
    goto: (s: SubView) => void;
  }
  let { view, source, send, back }: Props = $props();
  const m = useModel();

  const TINTS: Record<string, string> = { yapi: "#e0a15a", editor: "#5b95d6", renk: "#e2705f", arazi: "#6aa66b", doga: "#4baebb", yasam: "#c071af" };
  const rv = $derived(view.research);
  let sel = $state<string | null>(null);
  let bloom = $state<string | null>(null);

  const all = $derived((rv?.branches ?? []).flatMap((b) => b.nodes));
  const cur = $derived(all.find((n) => n.id === sel) ?? null);
  const tint = (branch: string) => TINTS[branch] ?? "var(--accent)";
  const unlockGlyph = (n: ResearchNode) => {
    const k = n.unlocks[0]?.kind;
    return k === "tool" ? "tool" : k === "recipe" ? "recipe" : "family";
  };
  const inspireId = $derived(m.deps.catalog.currencies.find((c) => c.role === "unlock")?.id ?? null);
  const jarFill = $derived(rv && cur ? Math.min(1, rv.inspire.have / Math.max(1, cur.cost)) : 0);

  function unlock() {
    if (!cur) return;
    if (cur.state !== "open") return;
    const id = cur.id;
    if (send(researchCmd(id))) bloom = id;
  }

  $effect(() => {
    if (untrack(() => sel) && !all.some((n) => n.id === untrack(() => sel))) sel = null;
  });
</script>

<div class="research">
  <div class="top">
    <IconButton icon="undo" size={48} variant="cancel" label={m.t("ui.building.back")} onpress={back} />
    <span class="jar" role="img" aria-label={m.t("ui.building.research.inspire")}>
      <Glyph kind="jar" size={44} tint="var(--ink-soft)" fill={rv ? rv.inspire.have / Math.max(1, rv.inspire.cap) : 0} />
    </span>
  </div>

  {#if rv}
    <div class="tree" role="group" aria-label={m.t("ui.building.research.title")}>
      {#each rv.branches as b (b.id)}
        <div class="branch" style:--tint={tint(b.id)}>
          <div class="leaves">
            {#each b.nodes as n (n.id)}
              <button
                type="button"
                class="leaf {n.state}"
                class:on={sel === n.id}
                class:bloom={bloom === n.id}
                aria-label={m.t(n.nameKey)}
                aria-pressed={sel === n.id}
                onclick={() => {
                  sel = n.id;
                  bloom = null;
                }}
              >
                {#if n.state === "locked"}<Glyph kind="lock" size={26} tint="var(--ink-soft)" />
                {:else if n.state === "done"}<Glyph kind="check" size={28} tint="white" />
                {:else}<Glyph kind={unlockGlyph(n)} size={28} tint="var(--tint)" />{/if}
              </button>
            {/each}
          </div>
          <span class="root"><Glyph kind={`branch.${b.id}`} size={30} tint="var(--tint)" /></span>
        </div>
      {/each}
    </div>

    {#if cur}
      <div class="card" style:--tint={tint(cur.branch)}>
        <div class="gives" role="group" aria-label={m.t("ui.building.research.gives")}>
          {#each cur.unlocks as u, i (i)}
            <span class="give"><Glyph kind={u.kind === "tool" ? "tool" : u.kind === "recipe" ? "recipe" : "family"} size={36} tint="var(--tint)" /></span>
          {/each}
        </div>
        {#if cur.state === "done"}
          <span class="done" role="img" aria-label={m.t("ui.building.research.done")}><Glyph kind="check" size={44} tint="var(--valid)" /></span>
        {:else}
          {#if cur.gates.length}
            <div class="gates" role="group" aria-label={m.t("ui.building.gates")}>
              {#each cur.gates as g, i (i)}
                {#if g.kind === "as"}
                  <span class="gate" role="img" aria-label={m.t("ui.building.gate.as", { n: g.need })}>
                    <Glyph kind="as" size={32} tint="var(--warn)" />
                    <span class="bar"><span class="fill" style:inline-size="{g.fill / 10}%"></span></span>
                  </span>
                {:else if g.kind === "library"}
                  <span class="gate" role="img" aria-label={m.t("ui.building.gate.library", { n: g.need })}>
                    <Glyph kind="library" size={32} tint="var(--ink-soft)" />
                    <span class="lv">{#each Array(g.need) as _, k (k)}<span class="dot" class:on={k < g.have}></span>{/each}</span>
                  </span>
                {:else if g.kind === "node"}
                  <button type="button" class="gate" aria-label={m.t(g.nameKey)} onclick={() => (sel = g.id)}><Glyph kind="research" size={32} tint="var(--ink-soft)" /></button>
                {:else}
                  <span class="gate" role="img" aria-label={m.t("ui.building.gate.other")}><Glyph kind="lock" size={32} tint="var(--ink-soft)" /></span>
                {/if}
              {/each}
            </div>
          {:else}
            <button type="button" class="cost" aria-label={m.t("ui.building.research.cost", { n: cur.cost })} onclick={(e) => inspireId && jarFill < 1 && m.openHelp(inspireId, e.currentTarget)}>
              <Glyph kind="jar" size={56} tint="var(--ink-soft)" fill={jarFill} />
              <span class="mi-label" class:hidden={!m.settings.labels} aria-hidden="true">{m.number(cur.cost)}</span>
            </button>
            <Btn aria={m.t("ui.building.research.unlock")} variant="confirm" sleep={cur.state !== "open"} bounce={cur.state === "open"} onpress={unlock}>
              <Icon id="confirm" size={40} />
            </Btn>
          {/if}
        {/if}
      </div>
    {/if}
  {/if}
</div>

<style>
  .research {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .tree {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 4px;
  }
  .branch {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  .leaves {
    display: flex;
    flex-direction: column-reverse;
    align-items: center;
    gap: 6px;
    padding-block: 4px;
    border-radius: 24px;
    background: color-mix(in srgb, var(--tint) 12%, transparent);
    min-inline-size: 52px;
  }
  .leaf {
    display: grid;
    place-items: center;
    inline-size: 48px;
    block-size: 48px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .leaf.on {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .leaf.done {
    background: var(--tint);
  }
  .leaf.locked {
    opacity: 0.45;
    background: var(--line);
  }
  .leaf.poor {
    box-shadow: inset 0 0 0 2px var(--tint), var(--shadow);
    opacity: 0.8;
  }
  .leaf.open {
    animation: bld-leaf 1.6s ease-in-out infinite;
  }
  .leaf.bloom {
    animation: bld-bloom 0.6s ease-out;
  }
  .root {
    display: grid;
    place-items: center;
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
  button.cost {
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }
  .gives,
  .gates,
  .cost {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 10px;
  }
  .give {
    display: grid;
    place-items: center;
    inline-size: 56px;
    block-size: 56px;
    border-radius: 18px;
    background: color-mix(in srgb, var(--tint) 18%, var(--paper));
  }
  .gate {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-inline-size: 64px;
    min-block-size: 64px;
    padding: 6px 10px;
    border: 0;
    border-radius: 20px;
    background: var(--cream);
    box-shadow: inset 0 0 0 2px var(--warn);
    color: var(--ink);
    touch-action: manipulation;
  }
  button.gate {
    cursor: pointer;
  }
  .bar {
    inline-size: 56px;
    block-size: 10px;
    border-radius: 5px;
    background: var(--line);
    overflow: hidden;
  }
  .fill {
    display: block;
    block-size: 100%;
    background: var(--warn);
  }
  .lv {
    display: inline-flex;
    gap: 4px;
  }
  .dot {
    inline-size: 9px;
    block-size: 9px;
    border-radius: 50%;
    box-sizing: border-box;
    border: 1.5px dashed var(--ink-soft);
  }
  .dot.on {
    border: 0;
    background: var(--accent);
  }
  @keyframes bld-leaf {
    50% {
      transform: scale(1.1);
    }
  }
  @keyframes bld-bloom {
    0% {
      transform: scale(0.5);
    }
    70% {
      transform: scale(1.25);
    }
    100% {
      transform: scale(1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .leaf.open,
    .leaf.bloom {
      animation: none;
    }
  }
</style>
