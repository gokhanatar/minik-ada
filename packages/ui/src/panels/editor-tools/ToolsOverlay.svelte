<script lang="ts">
  import { useModel } from "../../context";
  import { PALETTE_TONES, TONES } from "../../icons/shapes";
  import Pict from "../editor/Pict.svelte";
  import ToolGlyph from "./ToolGlyph.svelte";
  import { INSTANT_TOOLS, MASTER_TOOLS, MOTIONS_ALL, PATTERN_KINDS, STEPS, YAW_STEPS, toolsOfTier, type Axis, type ListItem, type ToolId, type ToolsPort, type ToolsView } from "./model";

  // Free and Master tools (docs/14 §3.3-3.10, docs/66 İP-11): a small, scrollable, collapsible column on the right
  // edge and a small page, one open at a time. Text-free: all meaning is in the pictogram, labels are aria-labels.
  // At the Easy tier only the tier switch is visible; advanced tools are in Free/Master, the Master drawer only in Master.
  let { tools, folded }: { tools: ToolsPort; folded: boolean } = $props();
  const m = useModel();
  let view = $state.raw<ToolsView | null>(null);
  let sheet = $state<ToolId | null>(null);
  let drawer = $state(false);

  $effect(() => tools.subscribe((v) => (view = v)));

  // When the tier drops, the open page/drawer closes (no invisible tool stays open).
  $effect(() => {
    const t = view?.tier;
    if (t === "easy") sheet = null;
    if (t !== undefined && t !== "master") {
      drawer = false;
      if (sheet !== null && MASTER_TOOLS.includes(sheet)) sheet = null;
    }
  });

  const swatch = (ix: number) => TONES[PALETTE_TONES[Math.floor(ix / 4) % 12]!][ix % 4]!;
  const visible = $derived(view ? toolsOfTier(view.tier).filter((id) => !MASTER_TOOLS.includes(id)) : []);

  function press(id: ToolId) {
    if (!view) return;
    if (INSTANT_TOOLS.includes(id)) {
      // With no part selected there is nothing to duplicate: the button sleeps (gives "nope" feedback).
      if (ready) tools.duplicate();
      return;
    }
    sheet = sheet === id ? null : id;
  }

  const DIRS: ReadonlyArray<{ id: string; glyph: string; axis: Axis; dir: 1 | -1; col: number; row: number }> = [
    { id: "back", glyph: "arrow-up", axis: "z", dir: 1, col: 2, row: 1 },
    { id: "left", glyph: "arrow-left", axis: "x", dir: -1, col: 1, row: 2 },
    { id: "right", glyph: "arrow-right", axis: "x", dir: 1, col: 3, row: 2 },
    { id: "fwd", glyph: "arrow-down", axis: "z", dir: -1, col: 2, row: 3 },
    { id: "up", glyph: "chev-up", axis: "y", dir: 1, col: 4, row: 1 },
    { id: "down", glyph: "chev-down", axis: "y", dir: -1, col: 4, row: 3 },
  ];

  const tileImg = (it: ListItem) => (it.thumbRef ? m.thumbnail(it.thumbRef, 96) : null);
  const ready = $derived(view !== null && view.targets > 0);
</script>

