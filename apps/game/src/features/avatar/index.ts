import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Intent, Point } from "@minik/input";
import { avatarKey, AvatarView, compileAvatar, createPaletteMaterial, PoseProjector, type ShadowCasters } from "@minik/render";
import type { SaveRoot } from "@minik/schema";
import { registerFeature, type GameContext } from "../../app/context";
import { AUTO_RADIUS, AvatarBrain, pickWeighted, WANDER_MAX, WANDER_MIN, type BrainEvent, type Goal, type Seat } from "./brain";
import { setActivityRunner } from "./api";
import { FlyLayer } from "./fly";
import { groundHit } from "./ground";
import { AvatarNav, cellOfM, centerOf, type Pt } from "./nav";
import { amountOf, footprintOf, gatherCheck, hasPlayerPoints, iconIdOf, isDecorNode, pivotOf, playerPoints, SEATED, type WorldPoint } from "./points";

/**
 * Character in the world (docs/66 İP-04, docs/12 §3.4, docs/23 §3.4): the dressed character in the scene;
 * tapping the ground walks there with A*, tapping a gather node walks there and gathers with 3 hits
 * (`gather.collect`), tapping an interaction point does an activity (`life.doActivity`), and when idle
 * it behaves autonomously (no reward). The character position is not written to the save (view state).
 */

const ILHAM = "cur.unlock.ilham_01";

let off: Array<() => void> = [];

function spawnPoint(root: SaveRoot, nav: AvatarNav): Pt {
  const pos = root.character.pos;
  const parcels = root.islands[0]?.parcels ?? [];
  let want: Pt;
  if (pos) want = { x: pos[0] / 16, z: pos[2] / 16 };
  else if (parcels.length) {
    // Middle of the open parcels (first profile: center of the starting 2x2 parcels).
    const sx = parcels.reduce((a, p) => a + p.px * 8 + 4, 0) / parcels.length;
    const sz = parcels.reduce((a, p) => a + p.pz * 8 + 4, 0) / parcels.length;
    want = { x: sx, z: sz };
  } else want = { x: 0, z: 0 };
  const c = nav.nearest(cellOfM(want.x, want.z), 16);
  if (!c) return want;
  return nav.walkable(cellOfM(want.x, want.z)) ? want : centerOf(c);
}

