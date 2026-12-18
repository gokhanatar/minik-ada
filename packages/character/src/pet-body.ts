import { ellipsoid, MeshAcc, tube } from "./builder";
import { hashTyped, quatAxis, quatMul, type Quat, type RV3, type V3 } from "./math";
import { FIXED, ixUv } from "./palette";
import { rigid } from "./skeleton";

/**
 * Animal body proxy (docs/21 §3.6–3.7): per-species measurements -> bone heads -> rigidly bound
 * ellipsoid/tube parts -> single skinned mesh (same palette material as the character, 1 draw call).
 * Unit ab, +y up, +z the direction the animal faces (same axes as the character proxy). The 1.0 proxy has
 * no cosmetic fitting; slot frames (`basUstu`, `boyun`, `sirt`) are read from the bone heads.
 *
 * Poses are generated from the render clock (never saved): quadruped diagonal walk, idle tail,
 * sitting, curling up to sleep, petting hop; hopping and wing flapping for birds.
 */

export type PetSpecies = "cat" | "dog" | "bird";
export const PET_SPECIES: readonly PetSpecies[] = ["cat", "dog", "bird"];

/** Table LOD0 triangle cap (docs/21 §3.6); +500 with cosmetics. */
export const PET_TRI_CAP: Readonly<Record<PetSpecies, number>> = { cat: 1400, dog: 1500, bird: 700 };

export interface PetRig {
  readonly species: PetSpecies;
  readonly bones: readonly string[];
  readonly parent: readonly number[];
  /** Rest bone heads (ab, model space). */
  readonly head: readonly RV3[];
  /** Translation relative to the parent (ab); head position for the root. */
  readonly offset: readonly RV3[];
  /** Attachment frames (cosmetic slots). */
  readonly frames: Readonly<Record<"basUstu" | "boyun" | "sirt", RV3>>;
  /** Shoulder/back height (total height for birds). */
  readonly height: number;
}

type BoneSpec = readonly [name: string, parent: string | null, head: RV3];

const CAT_BONES: readonly BoneSpec[] = [
  ["root", null, [0, 0, 0]],
  ["hips", "root", [0, 46, -4]],
  ["chest", "root", [0, 48, 6]],
  ["neck", "chest", [0, 56, 30]],
  ["head", "neck", [0, 68, 40]],
  ["leg_FL", "chest", [11, 42, 24]],
  ["leg_FR", "chest", [-11, 42, 24]],
  ["leg_BL", "hips", [11, 42, -28]],
  ["leg_BR", "hips", [-11, 42, -28]],
  ["tail_a", "hips", [0, 50, -40]],
  ["tail_b", "tail_a", [0, 64, -52]],
];

const BIRD_BONES: readonly BoneSpec[] = [
  ["root", null, [0, 0, 0]],
  ["body", "root", [0, 16, 0]],
  ["head", "body", [0, 26, 4]],
  ["wing_L", "body", [7, 20, 0]],
  ["wing_R", "body", [-7, 20, 0]],
  ["tail", "body", [0, 14, -10]],
  ["leg_L", "body", [3, 8, 1]],
  ["leg_R", "body", [-3, 8, 1]],
];

/** Dog: cat skeleton x 1.22 + ear bone (12 bones). */
const DOG_SCALE = 1.22;
const DOG_BONES: readonly BoneSpec[] = [
  ...CAT_BONES.map(([n, p, h]) => [n, p, [h[0] * DOG_SCALE, h[1] * DOG_SCALE, h[2] * DOG_SCALE]] as BoneSpec),
  ["ears", "head", [0, 96, 50]],
];

function makeRig(species: PetSpecies, spec: readonly BoneSpec[], height: number, frames: PetRig["frames"]): PetRig {
  const bones = spec.map((b) => b[0]);
  const parent = spec.map((b) => (b[1] === null ? -1 : bones.indexOf(b[1])));
  const head = spec.map((b) => b[2]);
  const offset = head.map((h, i) => {
    const p = parent[i]!;
    if (p < 0) return h;
    const q = head[p]!;
    return [h[0] - q[0], h[1] - q[1], h[2] - q[2]] as const;
  });
  return { species, bones, parent, head, offset, frames, height };
}

const RIGS: Readonly<Record<PetSpecies, PetRig>> = {
  cat: makeRig("cat", CAT_BONES, 60, { basUstu: [0, 90, 42], boyun: [0, 58, 32], sirt: [0, 66, -4] }),
  dog: makeRig("dog", DOG_BONES, 76, { basUstu: [0, 112, 50], boyun: [0, 72, 38], sirt: [0, 82, -5] }),
  bird: makeRig("bird", BIRD_BONES, 34, { basUstu: [0, 35, 4], boyun: [0, 22, 5], sirt: [0, 25, -2] }),
};

