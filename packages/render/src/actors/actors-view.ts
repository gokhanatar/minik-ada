import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Viewport } from "@babylonjs/core/Maths/math.viewport.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { buildPetBody, compileOutfit, petSpeciesOf, type CharacterMesh, type PetClip, type PetMesh } from "@minik/character";
import { npc as coreNpc } from "@minik/core";
import { cylinder, merge, paint, roundedBox, toneColor, translate, wedge, type Mesh as GeoMesh } from "@minik/geo";
import { CharacterAnimator, CharacterView, type BaseState } from "../character/character-view";
import { geoToBabylon } from "../objects/babylon-mesh";
import { boatAt, faceToward, mover, stepMover, type Mover } from "./actor-motion";
import { bubbleMesh, fitModel, MODEL_SLOT, type BubbleSpec } from "./bubble-geo";
import type { NpcLook } from "./npc-look";
import { PetView } from "./pet-view";

/**
 * NPC and animal views (docs/20, docs/21; plan §3.6–3.7). The sim (core, 4 Hz) provides target position
 * and state; here walking, heading, clips and the world-space request bubble are drawn every frame.
 *
 * Budget (docs/37): at most `ANIMATED_MAX` (8) animated NPCs; the rest stay in a static pose;
 * the view pool is capped by `maxNpcViews`; at most 3 animals. 1 draw call per NPC (skinned mesh),
 * 1 per animal, 2 per bubble (static plate + spinning model), 1 for the boat.
 */

export type NpcViewState = "Traveling" | "AtPoint" | "Requesting" | "Asleep";

export interface NpcViewInput {
  key: string;
  look: NpcLook;
  /** Target position (m). */
  x: number;
  z: number;
  state: NpcViewState;
  animated: boolean;
  /** Sits down on arrival (sitting spot). */
  sit: boolean;
}

export type PetViewState = "Follow" | "Roam" | "Interact" | "Sleep";

export interface PetViewInput {
  uid: number;
  /** Species name in the content; a species without a proxy falls back to the closest body. */
  species: string;
  colors: readonly number[];
  /** Target position (m). */
  x: number;
  z: number;
  state: PetViewState;
  flies: boolean;
  /** Walking speed (m/s). */
  speed: number;
}

export interface BubbleInput {
  /** NPC instance key. */
  key: string;
  spec: BubbleSpec;
  /** Definition ID of the requested thing (its model is drawn); empty for a story bubble. */
  picture: string;
}

export interface ActorsViewOptions {
  terrainHeight(x: number, z: number): number;
  /** Model of the requested object (geo, m); null if missing (no model in the bubble). */
  modelFor(ref: string): GeoMesh | null;
  reducedMotion?: boolean;
  maxNpcViews?: number;
  /** Max outfits compiled per frame (prevents stutter). */
  compilesPerFrame?: number;
}

export interface HitTarget {
  kind: "npc" | "pet" | "bubble";
  key: string;
  x: number;
  y: number;
  z: number;
  /** Tap radius (m). */
  r: number;
}

export interface ActorsStats {
  npcViews: number;
  animatedNpcs: number;
  pets: number;
  bubbles: number;
  boats: number;
  triangles: number;
  drawCalls: number;
}

/** Characters farther than this distance (m) from the camera are not drawn and not animated (docs/37 visibility limit). */
export const ACTOR_DRAW_M = 110;
/** An animated character farther than this drops to a static pose (skeleton update is skipped). */
export const ACTOR_ANIM_M = 55;
const NPC_SPEED = 1.2;
const NPC_HEIGHT_M = 1.2;
const JOY_MS = 1100;
const PET_REACT_MS = 1600;
const BUBBLE_POP_MS = 260;

function strHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h >>> 0;
}

class NpcView {
  readonly cv: CharacterView;
  readonly anim: CharacterAnimator;
  readonly m: Mover;
  lookKey: string;
  scale: number;
  hasMesh = false;
  state: NpcViewState = "AtPoint";
  animated = true;
  sit = false;
  joy = 0;
  /** Hidden until the boat docks. */
  waitingBoat = false;
  leaving: { x: number; z: number } | null = null;
  face: { x: number; z: number; ms: number } | null = null;

