<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import Glyph from "./Glyph.svelte";
  import PetGlyph from "./PetGlyph.svelte";
  import {
    applyOutfitCmd,
    colorCmd,
    cosmeticCmd,
    equipCmd,
    isMeSource,
    levelPips,
    nextSaveIndex,
    petModeCmd,
    saveOutfitCmd,
    withChannel,
    type MeView,
    type PetMode,
  } from "./me-model";
  import type { UiCommand } from "../../types";

  // Me panel (docs/66 İP-05, docs/13 §3.11): the mirror in the middle, outfit slots, a pictured slot strip,
  // a part grid (each tile a render worn on the mannequin), color circles; Affinities; Pets.
  // Completable without text: every choice is a picture; core targets are 64 dp.
  let { args }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isMeSource(args["source"]) ? args["source"] : null));

  type Tab = "wardrobe" | "affinities" | "pets";
  const TARGET = 64;
  const MODES: readonly PetMode[] = ["follow", "roam", "rest"];

  let view = $state.raw<MeView | null>(source?.view() ?? null);
  let thumbRev = $state(0);
  let tab = $state<Tab>("wardrobe");
  let slot = $state<string>(untrack(() => view?.slots[0]?.slot ?? "skin"));
  let channel = $state(0);
  let overwrite = $state(false);
  let petSlot = $state<Record<number, string | null>>({});

  $effect(() => {
    if (!source) return;
    const offs = [source.subscribe((v) => (view = v)), source.onThumb(() => thumbRev++)];
    return () => offs.forEach((f) => f());
  });

  const img = (key: string | null): string | null => {
    void thumbRev;
    return key && source ? source.thumb(key) : null;
  };

  // The mirror shows the old look until the new one is baked (so no blank frame flickers).
  let mirrorUrl = $state<string | null>(null);
  $effect(() => {
    const u = view ? img(view.mirror) : null;
    if (u) mirrorUrl = u;
  });

  const current = $derived(view?.slots.find((s) => s.slot === slot) ?? null);
  const channels = $derived(slot === "skin" ? (view ? [view.skin] : []) : (current?.channels ?? []));
  const ch = $derived(channels[Math.min(channel, Math.max(0, channels.length - 1))] ?? null);

  function send(cmd: UiCommand): boolean {
    return m.deps.controller.dispatch(cmd).ok;
  }

  function pickSlot(s: string) {
    slot = s;
    channel = 0;
  }

  function pickColor(ix: number) {
    if (!view) return;
    if (slot === "skin") send(colorCmd("skin", [ix]));
    else if (current) send(colorCmd(slot, withChannel(current.channels, Math.min(channel, current.channels.length - 1), ix)));
  }

  function pressSave() {
    if (!view) return;
    const i = nextSaveIndex(view.outfits);
    if (i !== null) {
      send(saveOutfitCmd(i, view.outfits.length));
      overwrite = false;
    } else if (!view.outfits.some((o) => o.current)) overwrite = !overwrite;
  }

  function pressOutfit(index: number, filled: boolean) {
    if (!view) return;
    if (overwrite || !filled) {
      // Tapping an empty slot also saves (only the next empty slot is accepted; no gaps are left).
      send(saveOutfitCmd(filled ? index : (nextSaveIndex(view.outfits) ?? index), view.outfits.length));
      overwrite = false;
      return;
    }
    send(applyOutfitCmd(index));
  }

  const swatchCss = (ix: number) => ch?.options.find((o) => o.ix === ix)?.css ?? "transparent";
</script>