export function petRig(species: PetSpecies): PetRig {
  return RIGS[species];
}

/** Species name in content -> 1.0 proxy. A species without a proxy yet (rabbit, duck...) falls back to the closest body. */
export function petSpeciesOf(species: string): PetSpecies {
  if (species === "cat" || species === "dog" || species === "bird") return species;
  if (species === "duck") return "bird";
  if (species === "rabbit" || species === "turtle") return "cat";
  return "cat";
}

export interface PetMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly colors: Uint8Array;
  readonly boneIndices: Uint8Array;
  readonly boneWeights: Float32Array;
  readonly indices: Uint32Array;
  readonly rig: PetRig;
  readonly tris: number;
  readonly verts: number;
  readonly hash: string;
}

const X: RV3 = [1, 0, 0];
const Y: RV3 = [0, 1, 0];
const Z: RV3 = [0, 0, 1];
const AXES: readonly [RV3, RV3, RV3] = [X, Y, Z];

/** Color channels A (main), B (secondary), C (detail); missing ones come from A. */
function channels(colors: readonly number[] | undefined, fallback: readonly number[]): [number, number, number] {
  const c = colors && colors.length ? colors : fallback;
  const a = c[0] ?? 30;
  return [a, c[1] ?? a, c[2] ?? c[1] ?? a];
}

function quadruped(acc: MeshAcc, rig: PetRig, k: number, col: [number, number, number], dog: boolean): void {
  const b = (n: string) => rig.bones.indexOf(n);
  const s = (v: RV3): V3 => [v[0] * k, v[1] * k, v[2] * k];
  const [A, Bc, C] = col;
  // Body: back half bound to the hip, front half to the chest (they bend separately in the sitting pose).
  ellipsoid(acc, s([0, 46, -18]), AXES, s([16, 15, 24]), A, rigid(b("hips")), 6, 10);
  ellipsoid(acc, s([0, 48, 12]), AXES, s([17, 16, 22]), A, rigid(b("chest")), 6, 10);
  ellipsoid(acc, s([0, 40, 4]), AXES, s([12, 9, 22]), Bc, rigid(b("chest")), 4, 8);
  ellipsoid(acc, s([0, 58, 32]), AXES, s([10, 12, 10]), A, rigid(b("neck")), 4, 8);
  // Head (table half-axes 26/24/24; slightly smaller on the proxy, keeping the cute proportions).
  const H = b("head");
  ellipsoid(acc, s([0, 72, 44]), AXES, s([22, 20, 20]), A, rigid(H), 7, 12);
  ellipsoid(acc, s([0, 65, dog ? 66 : 60]), AXES, s(dog ? [11, 9, 12] : [10, 8, 7]), Bc, rigid(H), 4, 8);
  ellipsoid(acc, s([0, 69, dog ? 77 : 66]), AXES, s([3.5, 2.8, 2.4]), C, rigid(H), 3, 6);
  for (const side of [1, -1]) {
    ellipsoid(acc, s([side * 8, 76, 61]), AXES, s([3, 3.6, 2]), FIXED.eye, rigid(H), 3, 6);
    if (dog) {
      // Floppy ears: bound to the ear bone (springy secondary motion).
      ellipsoid(acc, s([side * 19, 82, 42]), AXES, s([4, 12, 8]), Bc, rigid(b("ears")), 4, 6);
    } else {
      ellipsoid(acc, s([side * 12, 90, 42]), AXES, s([6.5, 9, 3.5]), A, rigid(H), 4, 6);
      ellipsoid(acc, s([side * 12, 89, 43.5]), AXES, s([4, 6, 2]), C, rigid(H), 3, 6);
    }
  }
  // Legs: tube from the hip to the ground + paw.
  for (const [name, x, z] of [
    ["leg_FL", 11, 24],
    ["leg_FR", -11, 24],
    ["leg_BL", 11, -28],
    ["leg_BR", -11, -28],
  ] as const) {
    const w = rigid(b(name));
    tube(acc, [s([x, 44, z]), s([x, 22, z + 1]), s([x, 5, z + 2])], () => 5.5 * k, () => A, () => w, { segs: 7 });
    ellipsoid(acc, s([x, 4, z + 4]), AXES, s([5.5, 4, 7]), Bc, w, 3, 6);
  }
  // Tail: two bones (curled upward from the root).
  const ta = rigid(b("tail_a"));
  const tb = rigid(b("tail_b"));
  tube(acc, [s([0, 50, -40]), s([0, 56, -47]), s([0, 64, -52])], () => (dog ? 4.5 : 4) * k, () => A, () => ta, { segs: 6, caps: false });
  tube(acc, [s([0, 64, -52]), s([0, 74, -55]), s([0, 82, -54])], () => (dog ? 4 : 3.6) * k, (i) => (i === 2 ? Bc : A), () => tb, { segs: 6 });
}

