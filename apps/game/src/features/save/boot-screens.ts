import { createProfile, nameFilter, type LoadOutcome, type Log, type Storage } from "@minik/core";
import type { ContentDb } from "@minik/content";
import type { I18n } from "@minik/i18n";
import { ParentGate } from "@minik/platform";
import { iconSvg, saveArt, type SaveArtId } from "@minik/ui";
import { askParentGate } from "../../photo/gate-dialog";
import { bindPhotoI18n } from "../../photo/strings";
import { createI18n } from "../../ui/locales";
import { pickMinikFile } from "./file-io";
import { inspectImport, restoreOnRecovery, supportCode, writeRecoveredRoot, type CardData, type SaveProblem } from "./lifecycle";

/**
 * Screens for a save that fails to load at startup (docs/39 §3.6.2 and §3.6.4; K18 textless):
 * - `newer`: a save from a newer version. Not a single byte is written; illustrated "update" card + retry.
 * - `recovery`: no valid candidate. Support code, "restore from backup" (.minik, parent gate + preview),
 *   "start fresh" (two-step confirmation; old files stay under `corrupt/`). No crash or blank screen.
 * Plain DOM since the shell UI is not set up yet; images are `@minik/ui` motifs.
 */

export interface LoadProblemOptions {
  outcome: Extract<LoadOutcome, { kind: "newer" | "recovery" }>;
  storage: Storage;
  content: ContentDb;
  log: Log;
  appBuild: number;
  manifestHash: string;
  dev: boolean;
  params: URLSearchParams;
  host?: HTMLElement;
}

const CSS = `
.mk-boot{position:fixed;inset:0;z-index:20;display:grid;place-items:center;background:#D3E6FB;color:#4A3F3A;font:600 16px system-ui,sans-serif;overflow:auto;padding:16px;box-sizing:border-box}
.mk-boot-box{background:#FBF5EA;border-radius:24px;padding:20px;inline-size:min(440px,100%);box-sizing:border-box;display:grid;gap:16px;justify-items:center;box-shadow:0 2px 8px rgba(74,63,58,.12)}
.mk-row{display:flex;align-items:center;justify-content:center;gap:4px;flex-wrap:wrap}
.mk-art{display:inline-block;flex:none}.mk-art svg{inline-size:100%;block-size:100%}
.mk-btn{display:flex;flex-direction:column;align-items:center;gap:4px;inline-size:100%;min-block-size:72px;padding:10px;border:3px solid #E9DFCF;border-radius:20px;background:#FFFDF8;color:#4A3F3A;font:600 14px system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.mk-btn.danger{border-color:#D9483F}.mk-btn.ok{border-color:#4FB86A}
.mk-acts{display:grid;grid-template-columns:1fr 1fr;gap:12px;inline-size:100%}
.mk-code{font:700 13px ui-monospace,monospace;letter-spacing:3px;color:#8C7F77;direction:ltr}
.mk-card{display:flex;align-items:center;gap:12px;padding:8px;border-radius:16px;background:#FFFDF8;border:2px solid #E9DFCF}
.mk-card img{inline-size:96px;block-size:96px;border-radius:12px;object-fit:cover}
.mk-stats{display:grid;gap:6px;font:700 18px system-ui,sans-serif}.mk-stats div{display:flex;align-items:center;gap:8px}
.mk-round{inline-size:64px;block-size:64px;border-radius:32px;border:0;background:#FFFDF8;display:grid;place-items:center;cursor:pointer}
.mk-round svg{inline-size:44px;block-size:44px}
`;

