<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import EditorGlyph from "../editor/EditorGlyph.svelte";
  import type { PanelProps } from "../registry";
  import Btn from "./Btn.svelte";
  import Glyph from "./Glyph.svelte";
  import Need from "./Need.svelte";
  import craft from "./craft.svelte";
  import market from "./market.svelte";
  import research from "./research.svelte";
  import upgrade from "./upgrade.svelte";
  import { actionGlyph, isBuildingSource, skinCmd, specializeCmd, type BuildingView, type SpecOption, type SubView } from "./model";
  import type { UiCommand } from "../../types";
  import type * as P from "./model";

  // Building panel (docs/66 İP-07, docs/10 §3.7): a half sheet from the bottom. Header: building picture + level dots
  // + specialty badge; upgrade button (bounces when requirements are met); action strip (unlocked actions pictured,
  // locked ones a faded silhouette + the level dots that unlock them); crafting/research/Market/skin sub-screens
  // open from the panel (no separate tabs). Completable without text; core targets are 64 dp.
  let { args }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isBuildingSource(args["source"]) ? args["source"] : null));

  const VIEWS: readonly SubView[] = ["home", "upgrade", "craft", "research", "market", "skin"];
  const first = untrack(() => (VIEWS.includes(args["view"] as SubView) ? (args["view"] as SubView) : "home"));

  let view = $state.raw<BuildingView | null>(source?.view() ?? null);
  let sub = $state<SubView>(first);
  let specPick = $state<string | null>(null);

  $effect(() => {
    if (!source) return;
    return source.subscribe((v) => (view = v));
  });

  // If the building is gone (the save changed), return to the main screen.
  $effect(() => {
    if (view && sub !== "home" && ((sub === "craft" && !view.craft) || (sub === "research" && !view.research) || (sub === "market" && !view.market) || (sub === "skin" && view.skins.length === 0))) sub = "home";
  });

  function send(cmd: UiCommand): boolean {
    return m.deps.controller.dispatch(cmd).ok;
  }

  const actionLabel = (key: string) => {
    const k = `ui.building.action.${key.split(".").pop()}`;
    return m.has(k) ? m.t(k) : m.t("ui.building.action.generic");
  };

  function applySpec(s: SpecOption) {
    if (!view || s.current) return;
    if (s.switchCost.some((c) => c.have < c.need)) return;
    if (send(specializeCmd(view.id, s.key))) specPick = null;
  }

  // Action strip button (docs/66 İP-18): an unlocked action goes to the game feature, a locked action opens the upgrade screen.
  // If that fails, the button shakes (feedback; no silent dead button).
  let shaking = $state<string | null>(null);
  function pressAction(a: P.ActionEntry) {
    if (!view || !source) return;
    let ok = true;
    if (!a.open) {
      if (view.upgrade && !view.stored) sub = "upgrade";
      else ok = false;
    } else {
      const r = source.runAction(a.key);
      if (r.kind === "fail") ok = false;
      else if (r.kind === "view") {
        if (r.view !== "specialize") sub = r.view;
        else if (view.specs.length) specPick = view.specs.find((s) => !s.current)?.key ?? null;
        else if (view.upgrade && !view.stored) sub = "upgrade";
        else ok = false;
      }
    }
    shaking = ok ? null : a.key;
  }

  const ready = $derived(!!view?.upgrade?.ready);
  const pickedSpec = $derived(view?.specs.find((s) => s.key === specPick) ?? null);
  const SUBS = { upgrade, craft, research, market } as const;
  const Sub = $derived(sub === "upgrade" ? SUBS.upgrade : sub === "craft" ? SUBS.craft : sub === "research" ? SUBS.research : sub === "market" ? SUBS.market : null);
</script>

