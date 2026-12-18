<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import CameraTools from "../../components/CameraTools.svelte";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import { PALETTE_TONES, TONES } from "../../icons/shapes";
  import type { PanelProps } from "../registry";
  import EditorGlyph from "./EditorGlyph.svelte";
  import Pict from "./Pict.svelte";
  import ToolsOverlay from "../editor-tools/ToolsOverlay.svelte";
  import { toolsPortOf } from "../editor-tools/model";
  import { editorPortOf, jarOf, PICT_CATEGORIES, PICTOGRAMS, toneColorIx, toneOfColorIx, TONE_COUNT, type EditorView } from "./model";

  // Creation editor, Easy Build (docs/14 §3.3, docs/66 İP-10): a frameless overlay. The scene (3D) lives on the game
  // side and listens to canvas events itself; here there are only the 6 buttons, the shelf, the jar, the support
  // warning and Finish -> emblem picker. Completable without text; core targets are 64 dp.
  let { args }: PanelProps = $props();
  const m = useModel();
  const port = untrack(() => editorPortOf(args));
  let view = $state.raw<EditorView | null>(null);
  let drawer = $state<"none" | "parts" | "paint">("none");
  let emblem = $state(false);
  let slots = $state<(string | null)[]>([null, null, null]);
  let cat = $state(0);
  let sleepHint = $state(0);
  let folded = $state(false);
  let shake = $state(0);
  let lastNudge = 0;

  $effect(() => port?.subscribe((v) => (view = v)));

  $effect(() => {
    const n = view?.nudge ?? 0;
    if (n !== lastNudge) {
      lastNudge = n;
      shake++;
    }
  });

  const jar = $derived(jarOf(view?.parts ?? 0, view?.max ?? 1));
  const dragging = $derived(view?.drag !== undefined && view.drag !== "none");

  // --- Part shelf: tap = attach, drag = move into the scene --------------------------------
  let tile: { key: string; id: number; x0: number; y0: number; started: boolean } | null = null;

  function tileDown(e: PointerEvent, key: string) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    tile = { key, id: e.pointerId, x0: e.clientX, y0: e.clientY, started: false };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Events still arrive even without capture.
    }
  }
  function tileMove(e: PointerEvent) {
    const t = tile;
    if (!t || e.pointerId !== t.id || !port) return;
    const dx = e.clientX - t.x0;
    const dy = e.clientY - t.y0;
    // An upward pull is a drag; horizontal scrolling moves through the shelf.
    if (!t.started && Math.hypot(dx, dy) > 12 && (dy < -6 || Math.abs(dy) > Math.abs(dx))) {
      t.started = true;
      port.dragShelf(t.key, "start", e.clientX, e.clientY);
    }
    if (t.started) port.dragShelf(t.key, "move", e.clientX, e.clientY);
  }
  function tileUp(e: PointerEvent) {
    const t = tile;
    if (!t || e.pointerId !== t.id || !port) return;
    tile = null;
    if (t.started) port.dragShelf(t.key, "end", e.clientX, e.clientY);
    else if (Math.hypot(e.clientX - t.x0, e.clientY - t.y0) <= 12) port.tapShelf(t.key);
  }
  function tileCancel(e: PointerEvent) {
    const t = tile;
    if (!t || e.pointerId !== t.id) return;
    tile = null;
    if (t.started) port?.dragShelf(t.key, "cancel", e.clientX, e.clientY);
  }
  function tileKey(e: KeyboardEvent, key: string) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      port?.tapShelf(key);
    }
  }

  // --- Finish -> emblem ----------------------------------------------------------------
  function pressFinish() {
    if (!port || !view) return;
    if (!view.canFinish) {
      sleepHint++;
      port.finish(null);
      return;
    }
    slots = [...view.suggest];
    cat = 0;
    emblem = true;
    drawer = "none";
  }
  function pickPict(name: string) {
    const i = slots.indexOf(null);
    if (i >= 0) slots[i] = name;
    else slots = [slots[1] ?? null, slots[2] ?? null, name];
  }
  function confirmEmblem() {
    if (!port || !view) return;
    const out: string[] = slots.filter((s): s is string => !!s);
    // Empty slots are filled with suggestions: a child can confirm without choosing anything.
    for (const s of [...view.suggest, ...PICTOGRAMS]) {
      if (out.length >= 3) break;
      if (!out.includes(s)) out.push(s);
    }
    emblem = false;
    port.finish([out[0]!, out[1]!, out[2]!]);
  }

  const swatch = (i: number) => TONES[PALETTE_TONES[i]!][1];
  const blockedKey = $derived(view?.blocked === "orphan" ? "ui.editor.finish.orphan" : "ui.editor.finish.empty");
  const ideaRef = $derived(view?.idea ? (view.shelf.find((s) => s.key === view!.idea!.part)?.ref ?? null) : null);
