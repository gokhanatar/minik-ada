<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import SoonButton from "../../components/SoonButton.svelte";
  import { hasPanel, type PanelProps } from "../registry";
  import { groupCode, PARENT_ENTRIES, portOf, RELAXATIONS, selectSettingsData, SPEND_OPTIONS, toggleRelaxation, type GateQuestionView, type Relaxation } from "../settings/model";

  /**
   * Parent area (plan §5.4, K14, docs/42 §3.3): first a written multiplication gate (numbers in words,
   * a digit keypad; a new question on a wrong answer); once passed, relaxations, spending limit, one-tap
   * reset, support code and entries of other work packages. No waiting time is shown.
   */
  let { args }: PanelProps = $props();
  const m = useModel();
  const port = $derived(portOf(args));
  const store = m.deps.store;

  let root = $state.raw(store.getState().root);
  $effect(() => store.subscribe((s) => (root = s.root)));
  const s = $derived(selectSettingsData(root));

  let open = $state(untrack(() => port?.gate.isOpen() ?? false));
  let question = $state.raw<GateQuestionView | null>(null);
  let cooldown = $state(false);
  let wrong = $state(false);
  let input = $state("");
  let note = $state<string | null>(null);
  let soon = $state<string | null>(null);

  function ask() {
    if (!port) return;
    question = port.gate.ask();
    cooldown = question === null;
    input = "";
  }
  $effect(() => {
    if (!untrack(() => open)) untrack(ask);
  });

  // If arriving from the store via "sınırı değiştir" ("change the limit"), after the gate the spending limit section is opened.
  $effect(() => {
    if (open && args["focus"] === "spend_limit") document.getElementById("p-spend")?.scrollIntoView({ block: "center" });
  });

  const word = (n: number) => (m.has(`number.${n}`) ? m.t(`number.${n}`) : m.number(n));
  const questionText = $derived(question ? m.t("parent_gate.question.multiply", { a: word(question.a), b: word(question.b) }) : "");

  function digit(d: string) {
    if (input.length < 3) input += d;
  }
  function submit() {
    if (!port || !input) return;
    const r = port.gate.answer(input);
    input = "";
    if (r.kind === "pass") {
      open = true;
      wrong = false;
    } else if (r.kind === "retry") {
      question = r.question;
      wrong = true;
    } else {
      question = null;
      cooldown = true;
    }
  }

  /** If the token has dropped (timeout / background), return to the gate. */
  function gated(patch: Record<string, unknown>) {
    if (!port) return;
    const r = port.setGated(patch);
    if (!r.ok && r.code === "gate_required") {
      open = false;
      ask();
    }
    note = r.ok ? null : "settings.error";
  }
  function relax(r: Relaxation, on: boolean) {
    gated({ relaxations: toggleRelaxation(s.relaxations, r, on) });
  }
  function reset() {
    if (!port) return;
    const r = port.resetProtections();
    note = r.ok ? "settings.parent.reset.done" : "settings.error";
  }
  function entry(id: string) {
    if (hasPanel(id)) m.deps.controller.open(id, id === "trash" ? { ...args, parent: true } : args);
    else soon = id;
  }
  // Online entries (B3): if the layer is not installed (default build), they are not drawn at all.
  const online = $derived(open ? (port?.online ?? null) : null);
  const onlineEntries = $derived(online ? online.entries() : []);
  const support = $derived.by(() => {
    void root;
    return open ? (port?.supportInfo() ?? null) : null;
  });
  const spendLabel = (n: number) => (n === 0 ? m.t("settings.parent.spend.none") : m.t("settings.parent.spend.amount", { amount: n }));
</script>