function mount(ctx: GameContext): void {
  const { store, content, scene } = ctx;
  const material: Material = scene.getMaterialByName("palette") ?? createPaletteMaterial(scene);
  const view = new AvatarView(scene, material, 7);
  const nav = new AvatarNav(store.getRoot(), content);
  const brain = new AvatarBrain(spawnPoint(store.getRoot(), nav));
  const fly = new FlyLayer(ctx.uiHost);
  const proj = new PoseProjector();
  const viewport = () => ({ width: ctx.canvas.clientWidth, height: ctx.canvas.clientHeight });
  const casters = (ctx.objects as unknown as { casters?: ShadowCasters | null }).casters ?? null;

  // ---------------------------------------------------------------- view: outfit assembly
  let key = "";
  const rebuild = (root: SaveRoot) => {
    const k = avatarKey(root.character);
    if (k === key) return;
    key = k;
    const t0 = performance.now();
    view.setMesh(compileAvatar(root.character, root.idTable, content));
    if (view.mesh) {
      // Live shadow caster: the shadow map refreshes as the character moves.
      casters?.add(view.mesh, true);
      view.mesh.receiveShadows = true;
    }
    ctx.log.event("avatar", "outfit_compiled", { ms: Math.round(performance.now() - t0) });
  };
  rebuild(store.getRoot());

  const applySettings = (root: SaveRoot) => {
    const rm = root.player.settings.reducedMotion;
    view.reducedMotion = rm;
    brain.reducedMotion = rm;
    fly.reducedMotion = rm;
  };
  applySettings(store.getRoot());

  // ---------------------------------------------------------------- helpers
  const screenOf = (x: number, y: number, z: number): Point | null => {
    proj.set(ctx.rig.current, viewport());
    const p = proj.project(x, y, z);
    return p ? { x: p.x, y: p.y } : null;
  };
  const groundY = (x: number, z: number) => Math.max(0, ctx.island.heightAt(x, z));
  const here = (): Pt => ({ x: brain.x, z: brain.z });

  const handle = (evs: BrainEvent[]) => {
    for (const e of evs) onEvent(e);
  };

  const walkTo = (to: Pt, goal: Goal): boolean => {
    const r = nav.route(here(), to);
    if (!r) return false;
    handle(brain.go(r.points, goal, r.length));
    return true;
  };

  // Activity point -> seat entry + approach cell.
  const seatOf = (p: WorldPoint): Seat => ({ uid: p.uid, point: p.id, x: p.x, y: p.y, z: p.z, fx: p.fx, fz: p.fz, seated: SEATED.has(p.kind) || SEATED.has(p.animKey) });
  const approachSeat = (p: WorldPoint): Pt | null => {
    const front = cellOfM(p.x + p.fx * 0.8, p.z + p.fz * 0.8);
    const fc = cellOfM(brain.x, brain.z);
    if (nav.nearestReachable(fc, front, 0)) return centerOf(front);
    const cells = nav.approachCells(here(), footprintOf(store.getRoot(), content, p.uid));
    if (!cells.length) return null;
    const best = cells.slice().sort((a, b) => Math.hypot(a[0] + 0.5 - p.x, a[1] + 0.5 - p.z) - Math.hypot(b[0] + 0.5 - p.x, b[1] + 0.5 - p.z))[0]!;
    return centerOf(best);
  };

  const goActivity = (p: WorldPoint, auto: boolean): boolean => {
    const stand = approachSeat(p);
    if (!stand) return false;
    return walkTo(stand, { kind: "activity", seat: seatOf(p), auto });
  };

  const goGather = (uid: number): boolean => {
    const root = store.getRoot();
    const pivot = pivotOf(root, uid);
    if (!pivot) return false;
    const cells = nav.approachCells(here(), footprintOf(root, content, uid));
    const target = cells[0] ? centerOf(cells[0]) : pivot;
    const chk = gatherCheck(root, content, uid);
    if (!chk.ok) ctx.log.event("avatar", "gather_blocked", { uid, why: chk.why });
    return walkTo(target, { kind: "gather", uid, face: pivot, can: chk.ok });
  };

  // ---------------------------------------------------------------- events -> commands
  function onEvent(e: BrainEvent): void {
    switch (e.type) {
      case "gatherStart":
        if (e.can) view.playChop(3, brain.reducedMotion ? 4.5 : 1);
        break;
      case "gatherDone": {
        if (!e.can) break;
        const root = store.getRoot();
        const chk = gatherCheck(root, content, e.uid);
        if (!chk.ok) break;
        const before = amountOf(root, chk.res);
        const r = ctx.ui.dispatch({ type: "gather.collect", payload: { uid: e.uid } });
        if (!r.ok) {
          ctx.log.event("avatar", "gather_rejected", { uid: e.uid, code: r.code });
          break;
        }
        const got = amountOf(store.getRoot(), chk.res) - before;
        const pv = pivotOf(store.getRoot(), e.uid) ?? here();
        const at = screenOf(pv.x, groundY(pv.x, pv.z) + 1.2, pv.z);
        if (at && got > 0) fly.launch(iconIdOf(chk.res), at, got);
        break;
      }
      case "activityStart":
        break;
      case "activityEnd": {
        if (!e.rewarded) break;
        const before = amountOf(store.getRoot(), ILHAM);
        const r = ctx.ui.dispatch({ type: "life.doActivity", payload: { uid: e.seat.uid, point: e.seat.point } });
        if (!r.ok) {
          ctx.log.event("avatar", "activity_rejected", { uid: e.seat.uid, code: r.code });
          break;
        }
        const got = amountOf(store.getRoot(), ILHAM) - before;
        const at = screenOf(e.seat.x, e.seat.y + 1.3, e.seat.z);
        if (at && got > 0) fly.launch(iconIdOf(ILHAM), at, Math.min(3, Math.ceil(got / 2)));
        break;
      }
      case "autonomy":
        autonomous();
        break;
    }
  }

  // Autonomous: a free point within 12 cells (weighted random), otherwise wander 4-10 cells. No reward.
  const autonomous = () => {
    if (ctx.services.visit.active) return;
    const pts = playerPoints(store.getRoot(), content).filter((p) => Math.hypot(p.x - brain.x, p.z - brain.z) <= AUTO_RADIUS);
    const i = pickWeighted(
      pts.map((p) => Math.hypot(p.x - brain.x, p.z - brain.z)),
      Math.random(),
    );
    if (i >= 0 && goActivity(pts[i]!, true)) return;
    for (let n = 0; n < 6; n++) {
      const a = Math.random() * Math.PI * 2;
      const d = WANDER_MIN + Math.random() * (WANDER_MAX - WANDER_MIN);
      const to = { x: brain.x + Math.cos(a) * d, z: brain.z + Math.sin(a) * d };
      const r = nav.route(here(), to);
      if (r && !r.partial) {
        handle(brain.go(r.points, { kind: "wander" }, Math.min(r.length, 1)));
        return;
      }
    }
  };

  // ---------------------------------------------------------------- input
  let ghost = false;
  let selected: number | null = null;
  off.push(
    ctx.placement.onStatus((s) => {
      ghost = s.status !== "NONE";
      selected = s.selected;
    }),
  );

  // Ground tap: the İP-00 router only handles object taps. We wrap the instance's method
  // and ask the real router first; we never consume the tap, and the placement
  // controller releases the selection as before. No walking while a ghost or selection exists
  // (the first tap releases the selection).
  const inter = ctx.interactions;
  const origHandle = inter.handleIntent;
  inter.handleIntent = function (this: typeof inter, i: Intent): boolean {
    if (origHandle.call(inter, i)) return true;
    if (i.type === "tap" && !i.double && i.target === "ground" && !ghost && selected === null && !ctx.services.photo.active) onGroundTap(i.at);
    return false;
  };
  off.push(() => {
    inter.handleIntent = origHandle;
  });

  const onGroundTap = (at: Point) => {
    proj.set(ctx.rig.current, viewport());
    const g = groundHit(proj.ray(at.x, at.y), groundY);
    if (!g) return;
    brain.poke();
    walkTo(g, { kind: "walk" });
  };

  off.push(
    inter.registerTapHandler(
      (t) => t.prefix !== "bld" && isDecorNode(content, t.ref),
      (t) => {
        brain.poke();
        return goGather(t.uid);
      },
    ),
    inter.registerTapHandler(
      (t) => t.prefix !== "bld" && hasPlayerPoints(content, t.ref),
      (t) => {
        brain.poke();
        const pts = playerPoints(store.getRoot(), content, t.uid);
        if (!pts.length) return false;
        const p = pts.slice().sort((a, b) => Math.hypot(a.x - brain.x, a.z - brain.z) - Math.hypot(b.x - brain.x, b.z - brain.z))[0]!;
        return goActivity(p, false);
      },
    ),
  );

  // Building action strip (features/buildings/actions.ts): walk to the building's interaction point and do the activity.
  // `anims` is the preference order; the nearest point of the first key found is chosen. False if there is no point/path.
  setActivityRunner((uid, anims) => {
    if (ctx.services.visit.active || ctx.services.photo.active) return false;
    const pts = playerPoints(store.getRoot(), content, uid);
    for (const a of anims) {
      const p = pts.filter((q) => q.animKey === a).sort((u, v) => Math.hypot(u.x - brain.x, u.z - brain.z) - Math.hypot(v.x - brain.x, v.z - brain.z))[0];
      if (!p) continue;
      brain.poke();
      if (goActivity(p, false)) return true;
    }
    return false;
  });
  off.push(() => setActivityRunner(null));

  // ---------------------------------------------------------------- state change
  let lastIsland = store.getRoot().islands[0];
  off.push(
    store.subscribe((s) => {
      const root = s.root;
      rebuild(root);
      applySettings(root);
      const isl = root.islands[0];
      if (isl === lastIsland) return;
      lastIsland = isl;
      if (nav.refresh(root) === 0) return;
      const g = brain.goal;
      // If the target object was removed, the action is interrupted with no reward.
      if (g && (g.kind === "gather" || g.kind === "activity")) {
        const uid = g.kind === "gather" ? g.uid : g.seat.uid;
        if (!isl?.objects.some((o) => o[0] === uid)) brain.abort();
      }
      if (brain.phase === "activity") return;
      const c = cellOfM(brain.x, brain.z);
      if (!nav.walkable(c)) {
        // An object was placed on top: move to the nearest free cell (docs/12 §3.4 rule 7).
        const n = nav.nearest(c, 16);
        if (n) brain.place(centerOf(n));
      }
      // If the path got blocked while walking, reroute to the same target.
      const rest = brain.remaining;
      if (brain.phase === "walk" && rest.some((p) => !nav.walkable(cellOfM(p.x, p.z)))) {
        const end = rest[rest.length - 1]!;
        const goal = brain.goal ?? { kind: "walk" as const };
        const r = nav.route(here(), end);
        if (r) handle(brain.go(r.points, goal, r.length));
        else handle(brain.stop());
      }
    }),
  );

  // Tutorial marker (hint step 2): the character turns toward the target (features/tutorial).
  off.push(
    ctx.ui.onEvent((e) => {
      if (e.type !== "custom" || e.name !== "avatar.look") return;
      const x = e.data["x"];
      const z = e.data["z"];
      if (typeof x === "number" && typeof z === "number") brain.face(x - brain.x, z - brain.z);
    }),
  );

  // ---------------------------------------------------------------- frame
  let y = groundY(brain.x, brain.z);
  view.faceDir(brain.fx, brain.fz, true);
  off.push(
    ctx.loop.onFrame(() => {
      // Walking and activity time flow with the real frame duration (at most 250 ms): on a slow device the character does not lag behind the game clock.
      const ms = ctx.loop.frameElapsedMs;
      const hidden = ctx.services.visit.active;
      view.setVisible(!hidden);
      fly.frame(ms);
      if (hidden) return;
      handle(brain.update(ms));
      const g = brain.goal;
      const seated = brain.phase === "activity" && g?.kind === "activity" && g.seat.seated;
      const yt = brain.phase === "activity" && g?.kind === "activity" ? (seated ? g.seat.y : groundY(brain.x, brain.z)) : groundY(brain.x, brain.z);
      y += (yt - y) * Math.min(1, ms / 80);
      view.setPosition(brain.x, y, brain.z);
      view.faceDir(brain.fx, brain.fz, brain.phase === "activity");
      view.setState(brain.phase === "walk" ? (brain.running ? "run" : "walk") : seated ? "sit" : "idle");
      view.update(ms);
    }),
  );

  off.push(() => {
    fly.dispose();
    view.dispose();
  });

  if (ctx.dev) (window as unknown as Record<string, unknown>)["__minikAvatar"] = { brain, nav, view, goGather, walkTo, goActivity: (uid: number) => playerPoints(store.getRoot(), content, uid)[0] && goActivity(playerPoints(store.getRoot(), content, uid)[0]!, false) };
}

registerFeature({
  id: "avatar",
  mount,
  dispose() {
    for (const f of off.reverse()) f();
    off = [];
  },
});
