<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { isSource, type ConsentScopeFlags, type ConsentScopeName, type ConsentSource, type ConsentView } from "./model";

  // Parent area: request consent -> parent verifies -> toggle consent scopes -> withdraw (docs/29 §3.6, docs/33 §4).
  // Under 13, verifiable parental consent (VPC); an adult (and a 13-17 above the threshold) gives their own consent on ONE screen.
  // Each scope is separate and off by default; while friends is off, stickers/blueprints cannot be selected. Every action is
  // behind the parent gate (the source handles it). The server is authoritative: this panel only requests. With the flag off, it cannot be opened from anywhere.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<ConsentView>(args["source"]) ? (args["source"] as ConsentSource) : null));
  const TARGET = 64;

  const SCOPES: ReadonlyArray<{ id: ConsentScopeName; icon: string; key: string }> = [
    { id: "cloudSave", icon: "icon.world.cloud", key: "ui.online.scope.cloud" },
    { id: "friends", icon: "icon.world.friends", key: "ui.online.scope.friends" },
    { id: "stickers", icon: "icon.book.sticker", key: "ui.online.scope.stickers" },
    { id: "publish", icon: "icon.world.plan", key: "ui.online.scope.publish" },
  ];

  let view = $state.raw<ConsentView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);
  /** Scopes selected before they are requested (while there is no consent); all start off. */
  let draft = $state<ConsentScopeFlags>({ cloudSave: false, friends: false, stickers: false, publish: false });
  let contact = $state("");

  const granted = $derived(view?.state === "granted");
  const current = $derived(granted && view ? view.scopes : draft);

  /** If friends turns off, stickers and blueprints turn off too; while friends is off, they cannot be turned on. */
  function toggled(base: ConsentScopeFlags, id: ConsentScopeName): ConsentScopeFlags {
    const next = { ...base, [id]: !base[id] };
    if (id === "friends" && !next.friends) {
      next.stickers = false;
      next.publish = false;
    }
    return next;
  }
  const blocked = (id: ConsentScopeName): boolean => (id === "stickers" || id === "publish") && !current.friends;

  async function run(fn: () => Promise<{ ok: true } | { ok: false; code: string }>) {
    if (busy) return;
    busy = true;
    note = null;
    const r = await fn();
    busy = false;
    note = r.ok ? "done" : r.code;
  }

  async function press(id: ConsentScopeName) {
    if (!source || !view || blocked(id)) return;
    const next = toggled(current, id);
    if (granted) await run(() => source.setScopes(next));
    else draft = next;
  }

  const anyChosen = $derived(draft.cloudSave || draft.friends);
</script>

<section class="consent" aria-label={m.t("ui.online.consent.title")} data-online="consent" data-mode={view?.mode} data-state={view?.state}>
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else}
    <div class="state" role="status">
      <Icon id="icon.nav.me" size={64} />
      <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.consent.${view.state}`)}</span>
      <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.consent.mode.${view.mode}`)}</span>
    </div>

    <ul class="scopes" aria-label={m.t("ui.online.scope.title")}>
      {#each SCOPES as s (s.id)}
        {#if view.offered[s.id]}
          <li>
            <button type="button" class="scope" aria-pressed={current[s.id]} aria-disabled={blocked(s.id) || busy} disabled={blocked(s.id) || busy} data-scope={s.id} onclick={() => press(s.id)}>
              <Icon id={s.icon} size={48} />
              <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(s.key)}</span>
              <span class="sw" class:on={current[s.id]} aria-hidden="true"><i></i></span>
            </button>
          </li>
        {/if}
      {/each}
    </ul>

    {#if view.state === "none" || view.state === "revoked"}
      {#if view.mode === "parent"}
        <div class="contact">
          <input type="email" inputmode="email" autocomplete="off" aria-label={m.t("ui.online.consent.contact")} placeholder={m.t("ui.online.consent.contact")} bind:value={contact} data-contact />
        </div>
      {/if}
      <div class="row">
        <IconButton icon="confirm" size={TARGET} variant="confirm" label={view.mode === "parent" ? m.t("ui.online.consent.ask_parent") : m.t("ui.online.consent.ask_self")} attention sleep={busy || !anyChosen} onpress={() => run(() => source.request(draft, contact))} />
      </div>
    {:else if view.state === "pending"}
      <div class="pending" role="status" data-pending>
        <Icon id="icon.act.recent" size={40} />
        <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.consent.waiting")}</span>
      </div>
      <div class="row">
        <IconButton icon="icon.act.recent" size={TARGET} label={m.t("ui.online.consent.refresh")} sleep={busy} onpress={() => run(() => source.refresh())} />
        <IconButton icon="icon.act.cancel" size={TARGET} variant="cancel" label={m.t("ui.online.consent.withdraw")} sleep={busy} onpress={() => run(() => source.revoke())} />
      </div>
    {:else}
      <div class="row">
        <IconButton icon="icon.act.cancel" size={TARGET} variant="danger" label={m.t("ui.online.consent.revoke")} sleep={busy} onpress={() => run(() => source.revoke())} />
      </div>
    {/if}

    {#if note}
      <p class="note" role="status"><Icon id={note === "done" ? "icon.book.done" : "icon.place.blocked"} size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
    {/if}
  {/if}
  <div class="row"><IconButton icon="icon.nav.close" size={TARGET} label={m.t("ui.online.close")} onpress={close} /></div>
</section>

<style>
  .consent {
    display: grid;
    gap: 12px;
  }
  .state,
  .pending {
    display: grid;
    justify-items: center;
    gap: 4px;
    padding: 16px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .scopes {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .scope {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    inline-size: 100%;
    min-block-size: 64px;
    padding: 8px 16px;
    border: 0;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
    color: inherit;
    cursor: pointer;
    text-align: start;
  }
  .scope[disabled] {
    opacity: 0.45;
    cursor: default;
  }
  .sw {
    inline-size: 56px;
    block-size: 32px;
    border-radius: 16px;
    background: color-mix(in srgb, currentColor 22%, transparent);
    display: grid;
    align-items: center;
    padding: 3px;
  }
  .sw i {
    inline-size: 26px;
    block-size: 26px;
    border-radius: 50%;
    background: var(--paper, #fff);
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
    transition: transform 0.15s;
  }
  .sw.on {
    background: var(--accent, #7bbf8e);
  }
  .sw.on i {
    transform: translateX(24px);
  }
  :global([dir="rtl"]) .sw.on i {
    transform: translateX(-24px);
  }
  .contact input {
    inline-size: 100%;
    box-sizing: border-box;
    min-block-size: 56px;
    padding: 8px 16px;
    border-radius: 18px;
    border: 2px solid color-mix(in srgb, currentColor 25%, transparent);
    font: inherit;
  }
  .row {
    display: flex;
    justify-content: center;
    gap: 16px;
  }
  .note {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin: 0;
  }
  .empty {
    display: grid;
    place-items: center;
    padding: 16px;
  }
</style>