<section class="parent" aria-labelledby="parent-title">
  <header class="head">
    <Icon id="icon.st.locked" size={40} />
    <h2 id="parent-title">{m.t("settings.parent.title")}</h2>
  </header>

  {#if !open}
    <div class="gate" data-gate="asking">
      <p class="small">{m.t("parent_gate.title")}</p>
      {#if cooldown}
        <p class="q" role="status" data-gate="cooldown">{m.t("settings.parent.gate.cooldown")}</p>
      {:else}
        <p class="q" aria-live="polite" data-gate="question">{questionText}</p>
        {#if wrong}<p class="small" role="status">{m.t("settings.parent.gate.wrong")}</p>{/if}
        <output class="shown" dir="ltr" aria-label={m.t("settings.parent.gate.input")}>{input}</output>
        <div class="pad">
          {#each ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as d (d)}
            <button type="button" data-key={d} aria-disabled={input.length >= 3 ? "true" : undefined} onclick={() => digit(d)}>{d}</button>
          {/each}
          <button type="button" class="ico" data-key="erase" aria-label={m.t("settings.parent.gate.erase")} onclick={() => (input = input.slice(0, -1))}><Icon id="undo" size={28} /></button>
          <button type="button" data-key="0" aria-disabled={input.length >= 3 ? "true" : undefined} onclick={() => digit("0")}>0</button>
          <button type="button" class="ico ok" data-key="ok" aria-label={m.t("settings.parent.gate.ok")} onclick={submit}><Icon id="confirm" size={28} /></button>
        </div>
      {/if}
    </div>
  {:else}
    <div class="body" data-gate="open">
      <h3 id="p-relax">{m.t("settings.parent.section.relax")}</h3>
      <p class="small">{m.t("settings.parent.relax.note")}</p>
      <div class="group" role="group" aria-labelledby="p-relax">
        {#each RELAXATIONS as r (r)}
          {@const on = s.relaxations.includes(r)}
          <div class="row">
            <span class="name" id="rx-{r}">{m.t(`settings.parent.relax.${r}`)}</span>
            <button type="button" class="switch" role="switch" aria-checked={on} aria-labelledby="rx-{r}" data-setting="relax.{r}" onclick={() => relax(r, !on)}>
              <span class="knob" aria-hidden="true"></span>
              <span>{m.t(on ? "settings.on" : "settings.off")}</span>
            </button>
          </div>
        {/each}
      </div>

      <h3 id="p-spend">{m.t("settings.parent.section.spend")}</h3>
      <div class="seg" role="radiogroup" aria-labelledby="p-spend">
        {#each SPEND_OPTIONS as n (n)}
          <button type="button" role="radio" aria-checked={s.spendLimit === n} data-setting="spend.{n}" onclick={() => s.spendLimit !== n && gated({ monthlySpendLimit: n })}>{spendLabel(n)}</button>
        {/each}
      </div>

      <button type="button" class="wide-btn" data-setting="reset" onclick={reset}>
        <Icon id="undo" size={28} />
        <span>{m.t("settings.parent.reset")}</span>
      </button>
      {#if note}<p class="small" class:err={note === "settings.error"} role="status">{m.t(note)}</p>{/if}

      <h3 id="p-support">{m.t("settings.parent.section.support")}</h3>
      {#if support}
        <p class="code" dir="ltr" data-support-code={support.code} aria-label={m.t("settings.parent.support.a11y", { code: support.code.split("").join(" ") })}>{groupCode(support.code)}</p>
        <p class="small">{m.t("settings.parent.support.note")}</p>
        <ul class="diag">
          {#each support.lines as l (l.key)}
            <li>{m.t(l.key, l.args)}</li>
          {/each}
        </ul>
      {/if}

      <h3 id="p-more">{m.t("settings.parent.section.more")}</h3>
      <div class="group" role="group" aria-labelledby="p-more">
        {#each PARENT_ENTRIES as e (e.id)}
          <button type="button" class="wide-btn" class:soon={!hasPanel(e.id)} data-entry={e.id} aria-describedby={soon === e.id ? "soon-note" : undefined} onclick={() => entry(e.id)}>
            <span>{m.t(e.labelKey)}</span>
          </button>
          {#if soon === e.id}<p class="small" id="soon-note" role="status">{m.t("settings.parent.entry.soon")}</p>{/if}
        {/each}
        {#if m.soonOn}
          <SoonButton id="account" row />
          <SoonButton id="sync" row />
        {/if}
      </div>

      {#if online && onlineEntries.length > 0}
        <h3 id="p-online">{m.t("settings.parent.section.online")}</h3>
        <div class="group" role="group" aria-labelledby="p-online">
          {#each onlineEntries as id (id)}
            <button type="button" class="wide-btn" data-entry="online.{id}" onclick={() => online.open(id, () => port?.gate.isOpen() ?? false)}>
              <span>{m.t(`settings.parent.online.${id}`)}</span>
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</section>

<style>
  .parent {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  h2 {
    margin: 0;
    font-size: 1.25em;
  }
  h3 {
    margin: 8px 0 0;
    font-size: 1em;
    color: var(--ink-soft);
  }
  .small {
    margin: 0;
    font-size: 0.85em;
    color: var(--ink-soft);
  }
  .err {
    color: var(--block);
  }
  .gate {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    text-align: center;
  }
  .q {
    margin: 0;
    min-block-size: 2.6em;
    font-weight: 700;
  }
  .shown {
    display: block;
    inline-size: min(100%, 240px);
    block-size: 44px;
    line-height: 40px;
    border: 2px solid var(--line);
    border-radius: 12px;
    background: var(--paper);
    font-size: 1.4em;
    font-weight: 700;
    letter-spacing: 4px;
  }
  .pad {
    display: grid;
    grid-template-columns: repeat(3, 64px);
    gap: 8px;
  }
  .pad button {
    display: grid;
    place-items: center;
    block-size: 56px;
    border: 0;
    border-radius: 14px;
    background: var(--paper);
    box-shadow: var(--shadow);
    font: inherit;
    font-size: 1.3em;
    font-weight: 700;
    color: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }
  .pad .ok {
    background: var(--valid);
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    min-block-size: 48px;
  }
  .name {
    flex: 1 1 8em;
    font-weight: 700;
  }
  button {
    font: inherit;
    color: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }
  .switch {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-block-size: 48px;
    min-inline-size: 96px;
    padding: 4px 12px 4px 4px;
    border: 2px solid var(--line);
    border-radius: 24px;
    background: var(--paper);
  }
  .knob {
    inline-size: 36px;
    block-size: 36px;
    border-radius: 50%;
    background: var(--line);
  }
  .switch[aria-checked="true"] {
    border-color: var(--warn);
  }
  .switch[aria-checked="true"] .knob {
    background: var(--warn);
  }
  .seg {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .seg button {
    flex: 1 1 auto;
    min-block-size: 48px;
    padding: 0 14px;
    border: 2px solid var(--line);
    border-radius: 16px;
    background: var(--paper);
    font-weight: 700;
  }
  .seg button[aria-checked="true"] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .wide-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    min-block-size: 48px;
    padding: 0 14px;
    border: 2px solid var(--line);
    border-radius: 16px;
    background: var(--paper);
    font-weight: 700;
    text-align: start;
  }
  .wide-btn.soon {
    opacity: 0.6;
  }
  .code {
    margin: 0;
    font-size: 1.4em;
    font-weight: 800;
    letter-spacing: 2px;
    user-select: text;
    -webkit-user-select: text;
  }
  .diag {
    margin: 0;
    padding-inline-start: 1.2em;
    font-size: 0.85em;
    color: var(--ink-soft);
  }
  :global(.minik-ui.hc) .seg button,
  :global(.minik-ui.hc) .switch,
  :global(.minik-ui.hc) .wide-btn {
    border-color: var(--ink);
  }
</style>
