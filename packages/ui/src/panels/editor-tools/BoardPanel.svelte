<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import { PALETTE_TONES, TONES } from "../../icons/shapes";
  import type { PanelProps } from "../registry";
  import ToolGlyph from "./ToolGlyph.svelte";
  import { BOARD_SIZE, boardPortOf, type BoardTool, type BoardView } from "./model";

  // Drawing Board (docs/14 §3.8): full-screen 64x64 canvas; brush, eraser, bucket, stamp, symmetry, 15 colors.
  // Text-free: every button is a pictogram. OK prints the drawing onto the part; Cancel saves nothing.
  let { args }: PanelProps = $props();
  const m = useModel();
  const port = untrack(() => boardPortOf(args));
  let view = $state.raw<BoardView | null>(null);
  let canvas: HTMLCanvasElement | undefined = $state();
  let shake = $state(0);
  let active = -1;

  $effect(() => port?.subscribe((v) => (view = v)));

  const hex = (ix: number) => TONES[PALETTE_TONES[Math.floor(ix / 4) % 12]!][ix % 4]!;
  const rgb = (ix: number): [number, number, number] => {
    const h = hex(ix);
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  };

  // Draw the canvas: once each time the pixel array changes (rev).
  $effect(() => {
    const v = view;
    const cv = canvas;
    if (!v || !cv) return;
    void v.rev;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(BOARD_SIZE, BOARD_SIZE);
    const cache = new Map<number, [number, number, number]>();
    for (let i = 0; i < BOARD_SIZE * BOARD_SIZE; i++) {
      const p = v.pixels[i]!;
      if (p < 0) continue;
      let c = cache.get(p);
      if (!c) {
        c = rgb(p);
        cache.set(p, c);
      }
      img.data[i * 4] = c[0];
      img.data[i * 4 + 1] = c[1];
      img.data[i * 4 + 2] = c[2];
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });

  const at = (e: PointerEvent): [number, number] => {
    const r = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return [-1, -1];
    return [Math.floor(((e.clientX - r.left) / r.width) * BOARD_SIZE), Math.floor(((e.clientY - r.top) / r.height) * BOARD_SIZE)];
  };

  function down(e: PointerEvent) {
    if (!port || !view || active >= 0) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    active = e.pointerId;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Events still arrive even without capture.
    }
    const p = at(e);
    if (view.tool === "fill") {
      port.stroke([p], true);
      active = -1;
    } else port.stroke([p], false);
  }
  function move(e: PointerEvent) {
    if (!port || !view || e.pointerId !== active || view.tool === "stamp" || view.tool === "fill") return;
    const evs = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
    const r = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    const list = evs.length > 0 ? evs : [e];
    port.stroke(
      list.map((q) => [Math.floor(((q.clientX - r.left) / r.width) * BOARD_SIZE), Math.floor(((q.clientY - r.top) / r.height) * BOARD_SIZE)] as const),
      false,
    );
  }
  function up(e: PointerEvent) {
    if (!port || e.pointerId !== active) return;
    active = -1;
    port.stroke([], true);
  }

  const tools: ReadonlyArray<{ id: BoardTool; glyph: string }> = [
    { id: "brush", glyph: "brush" },
    { id: "eraser", glyph: "eraser" },
    { id: "fill", glyph: "fill" },
    { id: "stamp", glyph: "stamp" },
  ];
  const warn = $derived(view !== null && view.usedColors >= view.maxColors);

  function pickColor(ix: number) {
    if (!port || !view) return;
    port.setColor(ix);
    if (view.usedColors >= view.maxColors && !view.pixels.includes(ix)) shake++;
  }
</script>