</script>

{#if port && view}
  {@const v = view}
  <div class="ed" role="group" aria-label={m.t("ui.editor.title")}>
    <div class="left">
      <button type="button" class="tool fold" aria-pressed={!folded} aria-label={m.t("ui.editor.fold")} onclick={() => (folded = !folded)}>
        <span class="chev" class:down={folded} aria-hidden="true"></span>
      </button>
      <IconButton icon="undo" size={52} aria={m.t("ui.editor.undo")} label={m.t("ui.editor.undo")} sleep={!v.canUndo} onpress={() => v.canUndo && port.undo()} />
      {#if v.canRedo}
        <IconButton icon="redo" size={52} aria={m.t("ui.editor.redo")} label={m.t("ui.editor.redo")} onpress={() => port.redo()} />
      {/if}
      {#if !folded}
        <div class="strip" role="toolbar" aria-label={m.t("ui.editor.title")}>
<button type="button" class="tool" class:on={drawer === "parts"} aria-pressed={drawer === "parts"} aria-label={m.t("ui.editor.tool.parts")} onclick={() => (drawer = drawer === "parts" ? "none" : "parts")}>
<EditorGlyph kind="parts" size={32} />
</button>
<button type="button" class="tool" class:on={drawer === "paint"} aria-pressed={drawer === "paint"} aria-label={m.t("ui.editor.tool.paint")} onclick={() => (drawer = drawer === "paint" ? "none" : "paint")}>
<Icon id="color" size={32} />
</button>
<button type="button" class="tool" class:sleep={!v.selected} aria-disabled={!v.selected} aria-label={m.t("ui.editor.tool.rotate")} onclick={() => v.selected && port.rotate()}>
<Icon id="rotate" size={32} />
</button>
<button type="button" class="tool" class:sleep={!v.selected} aria-disabled={!v.selected} aria-label={m.t("ui.editor.tool.remove")} onclick={() => v.selected && port.remove()}>
<Icon id="delete" size={32} />
</button>
</div>
      {/if}
    </div>

    {#key shake}
      <div class="jar" class:shake={shake > 0} role="img" aria-label={jar.state === "full" ? m.t("ui.editor.jar.full") : m.t("ui.editor.jar", { n: v.parts, max: v.max })}>
        <EditorGlyph kind="jar" size={56} tint="var(--ink)" fill={jar.fill} state={jar.state} />
      </div>
    {/key}

    {#if v.free}
      <div class="freemark" role="img" aria-label={m.t("ui.editor.free")}>
        <EditorGlyph kind="free" size={36} tint="var(--ink)" />
      </div>
    {/if}

    <div class="right">
      {#if !folded}
        <button type="button" class="plain64" aria-label={m.t("ui.editor.idea")} onclick={() => port.idea()}>
          <EditorGlyph kind="idea" size={32} tint="var(--ink)" />
        </button>
      {/if}
      {#key sleepHint}
        <IconButton icon="confirm" size={52} variant="confirm" aria={m.t("ui.editor.finish")} label={m.t("ui.editor.finish")} sleep={!v.canFinish} attention={v.canFinish && v.parts >= 6} onpress={pressFinish} />
      {/key}
      <IconButton icon="close" size={52} variant="cancel" aria={m.t("ui.editor.back")} label={m.t("ui.editor.back")} onpress={() => port.leave()} />
    </div>

    <CameraTools onop={(op) => port.camera?.(op)} />

    {#if v.idea}
      {@const idea = v.idea}
      <div class="idea" role="img" aria-label={m.t("ui.editor.idea.card", { color: String(idea.tone + 1), part: m.has(`item.${ideaRef}.name`) ? m.t(`item.${ideaRef}.name`) : "", topic: m.t(`ui.editor.pict.${idea.topic}`) })}>
        <span class="dot" style:background={swatch(idea.tone)}></span>
        {#if ideaRef && m.thumbnail(ideaRef, 64)}<img src={m.thumbnail(ideaRef, 64)} alt="" draggable="false" />{:else}<EditorGlyph kind="parts" size={40} />{/if}
        <Pict kind={idea.topic} size={40} />
      </div>
    {/if}

    {#if v.orphans > 0 && !emblem}
      <div class="orphan" role="alert" aria-label={m.t("ui.editor.orphan", { n: v.orphans })}>
        <span class="dots" aria-hidden="true">{#each Array(Math.min(v.orphans, 5)) as _, i (i)}<span class="pd"></span>{/each}</span>
        <IconButton icon="undo" size={64} aria={m.t("ui.editor.undo")} label="" sleep={!v.canUndo} onpress={() => port.undo()} />
        <button type="button" class="plain64" aria-label={m.t("ui.editor.fix.drop")} onclick={() => port.dropToGround()}><EditorGlyph kind="drop" size={44} tint="var(--ink)" /></button>
        <button type="button" class="plain64" aria-label={m.t("ui.editor.fix.support")} onclick={() => port.addSupport()}><EditorGlyph kind="support" size={44} /></button>
      </div>
    {/if}

    {#if toolsPortOf(port.tools)}
      <ToolsOverlay tools={toolsPortOf(port.tools)!} {folded} />
    {/if}

    <div class="bottom" class:faded={dragging}>
      {#if drawer === "parts"}
        <div class="shelf" role="listbox" aria-label={m.t("ui.editor.shelf")}>
          {#each v.shelf as it (it.key)}
            <div
              class="tile"
              role="option"
              aria-selected="false"
              aria-label={m.has(it.nameKey) ? m.t(it.nameKey) : it.key}
              tabindex="0"
              onpointerdown={(e) => tileDown(e, it.key)}
              onpointermove={tileMove}
              onpointerup={tileUp}
              onpointercancel={tileCancel}
              onkeydown={(e) => tileKey(e, it.key)}
            >
              {#if m.thumbnail(it.ref, 96)}<img src={m.thumbnail(it.ref, 96)} alt="" draggable="false" />{:else}<EditorGlyph kind="parts" size={48} />{/if}
              <span class="mi-label cap" class:hidden={!m.settings.labels}>{m.has(it.nameKey) ? m.t(it.nameKey) : ""}</span>
            </div>
          {/each}
        </div>
      {:else if drawer === "paint"}
        <div class="palette" role="radiogroup" aria-label={m.t("ui.editor.palette")}>
          {#each Array(TONE_COUNT) as _, i (i)}
            {@const on = v.color !== null && toneOfColorIx(v.color) === i}
            <button type="button" class="sw" class:on role="radio" aria-checked={on} aria-label={m.t("ui.editor.color", { n: i + 1 })} style:background={swatch(i)} onclick={() => port.paint(toneColorIx(i))}></button>
          {/each}
        </div>
      {/if}
    </div>

    {#if emblem}
      <div class="emblem" role="dialog" aria-modal="true" aria-label={m.t("ui.editor.emblem.title")}>
        <div class="sheet">
          <div class="slots">
            {#each slots as s, i (i)}
              <button type="button" class="slot" class:filled={!!s} aria-label={s ? m.t("ui.editor.emblem.slot", { n: i + 1 }) : m.t("ui.editor.emblem.slot_empty", { n: i + 1 })} onclick={() => (slots[i] = null)}>
                {#if s}<Pict kind={s} size={56} />{/if}
              </button>
            {/each}
          </div>
          <div class="cats" role="tablist" aria-label={m.t("ui.editor.emblem.title")}>
            {#each PICT_CATEGORIES as c, i (c.id)}
              <button type="button" class="cat" class:on={cat === i} role="tab" aria-selected={cat === i} aria-label={m.t(`ui.editor.emblem.category.${c.id}`)} onclick={() => (cat = i)}>
                <Pict kind={c.items[0]!} size={36} />
              </button>
            {/each}
          </div>
          <div class="picts">
            {#each PICT_CATEGORIES[cat]!.items as name (name)}
              <button type="button" class="pick" aria-label={m.t(`ui.editor.pict.${name}`)} onclick={() => pickPict(name)}><Pict kind={name} size={56} /></button>
            {/each}
          </div>
          <div class="acts">
            <IconButton icon="close" size={64} variant="cancel" aria={m.t("ui.editor.emblem.cancel")} label={m.t("ui.editor.emblem.cancel")} onpress={() => (emblem = false)} />
            <IconButton icon="confirm" size={64} variant="confirm" aria={m.t("ui.editor.emblem.confirm")} label={m.t("ui.editor.emblem.confirm")} onpress={confirmEmblem} />
          </div>
        </div>
      </div>
    {/if}

    {#if sleepHint > 0 && !v.canFinish}
      <span class="sr-only" role="status">{m.t(blockedKey)}</span>
    {/if}
  </div>
{/if}

<style>
  /* While the editor is open, the island UI is hidden (isolated scene, docs/14 §3.2). */
  :global(.minik-ui:has([data-panel="editor"]) .top),
  :global(.minik-ui:has([data-panel="editor"]) .dock),
  :global(.minik-ui:has([data-panel="editor"]) .hud-slots) {
    visibility: hidden;
  }
  .ed {
    position: absolute;
    inset: 0;
    pointer-events: none;
    padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
    box-sizing: border-box;
    color: var(--ink);
  }
  .ed > * {
    pointer-events: auto;
  }
  .left,
  .right {
    position: absolute;
    top: max(12px, env(safe-area-inset-top));
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .left {
    inset-inline-start: max(12px, env(safe-area-inset-left));
  }
  .right {
    inset-inline-end: max(12px, env(safe-area-inset-right));
    align-items: center;
  }
  .jar {
    position: absolute;
    top: max(12px, env(safe-area-inset-top));
    inset-inline-start: 50%;
    transform: translateX(-50%);
    display: grid;
    place-items: center;
    inline-size: 64px;
    block-size: 64px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    pointer-events: none;
  }
  .freemark {
    position: absolute;
    top: max(20px, env(safe-area-inset-top));
    inset-inline-start: calc(50% + 44px);
    display: grid;
    place-items: center;
    inline-size: 44px;
    block-size: 44px;
    border-radius: 14px;
    background: color-mix(in srgb, var(--paper, #fffdf8) 85%, transparent);
    pointer-events: none;
  }
  .jar.shake {
    animation: ed-shake 420ms ease-out;
  }
  .plain64 {
    display: grid;
    place-items: center;
    inline-size: 52px;
    block-size: 52px;
    padding: 0;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
    color: var(--ink);
  }
  .idea {
    position: absolute;
    top: calc(max(12px, env(safe-area-inset-top)) + 72px);
    inset-inline-start: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border-radius: 18px;
    background: var(--paper);
    box-shadow: var(--shadow);
    pointer-events: none;
  }
  .idea .dot {
    inline-size: 28px;
    block-size: 28px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 2px rgba(0, 0, 0, 0.08);
  }
  .idea img {
    inline-size: 40px;
    block-size: 40px;
    object-fit: contain;
  }
  .orphan {
    position: absolute;
    bottom: calc(max(12px, env(safe-area-inset-bottom)) + 100px);
    inset-inline: calc(max(12px, env(safe-area-inset-left)) + 68px) calc(max(12px, env(safe-area-inset-right)) + 68px);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 8px;
    border-radius: 24px;
    background: color-mix(in srgb, var(--float, #8e63d9) 22%, var(--paper));
    box-shadow: 0 0 0 3px var(--float, #8e63d9), var(--shadow);
  }
  .dots {
    display: inline-flex;
    gap: 4px;
  }
  .pd {
    inline-size: 14px;
    block-size: 14px;
    border-radius: 50%;
    background: var(--float, #8e63d9);
  }
  .bottom {
    position: absolute;
    inset-inline: calc(max(12px, env(safe-area-inset-left)) + 68px) calc(max(12px, env(safe-area-inset-right)) + 68px);
    bottom: max(12px, env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 8px;
    pointer-events: none;
  }
  .bottom > * {
    pointer-events: auto;
  }
  .bottom.faded > .shelf {
    opacity: 0.25;
  }
  .strip {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .fold .chev {
    inline-size: 12px;
    block-size: 12px;
    border-inline-end: 4px solid var(--ink);
    border-block-end: 4px solid var(--ink);
    transform: rotate(135deg);
  }
  .fold .chev.down {
    transform: rotate(-45deg);
  }
  .tool {
    display: grid;
    place-items: center;
    inline-size: 52px;
    block-size: 52px;
    padding: 0;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
    color: var(--ink);
  }
  .tool.on {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .tool.sleep {
    opacity: 0.45;
    background: var(--line);
  }
  .shelf {
    display: flex;
    gap: 8px;
    padding: 8px;
    overflow-x: auto;
    border-radius: 24px;
    background: var(--cream);
    box-shadow: var(--shadow);
    touch-action: pan-x;
    scrollbar-width: none;
  }
  .tile {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    inline-size: 76px;
    min-block-size: 76px;
    padding: 4px;
    box-sizing: border-box;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: grab;
    user-select: none;
    touch-action: pan-x;
  }
  .tile img {
    inline-size: 60px;
    block-size: 60px;
    object-fit: contain;
    pointer-events: none;
  }
  .tile .cap {
    font-size: 11px;
  }
  .palette {
    display: grid;
    /* 3 columns: fits the remaining 168 dp between the two side columns (320 dp screen) without spilling onto the side buttons. */
    grid-template-columns: repeat(3, 48px);
    gap: 8px;
    justify-content: center;
    padding: 4px;
    border-radius: 24px;
    background: var(--cream);
    box-shadow: var(--shadow);
    align-self: center;
  }
  .sw {
    inline-size: 48px;
    block-size: 48px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    box-shadow: inset 0 0 0 3px rgba(0, 0, 0, 0.08), var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .sw.on {
    box-shadow: 0 0 0 4px var(--ink), var(--shadow);
  }
  .emblem {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: rgba(74, 63, 58, 0.35);
  }
  .sheet {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    inline-size: min(100% - 24px, 360px);
    box-sizing: border-box;
    padding: 16px;
    border-radius: 28px;
    background: var(--cream);
    box-shadow: var(--shadow);
  }
  .slots,
  .picts,
  .acts {
    display: flex;
    gap: 10px;
    justify-content: center;
  }
  .slot {
    display: grid;
    place-items: center;
    inline-size: 72px;
    block-size: 72px;
    padding: 0;
    border: 3px dashed var(--ink-soft);
    border-radius: 22px;
    background: var(--paper);
    cursor: pointer;
    touch-action: manipulation;
  }
  .slot.filled {
    border-style: solid;
    border-color: var(--valid);
  }
  .cats {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
  }
  .cat {
    display: grid;
    place-items: center;
    inline-size: 48px;
    block-size: 48px;
    padding: 0;
    border: 0;
    border-radius: 16px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .cat.on {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .pick {
    display: grid;
    place-items: center;
    inline-size: 76px;
    block-size: 76px;
    padding: 0;
    border: 0;
    border-radius: 22px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  @keyframes ed-shake {
    0%,
    100% {
      transform: translateX(-50%);
    }
    25% {
      transform: translateX(calc(-50% - 6px));
    }
    75% {
      transform: translateX(calc(-50% + 6px));
    }
  }
  :global(.minik-ui.rm) .jar.shake {
    animation: none;
  }
</style>
