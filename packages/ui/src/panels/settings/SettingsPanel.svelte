<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import type { PanelProps } from "../registry";
  import {
    HAPTIC_LEVELS,
    portOf,
    selectSettingsData,
    setCmd,
    TEXT_SCALE,
    textScalePatch,
    tierCmd,
    TIERS,
    VOLUME_KEYS,
    volumePatch,
    type Tier,
    type VolumeKey,
  } from "./model";

  // Profile menu + Settings (docs/66 İP-02): every change goes `settings.set` -> save -> applied immediately.
  let { args }: PanelProps = $props();
  const m = useModel();
  const port = $derived(portOf(args));
  const store = m.deps.store;

  let root = $state.raw(store.getState().root);
  $effect(() => store.subscribe((s) => (root = s.root)));
  const s = $derived(selectSettingsData(root));
  let failed = $state(false);

  function send(cmd: { type: string; payload: unknown }) {
    const r = m.deps.controller.dispatch(cmd);
    failed = !r.ok;
  }
  const set = (patch: Record<string, unknown>) => send(setCmd(patch));
  const rangeValue = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);

  function setVolume(k: VolumeKey, e: Event) {
    set(volumePatch(root, k, rangeValue(e)));
  }
  function setTier(t: Tier) {
    if (t === "master" && !(port?.masterUnlocked() ?? false)) return;
    if (t !== s.tier) send(tierCmd(t));
  }
  async function setLocale(code: string) {
    if (!port) return;
    const r = await port.setLocale(code);
    failed = !r.ok;
  }
  const locales = $derived.by(() => {
    void m.localeRev;
    return port?.locales() ?? [];
  });
  const masterOpen = $derived.by(() => {
    void root;
    return port?.masterUnlocked() ?? false;
  });
  const hapticKey = (h: number) => (h === 0 ? "settings.haptics.off" : h === 1 ? "settings.haptics.light" : "settings.haptics.normal");
  const switches = [
    { key: "labels", labelKey: "settings.labels" },
    { key: "reducedMotion", labelKey: "settings.reduced_motion" },
    { key: "reducedEffects", labelKey: "settings.reduced_effects" },
    { key: "highContrast", labelKey: "settings.high_contrast" },
  ] as const;
</script>

