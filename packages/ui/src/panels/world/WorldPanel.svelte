<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import SoonButton from "../../components/SoonButton.svelte";
  import Pic from "../book/Pic.svelte";
  import type { PanelProps } from "../registry";
  import ShopBody from "./ShopBody.svelte";
  import { TONES } from "../../icons/shapes";
  import { cleanCode, EMPTY_WORLD, isWorldSource, tabIcon, type PlanPreview, type WorldTab, type WorldView } from "./model";

  // World (docs/66 İP-12, docs/29 §3.1): Sample Islands, Blueprint code import/export (behind the parent
  // gate), weekly theme, event shop and Memories. Sub-tabs behind disabled flags
  // (Friends, Map, Discover) are not in the view. Completable without text; targets are 64 dp.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isWorldSource(args["source"]) ? args["source"] : null));
  const TARGET = 64;
  const tones = Object.values(TONES);

  let view = $state.raw<WorldView>(source?.view() ?? EMPTY_WORLD);
  $effect(() => source?.subscribe(() => (view = source.view())));

  let tab = $state<WorldTab>(untrack(() => ((args["tab"] as WorldTab | undefined) ?? "islands")));
  const current = $derived(view.tabs.includes(tab) ? tab : (view.tabs[0] ?? "islands"));

  // Blueprint code
  let exported = $state<{ id: number; code: string } | null>(null);
  let draft = $state("");
  let preview = $state.raw<PlanPreview | null>(null);
  let busy = $state(false);
  let planNote = $state<string | null>(null);
  let themeNote = $state<string | null>(null);
  let visitNote = $state<string | null>(null);

  function visit(id: string) {
    const r = source?.visit(id);
    if (r?.ok) close();
    else visitNote = r && !r.ok ? r.code : null;
  }

  async function doExport(id: number) {
    if (!source || busy) return;
    busy = true;
    planNote = null;
    const code = await source.exportPlan(id);
    busy = false;
    exported = code ? { id, code } : null;
    if (!code) planNote = "gate";
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      planNote = "copied";
    } catch {
      planNote = "copy_failed";
    }
  }

  function onDraft(text: string) {
    draft = text;
    const c = cleanCode(text);
    preview = c.length >= 8 && source ? source.previewPlan(c) : null;
    planNote = null;
  }

  async function paste() {
    try {
      onDraft(await navigator.clipboard.readText());
    } catch {
      planNote = "paste_failed";
    }
  }

  async function doImport() {
    if (!source || busy || !preview || !preview.ok || preview.duplicate) return;
    busy = true;
    const r = await source.importPlan(cleanCode(draft));
    busy = false;
    if (r.ok) {
      draft = "";
      preview = null;
      planNote = "imported";
    } else planNote = r.code;
  }

  function markTheme(key: string) {
    const r = source?.markTheme(key);
    themeNote = r && !r.ok ? r.code : null;
  }

  const thisWeek = $derived(view.theme.find((t) => t.current) ?? null);
  const past = $derived(view.theme.filter((t) => !t.current));
  const themeName = (key: string) => (m.has(`ui.world.themename.${key}`) ? m.t(`ui.world.themename.${key}`) : "");
</script>