  constructor(scene: Scene, material: Material, readonly key: string, look: NpcLook, x: number, z: number) {
    this.cv = new CharacterView(scene, material, `npc_${key.replace(/[^a-z0-9]/gi, "_")}`);
    this.anim = new CharacterAnimator(strHash(key) % 1000);
    this.m = mover(x, z, ((strHash(key) % 628) / 100) - Math.PI);
    this.lookKey = look.key;
    this.scale = look.scale;
    this.cv.root.scaling.scaleInPlace(look.scale);
    this.cv.root.setEnabled(false);
  }

  setMesh(cm: CharacterMesh): void {
    this.cv.setMesh(cm);
    this.hasMesh = true;
  }

  get visible(): boolean {
    return this.hasMesh && !this.waitingBoat && this.state !== "Asleep";
  }

  get headY(): number {
    return NPC_HEIGHT_M * this.scale;
  }

  update(dtMs: number, height: (x: number, z: number) => number, reduced: boolean, cam?: { x: number; y: number; z: number }): void {
    const dt = dtMs / 1000;
    const d = cam ? Math.hypot(cam.x - this.m.x, cam.y, cam.z - this.m.z) : 0;
    this.cv.root.setEnabled(this.visible && d < ACTOR_DRAW_M);
    if (!this.visible) return;
    stepMover(this.m, dt, NPC_SPEED * (0.85 + 0.15 * this.scale), this.leaving ? 1e9 : 6);
    if (this.face && !this.m.moving) {
      faceToward(this.m, this.face.x, this.face.z, dt);
      this.face.ms -= dtMs;
      if (this.face.ms <= 0) this.face = null;
    }
    this.joy = Math.max(0, this.joy - dtMs);
    let s: BaseState = "idle";
    if (this.joy > 0) s = "jump";
    else if (this.m.moving) s = "walk";
    else if (this.sit && this.state === "AtPoint") s = "sit";
    this.anim.reducedMotion = reduced;
    this.anim.setState(s);
    this.anim.setWaving(this.state === "Requesting" && !this.m.moving && this.joy === 0);
    if (this.animated && d < ACTOR_ANIM_M) this.cv.applyPose(this.anim.update(dtMs));
    this.cv.root.position.set(this.m.x, height(this.m.x, this.m.z), this.m.z);
    this.cv.root.rotation.y = this.m.yaw;
  }

  dispose(): void {
    this.cv.dispose();
  }
}

class PetActorView {
  readonly m: Mover;
  state: PetViewState = "Roam";
  react = 0;
  phase = 0;
  t = 0;
  fly = 0;
  speed = 1;
  flies = false;

  constructor(readonly view: PetView, x: number, z: number) {
    this.m = mover(x, z);
  }

  update(dtMs: number, height: (x: number, z: number) => number, reduced: boolean, cam?: { x: number; y: number; z: number }): void {
    const dt = dtMs / 1000;
    this.t += dtMs;
    stepMover(this.m, dt, this.speed, 10);
    const far = !!cam && Math.hypot(cam.x - this.m.x, cam.y, cam.z - this.m.z) >= ACTOR_DRAW_M;
    this.view.root.setEnabled(!far);
    this.react = Math.max(0, this.react - dtMs);
    if (this.m.moving) this.phase = (this.phase + (this.speed * dt) / (this.view.body.rig.height / 256 * 1.6)) % 1;
    // A bird rises while flying, not while walking; it lands on arrival.
    const airborne = this.flies && this.m.moving && Math.hypot(this.m.tx - this.m.x, this.m.tz - this.m.z) > 0.6;
    this.fly = Math.max(0, Math.min(1, this.fly + (airborne ? 1 : -1) * dt * 2));
    let clip: PetClip = "idle";
    if (this.react > 0) clip = "react";
    else if (this.fly > 0.3) clip = "fly";
    else if (this.m.moving) clip = "walk";
    else if (this.state === "Sleep") clip = "sleep";
    else if (this.state === "Follow" || this.state === "Interact") clip = "sit";
    if (!far) this.view.animate(clip, this.t, this.phase, reduced ? 0.4 : 1);
    const y = height(this.m.x, this.m.z) + this.fly * 1.4;
    this.view.root.position.set(this.m.x, y, this.m.z);
    this.view.root.rotation.y = this.m.yaw;
  }
}

class BubbleView {
  readonly node: TransformNode;
  plate: Mesh | null = null;
  model: Mesh | null = null;
  specKey = "";
  picture = "";
  age = 0;
  pulse = 0;
  shake = 0;
  hold = 0;

