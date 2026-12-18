<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import Btn from "./Btn.svelte";
  import Glyph from "./Glyph.svelte";
  import Need from "./Need.svelte";
  import { actionGlyph, firstMissing, upgradeBlocked, upgradeCmd, type BuildingSource, type BuildingView, type Gate, type NeedLine, type SubView } from "./model";
  import type { UiCommand } from "../../types";

  // Upgrade preview (docs/11 §3.5-3.6): the new silhouette as a ghost over the building (world side), and below it a
  // card: new action icons, capacity bar, pictured cost, missing requirements.
  // At L4, the specialty choice comes first. Confirmation applies immediately; then the unboxing animation.
  interface Props {
    view: BuildingView;
    source: BuildingSource;
    send: (c: UiCommand) => boolean;
    back: () => void;
    goto: (s: SubView) => void;
  }
  let { view, source, send, back }: Props = $props();
  const m = useModel();

  const SPEC_TINT = ["var(--accent)", "#4baebb"];
  const u = $derived(view.upgrade);
  const to = $derived(u?.to ?? 0);
  let spec = $state<string | null>(null);
  let phase = $state<"preview" | "anim">("preview");
  let done = $state<{ actions: string[]; level: number } | null>(null);
  let shake = $state(0);

  // Preview: the ghost refreshes when the level or specialty candidate changes.
  $effect(() => {
    const s = spec;
    if (phase === "preview" && to > 0) untrack(() => source.previewUpgrade(s));
  });
  onDestroy(() => source.endPreview());

  const blocked = $derived(u ? upgradeBlocked(u, spec) : null);
  const actionLabel = (key: string) => {
    const k = `ui.building.action.${key.split(".").pop()}`;
    return m.has(k) ? m.t(k) : m.t("ui.building.action.generic");
  };

  function missCost(line: NeedLine) {
    if (line.kind === "material") source.focusSource(line.id);
  }

  function pressGate(g: Gate) {
    if (g.kind === "research" && g.library) source.openBuilding(g.library, "research");
    else if (g.kind === "building") source.openBuilding(g.id, "upgrade");
  }

  function confirm() {
    if (!u) return;
    if (blocked) {
      shake++;
      // Tapping a missing cost leads to its source; the button still highlights what is missing.
      const miss = firstMissing(u.cost);
      if (blocked === "cost" && miss) missCost(miss);
      return;
    }
    const actions = u.newActions;
    const level = u.to;
    if (send(upgradeCmd(view.id, view.level, u.needsSpec ? spec : null))) {
      source.endPreview();
      done = { actions, level };
      phase = "anim";
    }
  }

  function finish() {
    phase = "preview";
    done = null;
    spec = null;
    back();
  }
</script>

