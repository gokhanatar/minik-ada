<script lang="ts">
  import { useModel } from "../context";
  import { PALETTE_TONES, TONES } from "../icons/shapes";
  import { clampBox, RING, ringLayout } from "../ring-layout";
  import IconButton from "./IconButton.svelte";

  /**
   * Context ring (plan §5.3, docs/14 §3.5): the selected object's tools along an arc.
   * Easy: rotate, color, duplicate, store, delete (64 dp). Free: + height (56 dp).
   * Rotate: a tap is one step, press-and-hold rotates continuously (one undo step on release).
   * Delete needs two taps (destructive action confirmation; still undoable, docs/19 §3.7 rule 8).
   */
  type Tool = "rotate" | "raise" | "color" | "duplicate" | "store" | "delete";
  const m = useModel();
  const c = m.deps.controller;

  let armed = $state(false);
  let heightOpen = $state(false);
  let paletteOpen = $state(false);
  let vw = $state(typeof window === "undefined" ? 375 : window.innerWidth);
  let vh = $state(typeof window === "undefined" ? 812 : window.innerHeight);

  const tools = $derived<Tool[]>(m.easy ? ["rotate", "color", "duplicate", "store", "delete"] : ["rotate", "raise", "color", "duplicate", "store", "delete"]);
  const dims = $derived(m.easy ? RING.easy : RING.free);
  const layout = $derived(ringLayout(tools.length, dims.radius, dims.button, m.settings.handed));
  const anchored = $derived(m.placement.anchor !== null);
  const pos = $derived.by(() => {
    const a = m.placement.anchor;
    if (!a) return null;
    return clampBox(a.x - layout.cx, a.y - layout.cy, layout.width, layout.height, vw, vh, 12);
  });

  const ICON: Record<Tool, string> = { rotate: "rotate", raise: "raise", color: "color", duplicate: "duplicate", store: "store", delete: "delete" };
  const LABEL: Record<Tool, string> = {
    rotate: "ui.icon.edit.rotate",
    raise: "ui.icon.edit.height",
    color: "ui.icon.edit.color",
    duplicate: "ui.icon.edit.duplicate",
    store: "ui.icon.act.stash",
    delete: "ui.icon.act.delete",
  };

  function run(t: Tool) {
    if (t !== "delete") armed = false;
    if (t !== "raise") heightOpen = false;
    if (t !== "color") paletteOpen = false;
    switch (t) {
      case "rotate":
        c.rotate(1);
        break;
      case "raise":
        heightOpen = !heightOpen;
        break;
      case "color":
        paletteOpen = !paletteOpen;
        break;
      case "duplicate":
        c.duplicate();
        break;
      case "store":
        c.remove("store");
        break;
      case "delete":
        if (armed) {
          armed = false;
          c.remove("trash");
        } else armed = true;
        break;
    }
  }
</script>

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh} />

<div class="ring-wrap" class:anchored>
  <div
    class="ring"
    role="toolbar"
    aria-label={m.t("a11y.ring.tools")}
    style:inline-size={`${layout.width}px`}
    style:block-size={`${layout.height}px`}
    style:transform={pos ? `translate(${pos.x}px, ${pos.y}px)` : undefined}
  >
    {#each tools as t, i (t)}
      {@const s = layout.slots[i]!}
      <!-- The arc position is physical screen geometry (handedness mirrors it, text direction does not). -->
      <div class="slot" style:transform={`translate(${s.x - dims.button / 2}px, ${s.y - dims.button / 2}px)`}>
        <IconButton
          icon={ICON[t]}
          size={dims.button}
          aria={t === "delete" && armed ? m.t("a11y.ring.delete_armed") : m.t(LABEL[t])}
          variant={t === "delete" ? "danger" : "plain"}
          armed={t === "delete" && armed}
          expanded={t === "raise" ? heightOpen : t === "color" ? paletteOpen : undefined}
          onpress={() => run(t)}
          onhold={t === "rotate" ? (on: boolean) => c.rotateHold?.(1, on) : undefined}
        />
      </div>
    {/each}
    {#if heightOpen}
      <div class="height-pair" style:transform={`translate(${layout.cx - 24}px, ${layout.cy - 52}px)`}>
        <IconButton icon="raise_up" size={48} aria={m.t("ui.icon.edit.height_up")} onpress={() => c.raise(1)} />
        <IconButton icon="raise_down" size={48} aria={m.t("ui.icon.edit.height_down")} onpress={() => c.raise(-1)} />
      </div>
    {/if}
  </div>
  {#if paletteOpen}
    <div class="palette" role="group" aria-label={m.t("a11y.ring.palette")} style:--cell={m.easy ? "64px" : "48px"}>
      {#each PALETTE_TONES as tone, i (tone)}
        <button
          type="button"
          class="swatch"
          style:background={TONES[tone][1]}
          aria-label={m.t(`ui.color.${tone}`)}
          onclick={() => {
            c.recolor(i);
            paletteOpen = false;
          }}
        ></button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .ring-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    pointer-events: none;
  }
  .ring-wrap.anchored .ring {
    /* Layer tied to the 3D projection: positions are physical screen pixels (exception to docs/45 §3.9). */
    position: fixed;
    inset: 0 auto auto 0;
  }
  .ring {
    position: relative;
    flex: none;
  }
  .slot,
  .height-pair {
    position: absolute;
    inset: 0 auto auto 0;
    pointer-events: auto;
  }
  .height-pair {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .palette {
    display: flex;
    gap: 8px;
    max-inline-size: 100%;
    overflow-x: auto;
    padding: 8px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
    pointer-events: auto;
    scrollbar-width: none;
  }
  .swatch {
    flex: none;
    inline-size: var(--cell);
    block-size: var(--cell);
    border-radius: 50%;
    border: 3px solid var(--paper);
    box-shadow: 0 0 0 1.5px var(--line);
    cursor: pointer;
  }
  .swatch:focus-visible {
    outline: 3px solid var(--accent);
  }
</style>