  constructor(scene: Scene, readonly key: string) {
    this.node = new TransformNode(`bubble_${key}`, scene);
    this.node.billboardMode = TransformNode.BILLBOARDMODE_ALL;
  }

  dispose(): void {
    this.plate?.dispose();
    this.model?.dispose();
    this.node.dispose();
  }
}

/** Visitor boat (docs/20 §3.2 `Arriving`/`Leaving`): docks at the Arrival Point from the open sea, waits, departs. */
function boatGeo(): GeoMesh {
  const hull = paint(roundedBox([1.0, 0.36, 2.2], 0.16), toneColor("clay", 3));
  const deck = translate(paint(roundedBox([0.8, 0.1, 1.9], 0.04), toneColor("clay", 1)), [0, 0.16, 0]);
  const stripe = translate(paint(roundedBox([1.04, 0.1, 2.0], 0.04), toneColor("coral", 3)), [0, 0.06, 0]);
  const mast = translate(paint(cylinder(0.05, 0.06, 1.7), toneColor("pebble", 4)), [0, 1.0, 0.15]);
  const sail = translate(paint(wedge([0.9, 1.25, 0.06], 1), toneColor("pebble", 1)), [-0.47, 0.4, 0.15]);
  const flag = translate(paint(roundedBox([0.3, 0.16, 0.04], 0.04), toneColor("coral", 2)), [0.15, 1.8, 0.15]);
  return translate(merge(hull, deck, stripe, mast, sail, flag), [0, 0.1, 0]);
}

interface Boat {
  mesh: Mesh;
  t: number;
  from: { x: number; z: number };
  to: { x: number; z: number };
  key: string;
  docked: boolean;
  /** On departure: the NPC boards once the boat docks. */
  departing: boolean;
}

