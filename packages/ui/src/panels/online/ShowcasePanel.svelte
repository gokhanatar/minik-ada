<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import Pic from "../book/Pic.svelte";
  import type { PanelProps } from "../registry";
  import CardChip from "./CardChip.svelte";
  import { isSource, type OnlineResult, type ShowcaseEntryView, type ShowcaseSource, type ShowcaseStatusView, type ShowcaseView } from "./model";

  // Weekly showcase (ADR 0010, docs/28 §3.7): a blueprint or photo is submitted for that week's theme; only items that pass moderation
  // are visible to others (friends; in the adult band `public` is optional; under 13 only friends + curated content). NO SCORE, RANKING
  // OR VOTE COUNT: a reaction is only a preset sticker and is not shown as a number (the owner sees only the received TYPES). When the week changes, the old showcase
  // goes to the archive (readable). The server is authoritative; this panel only requests. With the flag off, it cannot be opened from anywhere.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<ShowcaseView>(args["source"]) ? (args["source"] as ShowcaseSource) : null));
  const TARGET = 64;
  const POLL_MS = 4000;

  let view = $state.raw<ShowcaseView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);
  let picking = $state(false);
  let pickedSticker = $state<string | null>(null);
  let showArchive = $state(false);
  let wantPublic = $state(false);

  const waiting = $derived(!!view?.current.entries.some((e) => e.mine && (e.status === "pending" || e.status === "reviewing")));
  // While an item is pending, the status is polled now and then (so the moderator's decision shows; no notification).
  $effect(() => {
    if (!source || !waiting) return;
    const t = setInterval(() => void source.refresh(), POLL_MS);
    return () => clearInterval(t);
  });

  const STATUS_ICON: Record<ShowcaseStatusView, string> = { pending: "icon.act.recent", approved: "icon.book.done", rejected: "icon.place.blocked", reviewing: "icon.world.discover" };
  const themeName = (key: string | null) => (key && m.has(`ui.world.themename.${key}`) ? m.t(`ui.world.themename.${key}`) : "");

  async function run(fn: () => Promise<OnlineResult>, after?: () => void) {
    if (!source || busy) return;
    busy = true;
    note = null;
    const r = await fn();
    busy = false;
    note = r.ok ? "done" : r.code;
    if (r.ok) after?.();
  }
  const send = (planId: string) => run(() => source!.sendPlan(planId, { audience: view?.canPublic && wantPublic ? "public" : "friends" }), () => (picking = false));
</script>

