import { parseActionRoute, type BuildingActionRoute } from "@minik/content";
import type { buildingPanel as P } from "@minik/ui";
import type { GameContext } from "../../app/context";
import { walkToBuildingActivity } from "../avatar/api";
import { buildingView, type ContentLike } from "./view";

/**
 * Bina eylem şeridi işleyicileri (docs/66 İP-18). Anahtar -> yönlendirme tablosu saf veri modülünde
 * (`@minik/content` building-actions); burada yalnızca yönlendirme hedeflerinin oyundaki karşılığı
 * tek satırlık kayıtlardır. Üç yol: panel açmak, karakteri etkileşim noktasına yürütüp
 * `life.doActivity` çalıştırmak (avatar özelliği), 1.1'e erteleme (görünümde hiç çizilmez).
 */

type PanelTarget = Extract<BuildingActionRoute, { via: "panel" }>["target"];
type Run = (ctx: GameContext, uid: number) => boolean;

const open = (id: string, args: Record<string, unknown> = {}): Run => (ctx) => {
  ctx.ui.open(id, args);
  return true;
};
const emit = (name: string): Run => (ctx, uid) => {
  ctx.ui.emit(name, { uid });
  return true;
};

const emitGame = (game: string): Run => (ctx, uid) => {
  ctx.ui.emit("minigame.open", { uid, game });
  return true;
};

export const PANEL_RUNNERS: Readonly<Record<PanelTarget, Run>> = {
  me: open("me"),
  sky: emit("sky.open"),
  terrain: emit("terrain.enter"),
  shop: open("shop"),
  editor: emit("editor.open"),
  // Serbest Atölye (docs/14 §3.1, docs/24 §3.2 kural 7): aynı editör, ödülsüz bağlam.
  "editor.free": (ctx, uid) => {
    ctx.ui.emit("editor.open", { uid, context: "free" });
    return true;
  },
  photo: (ctx) => {
    if (!ctx.services.photo.active) ctx.services.photo.toggle();
    return true;
  },
  "world.theme": open("world", { tab: "theme" }),
  "world.event": open("world", { tab: "event" }),
  "world.map": open("world", { tab: "map" }),
  "book.quests": open("book", { tab: "quests" }),
  "book.collection": open("book", { tab: "collection" }),
  // Mini oyunlar (İP-19): özellik "minigame.open" olayını dinler, paneli portuyla açar.
  "minigame.fish": emitGame("fish"),
  "minigame.shell": emitGame("shell"),
  "minigame.rhythm": emitGame("rhythm"),
  "minigame.pads": emitGame("pads"),
  "minigame.studio": emitGame("studio"),
};

/** Panel bu eylemden sonra kapanır (hedef panel ya da dünya ön plana gelir). */
export function runBuildingAction(ctx: GameContext, panelId: string, uid: number, key: string): P.ActionOutcome {
  const route = parseActionRoute(key);
  if (!route || route.via === "defer") return fail(ctx);
  if (ctx.services.visit.active) return fail(ctx);

  if (route.via === "view") {
    const v = buildingView(ctx.store.getRoot(), ctx.content as ContentLike, uid);
    const ok = !!v && (route.target === "craft" ? !!v.craft : route.target === "research" ? !!v.research : route.target === "market" ? !!v.market : route.target === "skin" ? v.skins.length > 0 : true);
    if (!ok) return fail(ctx);
    ctx.audio.director.cue("ui.select");
    return { kind: "view", view: route.target };
  }

  let ok: boolean;
  if (route.via === "act") {
    ok = walkToBuildingActivity(uid, route.anims);
    if (ok) ctx.ui.close(panelId);
  } else {
    ctx.ui.close(panelId);
    ok = PANEL_RUNNERS[route.target](ctx, uid);
  }
  if (!ok) return fail(ctx);
  ctx.audio.director.cue("ui.select");
  return { kind: "done" };
}

function fail(ctx: GameContext): P.ActionOutcome {
  ctx.audio.director.rejected("action_unavailable");
  return { kind: "fail" };
}
