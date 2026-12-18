<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { isSource, type AccountSource, type AccountView } from "./model";

  // Account linking (docs/40 §3.2): only from the Parent area, behind the parent gate; no account prompt ever
  // appears in the child HUD. The source (game feature) handles the gate. While the flag is off, this panel
  // cannot be opened from anywhere.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<AccountView>(args["source"]) ? (args["source"] as AccountSource) : null));
  const TARGET = 64;

  let view = $state.raw<AccountView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);

  async function run(fn: () => Promise<{ ok: true } | { ok: false; code: string }>) {
    if (busy) return;
    busy = true;
    note = null;
    const r = await fn();
    busy = false;
    note = r.ok ? "done" : r.code;
  }
</script>

<section class="acct" aria-label={m.t("ui.online.account.title")} data-online="account">
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else}
    <div class="state" role="status" data-account={view.account} data-consent={view.consent}>
      <Icon id="icon.nav.me" size={64} />
      <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.account.state.${view.account}`)}</span>
      <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.consent.${view.consent}`)}</span>
    </div>

    {#if view.available}
      <div class="row">
        {#if view.consent === "none" || view.consent === "revoked"}
          <IconButton icon="confirm" size={TARGET} variant="confirm" label={m.t("ui.online.consent.ask")} attention sleep={busy} onpress={() => run(() => source.openConsent())} />
        {:else if view.account !== "linked"}
          <IconButton icon="icon.nav.me" size={TARGET} variant="confirm" label={m.t("ui.online.account.link")} sleep={busy} onpress={() => run(() => source.link("google"))} />
        {:else}
          <IconButton icon="icon.act.recent" size={TARGET} label={m.t("ui.online.sync.now")} sleep={busy || view.sync === "syncing"} onpress={() => run(() => source.syncNow())} />
          <IconButton icon="icon.act.cancel" size={TARGET} variant="cancel" label={m.t("ui.online.account.signout")} sleep={busy} onpress={() => run(() => source.signOut())} />
        {/if}
      </div>
      <p class="sync" data-sync={view.sync}><Icon id="icon.act.recent" size={24} /> {m.t(`ui.online.sync.state.${view.sync}`)}</p>
      {#if view.consent === "granted" || view.consent === "pending"}
        <div class="row"><IconButton icon="icon.nav.me" size={TARGET} label={m.t("ui.online.consent.manage")} sleep={busy} onpress={() => run(() => source.openConsent())} /></div>
      {/if}
      {#if view.ageBand !== null && !view.kidsMode}
        <div class="row"><IconButton icon="icon.book.gift" size={TARGET} label={m.t("ui.online.age.change")} sleep={busy} onpress={() => run(() => source.changeAge())} /></div>
      {/if}
    {:else}
      <div class="empty" role="status"><Icon id="icon.place.warning" size={48} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
    {/if}

    {#if note}
      <p class="note" role="status"><Icon id={note === "done" ? "icon.book.done" : "icon.place.blocked"} size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
    {/if}
  {/if}
  <div class="row"><IconButton icon="icon.nav.close" size={TARGET} label={m.t("ui.online.close")} onpress={close} /></div>
</section>

<style>
  .acct {
    display: grid;
    gap: 12px;
  }
  .state {
    display: grid;
    justify-items: center;
    gap: 4px;
    padding: 16px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .row {
    display: flex;
    justify-content: center;
    gap: 16px;
  }
  .note,
  .sync {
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
