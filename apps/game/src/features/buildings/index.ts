import { gatherNodes } from "@minik/core";
import { M_PER_U } from "@minik/render";
import type { SaveRoot } from "@minik/schema";
import type { buildingPanel as P } from "@minik/ui";
import { byPrefix } from "../../app/interactions";
import { registerFeature, type GameContext } from "../../app/context";
import { runBuildingAction } from "./actions";
import { UpgradePreview } from "./preview";
import { createBuildingSource, type BuildingSourceDeps, type BuildingSourceImpl } from "./source";
import { buildingOfUid, buildingView, type ContentLike } from "./view";

/**
 * Building panel feature (docs/66 İP-07): tapping a building opens the panel (`building`); the panel brings together
 * upgrade preview, specialization, skins, crafting, research and the Market in one place. This feature
 * sets up the source that computes the view from the save and gives the panel the world actions (ghost preview, camera,
 * placement). Commands go from the panel to the controller; no state is written here.
 */

const PANEL = "building";

let offs: Array<() => void> = [];
let preview: UpgradePreview | null = null;
let sources = new Map<number, BuildingSourceImpl>();

function objectPos(root: SaveRoot, uid: number): [number, number, number] | null {
  for (const isl of root.islands) {
    const o = isl.objects.find((x) => x[0] === uid);
    if (o) return [o[2] * M_PER_U, (o[3] + 4) * M_PER_U, o[4] * M_PER_U];
  }
  return null;
}

function makeSource(ctx: GameContext, uid: number): BuildingSourceImpl {
  const content = ctx.content as ContentLike;
  const focus = (target: number, radius: number): boolean => {
    const p = objectPos(ctx.store.getRoot(), target);
    if (!p) return false;
    ctx.rig.focus(p[0], p[1], p[2], radius);
    return true;
  };
  const world: BuildingSourceDeps["world"] = {
    previewUpgrade(spec) {
      const b = buildingOfUid(ctx.store.getRoot(), uid);
      if (b) preview?.show(uid, b.id, b.level + 1, spec);
    },
    endPreview() {
      preview?.hide();
    },
    focusSource(resId) {
      const root = ctx.store.getRoot();
      // Raw resource: a gather point on the island; processed material: the station that makes its recipe.
      const node = gatherNodes(root, content).find((n) => n.res === resId);
      let target = node?.uid ?? null;
      if (target === null) {
        for (const id of content.withPrefix("rcp")) {
          const r = content.get<{ station?: string; output?: { id: string } }>(id);
          if (r?.output?.id !== resId || !r.station) continue;
          const ix = root.idTable.indexOf(r.station);
          const st = ix < 0 ? undefined : root.buildings.find((b) => b.defIx === ix);
          if (st) {
            target = st.objectUid;
            break;
          }
        }
      }
      if (target === null || !focus(target, 5)) return false;
      ctx.ui.close(PANEL);
      return true;
    },
    place(ref) {
      ctx.ui.close(PANEL);
      ctx.ui.beginPlace(ref);
    },
    openEditor() {
      ctx.ui.close(PANEL);
      ctx.ui.emit("editor.open", { uid });
    },
    runAction(key) {
      return runBuildingAction(ctx, PANEL, uid, key);
    },
    openBuilding(id, view) {
      const root = ctx.store.getRoot();
      const ix = root.idTable.indexOf(id);
      const st = ix < 0 ? undefined : root.buildings.find((b) => b.defIx === ix);
      if (st) open(ctx, st.objectUid, view);
    },
  };
  return createBuildingSource({
    compute: () => buildingView(ctx.store.getRoot(), content, uid),
    subscribe: (fn) => ctx.store.subscribe(fn),
    world,
  });
}

function open(ctx: GameContext, uid: number, view?: P.SubView): void {
  sources.get(uid)?.dispose();
  const source = makeSource(ctx, uid);
  sources.set(uid, source);
  ctx.ui.open(PANEL, view ? { uid, source, view } : { uid, source });
}

function mount(ctx: GameContext): void {
  preview = new UpgradePreview(ctx);
  offs.push(
    ctx.interactions.registerTapHandler(byPrefix("bld"), (t) => {
      // An object without a building entry (old/corrupt) does not open a panel; it falls through to the next handler / selection.
      if (!buildingOfUid(ctx.store.getRoot(), t.uid)) return false;
      ctx.ui.open(PANEL, { uid: t.uid });
      return true;
    }),
    ctx.loop.onFrame((dt) => preview?.tick(dt)),
    ctx.ui.onEvent((e) => {
      if (e.type === "panel.closed" && e.id === PANEL) {
        preview?.hide();
        for (const s of sources.values()) s.dispose();
        sources.clear();
        // Upgrade/crafting/research/Market are critical commands; flushed to disk when the panel closes.
        void ctx.services.save.flush();
        return;
      }
      if (e.type !== "panel.opened" || e.id !== PANEL || e.args["source"]) return;
      const uid = e.args["uid"];
      if (typeof uid === "number") open(ctx, uid, e.args["view"] as P.SubView | undefined);
    }),
    () => preview?.dispose(),
  );
}

registerFeature({
  id: "buildings",
  mount,
  dispose() {
    for (const f of offs) f();
    offs = [];
    for (const s of sources.values()) s.dispose();
    sources = new Map();
    preview = null;
  },
});