<section class="settings" aria-labelledby="settings-title">
  <header class="head">
    <Icon id="icon.nav.settings" size={40} />
    <h2 id="settings-title">{m.t("settings.title")}</h2>
  </header>

  <h3 id="set-sound">{m.t("settings.section.sound")}</h3>
  <div class="group" role="group" aria-labelledby="set-sound">
    {#each VOLUME_KEYS as k (k)}
      <label class="row">
        <span class="name">{m.t(`settings.volume.${k}`)}</span>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          value={s.volume[k]}
          aria-valuetext={m.t("settings.percent", { value: s.volume[k] })}
          data-setting="volume.{k}"
          onchange={(e) => setVolume(k, e)}
        />
      </label>
    {/each}
  </div>

  <h3 id="set-view">{m.t("settings.section.view")}</h3>
  <div class="group" role="group" aria-labelledby="set-view">
    <label class="row">
      <span class="name">{m.t("settings.text_scale")}</span>
      <input
        type="range"
        min={TEXT_SCALE.min}
        max={TEXT_SCALE.max}
        step={TEXT_SCALE.step}
        value={s.textScale}
        aria-valuetext={m.t("settings.percent", { value: s.textScale })}
        data-setting="textScale"
        onchange={(e) => set(textScalePatch(rangeValue(e)))}
      />
      <span class="val" dir="ltr" aria-hidden="true">{m.t("settings.percent", { value: s.textScale })}</span>
    </label>
    {#each switches as sw (sw.key)}
      <div class="row">
        <span class="name" id="sw-{sw.key}">{m.t(sw.labelKey)}</span>
        <button
          type="button"
          class="switch"
          role="switch"
          aria-checked={s[sw.key]}
          aria-labelledby="sw-{sw.key}"
          data-setting={sw.key}
          onclick={() => set({ [sw.key]: !s[sw.key] })}
        >
          <span class="knob" aria-hidden="true"></span>
          <span class="state">{m.t(s[sw.key] ? "settings.on" : "settings.off")}</span>
        </button>
      </div>
    {/each}
    <div class="row">
      <span class="name" id="set-hand">{m.t("settings.handed")}</span>
      <div class="seg" role="radiogroup" aria-labelledby="set-hand">
        {#each ["left", "right"] as const as h (h)}
          <button type="button" role="radio" aria-checked={s.handed === h} data-setting="handed.{h}" onclick={() => s.handed !== h && set({ handed: h })}>
            {m.t(`settings.handed.${h}`)}
          </button>
        {/each}
      </div>
    </div>
    <div class="row">
      <span class="name" id="set-haptics">{m.t("settings.haptics")}</span>
      <div class="seg" role="radiogroup" aria-labelledby="set-haptics">
        {#each HAPTIC_LEVELS as h (h)}
          <button type="button" role="radio" aria-checked={s.haptics === h} data-setting="haptics.{h}" onclick={() => s.haptics !== h && set({ haptics: h })}>
            {m.t(hapticKey(h))}
          </button>
        {/each}
      </div>
    </div>
  </div>

  <h3 id="set-tier">{m.t("settings.tier")}</h3>
  <div class="seg wide" role="radiogroup" aria-labelledby="set-tier">
    {#each TIERS as t (t)}
      {@const locked = t === "master" && !masterOpen}
      <button
        type="button"
        role="radio"
        aria-checked={s.tier === t}
        aria-disabled={locked ? "true" : undefined}
        aria-label={locked ? m.t("settings.tier.locked") : m.t(`settings.tier.${t}`)}
        class:locked
        data-setting="tier.{t}"
        onclick={() => setTier(t)}
      >
        {#if locked}<Icon id="icon.st.locked" size={20} />{/if}
        {m.t(`settings.tier.${t}`)}
      </button>
    {/each}
  </div>

  <h3 id="set-lang">{m.t("settings.section.language")}</h3>
  <div class="seg wide" role="radiogroup" aria-labelledby="set-lang">
    <button type="button" role="radio" aria-checked={s.locale === "auto"} data-setting="locale.auto" onclick={() => setLocale("auto")}>{m.t("settings.locale.auto")}</button>
    {#each locales as l (l.code)}
      <button type="button" role="radio" aria-checked={s.locale === l.code} lang={l.code} data-setting="locale.{l.code}" onclick={() => setLocale(l.code)}>{l.name}</button>
    {/each}
  </div>

  {#if failed}
    <p class="note err" role="status">{m.t("settings.error")}</p>
  {/if}

  <button type="button" class="parent-entry" data-setting="parent" onclick={() => m.deps.controller.open("parent", args)}>
    <Icon id="icon.st.locked" size={28} />
    <span>{m.t("settings.parent.open")}</span>
  </button>
</section>

<style>
  .settings {
    display: flex;
    flex-direction: column;
    gap: 8px;
    user-select: none;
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
  .val {
    min-inline-size: 3.5em;
    text-align: end;
    color: var(--ink-soft);
  }
  input[type="range"] {
    flex: 1 1 10em;
    min-block-size: 44px;
    accent-color: var(--accent);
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
    border-color: var(--valid);
  }
  .switch[aria-checked="true"] .knob {
    background: var(--valid);
  }
  .seg {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .seg button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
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
  .seg button.locked {
    opacity: 0.55;
  }
  .seg.wide button {
    flex: 1 1 auto;
    justify-content: center;
  }
  .note {
    margin: 0;
    color: var(--ink-soft);
  }
  .err {
    color: var(--block);
  }
  .parent-entry {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-block-start: 12px;
    min-block-size: 48px;
    padding: 0 12px;
    border: 0;
    border-radius: 16px;
    background: transparent;
    color: var(--ink-soft);
    font-weight: 700;
  }
  :global(.minik-ui.hc) .seg button,
  :global(.minik-ui.hc) .switch {
    border-color: var(--ink);
  }
</style>
