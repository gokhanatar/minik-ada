import { HudSlots } from "./hud-slots";
import { hasPanel, type PanelArgs } from "./panels/registry";
import { PanelStack } from "./panels/stack";
import type { AppController, AppEvent, DispatchResult, UiCommand, UiLog } from "./types";

/** `AppController`'ın uygulamadan bağımsız yarısı: komut kapısı, panel yığını, olaylar, HUD yuvaları. */
export type ControllerCore = Pick<AppController, "dispatch" | "open" | "close" | "onEvent" | "hudSlots"> & {
  readonly panels: PanelStack;
  /** Oyun özelliklerinin serbest bildirimi (`custom` olayı). */
  emit(name: string, data?: Readonly<Record<string, unknown>>): void;
};

export interface ControllerCoreDeps {
  /** Depo yazma kapısı (core `Store.dispatch` sonucu yapısal olarak uyar). */
  dispatch(cmd: UiCommand): { ok: true } | { ok: false; code: string };
  log?: UiLog;
}

export function createControllerCore({ dispatch, log }: ControllerCoreDeps): ControllerCore {
  const panels = new PanelStack();
  const listeners = new Set<(e: AppEvent) => void>();
  const send = (e: AppEvent) => {
    for (const fn of [...listeners]) fn(e);
  };
  return {
    panels,
    hudSlots: new HudSlots(),
    dispatch(cmd): DispatchResult {
      const r = dispatch(cmd);
      send({ type: "command", cmd: cmd.type, ok: r.ok, code: r.ok ? null : r.code });
      return r.ok ? { ok: true } : { ok: false, code: r.code };
    },
    open(panelId: string, args: PanelArgs = {}) {
      // Kayıtsız panel (henüz yazılmamış) açılmaz; tanılamaya yazılır.
      if (!hasPanel(panelId)) {
        log?.("ui", "open_unwired", { target: panelId });
        return;
      }
      panels.open(panelId, args);
      send({ type: "panel.opened", id: panelId, args });
    },
    close(panelId?: string) {
      const id = panels.close(panelId);
      if (id !== null) send({ type: "panel.closed", id });
    },
    onEvent(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    emit(name, data = {}) {
      send({ type: "custom", name, data });
    },
  };
}