function bird(acc: MeshAcc, rig: PetRig, col: [number, number, number]): void {
  const b = (n: string) => rig.bones.indexOf(n);
  const [A, Bc, C] = col;
  ellipsoid(acc, [0, 17, 0], AXES, [9, 10, 12], A, rigid(b("body")), 7, 10);
  ellipsoid(acc, [0, 15, 4], AXES, [6.5, 7, 7], Bc, rigid(b("body")), 4, 8);
  const H = rigid(b("head"));
  ellipsoid(acc, [0, 29, 4], AXES, [7.5, 7.5, 7.5], A, H, 6, 10);
  ellipsoid(acc, [0, 28, 12], AXES, [2.4, 2, 4], C, H, 3, 6);
  for (const side of [1, -1]) {
    ellipsoid(acc, [side * 5, 31, 9], AXES, [1.6, 2, 1.2], FIXED.eye, H, 3, 6);
    ellipsoid(acc, [side * 9, 18, -2], AXES, [2.2, 7, 10], Bc, rigid(b(side > 0 ? "wing_L" : "wing_R")), 4, 8);
    const leg = rigid(b(side > 0 ? "leg_L" : "leg_R"));
    tube(acc, [[side * 3, 9, 1], [side * 3, 1, 2]], () => 1.1, () => C, () => leg, { segs: 5 });
    ellipsoid(acc, [side * 3, 0.8, 4], AXES, [1.8, 0.8, 3], C, leg, 2, 6);
  }
  ellipsoid(acc, [0, 15, -14], AXES, [5, 1.8, 8], Bc, rigid(b("tail")), 3, 8);
}

/** Species + color channels -> single skinned mesh (deterministic). */
export function buildPetBody(species: PetSpecies, colors?: readonly number[]): PetMesh {
  const rig = RIGS[species];
  const acc = new MeshAcc();
  if (species === "bird") bird(acc, rig, channels(colors, [7, 2, 34]));
  else quadruped(acc, rig, species === "dog" ? DOG_SCALE : 1, channels(colors, species === "dog" ? [22, 3, 12] : [30, 2, 14]), species === "dog");
  const n = acc.count;
  const positions = new Float32Array(acc.pos);
  const normals = new Float32Array(acc.nrm);
  const uvs = new Float32Array(n * 2);
  const cols = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const ix = acc.col[i]!;
    cols[i] = ix;
    const [u, v] = ixUv(ix);
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  const boneIndices = new Uint8Array(acc.bi);
  const boneWeights = new Float32Array(acc.bw);
  const indices = new Uint32Array(acc.idx);
  return {
    positions,
    normals,
    uvs,
    colors: cols,
    boneIndices,
    boneWeights,
    indices,
    rig,
    tris: indices.length / 3,
    verts: n,
    hash: hashTyped([positions, normals, uvs, boneIndices, indices]),
  };
}

// ---------------------------------------------------------------- pose generator

export type PetClip = "idle" | "walk" | "sit" | "sleep" | "react" | "fly";

export interface PetPose {
  /** Local rotation per bone (x, y, z, w), relative to rest. */
  readonly rot: Float64Array;
  /** Root translation (ab). */
  readonly rootPos: V3;
}

export function petRestPose(rig: PetRig): PetPose {
  const rot = new Float64Array(rig.bones.length * 4);
  for (let i = 0; i < rig.bones.length; i++) rot[i * 4 + 3] = 1;
  return { rot, rootPos: [0, 0, 0] };
}

function setRot(p: PetPose, i: number, q: Readonly<Quat>): void {
  if (i < 0) return;
  p.rot[i * 4] = q[0];
  p.rot[i * 4 + 1] = q[1];
  p.rot[i * 4 + 2] = q[2];
  p.rot[i * 4 + 3] = q[3];
}

const TAU = Math.PI * 2;

/**
 * Clip sampler. `tMs`: the clip's render clock; `phase`: phase derived from the distance walked
 * (0..1). With reduced motion on, amplitudes are scaled down by `amp`.
 */