{#snippet card(e: ShowcaseEntryView, current: boolean)}
  <li class="entry" data-showcase-entry={e.entryId} data-kind={e.kind} data-status={e.status} data-mine={e.mine} data-reason={e.reason ?? ""}>
    <span class="art">
      {#if e.kind === "photo" && e.photoUrl}
        <img src={e.photoUrl} alt="" draggable="false" />
      {:else if e.kind === "photo"}
        <Icon id="icon.obj.photo" size={56} />
      {:else}
        <Pic action="creation_finish" size={56} />
      {/if}
    </span>
    {#if e.kind === "plan" && e.parts !== null}<span class="parts" aria-hidden="true"><Icon id="icon.obj.thing" size={20} /><b dir="ltr">{m.number(e.parts)}</b></span>{/if}
    {#if e.mine}
      <span class="status" role="status" aria-label={m.t(`ui.online.showcase.status.${e.status}`)}>
        <Icon id={STATUS_ICON[e.status]} size={28} />
        <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.showcase.status.${e.status}`)}</span>
      </span>
      {#if e.status === "rejected" && e.reason}
        <span class="reason" data-reason-kind={e.reason}><Icon id="icon.place.warning" size={24} /><span class="mi-label" class:hidden={!m.settings.labels}>{m.t(`ui.online.publish.reason.${e.reason}`)}</span></span>
      {/if}
      {#if e.received.length > 0}
        <!-- Received reaction TYPES (no counts, no senders). -->
        <span class="got" data-received={e.received.join(",")} aria-label={m.t("ui.online.showcase.received")}>{#each e.received as n (n)}<Icon id="icon.book.sticker" size={24} />{/each}</span>
      {/if}
      {#if current}<IconButton icon="icon.act.delete" size={48} label={m.t("ui.online.showcase.remove")} sleep={busy} onpress={() => run(() => source!.remove(e.entryId))} />{/if}
    {:else}
      <CardChip card={e.card} />
      {#if current && view && view.stickers > 0 && view.enabled}
        <button type="button" class="stk" data-act="sticker" aria-label={m.t("ui.online.visits.sticker")} aria-expanded={pickedSticker === e.entryId} onclick={() => (pickedSticker = pickedSticker === e.entryId ? null : e.entryId)}>
          <Icon id="icon.book.sticker" size={32} />
        </button>
        {#if pickedSticker === e.entryId}
          <div class="picker" role="group" aria-label={m.t("ui.online.visits.sticker")}>
            {#each Array.from({ length: view.stickers }, (_, i) => i) as n (n)}
              <IconButton icon="icon.book.sticker" size={48} label={m.t(`ui.online.sticker.${n}`)} pressed={e.myReaction === n} sleep={busy} onpress={() => run(() => source!.react(e.entryId, n), () => (pickedSticker = null))} />
            {/each}
          </div>
        {/if}
      {/if}
      <div class="acts">
        {#if e.kind === "plan" && e.planId}
          <IconButton icon="icon.world.paste" size={48} label={e.shelved ? m.t("ui.online.shelve.done") : m.t("ui.online.shelve.go")} sleep={busy || e.shelved} onpress={() => run(() => source!.shelve(e.entryId))} />
        {/if}
        <IconButton icon="icon.place.warning" size={48} label={m.t("ui.online.report.title")} sleep={busy} onpress={() => source!.report(e.entryId)} />
      </div>
    {/if}
  </li>
{/snippet}

<section class="sc" aria-label={m.t("ui.online.showcase.title")} data-online="showcase" data-enabled={view?.enabled} data-week={view?.current.week}>
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else if !view.enabled && !view.canSubmit}
    <!-- Consent off: the showcase needs a grown-up's consent (verified parental consent under 13). -->
    <div class="empty" role="status" data-disabled>
      <Icon id="icon.st.locked" size={72} />
      <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.showcase.disabled")}</span>
      <IconButton icon="icon.nav.me" size={TARGET} variant="confirm" label={m.t("ui.online.publish.ask_parent")} attention sleep={busy} onpress={() => run(() => source.openConsent())} />
    </div>
  {:else}
    <article class="theme" data-theme-key={view.current.themeKey ?? ""} aria-label={m.t("ui.world.theme.aria", { name: themeName(view.current.themeKey) })}>
      <Icon id="icon.world.theme" size={72} />
      <span class="mi-label big" class:hidden={!m.settings.labels}>{themeName(view.current.themeKey)}</span>
    </article>

    {#if view.canSubmit}
      <div class="send" data-send>
        <IconButton icon="icon.world.plan" size={TARGET} variant="confirm" label={m.t("ui.online.showcase.send_plan")} pressed={picking} sleep={busy || !view.canSendMore} onpress={() => (picking = !picking)} />
        <IconButton icon="icon.obj.photo" size={TARGET} label={m.t("ui.online.showcase.send_photo")} sleep={busy || !view.canSendMore} onpress={() => run(() => source.sendPhoto())} />
      </div>
      {#if view.needsGate}<p class="small"><Icon id="icon.nav.me" size={24} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.publish.gate")}</span></p>{/if}
      {#if picking}
        {#if view.candidates.length === 0}
          <p class="none" role="status" data-empty="candidates"><Icon id="icon.book.empty" size={36} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.showcase.no_plans")}</span></p>
        {/if}
        {#if view.canPublic && view.candidates.length > 0}
          <button type="button" class="toggle" aria-pressed={wantPublic} data-public={wantPublic} onclick={() => (wantPublic = !wantPublic)}>
            <Icon id={wantPublic ? "icon.book.done" : "icon.act.cancel"} size={28} />
            <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.showcase.public")}</span>
          </button>
        {/if}
        <ul class="cands" data-candidates>
          {#each view.candidates as c (c.planId)}
            <li>
              <button type="button" class="cand" data-candidate={c.planId} disabled={busy} aria-label={m.t("ui.world.plan.aria", { name: "", n: c.parts })} onclick={() => send(c.planId)}>
                {#if c.thumbRef && m.thumbnail(c.thumbRef, 96)}<img src={m.thumbnail(c.thumbRef, 96)} alt="" draggable="false" />{:else}<Pic action="creation_finish" size={48} />{/if}
                <span class="parts" aria-hidden="true"><Icon id="icon.obj.thing" size={20} /><b dir="ltr">{m.number(c.parts)}</b></span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    {/if}

    {#if view.loaded && view.current.entries.length === 0}
      <p class="none" role="status" data-empty="week"><Icon id="icon.book.empty" size={36} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.showcase.empty")}</span></p>
    {/if}
    <ul class="entries" data-week-list>
      {#each view.current.entries as e (e.entryId)}{@render card(e, true)}{/each}
    </ul>

    {#if view.archive.length > 0}
      <button type="button" class="arch" aria-expanded={showArchive} data-archive-toggle onclick={() => (showArchive = !showArchive)}>
        <Icon id="icon.book.portfolio" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.showcase.archive")}</span>
      </button>
      {#if showArchive}
        {#each view.archive as w (w.week)}
          <h3 class="sec" data-archive-week={w.week}><Icon id="icon.world.theme" size={24} /> <span class="mi-label" class:hidden={!m.settings.labels}>{themeName(w.themeKey)}</span></h3>
          <ul class="entries" data-archive-list>
            {#each w.entries as e (e.entryId)}{@render card(e, false)}{/each}
          </ul>
        {/each}
      {/if}
    {/if}
  {/if}

  {#if note}
    <p class="note" role="status" data-note={note}><Icon id={note === "done" ? "icon.book.done" : "icon.place.blocked"} size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
  {/if}
  <div class="actions">
    {#if source && view?.enabled}<IconButton icon="icon.act.recent" size={TARGET} label={m.t("ui.online.consent.refresh")} sleep={busy} onpress={() => run(() => source.refresh())} />{/if}
    <IconButton icon="icon.nav.close" size={TARGET} label={m.t("ui.online.close")} onpress={close} />
  </div>
</section>

<style>
  .sc {
    display: grid;
    gap: 10px;
  }
  .theme {
    display: grid;
    justify-items: center;
    gap: 4px;
    padding: 12px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .send {
    display: flex;
    justify-content: center;
    gap: 16px;
  }
  .entries,
  .cands {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
    gap: 10px;
  }
  .entry {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 6px;
    padding: 10px 6px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    min-inline-size: 0;
  }
  .art {
    display: grid;
    place-items: center;
    inline-size: 96px;
    block-size: 72px;
    border-radius: 14px;
    overflow: hidden;
  }
  .art img,
  .cand img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }
  .cand img {
    inline-size: 48px;
    block-size: 48px;
    object-fit: contain;
  }
  .cand {
    display: grid;
    justify-items: center;
    gap: 4px;
    inline-size: 100%;
    min-block-size: 80px;
    padding: 8px 6px;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    color: inherit;
    font: inherit;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .cand:disabled {
    opacity: 0.5;
  }
  .cand:focus-visible,
  .stk:focus-visible,
  .toggle:focus-visible,
  .arch:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .parts {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .parts b {
    font: 800 calc(14px * var(--ts)) / 1.25 var(--font-numeric);
  }
  .status,
  .reason,
  .got {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .stk {
    display: block;
    padding: 4px;
    border: 0;
    border-radius: 14px;
    background: var(--paper);
    box-shadow: var(--shadow);
    pointer-events: auto;
    touch-action: manipulation;
  }
  .picker {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
  }
  .acts {
    display: flex;
    gap: 8px;
  }
  .toggle,
  .arch {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-block-size: 48px;
    padding: 6px 12px;
    border: 2px solid var(--line);
    border-radius: 16px;
    background: transparent;
    color: inherit;
    font: inherit;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .sec {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 4px 0 0;
    font-size: 1em;
    color: var(--ink-soft);
  }
  .small,
  .none,
  .note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  .small {
    font-size: 0.9em;
  }
  .actions {
    display: flex;
    justify-content: center;
    gap: 16px;
  }
  .empty {
    display: grid;
    place-items: center;
    gap: 8px;
    padding: 16px;
    text-align: center;
  }
</style>
