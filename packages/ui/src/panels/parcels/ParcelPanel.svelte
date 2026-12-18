<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { portOf, type ParcelCardView, type ParcelCostLine, type ParcelPort, type RewardView } from "../terrain/port";

  // Parcel cost card (docs/09 §3.5): Coins (Sikke) + material pictures (owned ones filled, missing ones a faded
  // outline), AS badge, a bouncing confirm button when all requirements are met. No counter, timer or real money.
  // With `args.reward`, the same panel shows the exploration reward (docs/09 §3.8).
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const port = $derived(portOf<ParcelPort>(args));
  const reward = $derived((args["reward"] as RewardView | undefined) ?? null);
  let v = $state.raw<ParcelCardView | null>(null);

  $effect(() => port?.subscribe((s) => (v = s)));

  function iconOf(id: string): string {
    const c = m.deps.catalog;
    return c.materials.find((x) => x.id === id)?.icon ?? c.currencies.find((x) => x.id === id)?.icon ?? "missing";
  }
  function nameOf(id: string): string {
    const c = m.deps.catalog;
    const key = c.materials.find((x) => x.id === id)?.nameKey ?? c.currencies.find((x) => x.id === id)?.labelKey;
    return key && m.has(key) ? m.t(key) : "";
  }
  const enough = (l: ParcelCostLine) => l.have >= l.need;
</script>

{#if reward}
  <section class="card" aria-label={m.t("ui.parcels.reward.title")} data-parcel-reward>
    <div class="head"><Icon id="icon.parcel.discovery" size={64} act={1} /></div>
    <ul class="cost">
      {#each reward.items as l (l.id)}
        <li class="have" aria-label={m.t("ui.parcels.reward.item", { name: nameOf(l.id), n: l.need })}>
          <Icon id={iconOf(l.id)} size={40} />
          <b>{m.number(l.need)}</b>
        </li>
      {/each}
    </ul>
    <div class="actions">
      <IconButton icon="confirm" size={64} variant="confirm" label={m.t("ui.parcels.reward.ok")} onpress={close} />
    </div>
  </section>
{:else if port && v}
  <section class="card" aria-label={m.t("ui.parcels.card.title")} data-parcel-card>
    <div class="head">
      <Icon id="icon.parcel.fog" size={56} />
      {#if v.discovery}
        <span class="mark" aria-label={m.t("ui.parcels.discovery")}><Icon id="icon.parcel.discovery" size={36} /></span>
      {/if}
      <span class="as" class:short={v.level < v.as} aria-label={m.t("ui.parcels.as", { level: v.as })}>
        <Icon id={v.level < v.as ? "icon.st.locked" : "level"} size={28} />
        <b>{m.number(v.as)}</b>
      </span>
    </div>
    <ul class="cost">
      {#each v.cost as l (l.id)}
        <li class:have={enough(l)} class:miss={!enough(l)}>
          <!-- A met item is an info row (nothing to press): a picture, not a button. A missing item is a "where to find it" button. -->
          <svelte:element
            this={enough(l) ? "div" : "button"}
            type={enough(l) ? undefined : "button"}
            role={enough(l) ? "img" : undefined}
            class="costbtn"
            aria-label={m.t(enough(l) ? "ui.parcels.cost.have" : "ui.parcels.cost.miss", { name: nameOf(l.id), n: l.need })}
            onclick={enough(l) ? undefined : (e: MouseEvent) => m.openHelp(l.id, e.currentTarget as Element)}
          >
            <Icon id={iconOf(l.id)} size={40} mode={enough(l) ? "idle" : "missing"} />
            <b>{m.number(l.need)}</b>
          </svelte:element>
        </li>
      {/each}
    </ul>
    {#if v.milestone}
      <p class="note" role="status"><Icon id="icon.st.locked" size={24} /> {m.t("ui.parcels.milestone")}</p>
    {/if}
    {#if v.error}
      <p class="note" role="status"><Icon id="icon.place.blocked" size={24} /> {m.has(`ui.parcels.error.${v.error}`) ? m.t(`ui.parcels.error.${v.error}`) : m.t("ui.parcels.error.generic")}</p>
    {/if}
    <div class="actions">
      <IconButton icon="cancel" size={56} variant="cancel" label={m.t("ui.parcels.card.cancel")} onpress={() => port.cancel()} />
      <IconButton icon="confirm" size={64} variant="confirm" attention={v.ready} sleep={!v.ready} label={m.t("ui.parcels.card.open")} onpress={() => v?.ready && port.confirm()} />
    </div>
  </section>
{/if}

<style>
  .card {
    display: grid;
    gap: 12px;
    justify-items: center;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .as {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 10px;
    border-radius: 999px;
    background: #eaf4c4;
  }
  .as.short {
    background: #fff1c2;
  }
  .cost {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .cost li {
    display: grid;
    justify-items: center;
    gap: 2px;
    padding: 6px 10px;
    border-radius: 16px;
    background: #fffdf8;
    border: 2px solid #95d68f;
  }
  .costbtn {
    display: grid;
    justify-items: center;
    gap: 2px;
    min-inline-size: 48px;
    min-block-size: 48px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    touch-action: manipulation;
  }
  button.costbtn {
    cursor: pointer;
  }
  .cost li.miss {
    opacity: 0.55;
    border-style: dashed;
    border-color: #cfc8bd;
  }
  .note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  .actions {
    display: flex;
    gap: 16px;
    align-items: center;
  }
</style>