export function petPose(rig: PetRig, clip: PetClip, tMs: number, phase: number, amp = 1, out: PetPose = petRestPose(rig)): PetPose {
  const b = (n: string) => rig.bones.indexOf(n);
  for (let i = 0; i < rig.bones.length; i++) setRot(out, i, [0, 0, 0, 1]);
  out.rootPos[0] = 0;
  out.rootPos[1] = 0;
  out.rootPos[2] = 0;
  const h = rig.height;
  if (rig.species === "bird") {
    const flap = clip === "fly" ? Math.sin((tMs / 90) * TAU * 0.25) * 55 : clip === "react" ? Math.sin(tMs / 60) * 30 : 0;
    setRot(out, b("wing_L"), quatAxis(Z, -flap * amp));
    setRot(out, b("wing_R"), quatAxis(Z, flap * amp));
    if (clip === "walk") out.rootPos[1] = Math.abs(Math.sin(phase * TAU)) * 5 * amp;
    if (clip === "react") out.rootPos[1] = Math.abs(Math.sin(tMs / 130)) * 6 * amp;
    if (clip === "idle") setRot(out, b("head"), quatAxis(Z, Math.sin(tMs / 700) * 14 * amp));
    if (clip === "sleep" || clip === "sit") {
      out.rootPos[1] = -4;
      setRot(out, b("head"), quatAxis(X, 18));
      setRot(out, b("leg_L"), quatAxis(X, -40));
      setRot(out, b("leg_R"), quatAxis(X, -40));
    }
    setRot(out, b("tail"), quatAxis(X, Math.sin(tMs / 400) * 8 * amp));
    return out;
  }
  const legs = ["leg_FL", "leg_BR", "leg_FR", "leg_BL"].map(b);
  const tailA = b("tail_a");
  const tailB = b("tail_b");
  switch (clip) {
    case "walk": {
      // Diagonal pairs share a phase (docs/21 §3.7): FL+BR, FR+BL.
      const sw = Math.sin(phase * TAU) * 28 * amp;
      setRot(out, legs[0]!, quatAxis(X, sw));
      setRot(out, legs[1]!, quatAxis(X, sw));
      setRot(out, legs[2]!, quatAxis(X, -sw));
      setRot(out, legs[3]!, quatAxis(X, -sw));
      out.rootPos[1] = Math.abs(Math.cos(phase * TAU)) * h * 0.03 * amp;
      setRot(out, tailA, quatAxis(Y, Math.sin(phase * TAU) * 12 * amp));
      setRot(out, b("head"), quatAxis(X, Math.sin(phase * TAU * 2) * 3 * amp));
      break;
    }
    case "sit": {
      out.rootPos[1] = -h * 0.12;
      setRot(out, b("hips"), quatAxis(X, -32));
      setRot(out, b("chest"), quatAxis(X, -10));
      setRot(out, legs[1]!, quatAxis(X, -48));
      setRot(out, legs[3]!, quatAxis(X, -48));
      setRot(out, legs[0]!, quatAxis(X, 10));
      setRot(out, legs[2]!, quatAxis(X, 10));
      setRot(out, tailA, quatAxis(X, 70));
      setRot(out, tailB, quatAxis(Y, Math.sin(tMs / 900) * 20 * amp));
      break;
    }
    case "sleep": {
      // Curling up: body lowers to the ground, legs fold, head forward, tail wraps to the side.
      out.rootPos[1] = -h * 0.5;
      for (const i of legs) setRot(out, i, quatAxis(X, i === legs[0] || i === legs[2] ? -80 : 80));
      setRot(out, b("neck"), quatAxis(X, 20));
      setRot(out, b("head"), quatMul(quatAxis(Y, 25), quatAxis(X, 10)));
      setRot(out, tailA, quatMul(quatAxis(Y, 60), quatAxis(X, 75)));
      setRot(out, tailB, quatAxis(Y, 50));
      out.rootPos[1] += Math.sin(tMs / 1400) * 0.6 * amp;
      break;
    }
    case "react": {
      // Petting: small hops + fast tail.
      const t = (tMs % 520) / 520;
      out.rootPos[1] = Math.sin(t * Math.PI) * h * 0.16 * amp;
      setRot(out, tailA, quatAxis(Y, Math.sin(tMs / 55) * 30 * amp));
      setRot(out, b("head"), quatAxis(X, -12 * amp));
      if (b("ears") >= 0) setRot(out, b("ears"), quatAxis(Z, Math.sin(tMs / 80) * 10 * amp));
      break;
    }
    default: {
      setRot(out, tailA, quatAxis(Y, Math.sin(tMs / 650) * 18 * amp));
      setRot(out, tailB, quatAxis(Y, Math.sin(tMs / 650 - 0.8) * 14 * amp));
      setRot(out, b("head"), quatAxis(Y, Math.sin(tMs / 2300) * 16 * amp));
      out.rootPos[1] = Math.sin(tMs / 900) * 0.4 * amp;
      break;
    }
  }
  return out;
}