{#snippet tile(it: ListItem, label: string, onpress: () => void, ondel?: () => void)}
  <div class="tl">
    <button type="button" class="tbtn" aria-label={label} onclick={onpress}>
      {#if tileImg(it)}
        <img src={tileImg(it)} alt="" draggable="false" />
      {:else if it.emblem.length > 0}
        <span class="em">{#each it.emblem as e, i (i)}<Pict kind={e} size={22} />{/each}</span>
      {:else}
        <ToolGlyph kind="plans" size={30} />
      {/if}
    </button>
    {#if ondel}
      <button type="button" class="mini" aria-label={m.t("ui.tools.plans.delete")} onclick={ondel}><ToolGlyph kind="trash" size={16} /></button>
    {/if}
  </div>
{/snippet}

{#if view && !folded}
  {@const v = view}
  <div class="tz" role="group" aria-label={m.t("ui.tools.title")}>
    <div class="col">
      <div class="tier" role="radiogroup" aria-label={m.t("ui.tools.tier")}>
        {#each ["easy", "free", "master"] as const as t (t)}
          <button type="button" class="tb sm" class:on={v.tier === t} role="radio" aria-checked={v.tier === t} aria-label={m.t(`ui.tools.tier.${t}`)} onclick={() => tools.setTier(t)}>
            <ToolGlyph kind={`tier-${t}`} size={22} />
          </button>
        {/each}
      </div>
      {#each visible as id (id)}
        <button type="button" class="tb" data-tool={id} class:on={sheet === id} class:sleep={INSTANT_TOOLS.includes(id) && !ready} aria-pressed={sheet === id} aria-disabled={INSTANT_TOOLS.includes(id) && !ready ? "true" : undefined} aria-label={m.t(`ui.tools.tool.${id}`)} onclick={() => press(id)}>
          <ToolGlyph kind={id} size={26} />
        </button>
      {/each}
      {#if v.tier === "master"}
        <button type="button" class="tb drawer" class:on={drawer} aria-expanded={drawer} aria-label={m.t("ui.tools.drawer")} onclick={() => (drawer = !drawer)}>
          <ToolGlyph kind="tier-master" size={26} />
        </button>
        {#if drawer}
          {#each MASTER_TOOLS as id (id)}
            <button type="button" class="tb" data-tool={id} class:on={sheet === id} class:sleep={INSTANT_TOOLS.includes(id) && !ready} aria-pressed={sheet === id} aria-disabled={INSTANT_TOOLS.includes(id) && !ready ? "true" : undefined} aria-label={m.t(`ui.tools.tool.${id}`)} onclick={() => press(id)}>
              <ToolGlyph kind={id} size={26} />
            </button>
          {/each}
        {/if}
      {/if}
    </div>

    {#if sheet}
      <div class="sheet" role="dialog" aria-label={m.t(`ui.tools.tool.${sheet}`)}>
        {#if sheet === "move"}
          <div class="chips" role="radiogroup" aria-label={m.t("ui.tools.step")}>
            {#each STEPS[v.tier] as n (n)}
              <button type="button" class="chip" class:on={v.step === n} role="radio" aria-checked={v.step === n} aria-label={m.t("ui.tools.step.n", { n })} onclick={() => tools.setStep(n)}>
                <span class="sq" style:--s={`${6 + Math.min(n, 16)}px`}></span>
              </button>
            {/each}
          </div>
          <div class="pad" class:sleep={!ready}>
            {#each DIRS as d (d.id)}
              <button type="button" class="pb" style:grid-column={d.col} style:grid-row={d.row} aria-disabled={!ready} aria-label={m.t(`ui.tools.move.${d.id}`)} onclick={() => ready && tools.nudge(d.axis, d.dir)}>
                <ToolGlyph kind={d.glyph} size={26} />
              </button>
            {/each}
          </div>
        {:else if sheet === "rotate"}
          <div class="chips" role="radiogroup" aria-label={m.t("ui.tools.yaw")}>
            {#each YAW_STEPS[v.tier] as n (n)}
              <button type="button" class="chip" class:on={v.yawStep === n} role="radio" aria-checked={v.yawStep === n} aria-label={m.t("ui.tools.yaw.n", { n })} onclick={() => tools.setYawStep(n)}>
                <ToolGlyph kind="pie" pie={n} size={26} />
              </button>
            {/each}
          </div>
          <div class="row" class:sleep={!ready}>
            <button type="button" class="pb" aria-disabled={!ready} aria-label={m.t("ui.tools.rotate.left")} onclick={() => ready && tools.rotate(-1)}><ToolGlyph kind="rotate-l" size={28} /></button>
            <button type="button" class="pb" aria-disabled={!ready} aria-label={m.t("ui.tools.rotate.right")} onclick={() => ready && tools.rotate(1)}><ToolGlyph kind="rotate" size={28} /></button>
          </div>
        {:else if sheet === "scale"}
          {@const locked = v.scaleClass === null || v.scaleClass === "FIXED"}
          {#if v.scaleClass === "FREE"}
            <div class="chips" role="radiogroup" aria-label={m.t("ui.tools.axis")}>
              {#each ["all", "x", "y", "z"] as const as a (a)}
                <button type="button" class="chip" class:on={v.scaleAxis === a} role="radio" aria-checked={v.scaleAxis === a} aria-label={m.t(`ui.tools.axis.${a}`)} onclick={() => tools.setScaleAxis(a)}>
                  <ToolGlyph kind={`axis-${a}`} size={26} />
                </button>
              {/each}
            </div>
          {/if}
          <div class="row" class:sleep={locked || !ready}>
            <button type="button" class="pb" aria-disabled={locked || !ready} aria-label={m.t("ui.tools.scale.minus")} onclick={() => !locked && ready && tools.scale(-1)}><ToolGlyph kind="minus" size={28} /></button>
            <button type="button" class="pb" aria-disabled={locked || !ready} aria-label={m.t("ui.tools.scale.plus")} onclick={() => !locked && ready && tools.scale(1)}><ToolGlyph kind="plus" size={28} /></button>
          </div>
        {:else if sheet === "mirror"}
          <div class="row" class:sleep={!ready}>
            <button type="button" class="pb" aria-disabled={!ready} aria-label={m.t("ui.tools.mirror.flip_x")} onclick={() => ready && tools.mirror("x", false)}><ToolGlyph kind="flip-x" size={28} /></button>
            <button type="button" class="pb" aria-disabled={!ready} aria-label={m.t("ui.tools.mirror.flip_z")} onclick={() => ready && tools.mirror("z", false)}><ToolGlyph kind="flip-z" size={28} /></button>
          </div>
          <div class="row" class:sleep={!ready}>
            <button type="button" class="pb" aria-disabled={!ready} aria-label={m.t("ui.tools.mirror.copy_x")} onclick={() => ready && tools.mirror("x", true)}><ToolGlyph kind="mirror" size={28} /></button>
            <button type="button" class="pb" aria-disabled={!ready} aria-label={m.t("ui.tools.mirror.copy_z")} onclick={() => ready && tools.mirror("z", true)}><ToolGlyph kind="mirror-z" size={28} /></button>
          </div>
        {:else if sheet === "group"}
          <div class="row">
            <button type="button" class="pb" class:on={v.multiMode} aria-pressed={v.multiMode} aria-label={m.t("ui.tools.group.multi")} onclick={() => tools.setMulti(!v.multiMode)}><ToolGlyph kind="multi" size={28} /></button>
            <span class="dots" role="img" aria-label={m.t("ui.tools.group.count", { n: v.multiCount })}>
              {#each Array(Math.min(v.multiCount, 6)) as _, i (i)}<span class="pd"></span>{/each}
            </span>
          </div>
          <div class="row">
            <button type="button" class="pb" class:sleep={!v.canGroup} aria-disabled={!v.canGroup} aria-label={m.t("ui.tools.group.group")} onclick={() => v.canGroup && tools.group()}><ToolGlyph kind="group" size={28} /></button>
            <button type="button" class="pb" class:sleep={!v.canUngroup} aria-disabled={!v.canUngroup} aria-label={m.t("ui.tools.group.ungroup")} onclick={() => v.canUngroup && tools.ungroup()}><ToolGlyph kind="ungroup" size={28} /></button>
            <button type="button" class="pb" class:sleep={v.multiCount === 0} aria-disabled={v.multiCount === 0} aria-label={m.t("ui.tools.group.clear")} onclick={() => tools.clearMulti()}><ToolGlyph kind="close" size={24} /></button>
          </div>
        {:else if sheet === "color"}
          {#if v.channels > 1}
            <div class="chips" role="radiogroup" aria-label={m.t("ui.tools.color.channel")}>
              {#each Array(v.channels) as _, ch (ch)}
                <button type="button" class="chip" class:on={v.channel === ch} role="radio" aria-checked={v.channel === ch} aria-label={m.t("ui.tools.color.channel.n", { n: ch + 1 })} onclick={() => tools.setChannel(ch)}>
                  <span class="cd" style:background={v.colors[ch] !== undefined ? swatch(v.colors[ch]!) : "var(--line)"}></span>
                </button>
              {/each}
            </div>
          {/if}
          <div class="grid" role="radiogroup" aria-label={m.t("ui.tools.color.grid")}>
            {#each Array(48) as _, k (k)}
              {@const tone = Math.floor(k / 8) * 2 + Math.floor((k % 8) / 4)}
              {@const val = k % 4}
              {@const ix = tone * 4 + val}
              <button
                type="button"
                class="sw"
                class:on={v.colors[v.channel] === ix}
                role="radio"
                aria-checked={v.colors[v.channel] === ix}
                aria-label={m.t("ui.tools.color.n", { n: tone + 1, v: val + 1 })}
                style:background={swatch(ix)}
                onclick={() => {
                  tools.paint(ix);
                  tools.mineAdd(ix);
                }}
              ></button>
            {/each}
          </div>
          <div class="row">
            <button type="button" class="pb" class:on={v.dropper} aria-pressed={v.dropper} aria-label={m.t("ui.tools.color.dropper")} onclick={() => tools.setDropper(!v.dropper)}><ToolGlyph kind="dropper" size={28} /></button>
            <span class="mine" role="group" aria-label={m.t("ui.tools.color.mine")}>
              {#each v.mine as c, i (i)}
                <button type="button" class="sw tiny" aria-label={m.t("ui.tools.color.mine.n", { n: i + 1 })} style:background={swatch(c)} onclick={() => tools.paint(c)}></button>
              {/each}
            </span>
          </div>
          <div class="row">
            <button type="button" class="pb" class:sleep={v.mine.length === 0} aria-disabled={v.mine.length === 0} aria-label={m.t("ui.tools.color.save")} onclick={() => v.mine.length > 0 && tools.savePalette()}><ToolGlyph kind="plus" size={26} /></button>
          </div>
          {#each v.saved as pal, i (i)}
            <div class="saved">
              <button type="button" class="chipw" aria-label={m.t("ui.tools.color.load", { n: i + 1 })} onclick={() => tools.loadPalette(i)}>
                {#each pal as c, k (k)}<span class="mdot" style:background={swatch(c)}></span>{/each}
              </button>
              <button type="button" class="mini" aria-label={m.t("ui.tools.color.delete", { n: i + 1 })} onclick={() => tools.deletePalette(i)}><ToolGlyph kind="trash" size={16} /></button>
            </div>
          {/each}
        {:else if sheet === "pattern"}
          {@const can = v.canPattern}
          <div class="chips" role="radiogroup" aria-label={m.t("ui.tools.pattern.kind")}>
            <button type="button" class="chip" class:on={v.pattern === null} class:sleep={!can} role="radio" aria-checked={v.pattern === null} aria-disabled={!can} aria-label={m.t("ui.tools.pattern.none")} onclick={() => can && tools.setPattern(null)}>
              <ToolGlyph kind="pat-0" size={24} />
            </button>
            {#each PATTERN_KINDS as k (k)}
              <button type="button" class="chip" class:on={v.pattern?.kind === k} class:sleep={!can} role="radio" aria-checked={v.pattern?.kind === k} aria-disabled={!can} aria-label={m.t(`ui.tools.pattern.${k}`)} onclick={() => can && tools.setPattern({ kind: k })}>
                <ToolGlyph kind={`pat-${k}`} size={24} />
              </button>
            {/each}
          </div>
          {#if v.pattern}
            {@const pat = v.pattern}
            <div class="row">
              <button type="button" class="pb" class:sleep={pat.size <= 1} aria-disabled={pat.size <= 1} aria-label={m.t("ui.tools.pattern.smaller")} onclick={() => tools.patternStep("size", -1)}><ToolGlyph kind="minus" size={24} /></button>
              <span class="dots" role="img" aria-label={m.t("ui.tools.pattern.size", { n: pat.size })}>
                {#each Array(4) as _, i (i)}<span class="pd" class:off={i >= pat.size}></span>{/each}
              </span>
              <button type="button" class="pb" class:sleep={pat.size >= 4} aria-disabled={pat.size >= 4} aria-label={m.t("ui.tools.pattern.bigger")} onclick={() => tools.patternStep("size", 1)}><ToolGlyph kind="plus" size={24} /></button>
            </div>
            <div class="row">
              <button type="button" class="pb" aria-label={m.t("ui.tools.pattern.angle", { n: pat.angle * 45 })} onclick={() => tools.patternStep("angle", 1)}><ToolGlyph kind="rotate" size={26} /></button>
              <span class="dots" role="img" aria-label={m.t("ui.tools.pattern.angle", { n: pat.angle * 45 })}>
                {#each Array(4) as _, i (i)}<span class="pd" class:off={i !== pat.angle}></span>{/each}
              </span>
            </div>
            {#if v.channels > 1}
              <div class="chips" role="radiogroup" aria-label={m.t("ui.tools.pattern.channel")}>
                {#each Array(v.channels) as _, ch (ch)}
                  <button type="button" class="chip" class:on={pat.ch === ch} role="radio" aria-checked={pat.ch === ch} aria-label={m.t("ui.tools.color.channel.n", { n: ch + 1 })} onclick={() => tools.setPattern({ ch })}>
                    <span class="cd" style:background={v.colors[ch] !== undefined ? swatch(v.colors[ch]!) : "var(--line)"}></span>
                  </button>
                {/each}
              </div>
            {/if}
            <div class="grid pgrid" role="radiogroup" aria-label={m.t("ui.tools.pattern.color")}>
              {#each Array(12) as _, tone (tone)}
                {@const ix = tone * 4 + 2}
                <button type="button" class="sw" class:on={pat.color === ix} role="radio" aria-checked={pat.color === ix} aria-label={m.t("ui.tools.color.n", { n: tone + 1, v: 3 })} style:background={swatch(ix)} onclick={() => tools.setPattern({ color: ix })}></button>
              {/each}
            </div>
          {/if}
        {:else if sheet === "shape"}
          {#if v.handles.length === 0}
            <div class="row sleep" role="img" aria-label={m.t("ui.tools.shape.none")}><ToolGlyph kind="shape" size={32} /></div>
          {:else}
            {#each v.handles as h (h.id)}
              <div class="hrow">
                <span class="hg" role="img" aria-label={m.t(`ui.tools.handle.${h.kind}`)}><ToolGlyph kind={h.kind} size={26} /></span>
                <button type="button" class="pb" class:sleep={!h.canDown} aria-disabled={!h.canDown} aria-label={m.t("ui.tools.handle.down", { kind: m.t(`ui.tools.handle.${h.kind}`) })} onclick={() => h.canDown && tools.handle(h.id, -1)}><ToolGlyph kind="minus" size={24} /></button>
                <span class="bar" aria-hidden="true"><span class="fill" style:inline-size={`${Math.round(h.fill * 100)}%`}></span></span>
                <button type="button" class="pb" class:sleep={!h.canUp} aria-disabled={!h.canUp} aria-label={m.t("ui.tools.handle.up", { kind: m.t(`ui.tools.handle.${h.kind}`) })} onclick={() => h.canUp && tools.handle(h.id, 1)}><ToolGlyph kind="plus" size={24} /></button>
              </div>
            {/each}
          {/if}
        {:else if sheet === "animate"}
          <div class="row" class:sleep={!ready}>
            {#each MOTIONS_ALL as k (k)}
              {@const on = v.motions.includes(k)}
              <button type="button" class="mt" class:on aria-pressed={on} aria-disabled={!ready} aria-label={m.t(`ui.tools.motion.${k}`)} onclick={() => ready && tools.toggleMotion(k)}>
                <span class="mv {k}" class:still={m.reducedMotion}></span>
              </button>
            {/each}
          </div>
          {#each [{ w: "speed", g: "tempo", n: v.motionSpeed }, { w: "amp", g: "amp", n: v.motionAmp }] as r (r.w)}
            <div class="row" class:sleep={r.n === 0}>
              <button type="button" class="pb" aria-disabled={r.n <= 1} aria-label={m.t(`ui.tools.motion.${r.w}.down`)} onclick={() => r.n > 1 && tools.setMotionParam(r.w === "speed" ? "speed" : "amp", -1)}><ToolGlyph kind="minus" size={22} /></button>
              <span class="rowg" role="img" aria-label={m.t(`ui.tools.motion.${r.w}.n`, { n: r.n })}>
                <ToolGlyph kind={r.g} size={20} />
                <span class="dots">{#each Array(3) as _, i (i)}<span class="pd" class:off={i >= r.n}></span>{/each}</span>
              </span>
              <button type="button" class="pb" aria-disabled={r.n === 0 || r.n >= 3} aria-label={m.t(`ui.tools.motion.${r.w}.up`)} onclick={() => r.n > 0 && r.n < 3 && tools.setMotionParam(r.w === "speed" ? "speed" : "amp", 1)}><ToolGlyph kind="plus" size={22} /></button>
            </div>
          {/each}
          <span class="dots" role="img" aria-label={m.t("ui.tools.motion.count", { n: v.movingCount, max: v.movingMax })}>
            {#each Array(v.movingMax) as _, i (i)}<span class="pd" class:off={i >= v.movingCount}></span>{/each}
          </span>
        {:else if sheet === "image"}
          <div class="row" class:sleep={!v.canPrint}>
            <button type="button" class="pb big" aria-disabled={!v.canPrint} aria-label={m.t("ui.tools.image.draw")} onclick={() => v.canPrint && tools.openBoard()}><ToolGlyph kind="image" size={32} /></button>
            {#if v.print}
              <button type="button" class="pb" aria-label={m.t("ui.tools.image.remove")} onclick={() => tools.removePrint()}><ToolGlyph kind="trash" size={22} /></button>
            {/if}
          </div>
          {#if v.print}<span class="note" role="img" aria-label={m.t("ui.tools.image.has")}><ToolGlyph kind="check" size={20} /></span>{/if}
        {:else if sheet === "plans"}
          <div class="row">
            <button type="button" class="pb" class:sleep={!v.canSavePlan} aria-disabled={!v.canSavePlan} aria-label={m.t("ui.tools.plans.save")} onclick={() => v.canSavePlan && tools.savePlan()}><ToolGlyph kind="plus" size={26} /></button>
            <span class="count" aria-label={m.t("ui.tools.plans.slots", { n: v.planSlots, max: v.planMax })}>{v.planSlots}/{v.planMax}</span>
          </div>
          <div class="tiles">
            {#each v.plans as it (it.id)}
              {@render tile(it, m.t("ui.tools.plans.build"), () => tools.buildPlan(it.id), () => tools.deletePlan(it.id))}
            {/each}
          </div>
        {:else if sheet === "mine"}
          <div class="tiles">
            {#each v.creations as it (it.id)}
              {@render tile(it, m.t("ui.tools.mine.open"), () => tools.openCreation(it.id))}
            {/each}
          </div>
          {#if v.creations.length === 0}<span class="note sleep"><ToolGlyph kind="mine" size={28} /></span>{/if}
        {:else if sheet === "sym"}
          <div class="row" role="radiogroup" aria-label={m.t("ui.tools.tool.sym")}>
            <button type="button" class="pb" class:on={v.sym === "off"} role="radio" aria-checked={v.sym === "off"} aria-label={m.t("ui.tools.sym.off")} onclick={() => tools.setSym("off")}><ToolGlyph kind="sym-0" size={26} /></button>
            <button type="button" class="pb" class:on={v.sym === "x"} role="radio" aria-checked={v.sym === "x"} aria-label={m.t("ui.tools.sym.x")} onclick={() => tools.setSym("x")}><ToolGlyph kind="sym-1" size={26} /></button>
            <button type="button" class="pb" class:on={v.sym === "z"} role="radio" aria-checked={v.sym === "z"} aria-label={m.t("ui.tools.sym.z")} onclick={() => tools.setSym("z")}><ToolGlyph kind="sym-2" size={26} /></button>
          </div>
        {:else if sheet === "cut"}
          <div class="row">
            <ToolGlyph kind="cut" size={28} />
            <input class="rng" type="range" min="0" max="100" step="5" value={v.cut} aria-label={m.t("ui.tools.cut")} oninput={(e) => tools.setCut(Number((e.currentTarget as HTMLInputElement).value))} />
            <button type="button" class="pb" class:sleep={v.cut >= 100} aria-disabled={v.cut >= 100} aria-label={m.t("ui.tools.cut.reset")} onclick={() => tools.setCut(100)}><ToolGlyph kind="close" size={22} /></button>
          </div>
        {:else if sheet === "modules"}
          <div class="tiles">
            {#each v.creations as it (it.id)}
              {@render tile(it, m.t("ui.tools.modules.add"), () => tools.addModule(it.id))}
            {/each}
          </div>
          {#if v.creations.length === 0}<span class="note sleep"><ToolGlyph kind="modules" size={28} /></span>{/if}
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .tz {
    position: absolute;
    inset: 0;
    pointer-events: none !important;
    /* The top-right column (idea, Finish, Back) grows with labels: the tool column starts lower by the label height. */
    --tz-top: calc(max(12px, env(safe-area-inset-top)) + 200px + 2 * 1.3 * 13px * var(--ts, 1));
  }
  .col {
    position: absolute;
    inset-inline-end: max(12px, env(safe-area-inset-right));
    top: var(--tz-top);
    bottom: calc(max(12px, env(safe-area-inset-bottom)) + 68px);
    inline-size: 50px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    overflow-y: auto;
    overflow-x: hidden;
    scrollbar-width: none;
    touch-action: pan-y;
    pointer-events: auto;
  }
  .col::-webkit-scrollbar {
    display: none;
  }
  .tier {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 4px;
    border-radius: 18px;
    background: var(--cream);
    box-shadow: var(--shadow);
    flex: none;
  }
  .tb,
  .pb,
  .chip,
  .mt,
  .tbtn {
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    cursor: pointer;
    touch-action: manipulation;
    color: var(--ink);
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .tb {
    flex: none;
    inline-size: 44px;
    block-size: 44px;
    border-radius: 16px;
  }
  .tb.sm {
    inline-size: 38px;
    block-size: 38px;
    border-radius: 14px;
    box-shadow: none;
  }
  .tb.sleep {
    opacity: 0.5;
  }
  .tb.on,
  .pb.on,
  .chip.on,
  .mt.on {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .sheet {
    position: absolute;
    inset-inline-end: calc(max(12px, env(safe-area-inset-right)) + 58px);
    top: var(--tz-top);
    max-block-size: calc(100% - var(--tz-top) - 80px);
    inline-size: min(236px, calc(100% - 140px));
    box-sizing: border-box;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 10px;
    border-radius: 22px;
    background: var(--cream);
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    pointer-events: auto;
    touch-action: pan-y;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px;
    inline-size: 100%;
  }
  .row.sleep,
  .pad.sleep,
  .pb.sleep,
  .sleep {
    opacity: 0.45;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: center;
  }
  .chip {
    inline-size: 42px;
    block-size: 42px;
    border-radius: 14px;
  }
  .pb {
    inline-size: 46px;
    block-size: 46px;
    border-radius: 16px;
    flex: none;
  }
  .pb.big {
    inline-size: 64px;
    block-size: 64px;
    border-radius: 20px;
  }
  .pad {
    display: grid;
    grid-template-columns: repeat(4, 46px);
    grid-template-rows: repeat(3, 46px);
    gap: 6px;
  }
  .sq {
    inline-size: var(--s);
    block-size: var(--s);
    border-radius: 3px;
    background: var(--ink);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(8, 24px);
    gap: 4px;
  }
  .sw {
    inline-size: 24px;
    block-size: 24px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    cursor: pointer;
    touch-action: manipulation;
    box-shadow: inset 0 0 0 2px rgba(0, 0, 0, 0.08);
  }
  .sw.on {
    box-shadow: 0 0 0 3px var(--ink);
  }
  .sw.tiny {
    inline-size: 20px;
    block-size: 20px;
    border-radius: 7px;
  }
  .cd {
    inline-size: 22px;
    block-size: 22px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 2px rgba(0, 0, 0, 0.1);
  }
  .mine {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    inline-size: 128px;
    min-block-size: 20px;
  }
  .saved {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .chipw {
    display: flex;
    flex-wrap: wrap;
    inline-size: 120px;
    gap: 3px;
    padding: 6px;
    border: 0;
    border-radius: 12px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .mdot {
    inline-size: 12px;
    block-size: 12px;
    border-radius: 4px;
  }
  .mini {
    display: grid;
    place-items: center;
    inline-size: 32px;
    block-size: 32px;
    padding: 0;
    border: 0;
    border-radius: 12px;
    background: var(--paper);
    color: var(--ink);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .hrow {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .hg {
    display: grid;
    place-items: center;
    inline-size: 32px;
  }
  .bar {
    inline-size: 52px;
    block-size: 10px;
    border-radius: 6px;
    background: var(--line);
    overflow: hidden;
  }
  .fill {
    display: block;
    block-size: 100%;
    border-radius: 6px;
    background: var(--accent);
  }
  .mt {
    inline-size: 64px;
    block-size: 64px;
    border-radius: 20px;
  }
  .mv {
    display: block;
    inline-size: 26px;
    block-size: 26px;
    border-radius: 7px;
    background: var(--accent);
  }
  .mv.spin {
    animation: tl-spin 2.4s linear infinite;
  }
  .mv.sway {
    transform-origin: 50% 100%;
    animation: tl-sway 2s ease-in-out infinite;
  }
  .mv.bounce {
    animation: tl-bounce 1s ease-in-out infinite;
  }
  .mv.blink {
    animation: tl-blink 1.2s ease-in-out infinite;
  }
  .mv.toggle {
    transform-origin: 0% 50%;
    animation: tl-door 2.4s ease-in-out infinite;
  }
  .mv.still,
  :global(.minik-ui.rm) .mv {
    animation: none;
  }
  .dots {
    display: inline-flex;
    gap: 4px;
  }
  .pd {
    inline-size: 12px;
    block-size: 12px;
    border-radius: 50%;
    background: var(--accent);
  }
  .pd.off {
    background: var(--line);
  }
  .count,
  .note {
    font-size: 12px;
    color: var(--ink-soft);
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
    inline-size: 100%;
  }
  .tl {
    display: flex;
    align-items: flex-start;
    gap: 2px;
  }
  .tbtn {
    inline-size: 76px;
    block-size: 76px;
    border-radius: 18px;
    overflow: hidden;
  }
  .tbtn img {
    inline-size: 68px;
    block-size: 68px;
    object-fit: contain;
    pointer-events: none;
  }
  .em {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
  }
  .rng {
    inline-size: 110px;
  }
  @keyframes tl-spin {
    to {
      transform: rotate(360deg);
    }
  }
  @keyframes tl-sway {
    0%,
    100% {
      transform: rotate(-14deg);
    }
    50% {
      transform: rotate(14deg);
    }
  }
  @keyframes tl-blink {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(0.35);
    }
  }
  @keyframes tl-door {
    0%,
    40% {
      transform: scaleX(1);
    }
    60%,
    100% {
      transform: scaleX(0.3);
    }
  }
  .rowg {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .pgrid {
    grid-template-columns: repeat(6, 26px);
  }
  @keyframes tl-bounce {
    0%,
    100% {
      transform: translateY(6px);
    }
    50% {
      transform: translateY(-6px);
    }
  }
</style>
