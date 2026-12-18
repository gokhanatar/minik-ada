/**
 * QR reading with the camera (docs/29 §3.8). Offered only when the `online.scan` flag is on and the browser has
 * `BarcodeDetector` + a camera; otherwise the button is never drawn. The image never leaves the device and is not
 * saved; only a pairing payload starting with "mnk:" is returned. No timers: frame loop.
 */

interface Detector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
type DetectorCtor = new (opts: { formats: string[] }) => Detector;

const ctor = (): DetectorCtor | null => (globalThis as { BarcodeDetector?: DetectorCtor }).BarcodeDetector ?? null;

export function canScanQr(): boolean {
  return ctor() !== null && typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function";
}

/** Whether it is a valid pairing payload (other QR codes are ignored). */
export const isPairingPayload = (s: string): boolean => s.startsWith("mnk:") && s.length <= 512;

/** Opens the camera; closes when a payload is found or the user closes it. null on cancel. */
export async function scanQr(host: HTMLElement, cancelLabel: string, cancelIcon: string): Promise<string | null> {
  const Detector = ctor();
  if (!Detector || !canScanQr()) return null;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
  } catch {
    return null;
  }
  const detector = new Detector({ formats: ["qr_code"] });
  const wrap = document.createElement("div");
  wrap.style.cssText = "position:fixed;inset:0;z-index:30;pointer-events:auto;display:grid;place-items:center;background:rgba(74,63,58,.85)";
  const video = document.createElement("video");
  video.style.cssText = "max-width:min(90vw,480px);max-height:70vh;border-radius:20px;background:#000";
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.setAttribute("aria-label", cancelLabel);
  cancel.style.cssText = "position:absolute;inset-block-end:24px;inline-size:64px;block-size:64px;border-radius:50%;border:0;background:#FBF5EA;display:grid;place-items:center";
  const ic = document.createElement("img");
  ic.src = cancelIcon;
  ic.alt = "";
  ic.style.cssText = "inline-size:36px;block-size:36px";
  cancel.appendChild(ic);
  wrap.append(video, cancel);
  host.appendChild(wrap);

  return new Promise<string | null>((resolve) => {
    let done = false;
    const finish = (v: string | null) => {
      if (done) return;
      done = true;
      for (const t of stream.getTracks()) t.stop();
      wrap.remove();
      resolve(v);
    };
    cancel.addEventListener("click", () => finish(null));
    const tick = async () => {
      if (done) return;
      try {
        if (video.readyState >= 2) {
          const hit = (await detector.detect(video)).find((b) => isPairingPayload(b.rawValue));
          if (hit) return finish(hit.rawValue);
        }
      } catch {
        // A single-frame error does not end the scan.
      }
      requestAnimationFrame(() => void tick());
    };
    void video.play().then(() => void tick(), () => finish(null));
  });
}