<section class="me" aria-label={m.t("ui.icon.nav.me")}>
  {#if !view}
    <div class="placeholder"><Icon id="me" size={48} /></div>
  {:else}
    <div class="tabs" role="tablist">
      <button type="button" role="tab" class="tab" aria-selected={tab === "wardrobe"} aria-label={m.t("ui.me.tab.wardrobe")} onclick={() => (tab = "wardrobe")}>
        {#if mirrorUrl}<img src={mirrorUrl} alt="" draggable="false" />{:else}<Icon id="me" size={40} />{/if}
      </button>
      <button type="button" role="tab" class="tab" aria-selected={tab === "affinities"} aria-label={m.t("ui.me.tab.affinities")} onclick={() => (tab = "affinities")}>
        <Glyph kind="stars" size={40} tint="var(--honey, #f2b84b)" />
      </button>
      <button type="button" role="tab" class="tab" aria-selected={tab === "pets"} aria-label={m.t("ui.me.tab.pets")} onclick={() => (tab = "pets")}>
        <PetGlyph species="cat" colors={["#d9a066", "#b9773f", "#e8857a"]} size={44} />
      </button>
    </div>

    {#if tab === "wardrobe"}
      <div class="mirror" aria-label={m.t("ui.me.mirror")} role="img">
        {#key mirrorUrl}
          {#if mirrorUrl}
            <img class="look" class:hop={!m.reducedMotion} src={mirrorUrl} alt="" draggable="false" />
          {:else}
            <span class="look-wait"><Icon id="me" size={64} /></span>
          {/if}
        {/key}
      </div>

      <div class="outfits" role="group" aria-label={m.t("ui.me.outfit.group")}>
        {#each view.outfits as o (o.index)}
          <button
            type="button"
            class="tile outfit"
            class:on={o.current}
            class:target={overwrite}
            style:--t="{TARGET}px"
            aria-label={o.thumb ? m.t("ui.me.outfit.slot", { n: o.index + 1 }) : m.t("ui.me.outfit.empty")}
            aria-pressed={o.current}
            onclick={() => pressOutfit(o.index, o.thumb !== null)}
          >
            {#if o.thumb && img(o.thumb)}<img src={img(o.thumb)} alt="" draggable="false" />{:else if o.thumb}<Icon id="me" size={36} />{:else}<Glyph kind="empty" size={36} tint="var(--ink-soft)" />{/if}
          </button>
        {/each}
        <IconButton icon="stash" size={TARGET} variant={overwrite ? "danger" : "plain"} armed={overwrite} sleep={view.outfits.some((o) => o.current)} label={m.t("ui.me.outfit.save")} onpress={pressSave} />
      </div>

      <div class="strip" role="tablist" aria-label={m.t("ui.me.slots")}>
        <button type="button" role="tab" class="tile" class:on={slot === "skin"} style:--t="{TARGET}px" aria-selected={slot === "skin"} aria-label={m.t("ui.me.slot.skin")} onclick={() => pickSlot("skin")}>
          <span class="dot-big" style:background={view.skin.options.find((o) => o.ix === view!.skin.ix)?.css ?? "transparent"}></span>
        </button>
        {#each view.slots as s (s.slot)}
          <button type="button" role="tab" class="tile" class:on={slot === s.slot} class:bare={!s.equipped} style:--t="{TARGET}px" aria-selected={slot === s.slot} aria-label={m.t(`ui.me.slot.${s.slot}`)} onclick={() => pickSlot(s.slot)}>
            {#if img(s.thumb)}<img src={img(s.thumb)} alt="" draggable="false" />{:else}<span class="dot-big wait"></span>{/if}
          </button>
        {/each}
      </div>

      {#if current}
        <div class="grid" role="listbox" aria-label={m.t(`ui.me.slot.${current.slot}`)}>
          {#if !current.required}
            <button type="button" role="option" class="tile part" class:on={!current.equipped} aria-selected={!current.equipped} aria-label={m.t("ui.me.empty")} onclick={() => send(equipCmd(current.slot, null))}>
              <Glyph kind="empty" size={44} tint="var(--ink-soft)" />
            </button>
          {/if}
          {#each current.parts as p (p.id)}
            <button
              type="button"
              role="option"
              class="tile part"
              class:on={current.equipped === p.id}
              class:locked={!p.owned}
              aria-selected={current.equipped === p.id}
              aria-disabled={!p.owned}
              aria-label={m.t(p.nameKey)}
              onclick={() => p.owned && send(equipCmd(current.slot, p.id))}
            >
              {#if img(p.thumb)}<img src={img(p.thumb)} alt="" draggable="false" />{:else}<span class="dot-big wait"></span>{/if}
              {#if !p.owned}<span class="lock"><Glyph kind="lock" size={22} tint="var(--ink-soft)" /></span>{/if}
            </button>
          {/each}
        </div>
      {/if}

      {#if ch}
        <div class="colors">
          {#if channels.length > 1}
            <div class="channels" role="tablist" aria-label={m.t("ui.icon.edit.color")}>
              {#each channels as c, i (i)}
                <button type="button" role="tab" class="chan" class:on={i === channel} style:--t="{TARGET}px" aria-selected={i === channel} aria-label={m.t("ui.me.color.channel", { n: i + 1 })} onclick={() => (channel = i)}>
                  <span class="dot-big" style:background={c.options.find((o) => o.ix === c.ix)?.css ?? "transparent"}></span>
                </button>
              {/each}
            </div>
          {/if}
          <div class="swatches" role="listbox" aria-label={m.t("ui.icon.edit.color")}>
            {#each ch.options as o (o.ix)}
              <button type="button" role="option" class="swatch" class:on={o.ix === ch.ix} style:--t="{TARGET}px" aria-selected={o.ix === ch.ix} aria-label={m.t("ui.me.color.swatch", { n: o.ix })} onclick={() => pickColor(o.ix)}>
                <span style:background={swatchCss(o.ix)}></span>
              </button>
            {/each}
          </div>
        </div>
      {/if}
    {:else if tab === "affinities"}
      <ul class="affinities">
        {#each view.affinities as a (a.id)}
          <li aria-label={m.t("ui.me.affinity.level", { name: m.t(a.labelKey), level: a.level })}>
            <span class="aff-glyph" style:--tint={a.tint}><Glyph kind={a.id} size={36} tint={a.tint} /></span>
            <span class="aff-body" aria-hidden="true">
              <span class="pips">{#each levelPips(a.level) as on, i (i)}<span class="pip" class:on style:--tint={a.tint}></span>{/each}</span>
              <span class="bar"><span class="fill" style:inline-size="{a.fill / 10}%" style:background={a.tint}></span></span>
            </span>
            <span class="aff-name mi-label" class:hidden={!m.settings.labels}>{m.t(a.labelKey)}</span>
          </li>
        {/each}
      </ul>
    {:else}
      <div class="pets">
        {#if view.pets.length === 0}
          <div class="placeholder" aria-label={m.t("ui.me.pet.none")} role="img"><PetGlyph species="cat" colors={[]} silhouette size={96} /></div>
        {/if}
        {#each view.pets as p (p.nameKey)}
          <div class="pet" class:stranger={!p.owned} aria-label={m.t(p.nameKey)} role="group">
            <span class="portrait"><PetGlyph species={p.species} colors={p.colors} silhouette={!p.owned} size={72} /></span>
            {#if !p.owned}
              <span class="path" aria-label={m.t("ui.me.pet.path")} role="img">
                {#each Array(p.steps) as _, i (i)}<span class="pip big" class:on={i < p.step} style:--tint="var(--valid)"></span>{/each}
              </span>
            {:else}
              <span class="modes" role="radiogroup" aria-label={m.t(p.nameKey)}>
                {#each MODES as md (md)}
                  <button type="button" role="radio" class="mode" class:on={p.mode === md} style:--t="{TARGET}px" aria-checked={p.mode === md} aria-label={m.t(`ui.me.pet.mode.${md}`)} onclick={() => send(petModeCmd(p.uid, md))}>
                    <Glyph kind={md} size={36} tint="var(--ink)" />
                  </button>
                {/each}
              </span>
              <span class="bond" aria-hidden="true">{#each Array(5) as _, i (i)}<span class="pip" class:on={i < p.bond} style:--tint="var(--accent)"></span>{/each}</span>
              {#if p.cosmetics.length}
                <span class="cosmetics">
                  {#each p.cosmetics as c (c.slot)}
                    <button
                      type="button"
                      class="tile cos"
                      class:on={petSlot[p.uid] === c.slot}
                      class:locked={c.locked}
                      style:--t="{TARGET}px"
                      aria-disabled={c.locked}
                      aria-label={m.t(`ui.me.pet.cosmetic.${c.slot}`)}
                      onclick={() => !c.locked && (petSlot = { ...petSlot, [p.uid]: petSlot[p.uid] === c.slot ? null : c.slot })}
                    >
                      {#if c.locked}<Glyph kind="lock" size={30} tint="var(--ink-soft)" />{:else if c.equipped && img(c.options.find((o) => o.id === c.equipped)?.thumb ?? null)}<img src={img(c.options.find((o) => o.id === c.equipped)?.thumb ?? null)} alt="" />{:else}<Glyph kind={c.equipped ? "dot" : "empty"} size={30} tint="var(--ink-soft)" />{/if}
                    </button>
                  {/each}
                </span>
                {@const open = p.cosmetics.find((c) => c.slot === petSlot[p.uid] && !c.locked)}
                {#if open}
                  <span class="cos-options" role="listbox" aria-label={m.t(`ui.me.pet.cosmetic.${open.slot}`)}>
                    <button type="button" role="option" class="tile cos" class:on={!open.equipped} style:--t="{TARGET}px" aria-selected={!open.equipped} aria-label={m.t("ui.me.empty")} onclick={() => send(cosmeticCmd(p.uid, open.slot, null))}>
                      <Glyph kind="empty" size={30} tint="var(--ink-soft)" />
                    </button>
                    {#each open.options as o (o.id)}
                      <button type="button" role="option" class="tile cos" class:on={open.equipped === o.id} style:--t="{TARGET}px" aria-selected={open.equipped === o.id} aria-label={m.t(`ui.me.pet.cosmetic.${open.slot}`)} onclick={() => send(cosmeticCmd(p.uid, open.slot, o.id))}>
                        {#if img(o.thumb)}<img src={img(o.thumb)} alt="" />{:else}<Glyph kind="dot" size={30} tint="var(--ink-soft)" />{/if}
                      </button>
                    {/each}
                  </span>
                {/if}
              {/if}
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  {/if}
</section>

<style>
  .me {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .placeholder {
    display: grid;
    place-items: center;
    min-block-size: 160px;
  }
  .tabs {
    display: flex;
    justify-content: center;
    gap: 12px;
  }
  .tab {
    display: grid;
    place-items: center;
    inline-size: 72px;
    block-size: 64px;
    padding: 0;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    overflow: hidden;
    touch-action: manipulation;
  }
  .tab[aria-selected="true"] {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .tab img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
    object-position: 50% 8%;
    transform: scale(2.2);
    transform-origin: 50% 0;
  }
  .mirror {
    display: grid;
    place-items: center;
    block-size: 220px;
    border-radius: 24px;
    background: radial-gradient(ellipse at 50% 85%, var(--paper) 0 45%, var(--cream) 70%);
  }
  .look {
    block-size: 220px;
    inline-size: 220px;
    object-fit: contain;
  }
  .look.hop {
    animation: me-hop 420ms cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  @keyframes me-hop {
    0% {
      transform: translateY(0) scaleX(1);
    }
    35% {
      transform: translateY(-14px) scaleX(-0.2);
    }
    70% {
      transform: translateY(0) scaleX(1.04);
    }
    100% {
      transform: none;
    }
  }
  .outfits,
  .strip {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding: 4px;
    scrollbar-width: none;
  }
  .outfits {
    align-items: flex-start;
  }
  .tile {
    position: relative;
    flex: none;
    display: grid;
    place-items: center;
    inline-size: var(--t, 80px);
    block-size: var(--t, 80px);
    padding: 0;
    border: 0;
    border-radius: 16px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    overflow: hidden;
    touch-action: manipulation;
    transition: transform 120ms ease-out;
  }
  .tile:active {
    transform: scale(0.94);
  }
  .tile:focus-visible,
  .swatch:focus-visible,
  .chan:focus-visible,
  .mode:focus-visible,
  .tab:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .tile.on {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .tile.bare {
    opacity: 0.6;
  }
  .tile.target {
    box-shadow: 0 0 0 3px var(--block, #e07a5f), var(--shadow);
  }
  .tile img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: contain;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
    gap: 8px;
  }
  .part {
    inline-size: 100%;
    block-size: auto;
    aspect-ratio: 1;
    min-block-size: 80px;
  }
  .part.locked img {
    filter: grayscale(1) brightness(0.6) opacity(0.5);
  }
  .lock {
    position: absolute;
    inset-block-start: 4px;
    inset-inline-end: 4px;
  }
  .dot-big {
    inline-size: 60%;
    block-size: 60%;
    border-radius: 50%;
    box-shadow: inset 0 -5px 0 rgba(74, 63, 58, 0.16), inset 0 3px 0 rgba(255, 255, 255, 0.45);
  }
  .dot-big.wait {
    background: var(--line);
    opacity: 0.5;
  }
  .colors {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .channels,
  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .chan,
  .swatch,
  .mode {
    display: grid;
    place-items: center;
    inline-size: var(--t);
    block-size: var(--t);
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    cursor: pointer;
    touch-action: manipulation;
  }
  .chan {
    border-radius: 16px;
    background: var(--paper);
  }
  .chan.on {
    box-shadow: 0 0 0 3px var(--accent);
  }
  .swatch span {
    inline-size: 46px;
    block-size: 46px;
    border-radius: 50%;
    box-shadow: inset 0 -5px 0 rgba(74, 63, 58, 0.16), inset 0 3px 0 rgba(255, 255, 255, 0.45), 0 1px 3px rgba(74, 63, 58, 0.25);
    transition: transform 160ms cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  .swatch.on span {
    transform: scale(1.12);
    box-shadow: 0 0 0 3px var(--paper), 0 0 0 6px var(--accent);
  }
  .affinities {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .affinities li {
    display: grid;
    grid-template-columns: 48px 1fr;
    grid-template-rows: auto auto;
    align-items: center;
    column-gap: 10px;
  }
  .aff-glyph {
    grid-row: span 2;
    display: grid;
    place-items: center;
    inline-size: 48px;
    block-size: 48px;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .aff-body {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .aff-name {
    text-align: start;
  }
  .pips {
    display: flex;
    gap: 4px;
  }
  .pip {
    inline-size: 12px;
    block-size: 12px;
    border-radius: 50%;
    border: 2px solid var(--tint);
    box-sizing: border-box;
    opacity: 0.6;
  }
  .pip.on {
    background: var(--tint);
    opacity: 1;
  }
  .pip.big {
    inline-size: 20px;
    block-size: 20px;
  }
  .bar {
    display: block;
    block-size: 8px;
    border-radius: 4px;
    background: var(--line);
    overflow: hidden;
  }
  .fill {
    display: block;
    block-size: 100%;
    border-radius: 4px;
  }
  .pets {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .pet {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    padding: 8px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .pet.stranger {
    background: none;
    box-shadow: inset 0 0 0 2px var(--line);
  }
  .modes,
  .cosmetics,
  .cos-options,
  .path,
  .bond {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .cos-options {
    flex-basis: 100%;
    flex-wrap: wrap;
  }
  .mode {
    border-radius: 16px;
    background: var(--cream);
  }
  .mode.on {
    box-shadow: 0 0 0 3px var(--accent);
    background: var(--paper);
  }
  .cos.locked {
    opacity: 0.6;
  }
</style>
