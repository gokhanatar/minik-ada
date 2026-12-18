<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import CardChip from "./CardChip.svelte";
  import { isSource, type OnlineResult, type ParentFriendsSource, type ParentFriendsView } from "./model";

  // Parent area: friendships (docs/29 §3.8, ADR 0010). EVERY friendship is accepted/declined one by one by the parent (whatever
  // band the other side is in); a pending request shows the other profile's emblem + nickname. An existing friend is removed or
  // blocked; blocked users are listed and unblocked ONLY here. The server is authoritative: this panel only requests. The source handles
  // the parent gate. With the flag off, it cannot be opened from anywhere.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<ParentFriendsView>(args["source"]) ? (args["source"] as ParentFriendsSource) : null));
  const TARGET = 64;

  let view = $state.raw<ParentFriendsView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);

  async function run(fn: () => Promise<OnlineResult>) {
    if (!source || busy) return;
    busy = true;
    note = null;
    const r = await fn();
    busy = false;
    note = r.ok ? "done" : r.code;
  }
</script>

<section class="pf" aria-label={m.t("ui.online.pf.title")} data-online="parent-friends">
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else if !view.enabled}
    <div class="empty" role="status" data-disabled><Icon id="icon.st.locked" size={72} /><span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.pf.disabled")}</span></div>
  {:else}
    <h3 class="sec"><Icon id="icon.world.friends" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.pf.pending")}</span></h3>
    {#if view.loaded && view.pending.length === 0}
      <p class="none" role="status" data-empty="pending"><Icon id="icon.book.empty" size={36} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.pf.none_pending")}</span></p>
    {/if}
    <ul class="list" data-pending>
      {#each view.pending as p (p.id)}
        <li class="row" data-request={p.id} data-mine={p.mineApproved} data-theirs={p.theirApproved} data-needs-parent={p.needsParent}>
          <CardChip card={p.card} />
          <span class="state" aria-hidden="true">
            {#if p.mineApproved}<Icon id="icon.book.done" size={28} />{/if}
            {#if p.theirApproved}<Icon id="icon.world.friends" size={28} />{/if}
          </span>
          {#if p.mineApproved}
            <span class="wait mi-label" class:hidden={!m.settings.labels} role="status">{m.t("ui.online.pf.waiting_other")}</span>
          {:else}
            <IconButton icon="confirm" size={TARGET} variant="confirm" label={m.t("ui.online.friends.approve")} attention sleep={busy} onpress={() => run(() => source.resolve(p.id, "approve"))} />
          {/if}
          <IconButton icon="icon.act.cancel" size={TARGET} variant="cancel" label={m.t("ui.online.friends.decline")} sleep={busy} onpress={() => run(() => source.resolve(p.id, "decline"))} />
        </li>
      {/each}
    </ul>

    <h3 class="sec"><Icon id="icon.world.friends" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.pf.friends")}</span></h3>
    {#if view.loaded && view.friends.length === 0}
      <p class="none" role="status" data-empty="friends"><Icon id="icon.book.empty" size={36} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.pf.none_friends")}</span></p>
    {/if}
    <ul class="list" data-friends>
      {#each view.friends as f (f.playerId)}
        <li class="row" data-friend={f.playerId}>
          <CardChip card={f.card} />
          <IconButton icon="icon.act.delete" size={TARGET} label={m.t("ui.online.friends.remove")} sleep={busy} onpress={() => run(() => source.remove(f.playerId))} />
          <IconButton icon="icon.place.blocked" size={TARGET} variant="danger" label={m.t("ui.online.pf.block")} sleep={busy} onpress={() => run(() => source.block(f.playerId))} />
        </li>
      {/each}
    </ul>
  {/if}

  {#if source && view}
    <h3 class="sec"><Icon id="icon.place.blocked" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.pf.blocked")}</span></h3>
    {#if view.loaded && view.blocked.length === 0}
      <p class="none" role="status" data-empty="blocked"><Icon id="icon.book.empty" size={36} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.pf.none_blocked")}</span></p>
    {/if}
    <ul class="list" data-blocked>
      {#each view.blocked as b (b.playerId)}
        <li class="row" data-blocked-player={b.playerId}>
          <CardChip card={b.card} />
          <IconButton icon="icon.act.undo" size={TARGET} label={m.t("ui.online.pf.unblock")} sleep={busy} onpress={() => run(() => source.unblock(b.playerId))} />
        </li>
      {/each}
    </ul>
  {/if}

  {#if note}
    <p class="note" role="status" data-note={note}><Icon id={note === "done" ? "icon.book.done" : "icon.place.blocked"} size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
  {/if}
  <div class="actions">
    {#if source}<IconButton icon="icon.act.recent" size={TARGET} label={m.t("ui.online.consent.refresh")} sleep={busy} onpress={() => run(() => source.refresh())} />{/if}
    <IconButton icon="icon.nav.close" size={TARGET} label={m.t("ui.online.close")} onpress={close} />
  </div>
</section>

<style>
  .pf {
    display: grid;
    gap: 10px;
  }
  .sec {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 8px 0 0;
    font-size: 1em;
    color: var(--ink-soft);
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .row > :global(.chip) {
    flex: 1 1 140px;
  }
  .state {
    display: inline-flex;
    gap: 4px;
  }
  .none,
  .note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  .actions {
    display: flex;
    justify-content: center;
    gap: 16px;
  }
  .empty {
    display: grid;
    place-items: center;
    gap: 6px;
    padding: 16px;
  }
</style>