{#if port && view}
  {@const v = view}
  <div class="bd" role="dialog" aria-modal="true" aria-label={m.t("ui.board.title")}>
    <div class="top">
      <div class="grp" role="radiogroup" aria-label={m.t("ui.board.tools")}>
        {#each tools as t (t.id)}
          <button type="button" class="b" class:on={v.tool === t.id} role="radio" aria-checked={v.tool === t.id} aria-label={m.t(`ui.board.tool.${t.id}`)} onclick={() => port.setTool(t.id)}>
            <ToolGlyph kind={t.glyph} size={26} />
          </button>
        {/each}
      </div>
      <div class="grp" role="radiogroup" aria-label={m.t("ui.board.size")}>
        {#each [0, 1, 2] as s (s)}
          <button type="button" class="b" class:on={v.size === s} role="radio" aria-checked={v.size === s} aria-label={m.t(`ui.board.size.${s}`)} onclick={() => port.setSize(s)}>
            <span class="dot" style:--d={`${8 + s * 7}px`}></span>
          </button>
        {/each}
      </div>
      <div class="grp" role="radiogroup" aria-label={m.t("ui.board.sym")}>
        {#each [0, 1, 2, 3] as s (s)}
          <button type="button" class="b" class:on={v.sym === s} role="radio" aria-checked={v.sym === s} aria-label={m.t(`ui.board.sym.${s}`)} onclick={() => port.setSym(s as 0 | 1 | 2 | 3)}>
            <ToolGlyph kind={`sym-${s}`} size={24} />
          </button>
        {/each}
      </div>
    </div>

    {#key shake}
      <div class="frame" class:shake={shake > 0} class:warn>
        <canvas bind:this={canvas} class="cv" width={BOARD_SIZE} height={BOARD_SIZE} aria-label={m.t("ui.board.canvas")} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}></canvas>
      </div>
    {/key}

    {#if v.tool === "stamp"}
      <div class="grp wrap" role="radiogroup" aria-label={m.t("ui.board.stamps")}>
        {#each Array(v.stampCount) as _, i (i)}
          <button type="button" class="b sm" class:on={v.stamp === i} role="radio" aria-checked={v.stamp === i} aria-label={m.t(`ui.board.stamp.${i}`)} onclick={() => port.setStamp(i)}>
            <ToolGlyph kind={`st-${i}`} size={22} />
          </button>
        {/each}
      </div>
    {/if}

    <div class="pal" role="radiogroup" aria-label={m.t("ui.board.colors")}>
      {#each Array(12) as _, t (t)}
        <button type="button" class="sw" class:on={Math.floor(v.color / 4) === t} role="radio" aria-checked={Math.floor(v.color / 4) === t} aria-label={m.t("ui.tools.color.n", { n: t + 1, v: (v.color % 4) + 1 })} style:background={hex(t * 4 + (v.color % 4))} onclick={() => pickColor(t * 4 + (v.color % 4))}></button>
      {/each}
    </div>
    <div class="grp" role="radiogroup" aria-label={m.t("ui.board.shade")}>
      {#each [0, 1, 2, 3] as s (s)}
        <button type="button" class="sw wide" class:on={v.color % 4 === s} role="radio" aria-checked={v.color % 4 === s} aria-label={m.t("ui.board.shade.n", { n: s + 1 })} style:background={hex(Math.floor(v.color / 4) * 4 + s)} onclick={() => pickColor(Math.floor(v.color / 4) * 4 + s)}></button>
      {/each}
    </div>

    <div class="acts">
      <button type="button" class="b big" class:sleep={!v.canUndo} aria-disabled={!v.canUndo} aria-label={m.t("ui.board.undo")} onclick={() => v.canUndo && port.undo()}><ToolGlyph kind="undo" size={28} /></button>
      <button type="button" class="b big" class:sleep={v.usedColors === 0} aria-disabled={v.usedColors === 0} aria-label={m.t("ui.board.clear")} onclick={() => v.usedColors > 0 && port.clear()}><ToolGlyph kind="trash" size={28} /></button>
      <button type="button" class="b big cancel" aria-label={m.t("ui.board.cancel")} onclick={() => port.cancel()}><ToolGlyph kind="close" size={30} /></button>
      <button type="button" class="b big confirm" aria-label={m.t("ui.board.confirm")} onclick={() => port.confirm()}><ToolGlyph kind="check" size={32} /></button>
    </div>
  </div>
{/if}

<style>
  .bd {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
    box-sizing: border-box;
    overflow-y: auto;
    background: var(--cream);
    color: var(--ink);
    pointer-events: auto;
    touch-action: pan-y;
  }
  .top,
  .grp,
  .acts {
    display: flex;
    gap: 6px;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
  }
  .top {
    gap: 12px;
  }
  .b {
    display: grid;
    place-items: center;
    inline-size: 46px;
    block-size: 46px;
    padding: 0;
    border: 0;
    border-radius: 16px;
    background: var(--paper);
    color: var(--ink);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .b.sm {
    inline-size: 38px;
    block-size: 38px;
    border-radius: 13px;
  }
  .b.big {
    inline-size: 60px;
    block-size: 60px;
    border-radius: 20px;
  }
  .b.on {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .b.sleep {
    opacity: 0.45;
  }
  .b.confirm {
    background: var(--valid);
    color: #fff;
  }
  .b.cancel {
    background: var(--paper);
  }
  .dot {
    inline-size: var(--d);
    block-size: var(--d);
    border-radius: 50%;
    background: var(--ink);
  }
  .frame {
    flex: none;
    inline-size: min(calc(100vw - 24px), calc(100dvh - 330px));
    min-inline-size: 200px;
    aspect-ratio: 1;
    border-radius: 18px;
    overflow: hidden;
    background: repeating-conic-gradient(#f1e9da 0% 25%, #fffdf8 0% 50%) 50% / 24px 24px;
    box-shadow: var(--shadow);
  }
  .frame.warn {
    box-shadow: 0 0 0 3px var(--warn), var(--shadow);
  }
  .frame.shake {
    animation: bd-shake 360ms ease-out;
  }
  .cv {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    touch-action: none;
    cursor: crosshair;
  }
  .pal {
    display: grid;
    grid-template-columns: repeat(6, 40px);
    gap: 6px;
  }
  .sw {
    inline-size: 40px;
    block-size: 34px;
    padding: 0;
    border: 0;
    border-radius: 12px;
    cursor: pointer;
    touch-action: manipulation;
    box-shadow: inset 0 0 0 2px rgba(0, 0, 0, 0.08);
  }
  .sw.wide {
    inline-size: 56px;
  }
  .sw.on {
    box-shadow: 0 0 0 3px var(--ink);
  }
  @keyframes bd-shake {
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
  :global(.minik-ui.rm) .frame.shake {
    animation: none;
  }
</style>