{#if phase === "anim" && done}
  <button type="button" class="anim" class:calm={m.reducedMotion} aria-label={m.t("ui.building.upgrade.skip")} onclick={finish}>
    <span class="stage" aria-hidden="true">
      <span class="box" onanimationend={() => done?.actions.length === 0 && finish()}><Glyph kind="box" size={120} tint="var(--accent)" /></span>
      <span class="confetti">{#each Array(12) as _, i (i)}<span style:--i={i}></span>{/each}</span>
    </span>
    <span class="dots" aria-hidden="true">{#each Array(view.maxLevel) as _, i (i)}<span class="dot" class:on={i < done.level}></span>{/each}</span>
    <span class="acts" onanimationend={(e) => e.target === e.currentTarget.lastElementChild && finish()}>
      {#each done.actions as k, i (k)}
        <span class="act" style:--i={i} role="img" aria-label={actionLabel(k)}><Glyph kind={actionGlyph(k)} size={44} tint="var(--accent)" /></span>
      {/each}
    </span>
    <span class="go"><Icon id="confirm" size={40} /></span>
  </button>
{:else}
  <div class="up">
    <div class="top">
      <IconButton icon="undo" size={48} variant="cancel" label={m.t("ui.building.back")} onpress={back} />
      <span class="dots" role="img" aria-label={m.t("ui.building.level", { n: view.level, max: view.maxLevel })}>
        {#each Array(view.maxLevel) as _, i (i)}<span class="dot" class:on={i < view.level} class:next={i === view.level}></span>{/each}
      </span>
    </div>

    {#if view.stored}
      <div class="note" role="img" aria-label={m.t("ui.building.stored")}><Glyph kind="lock" size={56} tint="var(--ink-soft)" /></div>
    {:else if !u}
      <div class="note" role="img" aria-label={m.t("ui.building.upgrade.max")}><Glyph kind="check" size={56} tint="var(--valid)" /></div>
    {:else}
      {#if u.needsSpec}
        <div class="specs" role="radiogroup" aria-label={m.t("ui.building.spec.choose")}>
          {#each u.specs as s, i (s.key)}
            <button type="button" role="radio" class="spec" class:on={spec === s.key} aria-checked={spec === s.key} aria-label={m.t(s.nameKey)} onclick={() => (spec = s.key)}>
              <Glyph kind="specialize" size={48} tint={SPEC_TINT[i % SPEC_TINT.length] ?? "var(--accent)"} />
              <span class="spec-acts">{#each s.actions as k (k)}<Glyph kind={actionGlyph(k)} size={28} tint="var(--ink-soft)" />{/each}</span>
              <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(s.nameKey)}</span>
            </button>
          {/each}
        </div>
      {/if}

      {#if u.newActions.length || u.capacity.length}
        <div class="gains">
          {#each u.newActions as k (k)}
            <span class="gain" role="img" aria-label={actionLabel(k)}><Glyph kind={actionGlyph(k)} size={40} tint="var(--accent)" /></span>
          {/each}
          {#each u.capacity as c (c.key)}
            <span class="cap" role="img" aria-label={m.t("ui.building.capacity")}>
              <Glyph kind="capacity" size={32} tint="var(--ink-soft)" />
              <span class="capbar"><span class="capnow" style:inline-size="{Math.round((100 * c.from) / Math.max(1, c.to))}%"></span></span>
            </span>
          {/each}
        </div>
      {/if}

      <div class="cost" role="group" aria-label={m.t("ui.building.cost")}>
        {#each u.cost as c (c.id)}<Need line={c} onmiss={missCost} />{/each}
      </div>

      {#if u.gates.length}
        <div class="gates" role="group" aria-label={m.t("ui.building.gates")}>
          {#each u.gates as g, i (i)}
            {#if g.kind === "as"}
              <span class="gate" role="img" aria-label={m.t("ui.building.gate.as", { n: g.need })}>
                <Glyph kind="as" size={36} tint="var(--warn)" />
                <span class="bar"><span class="fill" style:inline-size="{g.fill / 10}%"></span></span>
              </span>
            {:else if g.kind === "building"}
              <button type="button" class="gate" aria-label={m.t("ui.building.gate.building", { name: m.t(g.nameKey), n: g.level })} onclick={() => pressGate(g)}>
                <Glyph kind="upgrade" size={36} tint="var(--ink-soft)" />
                <span class="dots small">{#each Array(g.level) as _, k (k)}<span class="dot" class:on={k < g.have}></span>{/each}</span>
              </button>
            {:else if g.kind === "research"}
              <button type="button" class="gate" aria-label={m.t("ui.building.gate.research")} onclick={() => pressGate(g)}>
                <Glyph kind="library" size={36} tint="var(--ink-soft)" />
                <Glyph kind="research" size={24} tint="var(--accent)" />
              </button>
            {:else}
              <span class="gate" role="img" aria-label={m.t("ui.building.gate.other")}><Glyph kind="lock" size={36} tint="var(--ink-soft)" /></span>
            {/if}
          {/each}
        </div>
      {/if}

      <div class="confirm" class:shake={shake % 2 === 1} class:shake2={shake % 2 === 0 && shake > 0}>
        <Btn aria={m.t("ui.building.upgrade.confirm")} variant="confirm" sleep={blocked !== null} bounce={blocked === null} onpress={confirm}><Icon id="confirm" size={40} /></Btn>
      </div>
    {/if}
  </div>
{/if}

<style>
  .up {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .dots {
    display: inline-flex;
    gap: 6px;
  }
  .dot {
    inline-size: 14px;
    block-size: 14px;
    border-radius: 50%;
    box-sizing: border-box;
    border: 2px dashed var(--ink-soft);
  }
  .dot.on {
    border: 0;
    background: var(--accent);
  }
  .dot.next {
    border: 2px solid var(--accent);
    animation: bld-pulse 1.2s ease-in-out infinite;
  }
  .dots.small .dot {
    inline-size: 8px;
    block-size: 8px;
    border-width: 1.5px;
  }
  .note {
    display: grid;
    place-items: center;
    min-block-size: 120px;
  }
  .specs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .spec {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-block-size: 96px;
    padding: 10px;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    color: var(--ink);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .spec.on {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .spec-acts {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px;
  }
  .gains,
  .cost,
  .gates {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .gain {
    display: grid;
    place-items: center;
    inline-size: 64px;
    block-size: 64px;
    border-radius: 20px;
    background: var(--accent-soft);
  }
  .cap {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .capbar {
    inline-size: 64px;
    block-size: 10px;
    border-radius: 5px;
    background: var(--accent-soft);
    overflow: hidden;
  }
  .capnow {
    display: block;
    block-size: 100%;
    background: var(--ink-soft);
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
    background: var(--paper);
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
  .confirm {
    display: flex;
    justify-content: center;
  }
  .confirm.shake {
    animation: bld-shake 0.3s linear;
  }
  .confirm.shake2 {
    animation: bld-shake2 0.3s linear;
  }
  .anim {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    inline-size: 100%;
    min-block-size: 260px;
    padding: 12px;
    border: 0;
    border-radius: 24px;
    background: transparent;
    color: var(--ink);
    cursor: pointer;
  }
  .stage {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: 160px;
    block-size: 140px;
  }
  .box {
    display: grid;
    animation: bld-box 2.4s ease-in-out both;
  }
  .confetti span {
    position: absolute;
    inset-block-start: 50%;
    inset-inline-start: 50%;
    inline-size: 8px;
    block-size: 8px;
    border-radius: 50%;
    background: hsl(calc(var(--i) * 30), 80%, 62%);
    opacity: 0;
    animation: bld-confetti 1.2s 1.4s ease-out both;
    --dx: calc(cos(calc(var(--i) * 30deg)) * 70px);
    --dy: calc(sin(calc(var(--i) * 30deg)) * 60px);
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .act {
    display: grid;
    place-items: center;
    inline-size: 64px;
    block-size: 64px;
    border-radius: 20px;
    background: var(--accent-soft);
    animation: bld-appear 0.4s calc(1.6s + var(--i) * 0.25s) ease-out both;
  }
  .go {
    display: grid;
    place-items: center;
    inline-size: 64px;
    block-size: 64px;
    border-radius: 20px;
    background: var(--valid);
    color: white;
  }
  .calm .box,
  .calm .confetti span,
  .calm .act {
    animation: none;
    opacity: 1;
  }
  .calm .confetti span {
    opacity: 0;
  }
  @keyframes bld-pulse {
    50% {
      transform: scale(1.3);
    }
  }
  @keyframes bld-shake {
    25% {
      transform: translateX(-6px);
    }
    75% {
      transform: translateX(6px);
    }
  }
  @keyframes bld-shake2 {
    25% {
      transform: translateX(-6px);
    }
    75% {
      transform: translateX(6px);
    }
  }
  /* Fold into the box, shake, open. */
  @keyframes bld-box {
    0% {
      transform: scale(1);
    }
    20% {
      transform: scale(0.55);
    }
    35%,
    55% {
      transform: scale(0.6) rotate(-6deg);
    }
    45% {
      transform: scale(0.6) rotate(6deg);
    }
    75% {
      transform: scale(1.25);
    }
    100% {
      transform: scale(1);
    }
  }
  @keyframes bld-confetti {
    0% {
      opacity: 1;
      transform: translate(0, 0);
    }
    100% {
      opacity: 0;
      transform: translate(var(--dx), var(--dy));
    }
  }
  @keyframes bld-appear {
    from {
      opacity: 0;
      transform: scale(0.4);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .box,
    .confetti span,
    .act,
    .dot.next,
    .confirm.shake,
    .confirm.shake2 {
      animation: none;
      opacity: 1;
    }
    .confetti span {
      opacity: 0;
    }
  }
</style>
