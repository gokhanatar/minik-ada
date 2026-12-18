import type { EditorPort } from "@minik/ui/editor";
import * as T from "@minik/ui/editor-tools";
import type { GameContext } from "../../app/context";
import type { EditorSession } from "../editor/session";
import type { EditorStage } from "../editor/stage";
import { BoardSession } from "./board";
import { StageFx } from "./stage-fx";
import { EditorTools } from "./tools";

/**
 * Free and Master tools (docs/66 İP-11, docs/14 §3.3-3.10): the editor calls this entry in `open()`;
 * a `ToolsPort` is plugged into `port.tools` and the panel (`panels/editor-tools`) draws the toolbar.
 * In the Easy tier no tools are visible (only the tier switch). The returned function tears everything down.
 */

export interface EditorToolsMount {
  ctx: GameContext;
  session: EditorSession;
  stage: EditorStage;
  port: EditorPort;
  /** Resyncs the scene and the editor view. */
  refresh: () => void;
  /** Opens another creation in the editor (the current one closes, its draft is kept). */
  reopen: (creation: number) => void;
}

export function mountEditorTools(m: EditorToolsMount): () => void {
  const { ctx, session, stage, port } = m;
  const listeners = new Set<(v: T.ToolsView) => void>();
  let board: BoardSession | null = null;
  const boardListeners = new Set<(v: T.BoardView) => void>();

  const tools = new EditorTools({
    store: ctx.store,
    content: ctx.content,
    session,
    reopen: m.reopen,
    openBoard: (pid) => openBoard(pid),
    log: (ev, data) => ctx.log.event("editor", ev, data),
  });
  const fx = new StageFx(ctx.scene, stage, tools, () => ctx.store.getRoot().player.settings.reducedMotion);

  const push = () => {
    const v = tools.view();
    for (const fn of listeners) fn(v);
  };
  /** After a tool action: the scene and view are synced; the reject sound comes through the editor's nudge path. */
  const act = (fn: () => unknown) => {
    fn();
    m.refresh();
    push();
  };

  // --- Drawing Board --------------------------------------------------------------------
  const boardEmit = () => {
    if (!board) return;
    const v = board.view();
    for (const fn of boardListeners) fn(v);
  };
  const closeBoard = () => {
    if (!board) return;
    board = null;
    ctx.ui.close(T.BOARD_PANEL_ID);
    boardListeners.clear();
  };
  const openBoard = (pid: number) => {
    if (board) return;
    board = new BoardSession(ctx.store, { creation: session.id, pid }, tools.printPixels(pid));
    const bp: T.BoardPort = {
      subscribe(fn) {
        boardListeners.add(fn);
        if (board) fn(board.view());
        return () => boardListeners.delete(fn);
      },
      setTool(t) {
        if (board) board.tool = t;
        boardEmit();
      },
      setColor(c) {
        if (board) {
          board.color = c;
          if (board.tool === "eraser") board.tool = "brush";
        }
        boardEmit();
      },
      setSize(n) {
        if (board) board.size = Math.max(0, Math.min(2, n));
        boardEmit();
      },
      setStamp(n) {
        if (board) {
          board.stamp = n;
          board.tool = "stamp";
        }
        boardEmit();
      },
      setSym(s) {
        if (board) board.sym = s;
        boardEmit();
      },
      stroke(points, end) {
        board?.stroke(points, end);
        boardEmit();
      },
      undo() {
        board?.undo();
        boardEmit();
      },
      clear() {
        board?.clear();
        boardEmit();
      },
      confirm() {
        if (!board) return;
        const ok = board.commit();
        if (!ok) {
          session.nudge++;
          ctx.log.event("editor", "board_commit_rejected", {});
        }
        closeBoard();
        m.refresh();
        push();
      },
      cancel() {
        closeBoard();
      },
    };
    ctx.ui.open(T.BOARD_PANEL_ID, { port: bp });
  };

  // --- Bridge ---------------------------------------------------------------------------
  const toolsPort: T.ToolsPort = {
    subscribe(fn) {
      listeners.add(fn);
      fn(tools.view());
      return () => listeners.delete(fn);
    },
    setTier: (t) =>
      act(() => {
        ctx.store.dispatch({ type: "settings.set", payload: { set: {}, tier: t } });
        tools.applyTier(t);
      }),
    setStep: (n) => act(() => tools.setStep(n)),
    nudge: (a, d) => act(() => tools.nudge(a, d)),
    setYawStep: (n) => act(() => tools.setYawStep(n)),
    rotate: (d) => act(() => tools.rotate(d)),
    setScaleAxis: (a) => act(() => tools.setScaleAxis(a)),
    scale: (d) => act(() => tools.scale(d)),
    duplicate: () => act(() => tools.duplicate()),
    mirror: (a, c) => act(() => tools.mirror(a, c)),
    setMulti: (on) => act(() => tools.setMulti(on)),
    clearMulti: () => act(() => tools.clearMulti()),
    group: () => act(() => tools.group()),
    ungroup: () => act(() => tools.ungroup()),
    paint: (c) => act(() => tools.paint(c)),
    setChannel: (c) => act(() => tools.setChannel(c)),
    setDropper: (on) => act(() => tools.setDropper(on)),
    mineAdd: (c) => act(() => tools.mineAdd(c)),
    mineRemove: (i) => act(() => tools.mineRemove(i)),
    savePalette: () => act(() => tools.savePalette()),
    loadPalette: (i) => act(() => tools.loadPalette(i)),
    deletePalette: (i) => act(() => tools.deletePalette(i)),
    handle: (id, d) => act(() => tools.handle(id, d)),
    toggleMotion: (k) => act(() => tools.toggleMotion(k)),
    setMotionParam: (w, d) => act(() => tools.setMotionParam(w, d)),
    setPattern: (patch) => act(() => tools.setPattern(patch)),
    patternStep: (w, d) => act(() => tools.patternStep(w, d)),
    openBoard: () => act(() => tools.openBoard()),
    removePrint: () => act(() => tools.removePrint()),
    setSym: (s) => act(() => tools.setSym(s)),
    setCut: (p) => act(() => tools.setCut(p)),
    savePlan: () => act(() => tools.savePlan()),
    buildPlan: (id) => act(() => tools.buildPlan(id)),
    deletePlan: (id) => act(() => tools.deletePlan(id)),
    openCreation: (id) => act(() => tools.openCreation(id)),
    addModule: (id) => act(() => tools.addModule(id)),
  };
  port.tools = toolsPort;

  const offs: Array<() => void> = [];
  // Whenever the editor view changes: multi-select / eyedropper observation and the tool view.
  offs.push(
    port.subscribe(() => {
      tools.observe();
      push();
    }),
    // If the tier changes elsewhere (Settings), the session follows.
    ctx.store.subscribe((s) => {
      if (s.root.player.tier !== tools.tier) {
        tools.applyTier(s.root.player.tier);
        m.refresh();
      }
      push();
    }),
    ctx.loop.onFrame((dt) => {
      tools.onStore();
      fx.update(dt);
    }),
  );

  return () => {
    for (const off of offs) off();
    closeBoard();
    fx.dispose();
    listeners.clear();
    delete port.tools;
  };
}