<section class="bld" aria-label={view ? m.t(view.nameKey) : m.t("ui.building.title")}>
  {#if !view || !source}
    <div class="placeholder" role="img" aria-label={m.t("ui.building.title")}><Glyph kind="upgrade" size={48} tint="var(--ink-soft)" /></div>
  {:else if sub !== "home" && sub !== "skin" && Sub}
    <Sub {view} {source} {send} back={() => (sub = "home")} goto={(s: SubView) => (sub = s)} />
  {:else}
    <header class="head">
      <span class="pic">
        {#if m.thumbnail(view.id, 96)}<img src={m.thumbnail(view.id, 96)} alt="" draggable="false" />{:else}<Glyph kind="upgrade" size={48} tint="var(--accent)" />{/if}
      </span>
      <span class="meta">
        <span class="mi-label name" class:hidden={!m.settings.labels}>{m.t(view.nameKey)}</span>
        <span class="dots" role="img" aria-label={m.t("ui.building.level", { n: view.level, max: view.maxLevel })}>
          {#each Array(view.maxLevel) as _, i (i)}<span class="dot" class:on={i < view.level}></span>{/each}
        </span>
        {#if view.spec}
          <span class="badge" role="img" aria-label={m.t(view.spec.nameKey)}><Glyph kind="specialize" size={24} tint="var(--accent)" /></span>
        {/if}
      </span>
      {#if view.upgrade && !view.stored}
        <Btn aria={m.t("ui.building.upgrade")} variant="confirm" bounce={ready} sleep={!ready} onpress={() => (sub = "upgrade")}><Glyph kind="upgrade" size={44} tint="white" /></Btn>
      {/if}
    </header>

    {#if sub === "skin"}
      <div class="skins" role="listbox" aria-label={m.t("ui.building.skin.title")}>
        <Btn aria={m.t("ui.building.back")} variant="cancel" onpress={() => (sub = "home")}><Icon id="undo" size={36} /></Btn>
        {#each view.skins as s, i (s.id ?? "default")}
          <button type="button" role="option" class="skin" class:on={s.current} aria-selected={s.current} aria-label={m.t(s.nameKey)} onclick={() => send(skinCmd(view!.id, s.id))}>
            <Glyph kind="skin" size={44} tint={`hsl(${i * 70 + 20}, 55%, 58%)`} />
          </button>
        {/each}
      </div>
    {:else}
      <div class="tools">
        {#if view.craft}<Btn aria={m.t("ui.building.craft.title")} onpress={() => (sub = "craft")}><Glyph kind="craft" size={40} tint="var(--accent)" /></Btn>{/if}
        {#if view.research}<Btn aria={m.t("ui.building.research.title")} onpress={() => (sub = "research")}><Glyph kind="research" size={40} tint="var(--accent)" /></Btn>{/if}
        {#if view.market}<Btn aria={m.t("ui.building.market.title")} onpress={() => (sub = "market")}><Glyph kind="market" size={40} tint="var(--accent)" /></Btn>{/if}
        {#if view.skins.length}<Btn aria={m.t("ui.building.skin.title")} onpress={() => (sub = "skin")}><Glyph kind="skin" size={40} tint="var(--accent)" /></Btn>{/if}
        {#if source.openEditor && view.actions.some((a) => a.open && a.key === "creation_editor")}<Btn aria={m.t("ui.editor.enter")} onpress={() => source.openEditor?.()}><EditorGlyph kind="parts" size={40} /></Btn>{/if}
      </div>

      <div class="actions" role="group" aria-label={m.t("ui.building.actions")}>
        {#each view.actions as a (a.key)}
          <button type="button" class="action" data-action={a.key} class:locked={!a.open} class:shake={shaking === a.key} aria-label={actionLabel(a.key)} onclick={() => pressAction(a)} onanimationend={() => (shaking = null)}>
            <Glyph kind={actionGlyph(a.key)} size={40} tint={a.open ? "var(--accent)" : "var(--ink-soft)"} />
            {#if !a.open}
              <span class="lv" aria-hidden="true">{#each Array(a.level) as _, i (i)}<span class="dot sm" class:on={i < view.level}></span>{/each}</span>
            {/if}
          </button>
        {/each}
      </div>

      {#if view.specs.length}
        <div class="specs" role="radiogroup" aria-label={m.t("ui.building.spec.switch")}>
          {#each view.specs as s (s.key)}
            <button type="button" role="radio" class="spec" class:on={s.current} class:pick={specPick === s.key} aria-checked={s.current || specPick === s.key} aria-label={m.t(s.nameKey)} onclick={() => !s.current && (specPick = specPick === s.key ? null : s.key)}>
              <Glyph kind="specialize" size={36} tint={s.current ? "var(--valid)" : "var(--ink-soft)"} />
              <span class="spec-acts">{#each s.actions as k (k)}<Glyph kind={actionGlyph(k)} size={22} tint="var(--ink-soft)" />{/each}</span>
              <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(s.nameKey)}</span>
            </button>
          {/each}
        </div>
        {#if pickedSpec}
          <div class="switch">
            {#each pickedSpec.switchCost as c (c.id)}<Need line={c} />{/each}
            <Btn aria={m.t("ui.building.spec.apply")} variant="confirm" sleep={pickedSpec.switchCost.some((c) => c.have < c.need)} onpress={() => applySpec(pickedSpec)}><Icon id="confirm" size={40} /></Btn>
          </div>
        {/if}
      {/if}
    {/if}
  {/if}
</section>

<style>
  .bld {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .placeholder {
    display: grid;
    place-items: center;
    min-block-size: 140px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .pic {
    display: grid;
    place-items: center;
    inline-size: 72px;
    block-size: 72px;
    flex: none;
    border-radius: 20px;
    background: var(--paper);
    overflow: hidden;
  }
  .pic img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: contain;
  }
  .meta {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 6px;
    min-inline-size: 0;
  }
  .name {
    font-weight: 700;
  }
  .dots,
  .lv {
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
  .dot.sm {
    inline-size: 7px;
    block-size: 7px;
    border-width: 1.5px;
  }
  .lv {
    gap: 3px;
  }
  .dot.on {
    border: 0;
    background: var(--accent);
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .action {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    inline-size: 64px;
    block-size: 64px;
    padding: 0;
    border: 0;
    border-radius: 20px;
    background: var(--accent-soft);
    color: var(--ink);
    cursor: pointer;
    touch-action: manipulation;
    transition: transform 90ms ease-out;
  }
  .action:active {
    transform: scale(0.92);
  }
  .action.shake {
    animation: bld-shake 320ms ease-in-out;
  }
  @keyframes bld-shake {
    0%,
    100% {
      transform: translateX(0);
    }
    25% {
      transform: translateX(-6px);
    }
    75% {
      transform: translateX(6px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .action,
    .action.shake {
      animation: none;
      transition: none;
    }
  }
  .action.locked {
    background: var(--line);
    opacity: 0.7;
  }
  .skins {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }
  .skin {
    display: grid;
    place-items: center;
    inline-size: 64px;
    block-size: 64px;
    padding: 0;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .skin.on {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .specs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .spec {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-block-size: 80px;
    padding: 8px;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    color: var(--ink);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .spec.on {
    box-shadow: 0 0 0 3px var(--valid), var(--shadow);
  }
  .spec.pick {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .spec-acts {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 3px;
  }
  .switch {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }
</style>