export class ActorsView {
  private readonly npcs = new Map<string, NpcView>();
  private readonly pets = new Map<number, PetActorView>();
  private readonly bubbles = new Map<string, BubbleView>();
  private readonly boats: Boat[] = [];
  private readonly outfits = new Map<string, CharacterMesh>();
  private readonly petBodies = new Map<string, PetMesh>();
  private readonly compileQueue: string[] = [];
  private readonly looks = new Map<string, NpcLook>();
  private readonly pendingArrivals = new Map<string, { x: number; z: number; out: { x: number; z: number }; ttl: number }>();
  private readonly boatGeo = boatGeo();
  private readonly height: (x: number, z: number) => number;
  private maxNpcViews: number;
  private readonly baseNpcViews: number;
  private animatedMax: number = coreNpc.ANIMATED_MAX;
  private petMax = 3;
  private readonly compilesPerFrame: number;
  reducedMotion: boolean;

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
    private readonly opts: ActorsViewOptions,
  ) {
    this.height = opts.terrainHeight;
    this.maxNpcViews = opts.maxNpcViews ?? 12;
    this.baseNpcViews = this.maxNpcViews;
    this.compilesPerFrame = opts.compilesPerFrame ?? 1;
    this.reducedMotion = opts.reducedMotion ?? false;
  }

  /** Adaptive quality (docs/00 §7.6): the character pool, animated character and animal limits shrink by a factor. */
  setQualityScale(scale: number): void {
    const k = Math.min(1, Math.max(0.1, scale));
    this.maxNpcViews = Math.max(2, Math.floor(this.baseNpcViews * k));
    this.animatedMax = Math.max(1, Math.floor(coreNpc.ANIMATED_MAX * k));
    this.petMax = Math.max(1, Math.ceil(3 * k));
  }

  /** Visible NPCs (sim output). A view not in the list fades out (off-camera = not simulated). */
  syncNpcs(list: readonly NpcViewInput[]): void {
    const ordered = [...list].sort((a, b) => Number(b.animated) - Number(a.animated));
    const keep = new Set<string>();
    let animated = 0;
    for (const a of ordered) {
      if (keep.size >= this.maxNpcViews) break;
      keep.add(a.key);
      let v = this.npcs.get(a.key);
      if (v && v.lookKey !== a.look.key) {
        v.dispose();
        this.npcs.delete(a.key);
        v = undefined;
      }
      if (!v) {
        const arr = this.pendingArrivals.get(a.key);
        v = new NpcView(this.scene, this.material, a.key, a.look, arr ? arr.x : a.x, arr ? arr.z : a.z);
        if (arr) {
          v.waitingBoat = true;
          this.pendingArrivals.delete(a.key);
          this.startBoat(a.key, arr, arr.out, false);
        }
        this.npcs.set(a.key, v);
        this.requestOutfit(a.look, v);
      }
      if (v.leaving) continue;
      v.m.tx = a.x;
      v.m.tz = a.z;
      v.state = a.state;
      v.sit = a.sit;
      v.animated = a.animated && animated < this.animatedMax;
      if (v.animated) animated++;
    }
    for (const [k, v] of this.npcs) {
      if (keep.has(k) || v.leaving) continue;
      v.dispose();
      this.npcs.delete(k);
    }
  }

  private requestOutfit(look: NpcLook, v: NpcView): void {
    const cm = this.outfits.get(look.key);
    if (cm) {
      v.setMesh(cm);
      return;
    }
    this.looks.set(look.key, look);
    if (!this.compileQueue.includes(look.key)) this.compileQueue.push(look.key);
  }

  private pumpCompiles(): void {
    for (let n = 0; n < this.compilesPerFrame && this.compileQueue.length; n++) {
      const key = this.compileQueue.shift()!;
      const look = this.looks.get(key);
      if (!look) continue;
      const cm = compileOutfit(look.input);
      this.outfits.set(key, cm);
      for (const v of this.npcs.values()) if (v.lookKey === key && !v.hasMesh) v.setMesh(cm);
    }
  }

  /** Active animals (at most 3). */
  syncPets(list: readonly PetViewInput[]): void {
    const keep = new Set<number>();
    for (const p of list.slice(0, this.petMax)) {
      keep.add(p.uid);
      const species = petSpeciesOf(p.species);
      const bodyKey = `${species}|${p.colors.join(".")}`;
      let a = this.pets.get(p.uid);
      if (a && a.view.body !== this.petBodies.get(bodyKey)) {
        a.view.dispose();
        this.pets.delete(p.uid);
        a = undefined;
      }
      if (!a) {
        let body = this.petBodies.get(bodyKey);
        if (!body) {
          body = buildPetBody(species, p.colors);
          this.petBodies.set(bodyKey, body);
        }
        a = new PetActorView(new PetView(this.scene, this.material, body, `pet_${p.uid}`), p.x, p.z);
        this.pets.set(p.uid, a);
      }
      a.m.tx = p.x;
      a.m.tz = p.z;
      a.state = p.state;
      a.flies = p.flies;
      a.speed = p.speed;
    }
    for (const [uid, a] of this.pets) {
      if (keep.has(uid)) continue;
      a.view.dispose();
      this.pets.delete(uid);
    }
  }

  /** Open request / story bubbles; the plate is rebuilt when the spec changes. */
  setBubbles(list: readonly BubbleInput[]): void {
    const keep = new Set<string>();
    for (const b of list) {
      keep.add(b.key);
      let v = this.bubbles.get(b.key);
      if (!v) {
        v = new BubbleView(this.scene, b.key);
        this.bubbles.set(b.key, v);
      }
      const specKey = JSON.stringify(b.spec);
      if (specKey !== v.specKey) {
        v.plate?.dispose();
        v.plate = geoToBabylon(`bubble_plate_${b.key}`, bubbleMesh(b.spec), this.scene, this.material);
        v.plate.parent = v.node;
        v.specKey = specKey;
      }
      if (b.picture !== v.picture) {
        v.model?.dispose();
        v.model = null;
        const geo = b.picture ? this.opts.modelFor(b.picture) : null;
        if (geo) {
          v.model = geoToBabylon(`bubble_model_${b.key}`, fitModel(geo), this.scene, this.material);
          v.model.parent = v.node;
          v.model.position.set(MODEL_SLOT.x, MODEL_SLOT.y, MODEL_SLOT.z);
          v.model.rotation.x = -0.35;
        }
        v.picture = b.picture;
      }
    }
    for (const [k, v] of this.bubbles) {
      if (keep.has(k)) continue;
      v.dispose();
      this.bubbles.delete(k);
    }
  }

  /** Visitor arrival: the boat docks at `at` from the open sea; the NPC disembarks once it docks. */
  arrive(key: string, at: { x: number; z: number }, out: { x: number; z: number }): void {
    const v = this.npcs.get(key);
    if (v) {
      v.waitingBoat = true;
      v.m.x = at.x;
      v.m.z = at.z;
      this.startBoat(key, at, out, false);
    } else this.pendingArrivals.set(key, { ...at, out, ttl: 15000 });
  }

  /** Visitor departure: walks to the Arrival Point, the boat comes, the NPC boards, the boat departs. */
  depart(key: string, at: { x: number; z: number }, out: { x: number; z: number }): void {
    const v = this.npcs.get(key);
    if (!v) return;
    v.leaving = { ...at };
    v.m.tx = at.x;
    v.m.tz = at.z;
    v.state = "Traveling";
    this.startBoat(key, at, out, true);
  }

  private startBoat(key: string, at: { x: number; z: number }, out: { x: number; z: number }, departing: boolean): void {
    const len = Math.hypot(out.x, out.z) || 1;
    const dir = { x: out.x / len, z: out.z / len };
    const to = { x: at.x + dir.x * 1.6, z: at.z + dir.z * 1.6 };
    const from = { x: at.x + dir.x * 16, z: at.z + dir.z * 16 };
    const mesh = geoToBabylon(`boat_${key}`, this.boatGeo, this.scene, this.material);
    mesh.rotation.y = Math.atan2(-dir.x, -dir.z);
    this.boats.push({ mesh, t: this.reducedMotion ? 2 : 0, from, to, key, docked: false, departing });
  }

  /** Joy (request completed) or tap reaction. */
  joy(key: string): void {
    const v = this.npcs.get(key);
    if (v) v.joy = JOY_MS;
  }

  /** A tapped NPC briefly looks at a point (the camera focus). */
  lookAt(key: string, x: number, z: number): void {
    const v = this.npcs.get(key);
    if (v) v.face = { x, z, ms: 2500 };
  }

  petReact(uid: number): void {
    const a = this.pets.get(uid);
    if (a) a.react = PET_REACT_MS;
  }

  bubblePulse(key: string): void {
    const b = this.bubbles.get(key);
    if (b) b.pulse = 1;
  }

  bubbleShake(key: string): void {
    const b = this.bubbles.get(key);
    if (b) b.shake = 1;
  }

  /** Press-and-hold progress (0..1): the bubble shrinks ("not now"). */
  bubbleHold(key: string, k: number): void {
    const b = this.bubbles.get(key);
    if (b) b.hold = Math.max(0, Math.min(1, k));
  }

  update(dtMs: number, cam: { x: number; y: number; z: number }): void {
    this.pumpCompiles();
    // The arrival of a visitor that never entered the view is not replayed later.
    for (const [k, a] of this.pendingArrivals) if ((a.ttl -= dtMs) <= 0) this.pendingArrivals.delete(k);
    const reduced = this.reducedMotion;
    for (const v of this.npcs.values()) v.update(dtMs, this.height, reduced, cam);
    for (const p of this.pets.values()) p.update(dtMs, this.height, reduced, cam);
    this.updateBoats(dtMs);
    for (const b of this.bubbles.values()) {
      const v = this.npcs.get(b.key);
      const show = !!v && v.visible && !!b.plate;
      b.node.setEnabled(show);
      if (!show || !v) continue;
      b.age += dtMs;
      const pop = reduced ? 1 : Math.min(1, b.age / BUBBLE_POP_MS);
      const ease = 1 - (1 - pop) * (1 - pop);
      const x = v.cv.root.position.x;
      const z = v.cv.root.position.z;
      const y = v.cv.root.position.y + v.headY + 0.62 + (reduced ? 0 : Math.sin(b.age / 520) * 0.04);
      // Keep it readable from afar: grows with camera distance (capped).
      const dist = Math.hypot(cam.x - x, cam.y - y, cam.z - z);
      const s = Math.max(0.8, Math.min(2.6, dist * 0.07)) * ease * (1 + 0.15 * b.pulse) * (1 - 0.35 * b.hold);
      b.node.position.set(x, y + (s - 1) * 0.3, z);
      b.node.scaling.set(s, s, s);
      b.pulse = Math.max(0, b.pulse - dtMs / 300);
      b.shake = Math.max(0, b.shake - dtMs / 500);
      b.node.rotation.z = reduced ? 0 : Math.sin(b.shake * 30) * 0.12 * b.shake;
      if (b.model) b.model.rotation.y += (dtMs / 1000) * (reduced ? 0.2 : 0.8);
    }
  }

  private updateBoats(dtMs: number): void {
    for (let i = this.boats.length - 1; i >= 0; i--) {
      const b = this.boats[i]!;
      const v = this.npcs.get(b.key);
      // On departure, the boat waits offshore until the NPC reaches the shore.
      if (b.departing && v && v.m.moving && b.t >= 1.5) {
        b.t = 1.5;
      } else b.t += dtMs / 1000;
      const { phase, u } = boatAt(b.t);
      const x = b.from.x + (b.to.x - b.from.x) * u;
      const z = b.from.z + (b.to.z - b.from.z) * u;
      b.mesh.position.set(x, this.height(x, z) - 0.12 + (this.reducedMotion ? 0 : Math.sin(b.t * 2.2) * 0.04), z);
      b.mesh.rotation.z = this.reducedMotion ? 0 : Math.sin(b.t * 1.7) * 0.04;
      if (phase === "dock" && !b.docked) {
        b.docked = true;
        if (v && !b.departing) v.waitingBoat = false;
      }
      if (phase === "out" && b.departing && v) {
        v.dispose();
        this.npcs.delete(b.key);
      }
      if (phase === "done") {
        b.mesh.dispose();
        this.boats.splice(i, 1);
      }
    }
  }

  /** Tap targets (world, m): bubbles first. */
  hitTargets(): HitTarget[] {
    const out: HitTarget[] = [];
    for (const b of this.bubbles.values()) {
      if (!b.node.isEnabled()) continue;
      const p = b.node.position;
      out.push({ kind: "bubble", key: b.key, x: p.x, y: p.y, z: p.z, r: 0.5 * b.node.scaling.x });
    }
    for (const v of this.npcs.values()) {
      if (!v.visible || v.leaving) continue;
      const p = v.cv.root.position;
      out.push({ kind: "npc", key: v.key, x: p.x, y: p.y + v.headY * 0.55, z: p.z, r: 0.45 * v.scale });
    }
    for (const [uid, a] of this.pets) {
      const p = a.view.root.position;
      out.push({ kind: "pet", key: String(uid), x: p.x, y: p.y + a.view.body.rig.height / 256 * 0.6, z: p.z, r: 0.35 });
    }
    return out;
  }

  /** World point -> screen (CSS pixels); null if behind the camera. */
  project(x: number, y: number, z: number, width: number, height: number): { x: number; y: number } | null {
    const cam = this.scene.activeCamera;
    if (!cam) return null;
    const p = Vector3.Project(new Vector3(x, y, z), Matrix.Identity(), this.scene.getTransformMatrix(), new Viewport(0, 0, width, height));
    if (p.z < 0 || p.z > 1) return null;
    return { x: p.x, y: p.y };
  }

  /** The NPC's view position (m); null if missing. */
  npcPosition(key: string): { x: number; y: number; z: number } | null {
    const v = this.npcs.get(key);
    if (!v) return null;
    const p = v.cv.root.position;
    return { x: p.x, y: p.y, z: p.z };
  }

  stats(): ActorsStats {
    let tris = 0;
    let calls = 0;
    let animated = 0;
    for (const v of this.npcs.values()) {
      if (!v.visible) continue;
      calls++;
      if (v.animated) animated++;
      tris += (v.cv.mesh?.getTotalIndices() ?? 0) / 3;
    }
    for (const a of this.pets.values()) {
      calls++;
      tris += a.view.triangles;
    }
    let bubbles = 0;
    for (const b of this.bubbles.values()) {
      if (!b.node.isEnabled()) continue;
      bubbles++;
      for (const m of [b.plate, b.model]) {
        if (!m) continue;
        calls++;
        tris += m.getTotalIndices() / 3;
      }
    }
    for (const b of this.boats) {
      calls++;
      tris += b.mesh.getTotalIndices() / 3;
    }
    return { npcViews: this.npcs.size, animatedNpcs: animated, pets: this.pets.size, bubbles, boats: this.boats.length, triangles: Math.round(tris), drawCalls: calls };
  }

  dispose(): void {
    for (const v of this.npcs.values()) v.dispose();
    for (const a of this.pets.values()) a.view.dispose();
    for (const b of this.bubbles.values()) b.dispose();
    for (const b of this.boats) b.mesh.dispose();
    this.npcs.clear();
    this.pets.clear();
    this.bubbles.clear();
    this.boats.length = 0;
  }
}
