<script lang="ts">
  import { curate, decide, watchQueue } from "../lib/api";
  import { capacityTripped, formatRemaining, slaInfo } from "../lib/sla";
  import type { Decision, QueueItem, RejectCategory } from "../lib/types";

  const KIND: Record<string, string> = { plan: "Plan", islandName: "Ada adı", title: "Başlık", snapshot: "Ada görüntüsü", showcase: "Vitrin" };
  const REPORT: Record<string, string> = { offensive: "Kırıcı / uygunsuz", bothering: "Beni rahatsız ediyor", impersonation: "Taklit", other: "Başka" };
  const REJECT: Record<RejectCategory, string> = {
    offensive: "Kırıcı", sexual: "Cinsel içerik", hate_symbol: "Nefret simgesi", child_safety: "Çocuk güvenliği",
    personal_data: "Kişisel veri", impersonation: "Taklit", other: "Başka",
  };

  let items = $state<QueueItem[]>([]);
  let error = $state("");
  let now = $state(Date.now());
  let rejectFor = $state<Record<string, RejectCategory>>({});
  let pending = $state<string | null>(null);

  $effect(() => {
    const off = watchQueue((r) => (items = r), (e) => (error = e.message));
    const tick = setInterval(() => (now = Date.now()), 30_000);
    return () => {
      off();
      clearInterval(tick);
    };
  });

  const open = $derived(items.filter((i) => i.status === "needs_review" || i.status === "reported" || i.status === "hidden"));
  const sorted = $derived(
    [...open].sort((a, b) => slaInfo(a.priority, a.enqueuedAt, now).remainingMs - slaInfo(b.priority, b.enqueuedAt, now).remainingMs),
  );
  const tripped = $derived(capacityTripped(open, now));

  /** Curation applies only to public blueprint/showcase items with an adult owner (a child's friends-only content never reaches strangers). */
  const curatable = (item: QueueItem): boolean => item.audience === "public" && item.ownerAgeBand === "adult" && (item.targetType === "plan" || item.targetType === "showcase");

  /** Approve + add to the curated selection (marked "suitable for children" or not). */
  async function approveCurated(item: QueueItem, kidSafe: boolean): Promise<void> {
    pending = item.id;
    error = "";
    try {
      await decide({ itemId: item.id, decision: "approve" });
      if (item.targetType === "plan" || item.targetType === "showcase") await curate(item.targetType, item.targetId, true, kidSafe);
    } catch (e) {
      error = e instanceof Error ? e.message : "Karar kaydedilemedi.";
    } finally {
      pending = null;
    }
  }

  async function act(item: QueueItem, decision: Decision): Promise<void> {
    const cat = rejectFor[item.id];
    if ((decision === "reject" || decision === "severe") && !cat) {
      error = "Ret için kategori seçin.";
      return;
    }
    pending = item.id;
    error = "";
    try {
      await decide({ itemId: item.id, decision, ...(cat ? { rejectCategory: cat } : {}) });
    } catch (e) {
      error = e instanceof Error ? e.message : "Karar kaydedilemedi.";
    } finally {
      pending = null;
    }
  }
</script>

<h2>İnceleme kuyruğu ({open.length})</h2>
{#if tripped}
  <div class="banner">Kapasite sigortası eşiği aşıldı: yeni herkese açık gönderimler duraklatılmalı (social.publish_paused).</div>
{/if}
{#if error}<p class="error">{error}</p>{/if}
{#each sorted as item (item.id)}
  {@const sla = slaInfo(item.priority, item.enqueuedAt, now)}
  <article class="card">
    <div class="row">
      <span class="tag">{item.priority}</span>
      <strong>{KIND[item.kind] ?? item.kind}</strong>
      <span class="tag">{item.status}</span>
      <span class="tag">{item.audience === "public" ? "Herkese açık" : "Arkadaş çemberi"}</span>
      <span class="tag">{item.ownerAgeBand !== "adult" ? "Çocuk profili" : "Yetişkin profili"}</span>
      <span class="grow"></span>
      <span class={`sla-${sla.state}`}>SLA: {formatRemaining(sla.remainingMs)}</span>
    </div>
    {#if item.text}<p>Metin (yalnızca inceleme süresince): <strong>{item.text}</strong></p>{/if}
    {#if item.filterFinding}<p class="muted">Otomatik süzgeç bulgusu: {item.filterFinding}</p>{/if}
    <p class="muted">
      Önceki yaptırım: {item.priorSanctions} | Şikâyet: {item.reportCount}
      {#if item.reportCategories.length > 0}({item.reportCategories.map((c) => REPORT[c] ?? c).join(", ")}){/if}
    </p>
    {#if item.reviewImagePaths?.length}
      <div class="thumbs">Denetim görselleri (Storage review/): {#each item.reviewImagePaths as p (p)}<code>{p}</code>{/each}</div>
    {/if}
    <div class="row">
      <button class="primary" disabled={pending === item.id} onclick={() => void act(item, "approve")}>Onayla</button>
      {#if curatable(item)}
        <button disabled={pending === item.id} onclick={() => void approveCurated(item, true)}>Onayla + küratörlü (çocuklara uygun)</button>
        <button disabled={pending === item.id} onclick={() => void approveCurated(item, false)}>Onayla + küratörlü (yalnız yetişkin)</button>
      {/if}
      <select bind:value={rejectFor[item.id]}>
        <option value={undefined}>Ret kategorisi...</option>
        {#each Object.entries(REJECT) as [k, v] (k)}<option value={k}>{v}</option>{/each}
      </select>
      <button class="danger" disabled={pending === item.id} onclick={() => void act(item, "reject")}>Reddet</button>
      <button disabled={pending === item.id} onclick={() => void act(item, "hide")}>Gizle</button>
      <button class="danger" disabled={pending === item.id} onclick={() => void act(item, "severe")}>Ağır ihlal</button>
      <button disabled={pending === item.id} onclick={() => void act(item, "escalate_legal")}>Yasal bildirime yükselt</button>
    </div>
  </article>
{:else}
  <p class="muted">Bekleyen öğe yok.</p>
{/each}
