<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { useModel } from "../../context";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import Art from "./Art.svelte";
  import ArtButton from "./ArtButton.svelte";
  import ProblemView from "./ProblemView.svelte";
  import SaveCardView from "./SaveCardView.svelte";
  import { getSaveBridge, type SaveCard, type SaveProblem } from "./bridge";

  /**
   * Island backup (`parent.backup`, docs/41 §3.4–3.6): parent gate -> export (.minik) /
   * import (pick file -> validate -> pictured preview + confirm -> automatic backup -> replace).
   * `args.gated === true`: the caller (parent area) already passed the gate.
   */
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const bridge = getSaveBridge();

  type View =
    | { k: "locked" }
    | { k: "home" }
    | { k: "busy" }
    | { k: "exported" }
    | { k: "preview"; incoming: SaveCard; current: SaveCard }
    | { k: "problem"; problem: SaveProblem };

  // The panel is rebuilt on every open ({#key}); the argument only picks the initial view.
  let view = $state<View>(untrack(() => args["gated"]) === true ? { k: "home" } : { k: "locked" });
  let current = $state<SaveCard | null>(null);

  $effect(() => {
    if (view.k === "home" && bridge) void bridge.current().then((c) => (current = c));
  });
  onDestroy(() => bridge?.dropImport());

  async function unlock() {
    if (!bridge) return;
    if (await bridge.gate("import_export")) view = { k: "home" };
  }

  async function doExport() {
    if (!bridge) return;
    view = { k: "busy" };
    const r = await bridge.exportFile();
    view = r === "failed" ? { k: "problem", problem: "failed" } : r === "cancelled" ? { k: "home" } : { k: "exported" };
  }

  async function doDiag() {
    if (!bridge?.exportDiag) return;
    view = { k: "busy" };
    const r = await bridge.exportDiag();
    view = r === "failed" ? { k: "problem", problem: "failed" } : r === "cancelled" ? { k: "home" } : { k: "exported" };
  }

  async function doImport() {
    if (!bridge) return;
    // The file picker must open inside the tap: the bridge call is made before any await.
    const pick = bridge.pickImport();
    view = { k: "busy" };
    const r = await pick;
    if (!r) view = { k: "home" };
    else if (!r.ok) view = { k: "problem", problem: r.problem };
    else view = { k: "preview", incoming: r.incoming, current: r.current };
  }

  async function confirmImport() {
    if (!bridge) return;
    view = { k: "busy" };
    const r = await bridge.confirmImport();
    // On success the game reopens; the waiting picture stays.
    if (!r.ok) view = { k: "problem", problem: r.problem };
  }

  function cancelPreview() {
    bridge?.dropImport();
    view = { k: "home" };
  }
</script>

<section class="backup" aria-label={m.t("ui.save.backup.title")} data-view={view.k}>
  {#if !bridge}
    <ProblemView problem="failed" onok={close} />
  {:else if view.k === "locked"}
    <ArtButton art={["lock"]} size={80} label={m.t("ui.save.gate")} testid="unlock" onpress={unlock} />
  {:else if view.k === "home"}
    {#if current}
      <SaveCardView card={current} />
    {/if}
    <div class="actions">
      <ArtButton art={["island", "arrow", "file"]} label={m.t("ui.save.export")} testid="export" onpress={doExport} />
      <ArtButton art={["file", "arrow", "island"]} label={m.t("ui.save.import")} testid="import" onpress={doImport} />
    </div>
    {#if bridge.exportDiag}
      <div class="actions">
        <ArtButton art={["file", "arrow", "box"]} label={m.t("ui.save.diag")} testid="diag" onpress={doDiag} />
      </div>
    {/if}
  {:else if view.k === "busy"}
    <div class="busy" role="status" aria-label={m.t("ui.save.busy")}>
      <span class="spin"><Art id="retry" size={64} /></span>
    </div>
  {:else if view.k === "exported"}
    <div class="done" role="status" aria-label={m.t("ui.save.exported")}>
      <Art id="file" size={96} />
      <IconButton icon="act.confirm" size={64} variant="confirm" label={m.t("ui.icon.act.confirm")} onpress={() => (view = { k: "home" })} />
    </div>
  {:else if view.k === "preview"}
    <div class="preview" data-save="preview">
      <div class="row" aria-label={m.t("ui.save.preview.incoming")}>
        <Art id="file" size={48} />
        <SaveCardView card={view.incoming} />
      </div>
      <div class="row" aria-label={m.t("ui.save.preview.current")}>
        <Art id="box" size={48} />
        <SaveCardView card={view.current} dim />
      </div>
      <div class="choice">
        <IconButton icon="act.cancel" size={64} variant="cancel" label={m.t("ui.icon.act.cancel")} onpress={cancelPreview} />
        <IconButton icon="act.confirm" size={64} variant="confirm" label={m.t("ui.save.preview.replace")} onpress={confirmImport} />
      </div>
    </div>
  {:else if view.k === "problem"}
    <ProblemView problem={view.problem} onok={() => (view = { k: "home" })} />
  {/if}
</section>

<style>
  .backup {
    display: grid;
    gap: 12px;
    min-block-size: 160px;
  }
  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .busy,
  .done {
    display: grid;
    justify-items: center;
    gap: 12px;
    padding-block: 16px;
  }
  .spin {
    display: inline-flex;
    animation: save-spin 1.2s linear infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    .spin {
      animation: none;
    }
  }
  @keyframes save-spin {
    to {
      transform: rotate(360deg);
    }
  }
  .preview {
    display: grid;
    gap: 10px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .choice {
    display: flex;
    justify-content: space-around;
  }
</style>
