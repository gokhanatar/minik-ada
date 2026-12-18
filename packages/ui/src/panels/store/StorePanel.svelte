<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { AppController } from "../../types";
  import type { PanelProps } from "../registry";
  import { cardButton, EMPTY_STORE_VIEW, readStoreView, STORE_ACTION_EVENT, STORE_VIEW_EVENT, whereKey, type StoreAction, type StoreContentEntry, type StoreDevScenario, type StoreView } from "./protocol";

  // Store screen (docs/66 İP-03): product cards, parent gate, result notice, restore.
  // The logic is in the game feature; the panel only draws the `store.view` view and emits actions.
  let { args: _args }: PanelProps = $props();
  const m = useModel();
  // The game controller carries `emit` (ControllerCore); it is read as optional on the UI contract's AppController.
  const ctl = m.deps.controller as AppController & { emit?: (name: string, data: Readonly<Record<string, unknown>>) => void };

  let view = $state.raw<StoreView>(EMPTY_STORE_VIEW);
  let input = $state("");

  const send = (a: StoreAction) => ctl.emit?.(STORE_ACTION_EVENT, a as unknown as Record<string, unknown>);

  $effect(() => {
    const off = ctl.onEvent((e) => {
      if (e.type !== "custom" || e.name !== STORE_VIEW_EVENT) return;
      const v = readStoreView(e.data);
      if (v) view = v;
    });
    send({ kind: "sync" });
    return off;
  });

  // When a new question arrives, the typed answer is cleared.
  let lastQ = "";
  $effect(() => {
    const g = view.gate;
    const key = g ? `${g.purpose}:${g.a}:${g.b}:${g.wrong}` : "";
    if (key !== lastQ) {
      lastQ = key;
      input = "";
    }
  });

  const KIND_ICON: Record<string, string> = { item: "icon.cat.decor", recipe: "icon.cat.decor", cpart: "icon.nav.me", skin: "icon.nav.build", emblem: "icon.hud.level", card: "icon.nav.book" };
  const SCENARIOS: readonly StoreDevScenario[] = ["success", "cancel", "pending", "fail", "unverified"];

  const tint = (c: StoreContentEntry) => m.itemsByRef.get(c.ref)?.tint ?? "var(--sand, #EADFCB)";
  const word = (n: number) => (m.has(`number.${n}`) ? m.t(`number.${n}`) : m.number(n));
  const press = (d: string) => {
    if (input.length < 3) input += d;
  };
</script>

