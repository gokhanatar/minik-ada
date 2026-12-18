import { validatePlacement, type Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

/**
 * Creation fixture (render/thumbnail acceptance tests): a finished Creation with real content:
 * two blocks side by side (the shared face is an inner surface), one block on top, a rotating (Animate) flag,
 * and `copies` copies placed on the island.
 */

export interface CreationFixture {
  store: Store;
  content: ContentDb;
  creation: number;
  ref: string;
  uids: number[];
}

const must = (r: ReturnType<Store["dispatch"]>) => {
  if (!r.ok) throw new Error(`${r.code} ${r.reasons.join(",")}`);
  return r;
};

export const FIXTURE_BLOCK = "part.prim.block_01";
export const FIXTURE_FLAG = "part.trim.flag_01";

export function creationFixture(opts: { copies?: number; content?: ContentDb } = {}): CreationFixture {
  const content = opts.content ?? loadRepoContent();
  const store = newGameStore(content);
  fundStore(store, 500);
  // The flag recipe also needs a processed material.
  must(store.dispatch({ type: "economy.grant", payload: { id: "res.proc.cloth_01", n: 100, reason: "test" } }, "system"));
  must(store.dispatch({ type: "creation.create", payload: { maxParts: 40 } }));
  const root0 = store.getRoot();
  const creation = root0.creations[root0.creations.length - 1]!.id;
  const add = (ref: string, pos: [number, number, number]) => must(store.dispatch({ type: "creation.addPart", payload: { creation, ref, pos, yaw: 0 } }));
  add(FIXTURE_BLOCK, [64, 0, 64]);
  add(FIXTURE_BLOCK, [80, 0, 64]);
  add(FIXTURE_BLOCK, [64, 16, 64]);
  add(FIXTURE_FLAG, [80, 16, 64]);
  const c = store.getRoot().creations.find((x) => x.id === creation)!;
  const flagPid = c.parts[c.parts.length - 1]![0];
  must(store.dispatch({ type: "creation.attachBehavior", payload: { creation, pid: flagPid, behavior: "beh.motion.spin_01", trigger: "always", params: {} } }));
  must(store.dispatch({ type: "creation.finish", payload: { creation } }));

  const ref = `-${creation}`;
  const uids: number[] = [];
  const copies = opts.copies ?? 2;
  for (let n = 0; n < copies; n++) {
    let placed = false;
    for (let k = 0; k < 64 && !placed; k++) {
      const pos: [number, number, number] = [(k % 8) * 48, 0, Math.floor(k / 8) * 48];
      const v = validatePlacement(store.getRoot(), content, { ref, transform: { pos, yaw: 0, scale: [4, 4, 4] } });
      const at = ["VALID", "WARNING"].includes(v.status) ? pos : (v.fixes[0]?.transform.pos as [number, number, number] | undefined);
      if (!at) continue;
      const r = store.dispatch({ type: "island.placeObject", payload: { ref, pos: at, yaw: 0 } });
      if (!r.ok) continue;
      const objs = store.getRoot().islands[0]!.objects;
      uids.push(Math.max(...objs.filter((o) => o[1] === -creation).map((o) => o[0]).filter((u) => !uids.includes(u))));
      placed = true;
    }
    if (!placed) throw new Error("creationFixture: yer bulunamadı");
  }
  return { store, content, creation, ref, uids };
}
