import type { GateQuestion, GateScope, GateToken, ParentGate } from "@minik/platform";
import cancelIcon from "../../../../assets/icons/svg/act-cancel.svg?url";
import confirmIcon from "../../../../assets/icons/svg/act-confirm.svg?url";
import undoIcon from "../../../../assets/icons/svg/act-undo.svg?url";
import { label, t } from "./strings";

/**
 * Parent gate window (docs/42 §3.3): the question is written in number words (no digits shown),
 * the answer is entered on a digit keypad. The logic is in `@minik/platform` ParentGate; this is display
 * only. Returns null when closed (cancel / wait).
 */
export function askParentGate(host: HTMLElement, gate: ParentGate, scope: GateScope): Promise<GateToken | null> {
  return new Promise((resolve) => {
    const first = gate.ask(scope);
    if (!first) {
      resolve(null);
      return;
    }
    const wrap = document.createElement("div");
    wrap.dataset["parentGate"] = "";
    wrap.style.cssText = "position:fixed;inset:0;z-index:30;pointer-events:auto;display:grid;place-items:center;background:rgba(74,63,58,.55)";
    const box = document.createElement("div");
    box.style.cssText = "background:#FBF5EA;color:#4A3F3A;border-radius:20px;padding:16px;width:min(320px,calc(100vw - 32px));font:600 16px system-ui,sans-serif;text-align:center";
    const title = document.createElement("div");
    title.textContent = t("parent_gate.title");
    title.style.cssText = "font-size:13px;color:#8C7F77;margin-bottom:6px";
    const q = document.createElement("div");
    q.dataset["gateQuestion"] = "";
    q.style.cssText = "min-height:44px;margin-bottom:10px";
    const shown = document.createElement("div");
    shown.dataset["gateInput"] = "";
    shown.style.cssText = "height:40px;border-radius:10px;background:#FFFDF8;border:2px solid #E9DFCF;font:700 22px system-ui;line-height:36px;margin-bottom:10px;letter-spacing:4px";
    const pad = document.createElement("div");
    pad.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:8px";
    box.append(title, q, shown, pad);
    wrap.appendChild(box);
    host.appendChild(wrap);

    let input = "";
    const setQuestion = (qq: GateQuestion) => {
      q.textContent = t(qq.messageKey, { a: t(`number.${qq.a}`) ?? "", b: t(`number.${qq.b}`) ?? "" });
      input = "";
      shown.textContent = "";
    };
    const done = (tok: GateToken | null) => {
      wrap.remove();
      resolve(tok);
    };
    // Once the answer is full, the digit keys go dormant: pressing them gives a "didn't work" shake (so no button does nothing when tapped).
    const digitKeys: HTMLButtonElement[] = [];
    const syncFull = () => digitKeys.forEach((k) => (input.length >= 3 ? k.setAttribute("aria-disabled", "true") : k.removeAttribute("aria-disabled")));
    const key = (content: string | { icon: string; aria: string }, fn: () => void, digit = false, id = typeof content === "string" ? content : "") => {
      const b = document.createElement("button");
      b.dataset["key"] = id;
      b.style.cssText = "height:52px;border:0;border-radius:12px;background:#FFFDF8;color:#4A3F3A;font:700 20px system-ui;display:grid;place-items:center";
      if (typeof content === "string") b.textContent = content;
      else {
        b.setAttribute("aria-label", content.aria);
        const img = document.createElement("img");
        img.src = content.icon;
        img.style.cssText = "width:32px;height:32px";
        b.appendChild(img);
      }
      b.onclick = () => {
        if (digit && input.length >= 3) b.animate([{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "translateX(0)" }], { duration: 320, easing: "ease-out" });
        fn();
        syncFull();
      };
      if (digit) digitKeys.push(b);
      pad.appendChild(b);
    };
    for (const d of ["1", "2", "3", "4", "5", "6", "7", "8", "9"]) key(d, () => input.length < 3 && (shown.textContent = input += d), true);
    key({ icon: undoIcon, aria: label("photo.ui.erase") }, () => (shown.textContent = input = input.slice(0, -1)), false, "erase");
    key("0", () => input.length < 3 && (shown.textContent = input += "0"), true);
    key({ icon: confirmIcon, aria: label("photo.ui.ok") }, () => {
      const r = gate.answer(input);
      if (r.kind === "pass") done(r.token);
      else if (r.kind === "retry") setQuestion(r.question);
      else done(null);
    }, false, "ok");
    const close = document.createElement("button");
    close.setAttribute("aria-label", label("photo.ui.exit"));
    close.dataset["key"] = "close";
    close.style.cssText = "margin-top:10px;height:44px;width:44px;border:0;border-radius:22px;background:transparent";
    const ci = document.createElement("img");
    ci.src = cancelIcon;
    ci.style.cssText = "width:32px;height:32px";
    close.appendChild(ci);
    close.onclick = () => done(null);
    box.appendChild(close);
    setQuestion(first);
  });
}