<section class="store" aria-label={m.t("ui.store.title")} data-status={view.status}>
  <header class="head">
    <h2>{m.t("ui.store.title")}</h2>
    <IconButton icon="icon.act.recent" size={48} label={m.t("ui.store.restore")} sleep={view.busy || view.status !== "ready"} onpress={() => send({ kind: "restore" })} />
  </header>

  {#if view.status === "loading"}
    <div class="calm" role="status">
      <Icon id="icon.act.recent" size={48} mode="sleep" />
      <p>{m.t("ui.store.loading")}</p>
    </div>
  {:else if view.status === "offline"}
    <div class="calm" role="status" data-state="offline">
      <Icon id="icon.nav.world" size={56} mode="sleep" />
      <p>{m.t("ui.store.offline")}</p>
      <p class="sub">{m.t("ui.store.offline_hint")}</p>
      <IconButton icon="redo" size={48} label={m.t("ui.store.retry")} onpress={() => send({ kind: "retry" })} />
    </div>
  {:else if view.status === "unavailable"}
    <div class="calm" role="status" data-state="unavailable">
      <Icon id="icon.st.missing" size={56} />
      <p>{m.t("ui.store.unavailable")}</p>
    </div>
  {:else if view.cards.length === 0}
    <div class="calm" role="status">
      <p>{m.t("ui.store.empty")}</p>
    </div>
  {:else}
    <ul class="cards">
      {#each view.cards as card (card.id)}
        {@const btn = cardButton(card, view)}
        <li class="card" data-product={card.id} data-state={card.state}>
          <div class="pic"><Icon id={card.picture} size={56} /></div>
          <div class="body">
            <h3>{m.t(card.nameKey)}</h3>
            {#if card.descKey && m.has(card.descKey)}<p class="sub">{m.t(card.descKey)}</p>{/if}
            {#if card.contents.length}
              <ul class="contents" aria-label={m.t("ui.store.card.contents")}>
                {#each card.contents as c (c.ref)}
                  {@const thumb = m.thumbnail(c.ref, 48)}
                  <li title={m.t(c.nameKey)}>
                    {#if thumb}<img src={thumb} alt={m.t(c.nameKey)} width="40" height="40" />{:else}<span class="swatch" style:background={tint(c)}><Icon id={KIND_ICON[c.kind] ?? "icon.cat.decor"} size={28} /></span>{/if}
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
          <div class="buy">
            {#if btn.visible}
              <span class="price">{card.price}</span>
              <IconButton icon="confirm" size={56} variant="confirm" label={m.t(btn.labelKey)} aria={m.t("a11y.store.buy", { name: m.t(card.nameKey), price: card.price })} sleep={btn.sleep} onpress={() => send({ kind: "buy", id: card.id })} />
            {:else}
              <span class="badge" data-badge={card.state}>
                <Icon id={card.state === "owned" ? "icon.act.confirm" : "icon.act.recent"} size={28} mode={card.state === "pending" ? "sleep" : "idle"} />
                {m.t(btn.labelKey)}
              </span>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}

  {#if view.notice}
    {@const n = view.notice}
    <div class="notice" role="status" data-notice={n.kind}>
      {#if n.kind === "success"}
        <Icon id={n.product.picture} size={64} />
        <p class="strong">{m.t("ui.store.done.title", { name: m.t(n.product.nameKey) })}</p>
        <p>{m.t(whereKey(n.where))}</p>
        <p class="sub">{m.t("ui.store.done.receipt")}</p>
      {:else if n.kind === "pending"}
        <Icon id={n.product.picture} size={56} mode="sleep" />
        <p class="strong">{m.t("ui.store.pending.title")}</p>
        <p class="sub">{m.t("ui.store.pending.body")}</p>
      {:else if n.kind === "failed"}
        <p class="strong">{m.t("ui.store.failed.title")}</p>
        <p class="sub">{m.t("ui.store.failed.body")}</p>
      {:else if n.kind === "limit"}
        <p class="strong">{m.t("ui.store.limit.title")}</p>
        <p class="sub">{m.t("ui.store.limit.body")}</p>
        <IconButton icon="icon.nav.book" size={48} label={m.t("ui.store.limit.open_parent")} onpress={() => send({ kind: "open_parent" })} />
      {:else if n.kind === "offline"}
        <p class="strong">{m.t("ui.store.offline")}</p>
        <p class="sub">{m.t("ui.store.offline_hint")}</p>
      {:else if n.kind === "gate_locked"}
        <p class="strong">{m.t("ui.store.gate.locked")}</p>
      {:else if n.kind === "restored"}
        <p class="strong">{m.t("ui.store.restored.title")}</p>
        {#if n.products.length}
          <ul class="restored">
            {#each n.products as p (p.id)}
              <li><Icon id={p.picture} size={32} /> {m.t(p.nameKey)}</li>
            {/each}
          </ul>
        {:else}
          <p class="sub">{m.t("ui.store.restored.none")}</p>
        {/if}
      {:else if n.kind === "restore_failed"}
        <p class="strong">{m.t("ui.store.restored.failed")}</p>
      {/if}
      <IconButton icon="confirm" size={48} label={m.t("ui.store.ok")} onpress={() => send({ kind: "dismiss" })} />
    </div>
  {/if}

  {#if view.gate}
    {@const g = view.gate}
    <div class="gate" role="dialog" aria-modal="true" aria-label={m.t("parent_gate.title")} data-gate={g.purpose}>
      <p class="sub">{m.t("parent_gate.title")}</p>
      <p class="strong">{m.t("parent_gate.question.multiply", { a: word(g.a), b: word(g.b) })}</p>
      <output class="shown" aria-live="polite">{input}</output>
      <div class="pad">
        {#each ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as d (d)}
          <button type="button" class="key" onclick={() => press(d)}>{d}</button>
        {/each}
        <button type="button" class="key" aria-label={m.t("ui.store.gate.erase")} onclick={() => (input = input.slice(0, -1))}><Icon id="icon.act.undo" size={28} /></button>
        <button type="button" class="key" onclick={() => press("0")}>0</button>
        <button type="button" class="key ok" aria-label={m.t("ui.store.ok")} onclick={() => send({ kind: "gate_answer", input })}><Icon id="icon.act.confirm" size={28} /></button>
      </div>
      <IconButton icon="cancel" size={48} variant="cancel" label={m.t("ui.store.gate.cancel")} onpress={() => send({ kind: "gate_cancel" })} />
    </div>
  {/if}

  {#if view.dev}
    {@const dv = view.dev}
    <details class="dev">
      <summary>{m.t("ui.store.dev.title")}</summary>
      <div class="row">
        {#each SCENARIOS as s (s)}
          <button type="button" onclick={() => send({ kind: "dev", dev: { op: "script", scenario: s } })}>{m.t(`ui.store.dev.next_${s}`)}</button>
        {/each}
      </div>
      <p class="sub">{m.t("ui.store.dev.queue", { n: dv.queue.length })}</p>
      <div class="row">
        <button type="button" onclick={() => send({ kind: "dev", dev: { op: "online", on: !dv.online } })}>{m.t(dv.online ? "ui.store.dev.go_offline" : "ui.store.dev.go_online")}</button>
        <button type="button" onclick={() => send({ kind: "dev", dev: { op: "failFinish" } })}>{m.t("ui.store.dev.fail_finish")}</button>
        {#if dv.hidden.length}<button type="button" onclick={() => send({ kind: "dev", dev: { op: "unhide" } })}>{m.t("ui.store.dev.unhide")}</button>{/if}
      </div>
      {#each view.cards as card (card.id)}
        <div class="row">
          <span class="sub">{m.t(card.nameKey)}</span>
          {#if dv.pending.includes(card.id)}
            <button type="button" onclick={() => send({ kind: "dev", dev: { op: "approve", id: card.id } })}>{m.t("ui.store.dev.approve")}</button>
            <button type="button" onclick={() => send({ kind: "dev", dev: { op: "decline", id: card.id } })}>{m.t("ui.store.dev.decline")}</button>
          {/if}
          {#if dv.owned.includes(card.id)}
            <button type="button" onclick={() => send({ kind: "dev", dev: { op: "refund", id: card.id } })}>{m.t("ui.store.dev.refund")}</button>
          {/if}
          <button type="button" onclick={() => send({ kind: "dev", dev: { op: "hide", id: card.id } })}>{m.t("ui.store.dev.hide")}</button>
        </div>
      {/each}
    </details>
  {/if}
</section>

<style>
  .store {
    position: relative;
    display: grid;
    gap: 12px;
    color: var(--ink, #4a3f3a);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  h2,
  h3,
  p {
    margin: 0;
  }
  h2 {
    font-size: 20px;
  }
  h3 {
    font-size: 16px;
  }
  .sub {
    font-size: 13px;
    color: var(--ink-soft, #8c7f77);
  }
  .strong {
    font-weight: 700;
  }
  .calm,
  .notice {
    display: grid;
    justify-items: center;
    gap: 8px;
    padding: 16px;
    border-radius: 16px;
    background: var(--paper, #fffdf8);
    text-align: center;
  }
  .cards,
  .contents,
  .restored {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .cards {
    display: grid;
    gap: 10px;
  }
  .card {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 10px;
    padding: 10px;
    border-radius: 16px;
    background: var(--paper, #fffdf8);
  }
  .pic {
    display: grid;
    place-items: center;
    inline-size: 72px;
    block-size: 72px;
    border-radius: 14px;
    background: var(--sand, #eadfcb);
  }
  .body {
    display: grid;
    gap: 4px;
    min-inline-size: 0;
  }
  .contents {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .contents img,
  .swatch {
    display: grid;
    place-items: center;
    inline-size: 40px;
    block-size: 40px;
    border-radius: 10px;
  }
  .buy {
    display: grid;
    justify-items: center;
    gap: 4px;
  }
  .price {
    font-weight: 700;
    font-size: 16px;
  }
  .badge {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
  }
  .restored li {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .gate {
    position: absolute;
    inset: 0;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 8px;
    padding: 12px;
    border-radius: 16px;
    background: var(--cream, #fbf5ea);
    text-align: center;
  }
  .shown {
    display: block;
    inline-size: 120px;
    block-size: 40px;
    line-height: 40px;
    border-radius: 10px;
    border: 2px solid var(--sand, #e9dfcf);
    background: var(--paper, #fffdf8);
    font-size: 22px;
    font-weight: 700;
    letter-spacing: 4px;
  }
  .pad {
    display: grid;
    grid-template-columns: repeat(3, 56px);
    gap: 8px;
  }
  .key {
    display: grid;
    place-items: center;
    block-size: 52px;
    border: 0;
    border-radius: 12px;
    background: var(--paper, #fffdf8);
    color: inherit;
    font-size: 20px;
    font-weight: 700;
  }
  .dev {
    font-size: 12px;
  }
  .dev .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    margin-block: 4px;
  }
</style>
