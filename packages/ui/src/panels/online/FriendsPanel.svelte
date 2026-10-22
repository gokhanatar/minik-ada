<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { isSource, type FriendsSource, type FriendsView, type OnlineResult } from "./model";

  // Arkadaş ekle (docs/29 §3.8): QR göster, kod (veya kamera) ile kullan, ebeveyn kodu; gelen
  // istekler ebeveyn kapısı arkasında kabul edilir (kapıyı kaynak geçirir). QR 120 sn geçerlidir;
  // süre rakamsız eriyen halkayla gösterilir (güvenlik süresi, oyun zamanlayıcısı değil).
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<FriendsView>(args["source"]) ? (args["source"] as FriendsSource) : null));
  const TARGET = 64;

  let view = $state.raw<FriendsView | null>(source?.view() ?? null);
  $effect(() => source?.subscribe(() => (view = source.view())));
  let busy = $state(false);
  let note = $state<string | null>(null);
  let draft = $state("");

  async function run(fn: () => Promise<OnlineResult>) {
    if (!source || busy) return;
    busy = true;
    note = null;
    const r = await fn();
    busy = false;
    note = r.ok ? "done" : r.code;
  }

  const cell = 6;
  // QR modülleri yol olarak tek parça çizilir (çok küçük SVG; erişilebilirlik için başlık ayrı).
  const path = $derived.by(() => {
    const q = view?.qr;
    if (!q) return "";
    let d = "";
    for (let i = 0; i < q.modules.length; i++) {
      if (q.modules[i]) d += `M${(i % q.size) * cell} ${Math.floor(i / q.size) * cell}h${cell}v${cell}h-${cell}z`;
    }
    return d;
  });
</script>

<section class="friends" aria-label={m.t("ui.online.friends.title")} data-online="friends">
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /></div>
  {:else}
    <div class="qr" data-qr>
      {#if view.qr}
        <svg viewBox="-12 -12 {view.qr.size * cell + 24} {view.qr.size * cell + 24}" role="img" aria-label={m.t("ui.online.friends.qr")} shape-rendering="crispEdges">
          <rect x="-12" y="-12" width={view.qr.size * cell + 24} height={view.qr.size * cell + 24} fill="#FFFDF8" />
          <path d={path} fill="#4A3F3A" />
        </svg>
        <span class="ring" aria-hidden="true"></span>
      {:else}
        <Icon id="icon.world.friends" size={96} />
      {/if}
      {#if view.parentCode}
        <p class="code" dir="ltr" aria-label={m.t("ui.online.friends.parent_code")}>{view.parentCode}</p>
      {/if}
      <div class="row">
        <IconButton icon="icon.world.friends" size={TARGET} variant="confirm" label={m.t("ui.online.friends.show_qr")} sleep={busy} onpress={() => run(() => source.showQr())} />
        <IconButton icon="icon.world.copy" size={TARGET} label={m.t("ui.online.friends.show_code")} sleep={busy} onpress={() => run(() => source.showParentCode())} />
        {#if view.canScan}
          <IconButton icon="icon.obj.visit" size={TARGET} label={m.t("ui.online.friends.scan")} sleep={busy} onpress={() => run(() => source.scan())} />
        {/if}
      </div>
    </div>

    <div class="redeem" role="group" aria-label={m.t("ui.online.friends.enter")}>
      <input type="text" inputmode="text" autocomplete="off" aria-label={m.t("ui.online.friends.enter")} placeholder={m.t("ui.online.friends.enter")} bind:value={draft} data-redeem />
      <IconButton icon="confirm" size={TARGET} variant="confirm" label={m.t("ui.online.friends.add")} sleep={busy || draft.trim().length < 4} onpress={() => run(async () => {
        const code = draft.trim();
        // Kısa ebeveyn kodu mu (rakam/harf, QR yükü değil) yoksa eşleşme yükü mü: yük "mnk:" ile başlar.
        const r = code.startsWith("mnk:") ? await source.redeem(code) : await source.redeemParentCode(code);
        if (r.ok) draft = "";
        return r;
      })} />
    </div>

    {#if view.pending.length > 0}
      <ul class="list" data-pending>
        {#each view.pending as p (p.id)}
          <li class="row2" aria-label={m.t("ui.online.friends.pending.aria")}>
            <Icon id="icon.world.friends" size={40} />
            <IconButton icon="confirm" size={TARGET} variant="confirm" label={m.t("ui.online.friends.approve")} attention sleep={busy} onpress={() => run(() => source.resolve(p.id, "approve"))} />
            <IconButton icon="icon.act.cancel" size={TARGET} variant="cancel" label={m.t("ui.online.friends.decline")} sleep={busy} onpress={() => run(() => source.resolve(p.id, "decline"))} />
          </li>
        {/each}
      </ul>
    {/if}

    {#if view.friends.length > 0}
      <ul class="list" data-friends>
        {#each view.friends as f (f.playerId)}
          <li class="row2" data-status={f.status} aria-label={m.t("ui.online.friends.friend.aria")}>
            <Icon id="icon.world.friends" size={40} />
            <span class="glyphs" aria-hidden="true">{#each f.glyphs as g}<Icon id={g} size={28} />{/each}</span>
            <IconButton icon="icon.act.delete" size={TARGET} variant="danger" label={m.t("ui.online.friends.remove")} sleep={busy} onpress={() => run(() => source.remove(f.playerId))} />
          </li>
        {/each}
      </ul>
    {/if}

    {#if note}
      <p class="note" role="status"><Icon id={note === "done" ? "icon.book.done" : "icon.place.blocked"} size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
    {/if}
  {/if}
  <div class="row"><IconButton icon="icon.nav.close" size={TARGET} label={m.t("ui.online.close")} onpress={close} /></div>
</section>

<style>
  .friends {
    display: grid;
    gap: 12px;
  }
  .qr,
  .redeem {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 10px;
    padding: 12px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .qr svg {
    inline-size: min(60vw, 240px);
    block-size: auto;
    border-radius: 12px;
  }
  .ring {
    position: absolute;
    inset-block-start: 8px;
    inset-inline-end: 8px;
    inline-size: 24px;
    block-size: 24px;
    border-radius: 50%;
    border: 4px solid var(--accent);
    animation: melt 120s linear forwards;
  }
  @keyframes melt {
    to {
      transform: scale(0.2);
      opacity: 0.2;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ring {
      animation: none;
    }
  }
  .code {
    margin: 0;
    font: 800 calc(24px * var(--ts)) / 1 var(--font-numeric, monospace);
    letter-spacing: 4px;
  }
  input {
    box-sizing: border-box;
    inline-size: 100%;
    padding: 10px;
    border: 2px solid var(--line);
    border-radius: 14px;
    background: var(--paper);
    color: var(--ink);
    font: 600 calc(16px * var(--ts)) / 1.3 var(--font-numeric, monospace);
    pointer-events: auto;
    user-select: text;
    -webkit-user-select: text;
  }
  .row,
  .row2 {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 16px;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .row2 {
    padding: 8px 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .glyphs {
    display: inline-flex;
    gap: 4px;
    flex: 1;
  }
  .note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  .empty {
    display: grid;
    place-items: center;
    padding: 16px;
  }
</style>
