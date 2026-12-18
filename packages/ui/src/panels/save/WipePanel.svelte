<script lang="ts">
  import { onDestroy } from "svelte";
  import { useModel } from "../../context";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import Art from "./Art.svelte";
  import ArtButton from "./ArtButton.svelte";
  import ProblemView from "./ProblemView.svelte";
  import { getSaveBridge } from "./bridge";

  /**
   * "Verilerimi sil" ("Delete my data") (`parent.wipe`, docs/33 §3.12, `settings.dataWipe`): gate (delete_data,
   * every time) -> pictured summary (the island scatters, the backup stays in the box, a new island sprouts) ->
   * type the 4-digit code -> automatic backup -> delete -> new profile.
   */
  let { close }: PanelProps = $props();
  const m = useModel();
  const bridge = getSaveBridge();

  type View = { k: "gate" } | { k: "summary" } | { k: "confirm"; code: string } | { k: "busy" } | { k: "failed"; code: string };
  let view = $state<View>({ k: "gate" });
  let input = $state("");
  let shake = $state(0);
  let finished = false;

  onDestroy(() => {
    if (!finished) bridge?.wipeCancel();
  });

  async function unlock() {
    if (bridge && (await bridge.gate("delete_data"))) view = { k: "summary" };
  }

  async function next() {
    if (!bridge) return;
    const r = await bridge.wipeBegin();
    if (r) {
      input = "";
      view = { k: "confirm", code: r.code };
    } else close();
  }

  function key(d: string) {
    if (view.k === "confirm" && input.length < 4) input += d;
  }

  async function submit(code: string) {
    if (!bridge) return;
    const typed = view.k === "failed" ? code : input;
    view = { k: "busy" };
    const r = await bridge.wipeConfirm(typed);
    if (r === "done") finished = true;
    else if (r === "wrong") {
      input = "";
      shake++;
      view = { k: "confirm", code };
    } else if (r === "failed") view = { k: "failed", code };
    else {
      finished = true;
      close();
    }
  }
</script>

<section class="wipe" aria-label={m.t("ui.save.wipe.title")} data-view={view.k}>
  {#if !bridge}
    <ProblemView problem="failed" onok={close} />
  {:else if view.k === "gate"}
    <ArtButton art={["lock", "wipe"]} size={72} variant="danger" label={m.t("ui.save.gate")} testid="unlock" onpress={unlock} />
  {:else if view.k === "summary"}
    <div class="story" aria-label={m.t("ui.save.wipe.summary")}>
      <div class="line"><Art id="island" size={72} /><Art id="arrow" size={40} /><Art id="wipe" size={72} /></div>
      <div class="line"><Art id="box" size={72} /><Art id="arrow" size={40} /><Art id="fresh" size={72} /></div>
    </div>
    <div class="choice">
      <IconButton icon="act.cancel" size={64} variant="cancel" label={m.t("ui.icon.act.cancel")} onpress={close} />
      <IconButton icon="act.confirm" size={64} variant="confirm" label={m.t("ui.save.wipe.continue")} onpress={next} />
    </div>
  {:else if view.k === "confirm"}
    <div class="code" aria-label={m.t("ui.save.wipe.code", { code: view.code.split("").join(" ") })}>
      {#each view.code.split("") as d, i (i)}
        <span class="digit shown">{d}</span>
      {/each}
    </div>
    <div class="code typed" class:shake={shake % 2 === 1} class:shake2={shake > 0 && shake % 2 === 0} data-save="typed">
      {#each [0, 1, 2, 3] as i (i)}
        <span class="digit" class:filled={i < input.length}>{input[i] ?? ""}</span>
      {/each}
    </div>
    <div class="pad">
      {#each ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as d (d)}
        <button type="button" class="key" data-key={d} aria-disabled={input.length >= 4 ? "true" : undefined} onclick={() => key(d)}>{d}</button>
      {/each}
      <IconButton icon="act.undo" size={52} label={m.t("ui.save.wipe.erase")} onpress={() => (input = input.slice(0, -1))} />
      <button type="button" class="key" data-key="0" aria-disabled={input.length >= 4 ? "true" : undefined} onclick={() => key("0")}>0</button>
      <IconButton icon="act.confirm" size={52} variant="confirm" label={m.t("ui.icon.act.confirm")} sleep={input.length < 4} onpress={() => input.length === 4 && view.k === "confirm" && submit(view.code)} />
    </div>
  {:else if view.k === "busy"}
    <div class="busy" role="status" aria-label={m.t("ui.save.busy")}><span class="spin"><Art id="retry" size={64} /></span></div>
  {:else if view.k === "failed"}
    {@const code = view.code}
    <div class="busy" role="alert" aria-label={m.t("ui.save.problem.failed")}>
      <div class="line"><Art id="box" size={72} /><Art id="failed" size={56} /></div>
      <div class="choice">
        <IconButton icon="act.cancel" size={64} variant="cancel" label={m.t("ui.icon.act.cancel")} onpress={close} />
        <ArtButton art={["retry"]} size={44} label={m.t("ui.save.retry")} onpress={() => submit(code)} />
      </div>
    </div>
  {/if}
</section>

<style>
  .wipe {
    display: grid;
    gap: 12px;
    min-block-size: 160px;
  }
  .story {
    display: grid;
    gap: 6px;
  }
  .line {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }
  .choice {
    display: flex;
    justify-content: space-around;
    align-items: center;
    gap: 12px;
  }
  .code {
    display: flex;
    justify-content: center;
    gap: 10px;
    direction: ltr;
  }
  .digit {
    inline-size: 48px;
    block-size: 56px;
    display: grid;
    place-items: center;
    border-radius: 12px;
    border: 3px solid var(--line);
    background: var(--paper);
    color: var(--ink);
    font: 800 28px/1 system-ui, sans-serif;
  }
  .digit.shown {
    background: var(--accent-soft);
    border-color: var(--accent);
  }
  .digit.filled {
    border-color: var(--ink-soft);
  }
  .shake,
  .shake2 {
    animation: wipe-shake 0.3s;
  }
  @media (prefers-reduced-motion: reduce) {
    .shake,
    .shake2,
    .spin {
      animation: none;
    }
  }
  @keyframes wipe-shake {
    25% {
      transform: translateX(-6px);
    }
    75% {
      transform: translateX(6px);
    }
  }
  .pad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    justify-items: center;
    direction: ltr;
  }
  .key {
    inline-size: 100%;
    block-size: 52px;
    border: 0;
    border-radius: 12px;
    background: var(--paper);
    color: var(--ink);
    font: 700 22px system-ui, sans-serif;
    box-shadow: var(--shadow);
    touch-action: manipulation;
  }
  .busy {
    display: grid;
    justify-items: center;
    gap: 12px;
    padding-block: 16px;
  }
  .spin {
    display: inline-flex;
    animation: wipe-spin 1.2s linear infinite;
  }
  @keyframes wipe-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