export async function showLoadProblem(o: LoadProblemOptions): Promise<void> {
  const host = o.host ?? document.body;
  let i18n: I18n | null = null;
  try {
    i18n = await createI18n({ saved: "auto", dev: o.dev, override: o.params.get("lang"), log: o.log });
    bindPhotoI18n(i18n);
  } catch (e) {
    o.log.event("save", "boot_i18n_fail", { err: String(e).slice(0, 80) });
  }
  const t = (key: string, vars?: Record<string, string | number>) => (i18n && i18n.has(key) ? i18n.t(key, vars) : "");
  const num = (n: number) => (i18n ? i18n.number(n) : String(n));

  const style = document.createElement("style");
  style.textContent = CSS;
  const root = document.createElement("div");
  root.className = "mk-boot";
  root.dataset["save"] = o.outcome.kind;
  root.setAttribute("dir", i18n?.dir ?? "ltr");
  const box = document.createElement("div");
  box.className = "mk-boot-box";
  box.setAttribute("role", "alert");
  root.append(style, box);
  host.appendChild(root);

  const art = (id: SaveArtId, size = 96): HTMLElement => {
    const s = document.createElement("span");
    s.className = "mk-art";
    s.style.inlineSize = s.style.blockSize = `${size}px`;
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = saveArt(id);
    return s;
  };
  const row = (...ids: SaveArtId[]) => {
    const r = document.createElement("div");
    r.className = "mk-row";
    for (const id of ids) r.appendChild(art(id, id === "arrow" ? 48 : 88));
    return r;
  };
  const button = (ids: SaveArtId[], label: string, onpress: () => void, cls = "", key = "") => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `mk-btn ${cls}`;
    b.setAttribute("aria-label", label);
    if (key) b.dataset["save"] = key;
    const r = document.createElement("span");
    r.className = "mk-row";
    for (const id of ids) r.appendChild(art(id, id === "arrow" ? 32 : 52));
    const l = document.createElement("span");
    l.textContent = label;
    b.append(r, l);
    b.onclick = onpress;
    return b;
  };
  const round = (icon: string, label: string, onpress: () => void, key = "") => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mk-round";
    b.setAttribute("aria-label", label);
    if (key) b.dataset["save"] = key;
    b.innerHTML = iconSvg(icon, null);
    b.onclick = onpress;
    return b;
  };
  const acts = (...els: HTMLElement[]) => {
    const d = document.createElement("div");
    d.className = "mk-acts";
    d.append(...els);
    return d;
  };
  const show = (...els: HTMLElement[]) => box.replaceChildren(...els);
  const code = () => {
    const c = document.createElement("div");
    c.className = "mk-code";
    const detail = o.outcome.kind === "newer" ? [o.outcome.source] : o.outcome.corrupt;
    c.textContent = supportCode(o.appBuild, o.outcome.kind, detail);
    c.setAttribute("aria-label", t("ui.save.boot.support", { code: c.textContent.split("").join(" ") }));
    return c;
  };

  if (o.outcome.kind === "newer") {
    // Writing is forbidden (docs/39 §3.6.2): only the update card; retry with the same save.
    box.setAttribute("aria-label", t("ui.save.boot.newer"));
    show(row("fileNewer", "arrow", "update"), code(), round("act.redo", t("ui.save.retry"), () => location.reload(), "retry"));
    return;
  }

  box.setAttribute("aria-label", t("ui.save.boot.recovery"));
  const gate = new ParentGate({ now: () => Date.now(), random: Math.random });
  const nowMs = () => Date.now();
  const deviceId = await readDeviceId(o.storage);
  const base = () =>
    createProfile({
      playerId: crypto.randomUUID(),
      deviceId: deviceId ?? crypto.randomUUID(),
      createdAt: Date.now(),
      seed: crypto.getRandomValues(new Uint32Array(1))[0]!,
      contentVersion: o.content.contentVersion,
      appBuild: o.appBuild,
      manifestHash: o.manifestHash,
    });
  const persistDevice = async (id: string) => {
    if (!deviceId) await o.storage.write("device/id", new TextEncoder().encode(id), true);
  };

  const card = (c: CardData, thumb: Uint8Array | null) => {
    const el = document.createElement("div");
    el.className = "mk-card";
    if (thumb) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = URL.createObjectURL(new Blob([thumb as BlobPart], { type: "image/webp" }));
      el.appendChild(img);
    } else el.appendChild(art("island", 96));
    const stats = document.createElement("div");
    stats.className = "mk-stats";
    const stat = (icon: string, value: string, label: string) => {
      const d = document.createElement("div");
      d.setAttribute("aria-label", label);
      const i = document.createElement("span");
      i.className = "mk-art";
      i.style.inlineSize = i.style.blockSize = "24px";
      i.innerHTML = icon.startsWith("<") ? icon : iconSvg(icon, null);
      const b = document.createElement("b");
      b.textContent = value;
      d.append(i, b);
      return d;
    };
    const h = Math.floor(c.playMin / 60);
    const m = c.playMin % 60;
    stats.append(
      stat("hud.level", num(c.level), t("ui.save.card.level", { n: c.level })),
      stat(saveArt("blocks"), num(c.objects), t("ui.save.card.objects", { n: c.objects })),
      stat(saveArt("clock"), `${num(h)}:${String(m).padStart(2, "0")}`, t("ui.save.card.time", { h, m })),
    );
    el.appendChild(stats);
    return el;
  };

  const problem = (p: SaveProblem) => {
    const ids: Record<SaveProblem, SaveArtId[]> = { broken: ["fileBroken"], old: ["fileOld"], newer: ["fileNewer", "arrow", "update"], notBackup: ["fileView"], failed: ["failed"] };
    const wrap = document.createElement("div");
    wrap.className = "mk-row";
    wrap.setAttribute("aria-label", t(`ui.save.problem.${p}`));
    wrap.dataset["problem"] = p;
    wrap.appendChild(row(...ids[p]));
    show(wrap, round("act.confirm", t("ui.icon.act.confirm"), home, "ok"));
  };

  const restore = async () => {
    const token = await askParentGate(root, gate, "import_export");
    if (!token) return;
    // The picker opens right after the gate (within the same gesture).
    const picked = await pickMinikFile();
    if (!picked.ok) {
      if (picked.reason !== "cancelled") problem(picked.reason === "too_large" ? "broken" : "failed");
      return;
    }
    const lists = nameFilter.filterLists(o.content);
    const r = inspectImport(picked.bytes, { content: o.content, contentVersion: o.content.contentVersion, nameFilter: (x) => nameFilter.checkText(x, lists).ok });
    if (!r.ok) {
      o.log.event("save", "import_reject", { reason: r.reason });
      return problem(r.problem);
    }
    show(
      row("file", "arrow", "island"),
      card(r.card, r.thumb),
      acts(
        button(["failed"], t("ui.icon.act.cancel"), home, "", "cancel"),
        button(["island"], t("ui.save.preview.replace"), async () => {
          const b = base();
          const ok = await restoreOnRecovery({ storage: o.storage, base: b, profile: r.profile, unverified: r.unverified, appBuild: o.appBuild, nowMs: nowMs() });
          if (!ok) return problem("failed");
          await persistDevice(b.meta.deviceId);
          o.log.event("save", "backup_restore_ok", { source: "recovery" });
          location.reload();
        }, "ok", "confirm"),
      ),
    );
  };

  const fresh = () => {
    // Two-step confirmation: first the new island image, then done.
    show(
      row("fileBroken", "arrow", "box"),
      row("fresh"),
      acts(
        button(["failed"], t("ui.icon.act.cancel"), home, "", "cancel"),
        button(["fresh"], t("ui.save.boot.fresh"), async () => {
          const b = base();
          const ok = await writeRecoveredRoot(o.storage, b, o.appBuild, nowMs());
          if (!ok) return problem("failed");
          await persistDevice(b.meta.deviceId);
          o.log.event("save", "recovery_fresh", {});
          location.reload();
        }, "danger", "confirm"),
      ),
    );
  };

  function home() {
    show(row("fileBroken"), code(), acts(button(["file", "arrow", "island"], t("ui.save.boot.restore"), () => void restore(), "", "restore"), button(["fresh"], t("ui.save.boot.fresh"), fresh, "", "fresh")));
  }
  home();
}

async function readDeviceId(storage: Storage): Promise<string | null> {
  const r = await storage.read("device/id");
  if (!r.ok) return null;
  const id = new TextDecoder().decode(r.value).trim();
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}