<section class="world" aria-label={m.t("ui.world.title")} data-world>
  <nav class="tabs" aria-label={m.t("ui.world.tabs")}>
    {#each view.tabs as t (t)}
      <IconButton icon={tabIcon(t)} size={TARGET} label={m.t(`ui.world.tab.${t}`)} pressed={current === t} onpress={() => (tab = t)} />
    {/each}
  </nav>

  {#if current === "islands"}
    <div class="pane" data-pane="islands">
      {#if view.visiting}
        <div class="home">
          <IconButton icon="icon.world.home" size={TARGET} variant="confirm" label={m.t("ui.world.home")} attention onpress={() => { source?.leave(); close(); }} />
        </div>
      {/if}
      <ul class="cards">
        {#each view.samples as s (s.id)}
          <li>
            <button type="button" class="card" aria-label={m.t("ui.world.sample.aria", { name: m.t(s.nameKey), as: s.as })} onclick={() => visit(s.id)}>
              <Icon id="icon.world.sample" size={64} />
              <span class="as" aria-hidden="true"><Icon id="level" size={22} /><b dir="ltr">{m.number(s.as)}</b></span>
              <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(s.nameKey)}</span>
            </button>
          </li>
        {/each}
      </ul>
      {#if view.samples.length === 0}
        <div class="empty" role="status"><Icon id="icon.book.empty" size={72} /></div>
      {/if}
      {#if visitNote}
        <p class="note" role="status"><Icon id="icon.place.blocked" size={24} /> {m.t("ui.world.error.visit")}</p>
      {/if}
    </div>
  {:else if current === "plans"}
    <div class="pane" data-pane="plans">
      <ul class="list">
        {#each view.plans as p (p.id)}
          <li class="plan" aria-label={m.t("ui.world.plan.aria", { name: p.name ?? "", n: p.parts })}>
            <Pic action="creation_finish" size={48} />
            <div class="mid">
              {#if p.name}<span class="mi-label" class:hidden={!m.settings.labels}>{p.name}</span>{/if}
              <span class="parts" aria-hidden="true"><Icon id="icon.obj.thing" size={20} /><b dir="ltr">{m.number(p.parts)}</b>{#if p.imported}<Icon id="icon.world.paste" size={20} />{/if}{#if p.from}<span class="src" data-plan-source={p.from.join(",")}>{#each p.from as e, i (i)}<span class="dot" style:background={tones[e % tones.length]?.[1]}></span>{/each}</span>{/if}</span>
            </div>
            <IconButton icon="icon.world.copy" size={TARGET} label={m.t("ui.world.plan.export")} sleep={p.draft || busy} onpress={() => !p.draft && doExport(p.id)} />
          </li>
        {/each}
      </ul>
      {#if view.plans.length === 0}
        <div class="empty" role="status"><Icon id="icon.book.empty" size={72} /><span class="sr-only">{m.t("ui.world.plans.empty")}</span></div>
      {/if}

      {#if exported}
        <div class="code" data-export-code>
          <textarea readonly rows="3" aria-label={m.t("ui.world.plan.code")} value={exported.code} onfocus={(e) => e.currentTarget.select()}></textarea>
          <IconButton icon="icon.world.copy" size={TARGET} variant="confirm" label={m.t("ui.world.plan.copy")} onpress={() => copy(exported!.code)} />
        </div>
      {/if}

      <div class="import" role="group" aria-label={m.t("ui.world.plan.import")}>
        <textarea rows="3" aria-label={m.t("ui.world.plan.paste")} placeholder={m.t("ui.world.plan.paste")} value={draft} oninput={(e) => onDraft(e.currentTarget.value)} data-import-code></textarea>
        <div class="row">
          <IconButton icon="icon.world.paste" size={TARGET} label={m.t("ui.world.plan.paste_btn")} onpress={paste} />
          <IconButton icon="confirm" size={TARGET} variant="confirm" label={m.t("ui.world.plan.import_btn")} sleep={!preview || !preview.ok || preview.duplicate || busy} attention={!!preview && preview.ok && !preview.duplicate} onpress={doImport} />
        </div>
        {#if preview}
          {#if preview.ok}
            <p class="note" role="status" data-preview="ok">
              <Icon id="icon.obj.thing" size={24} /><b dir="ltr">{m.number(preview.parts)}</b>
              {#if preview.missing > 0}<Icon id="icon.place.warning" size={24} /><b dir="ltr">{m.number(preview.missing)}</b>{/if}
              {#if preview.duplicate}<Icon id="icon.book.done" size={24} />{/if}
              <span class="sr-only">{m.t(preview.duplicate ? "ui.world.plan.preview.duplicate" : preview.missing > 0 ? "ui.world.plan.preview.missing" : "ui.world.plan.preview.ok", { n: preview.parts, missing: preview.missing })}</span>
            </p>
          {:else}
            <p class="note" role="status" data-preview="bad"><Icon id="icon.place.blocked" size={24} /> {m.has(`ui.world.plan.error.${preview.code}`) ? m.t(`ui.world.plan.error.${preview.code}`) : m.t("ui.world.plan.error.generic")}</p>
          {/if}
        {/if}
      </div>
      {#if source?.openOnline && source.onlineAvailable?.("publish")}
        <!-- When the online layer is active, the real flow replaces the placeholder (Blueprints > Publish). -->
        <div class="row" data-online-row="plans"><IconButton icon="icon.world.share" size={TARGET} variant="confirm" label={m.t("ui.online.publish.title")} onpress={() => source.openOnline?.("publish")} /></div>
      {:else if m.soonOn}
        <div class="row" data-soon-row="plans"><SoonButton id="publish" size={TARGET} /></div>
      {/if}
      {#if planNote}
        <p class="note" role="status">
          <Icon id={planNote === "imported" || planNote === "copied" ? "icon.book.done" : "icon.place.blocked"} size={24} />
          {m.has(`ui.world.plan.note.${planNote}`) ? m.t(`ui.world.plan.note.${planNote}`) : m.t("ui.world.plan.note.generic")}
        </p>
      {/if}
    </div>
  {:else if current === "theme"}
    <div class="pane" data-pane="theme">
      {#if source?.openOnline && source.onlineAvailable?.("showcase")}
        <!-- Weekly showcase (B5): submit a blueprint/photo for that week's theme; no score or ranking. -->
        <div class="row" data-online-row="showcase"><IconButton icon="icon.world.theme" size={TARGET} variant="confirm" label={m.t("ui.online.showcase.title")} onpress={() => source.openOnline?.("showcase")} /></div>
      {/if}
      {#if thisWeek}
        <article class="week" class:done={thisWeek.done} aria-label={m.t("ui.world.theme.aria", { name: themeName(thisWeek.key) })}>
          <Icon id="icon.world.theme" size={96} />
          <span class="mi-label big" class:hidden={!m.settings.labels}>{themeName(thisWeek.key)}</span>
          {#if thisWeek.done}
            <Icon id="icon.book.stamp" size={48} />
          {:else}
            <IconButton icon="confirm" size={TARGET} variant="confirm" label={m.t("ui.world.theme.mark")} attention onpress={() => markTheme(thisWeek.key)} />
          {/if}
        </article>
      {:else}
        <div class="empty" role="status"><Icon id="icon.book.empty" size={72} /></div>
      {/if}
      {#if past.length > 0}
        <p class="sect"><Icon id="icon.book.portfolio" size={28} /> <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.world.theme.album")}</span></p>
        <ul class="album">
          {#each past as t (t.key)}
            <li class:done={t.done}>
              <button type="button" class="chip" aria-label={m.t(t.done ? "ui.world.theme.aria_done" : "ui.world.theme.aria_open", { name: themeName(t.key) })} onclick={() => !t.done && markTheme(t.key)}>
                <Icon id={t.done ? "icon.book.stamp" : "icon.world.theme"} size={36} />
                <span class="mi-label" class:hidden={!m.settings.labels}>{themeName(t.key)}</span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
      {#if themeNote}
        <p class="note" role="status"><Icon id="icon.place.blocked" size={24} /> {m.t("ui.world.theme.error")}</p>
      {/if}
    </div>
  {:else if current === "event" && source}
    <div class="pane" data-pane="event"><ShopBody shop={view.shop} actions={source} /></div>
  {:else if current === "friends"}
    <div class="pane" data-pane="friends">
      <div class="empty" role="status"><Icon id="icon.world.friends" size={72} />{#if view.friends > 0}<b dir="ltr">{m.number(view.friends)}</b>{/if}</div>
      {#if source?.openOnline}
        <div class="row">
          <IconButton icon="icon.world.friends" size={TARGET} variant="confirm" label={m.t("ui.online.friends.title")} onpress={() => source.openOnline?.("friends")} />
          <IconButton icon="icon.obj.visit" size={TARGET} label={m.t("ui.online.visits.title")} onpress={() => source.openOnline?.("visits")} />
          <IconButton icon="icon.nav.me" size={TARGET} label={m.t("ui.online.account.title")} onpress={() => source.openOnline?.("account")} />
        </div>
      {/if}
    </div>
  {:else if current === "discover" && source?.openOnline && source.onlineAvailable?.("discover")}
    <div class="pane" data-pane="discover">
      <div class="empty" role="status"><Icon id="icon.world.discover" size={72} /></div>
      <div class="row" data-online-row="discover"><IconButton icon="icon.world.discover" size={TARGET} variant="confirm" label={m.t("ui.online.discover.title")} attention onpress={() => source.openOnline?.("discover")} /></div>
    </div>
  {:else}
    <div class="pane" data-pane={current}>
      <div class="empty" role="status"><Icon id={tabIcon(current)} size={72} /></div>
    </div>
  {/if}

  {#if source?.openOnline && source.onlineAvailable?.("guestbook")}
    <!-- Bottom row: the "Ziyaretçi defteri" ("Guestbook") placeholder links to the real guestbook screen in the online layer. -->
    <div class="row soon-row" data-online-row="bottom">
      <IconButton icon="icon.world.guestbook" size={TARGET} label={m.t("ui.online.guestbook.title")} onpress={() => source.openOnline?.("guestbook")} />
    </div>
  {/if}
  {#if source?.openOnline && source.onlineAvailable?.("discover") && current !== "discover"}
    <div class="row soon-row" data-online-row="discover-bottom">
      <IconButton icon="icon.world.discover" size={TARGET} label={m.t("ui.online.discover.title")} onpress={() => source.openOnline?.("discover")} />
    </div>
  {/if}
  {#if m.soonOn}
    <div class="row soon-row" data-soon-row="online">
      <SoonButton id="friends" size={TARGET} />
      <SoonButton id="visits" size={TARGET} />
      <SoonButton id="guestbook" size={TARGET} />
      <SoonButton id="challenge" size={TARGET} />
      <SoonButton id="discover" size={TARGET} />
    </div>
  {/if}
</section>

<style>
  .world {
    display: grid;
    gap: 12px;
  }
  .tabs {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
  }
  .pane {
    display: grid;
    gap: 12px;
    align-content: start;
  }
  .cards,
  .list,
  .album {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
    gap: 10px;
  }
  .card {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 4px;
    inline-size: 100%;
    min-block-size: 112px;
    padding: 10px 6px;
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
  .card:focus-visible,
  .chip:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .card:active {
    transform: scale(0.97);
  }
  .as {
    position: absolute;
    inset-block-start: 6px;
    inset-inline-end: 8px;
    display: inline-flex;
    align-items: center;
    gap: 1px;
  }
  .as b,
  .parts b,
  .note b {
    font: 800 calc(14px * var(--ts)) / 1.25 var(--font-numeric);
  }
  .home {
    display: flex;
    justify-content: center;
  }
  .list {
    display: grid;
    gap: 8px;
  }
  .plan {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .mid {
    display: grid;
    gap: 4px;
    flex: 1;
    min-inline-size: 0;
  }
  .src {
    display: inline-flex;
    gap: 3px;
    margin-inline-start: 4px;
  }
  .dot {
    inline-size: 12px;
    block-size: 12px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 2px rgb(0 0 0 / 0.12);
  }
  .parts {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  textarea {
    box-sizing: border-box;
    inline-size: 100%;
    padding: 10px;
    border: 2px solid var(--line);
    border-radius: 14px;
    background: var(--paper);
    color: var(--ink);
    font: 600 calc(14px * var(--ts)) / 1.3 var(--font-numeric, monospace);
    resize: none;
    pointer-events: auto;
    user-select: text;
    -webkit-user-select: text;
    word-break: break-all;
  }
  .code,
  .import {
    display: grid;
    gap: 8px;
    padding: 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    justify-items: stretch;
  }
  .row {
    display: flex;
    justify-content: center;
    gap: 16px;
  }
  .soon-row {
    flex-wrap: wrap;
    padding-block-start: 24px;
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
    gap: 4px;
    padding: 16px;
    opacity: 0.85;
  }
  .week {
    display: grid;
    justify-items: center;
    gap: 8px;
    padding: 16px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .week.done {
    box-shadow: 0 0 0 3px var(--warn), var(--shadow);
  }
  .album {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    gap: 8px;
  }
  .chip {
    display: grid;
    justify-items: center;
    gap: 2px;
    inline-size: 100%;
    min-block-size: 72px;
    padding: 6px 4px;
    border: 0;
    border-radius: 16px;
    background: var(--paper);
    box-shadow: var(--shadow);
    color: inherit;
    font: inherit;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .album li.done .chip {
    opacity: 0.6;
  }
  .sect {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
</style>
