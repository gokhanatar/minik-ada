import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Scene } from "@babylonjs/core/scene.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import type { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { world, type Store } from "@minik/core";
import { neutralFileName, type ParentGate, type ShareGateway } from "@minik/platform";
import {
  applyPost,
  CARD_TEMPLATES,
  cameraPosition,
  capturePhoto,
  cardLayout,
  drawCard,
  filterDef,
  filterMatrix,
  frameDef,
  frameRect,
  PHASE_DAY_POS,
  PHOTO_FILTERS,
  PHOTO_FRAMES,
  PHOTO_PRESETS,
  PHOTO_RATIO_LIST,
  PhotoCamera,
  PhotoPostFx,
  PhotoRig,
  PoseProjector,
  photoLight,
  pickCaptureSize,
  ratioValue,
  TILT_DEFAULT,
  type Bounds,
  type CameraRig,
  type LightPhase,
  type NameInfo,
  type PhotoRatio,
  type PhotoWeather,
  type PostSettings,
  type RawImage,
  type Rect,
  type Vec3,
} from "@minik/render";
import type { Intent } from "@minik/input";
import { iconSvg } from "@minik/ui";
import cancelIcon from "../../../../assets/icons/svg/act-cancel.svg?url";
import undoIcon from "../../../../assets/icons/svg/act-undo.svg?url";
import photoIcon from "../../../../assets/icons/svg/hud-photo.svg?url";
import markIcon from "../../../../assets/icons/svg/nav-island-home.svg?url";
import { askParentGate } from "./gate-dialog";
import { subjectsInFrame, type SubjectTarget } from "./subjects";
import { label, onLangChange, t } from "./strings";

/**
 * Photo mode (docs/31) + share card (docs/30): does not touch the game camera or state; separate photo
 * camera, light/weather choice valid for the duration of the photo (K16), offscreen capture, CPU post pipeline,
 * 2D card compositing. State is written only via `photo.record` / `sharecard.record` (counter/quest).
 * Export goes through a single gate: parent gate -> ShareGateway (K14).
 */

export interface PhotoModeDeps {
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  engine: AbstractEngine;
  scene: Scene;
  store: Store;
  gameRig: CameraRig;
  bounds: () => Bounds;
  terrainHeight: (x: number, z: number) => number;
  sun: DirectionalLight;
  hemi: HemisphericLight;
  gate: ParentGate;
  share: ShareGateway;
  /** When entering/leaving photo mode (releasing the placement selection etc.). */
  onToggle?: (active: boolean) => void;
  /**
   * Content index of the active weekly theme / quest (docs/24 §3.2 rule 8, AS 21+ novelty key); undefined if there is no active theme or
   * quest. If not provided, the frame is saved without a key.
   */
  taskKey?: () => number | undefined;
  /** Island objects (bounding sphere + tags); the subject tags in the frame are derived from this. If not provided, subjects are empty. */
  subjectTargets?: () => readonly SubjectTarget[];
  /** Whether the "Yakında" (coming soon) placeholder (online sharing) is shown; hidden if not provided. No network requests. */
  soon?: () => boolean;
  /**
   * Online sharing (docs/30 §3.9): a function that opens the real flow if the layer is set up and the publishing flag is on, otherwise null.
   * In 1.5 the photo itself does NOT go to the server (no photo UGC surface, docs/32); online sharing = publishing a blueprint to friends
   * (World > Blueprints > Publish). There is no link open to the external network.
   */
  online?: () => (() => void) | null;
  /**
   * Weekly theme showcase (B5, ADR 0010): a sender function if the online layer is set up, the showcase flag is on and publishing permission exists, otherwise null.
   * What is sent is THE CAPTURED PHOTO itself (no card/watermark/name), at most 640 px on the edge, JPEG, no metadata (produced from the canvas); the server
   * puts every photo into human review. If it returns `true`, photo mode exits.
   */
  showcase?: () => ((jpeg: Uint8Array) => Promise<boolean>) | null;
}

export interface PhotoMode {
  readonly active: boolean;
  toggle(): void;
  /** Hides/shows the corner entry button (not visible on the first frame while the tutorial is on; docs/61 §3.3). */
  setEntryHidden(hidden: boolean): void;
  /** Consumes gestures while photo mode is open. */
  handleIntent(i: Intent): boolean;
  /** Mouse wheel (desktop development). */
  wheel(deltaY: number): void;
  /** Per frame: updates the photo camera, writes the camera position for object LOD. */
  frame(dt: number, outCamPos: Vec3): void;
}

const PHASES: readonly LightPhase[] = ["sunrise", "day", "sunset", "night"];
const PHASE_SWATCH: Readonly<Record<LightPhase, [string, string]>> = {
  sunrise: ["#F4D8C6", "#F2A877"],
  day: ["#D3E6FB", "#FFF1C2"],
  sunset: ["#F2A88E", "#F59A6B"],
  night: ["#27304F", "#CFEBFF"],
};

/** Paper plane pictogram (share): not in assets/icons, drawn with geometry. */
const SHARE_SVG = `<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true"><path d="M6 23L42 8L33 41L23 30L6 23Z" fill="#93C2F2"/><path d="M23 30L42 8L19 27Z" fill="#5B95D6"/><path d="M19 27L21 38L23 30Z" fill="#3B659C"/></svg>`;
/** Card pictogram: a small taped card. */
const CARD_SVG = `<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true"><rect x="10" y="5" width="28" height="38" rx="4" fill="#FFFDF8" stroke="#CFC8BD" stroke-width="2"/><rect x="13" y="9" width="22" height="20" rx="2" fill="#95D68F"/><rect x="13" y="32" width="22" height="7" rx="2" fill="#FFD978"/></svg>`;

function btn(parent: HTMLElement, aria: string | (() => string), inner: HTMLElement | string, fn: () => void, size = 48): HTMLButtonElement {
  const b = document.createElement("button");
  if (typeof aria === "string") b.setAttribute("aria-label", aria);
  else {
    // Persistent buttons are relabeled when the locale pack is attached / the locale changes.
    const set = () => b.setAttribute("aria-label", aria());
    set();
    onLangChange(set);
  }
  b.style.cssText = `width:${size}px;height:${size}px;flex:0 0 auto;border:0;border-radius:${size / 2}px;background:rgba(255,253,248,.92);display:grid;place-items:center;padding:0;box-shadow:0 2px 6px rgba(74,63,58,.18)`;
  if (typeof inner === "string") b.innerHTML = inner;
  else b.appendChild(inner);
  b.onclick = (e) => {
    e.stopPropagation();
    fn();
  };
  parent.appendChild(b);
  return b;
}

function icon(src: string, px = 32): HTMLImageElement {
  const img = document.createElement("img");
  img.src = src;
  img.style.cssText = `width:${px}px;height:${px}px;pointer-events:none`;
  return img;
}

function chip(css: string): HTMLDivElement {
  const d = document.createElement("div");
  d.style.cssText = `pointer-events:none;${css}`;
  return d;
}

export function createPhotoMode(d: PhotoModeDeps): PhotoMode {
  const rig = new PhotoRig(d.bounds(), d.terrainHeight);
  const cam = new PhotoCamera(d.scene, rig);
  const projector = new PoseProjector();
  let fx: PhotoPostFx | null = null;
  let active = false;
  let busy = false;
  let uiHidden = false;
  let presetIx = 0;
  const mark = new Image();
  mark.src = markIcon;

  // Photo settings (docs/31 §4 PhotoSettings); writing them to persistent settings is the settings screen's job.
  const s = {
    ratio: "9:16" as PhotoRatio,
    filterId: "photo.filter.none_01" as string,
    filterStrength: 70,
    tilt: { ...TILT_DEFAULT },
    vignette: 20,
    frameId: null as string | null,
    watermark: true,
    phase: "day" as LightPhase,
    dayPos: PHASE_DAY_POS.day,
    sunYaw: 210,
    weather: "clear" as PhotoWeather,
  };
  const post = (): PostSettings => ({
    filter: filterDef(s.filterId),
    filterStrength: s.filterStrength,
    vignette: s.vignette,
    tilt: s.tilt,
    reducedEffects: d.store.getRoot().player.settings.reducedEffects,
  });

  // ---- light: for the duration of the photo; original values restored on exit ----
  let saved: null | { dir: Vector3; pos: Vector3; sunC: Color3; sunI: number; hemiC: Color3; hemiG: Color3; hemiI: number; clear: Color4; fogMode: number; fogD: number; fogC: Color3 } = null;
  const applyLight = () => {
    const l = photoLight(s.dayPos, s.sunYaw, s.weather);
    d.sun.direction.set(l.sunDir.x, l.sunDir.y, l.sunDir.z);
    const c = rig.current;
    d.sun.position.set(c.tx - l.sunDir.x * 50, c.ty - l.sunDir.y * 50, c.tz - l.sunDir.z * 50);
    d.sun.diffuse = new Color3(...l.sunColor);
    d.sun.intensity = l.sunIntensity;
    d.hemi.diffuse = new Color3(...l.hemiSky);
    d.hemi.groundColor = new Color3(...l.hemiGround);
    d.hemi.intensity = l.hemiIntensity;
    d.scene.clearColor = new Color4(...l.clearColor, 1);
    d.scene.fogMode = l.fogDensity > 0 ? Scene.FOGMODE_EXP2 : Scene.FOGMODE_NONE;
    d.scene.fogDensity = l.fogDensity;
    d.scene.fogColor = new Color3(...l.fogColor);
  };
  const saveLight = () => {
    saved = {
      dir: d.sun.direction.clone(),
      pos: d.sun.position.clone(),
      sunC: d.sun.diffuse.clone(),
      sunI: d.sun.intensity,
      hemiC: d.hemi.diffuse.clone(),
      hemiG: d.hemi.groundColor.clone(),
      hemiI: d.hemi.intensity,
      clear: d.scene.clearColor.clone(),
      fogMode: d.scene.fogMode,
      fogD: d.scene.fogDensity,
      fogC: d.scene.fogColor.clone(),
    };
  };
  const restoreLight = () => {
    if (!saved) return;
    d.sun.direction.copyFrom(saved.dir);
    d.sun.position.copyFrom(saved.pos);
    d.sun.diffuse = saved.sunC;
    d.sun.intensity = saved.sunI;
    d.hemi.diffuse = saved.hemiC;
    d.hemi.groundColor = saved.hemiG;
    d.hemi.intensity = saved.hemiI;
    d.scene.clearColor = saved.clear;
    d.scene.fogMode = saved.fogMode;
    d.scene.fogDensity = saved.fogD;
    d.scene.fogColor = saved.fogC;
    saved = null;
  };

  // ---- DOM ----
  const root = document.createElement("div");
  root.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:20";
  root.hidden = true;
  root.dataset["photoRoot"] = "";
  const mask = chip("position:absolute;box-shadow:0 0 0 200vmax rgba(0,0,0,.6);border-radius:2px");
  const band = document.createElement("div");
  band.style.cssText = "position:absolute;left:0;right:0;background:rgba(255,253,248,.22);border-top:2px dashed rgba(255,253,248,.8);border-bottom:2px dashed rgba(255,253,248,.8);pointer-events:auto;touch-action:none";
  mask.appendChild(band);
  const top = chip("position:absolute;top:max(10px,env(safe-area-inset-top));left:10px;right:10px;display:flex;gap:8px;pointer-events:auto");
  const panel = chip("position:absolute;left:0;right:0;bottom:max(10px,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:auto");
  const rowA = chip("display:flex;gap:6px;overflow-x:auto;max-width:100%;padding:2px 10px;pointer-events:auto");
  const rowB = chip(rowA.style.cssText);
  const shutterRow = chip("display:flex;gap:16px;align-items:center;pointer-events:auto");
  panel.append(rowA, rowB, shutterRow);
  root.append(mask, top, panel);
  d.host.appendChild(root);

  btn(top, () => label("photo.ui.exit"), icon(cancelIcon), () => toggle());

  const sel = new Map<string, HTMLButtonElement>();
  const mark3 = (group: string, chosen: string) => {
    for (const [k, b] of sel) {
      if (!k.startsWith(`${group}:`)) continue;
      const on = k === `${group}:${chosen}`;
      b.style.outline = on ? "3px solid #E2705F" : "none";
      // Selected member: announced to screen readers too; pressing the already selected one does not change state.
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", on ? "true" : "false");
    }
  };
  for (const r of PHOTO_RATIO_LIST) {
    const k = ratioValue(r);
    const w = k >= 1 ? 30 : Math.round(30 * k);
    const h = k >= 1 ? Math.round(30 / k) : 30;
    const b = btn(rowA, () => `${label("photo.ui.ratio")} ${r}`, chip(`width:${w}px;height:${h}px;border:3px solid #4A3F3A;border-radius:3px`), () => {
      s.ratio = r;
      mark3("ratio", r);
      layoutMask();
    });
    sel.set(`ratio:${r}`, b);
  }
  for (const ph of PHASES) {
    const [sky, sunC] = PHASE_SWATCH[ph];
    const disc = chip(`width:34px;height:34px;border-radius:17px;background:${sky};position:relative;overflow:hidden`);
    const sunDot = chip(`position:absolute;width:14px;height:14px;border-radius:7px;background:${sunC};left:10px;top:${ph === "day" ? 4 : ph === "night" ? 6 : 18}px`);
    disc.appendChild(sunDot);
    const b = btn(rowA, () => label(`photo.ui.phase.${ph}`), disc, () => {
      s.phase = ph;
      s.dayPos = PHASE_DAY_POS[ph];
      mark3("phase", ph);
      applyLight();
    });
    sel.set(`phase:${ph}`, b);
  }
  // Filter name: the selected filter's label is visible (the buttons are only illustrated previews).
  const filterName = chip("font:600 12px system-ui,sans-serif;color:#4A3F3A;text-shadow:0 0 3px #FFFDF8,0 0 6px #FFFDF8;text-align:center;min-height:14px");
  panel.insertBefore(filterName, rowB);
  const filterKey = (id: string) => `photo.ui.filter_${id.replace("photo.filter.", "").replace(/_01$/, "")}`;
  const showFilterName = () => (filterName.textContent = label(filterKey(s.filterId)));
  onLangChange(showFilterName);
  const SVG = "http://www.w3.org/2000/svg";
  for (const f of PHOTO_FILTERS) {
    // Illustrated preview: a small landscape painted with the real filter matrix.
    const m = filterMatrix(f, 100);
    const fid = `pf_${f.id.replace(/\W/g, "_")}`;
    const vals = [0, 4, 8].flatMap((o) => [m[o]!, m[o + 1]!, m[o + 2]!, 0, m[o + 3]!]).concat([0, 0, 0, 1, 0]).map((v) => v.toFixed(4)).join(" ");
    const wrap = chip("width:36px;height:36px;border-radius:9px;overflow:hidden");
    wrap.innerHTML = `<svg xmlns="${SVG}" viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><defs><filter id="${fid}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${vals}"/></filter></defs><g filter="url(#${fid})"><rect width="36" height="36" fill="#9CCBF2"/><circle cx="27" cy="9" r="5" fill="#FFE27A"/><path d="M0 26 Q10 15 22 24 T36 22 V36 H0Z" fill="#7CC36F"/><rect x="8" y="18" width="10" height="8" fill="#F2E3C6"/><path d="M6 18 L13 12 L20 18Z" fill="#D9694F"/></g></svg>`;
    const b = btn(rowB, () => label(filterKey(f.id)), wrap, () => {
      s.filterId = f.id;
      s.vignette = f.vignette;
      mark3("filter", f.id);
      showFilterName();
    });
    b.title = "";
    sel.set(`filter:${f.id}`, b);
  }
  const tiltBtn = btn(rowB, () => label("photo.ui.tilt"), chip("width:30px;height:30px;border-radius:6px;background:linear-gradient(#93C2F2 0 30%,#FFFDF8 30% 70%,#95D68F 70%)"), () => {
    s.tilt = { ...s.tilt, on: !s.tilt.on };
    tiltBtn.style.outline = s.tilt.on ? "3px solid #E2705F" : "none";
    layoutMask();
  });
  const frameBtn = btn(rowB, () => label("photo.ui.frame"), chip("width:26px;height:30px;border:4px solid #FFD978;border-bottom-width:9px;border-radius:3px;background:#95D68F"), () => {
    const ids = [null, ...PHOTO_FRAMES.map((f) => f.id)];
    s.frameId = ids[(ids.indexOf(s.frameId) + 1) % ids.length] ?? null;
    frameBtn.style.outline = s.frameId ? "3px solid #E2705F" : "none";
  });
  const wmBtn = btn(rowB, () => label("photo.ui.watermark"), icon(markIcon, 30), () => {
    s.watermark = !s.watermark;
    wmBtn.style.opacity = s.watermark ? "1" : "0.45";
  });
  btn(rowB, () => label("photo.ui.preset"), chip("width:28px;height:28px;border:3px dashed #4A3F3A;border-radius:6px"), () => {
    presetIx = (presetIx + 1) % PHOTO_PRESETS.length;
    rig.preset(PHOTO_PRESETS[presetIx]!);
  });
  const shutter = btn(shutterRow, () => label("photo.ui.shutter"), icon(photoIcon, 44), () => void capture(), 72);
  shutter.dataset["photo"] = "shutter";
  // Entry button in the HUD corner (docs/31 §3.1); hidden in photo mode. In the top corner: the bottom right corner
  // collided with the placement strip's confirm button (e2e smoke test, 320x568 / 375x812).
  let entryLocked = false;
  const entry = chip("position:fixed;inset-inline-end:12px;top:max(12px,env(safe-area-inset-top));pointer-events:auto");
  entry.dataset["photoEntry"] = "";
  // 48 dp: for the HUD area budget (footprint); master's 60 dp would exceed the budget.
  btn(entry, () => label("photo.ui.enter"), icon(photoIcon, 32), () => toggle(), 48);
  // Stays BELOW the UI shell: while a panel/overlay is open it sits behind the dimmer and cannot be tapped.
  d.host.insertBefore(entry, d.host.firstChild);
  window.addEventListener("resize", () => active && layoutMask());

  // Focus band drag (docs/31 §3.7): vertical position within the frame.
  let bandDrag: { y0: number; c0: number } | null = null;
  band.onpointerdown = (e) => {
    e.stopPropagation();
    band.setPointerCapture(e.pointerId);
    bandDrag = { y0: e.clientY, c0: s.tilt.center };
  };
  band.onpointermove = (e) => {
    if (!bandDrag) return;
    const fr = currentFrame();
    s.tilt = { ...s.tilt, center: Math.min(90, Math.max(10, Math.round(bandDrag.c0 + ((e.clientY - bandDrag.y0) / fr.h) * 100))) };
    layoutMask();
  };
  band.onpointerup = () => (bandDrag = null);

  const currentFrame = (): Rect => frameRect(d.canvas.clientWidth, d.canvas.clientHeight, s.ratio, 0);
  const layoutMask = () => {
    const f = currentFrame();
    Object.assign(mask.style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px` });
    const on = s.tilt.on && !d.store.getRoot().player.settings.reducedEffects;
    band.hidden = !on || uiHidden;
    band.style.top = `${((s.tilt.center - s.tilt.width / 2) / 100) * f.h}px`;
    band.style.height = `${(s.tilt.width / 100) * f.h}px`;
  };
  const setUiHidden = (h: boolean) => {
    uiHidden = h;
    top.hidden = h;
    rowA.hidden = h;
    rowB.hidden = h;
    filterName.hidden = h;
    shutter.style.opacity = h ? "0.3" : "1";
    shutter.style.transform = h ? "scale(.6)" : "none";
    layoutMask();
  };

  // ---- capture ----
  const names = (): { islandName?: NameInfo } => {
    const n = d.store.getRoot().islands[0]?.name;
    return n ? { islandName: { ...(n.text ? { text: n.text } : {}), status: n.status, emblem: n.emblem } } : {};
  };
  const islandEmblem = (): NameInfo["emblem"] => d.store.getRoot().islands[0]?.name.emblem ?? [0, 1, 2];
  const childMode = () => !d.store.getRoot().player.settings.relaxations.includes("freeTextNames");
  let shots = 0;

  const toCanvas = (img: RawImage): HTMLCanvasElement => {
    const c = document.createElement("canvas");
    c.width = img.w;
    c.height = img.h;
    c.getContext("2d")!.putImageData(new ImageData(img.data as Uint8ClampedArray<ArrayBuffer>, img.w, img.h), 0, 0);
    return c;
  };
  const compose = (photo: HTMLCanvasElement, templateId: string | null): HTMLCanvasElement => {
    const out = document.createElement("canvas");
    out.width = photo.width;
    out.height = photo.height;
    const layout = cardLayout({
      template: templateId ? CARD_TEMPLATES.find((x) => x.id === templateId) ?? null : null,
      ratio: s.ratio,
      size: { w: out.width, h: out.height },
      names: names(),
      childMode: childMode(),
      watermark: s.watermark,
      frame: templateId ? null : frameDef(s.frameId),
      emblem: islandEmblem(),
    });
    drawCard(out.getContext("2d")!, layout, { photo, photoW: photo.width, photoH: photo.height, t, mark: mark.complete && mark.naturalWidth > 0 ? mark : null });
    return out;
  };
  const toBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.92));
  /** Showcase photo: raw capture, at most 640 px, JPEG 0.78 (from the canvas: no EXIF/location); quality is reduced if it exceeds 192 KB. */
  const showcaseJpeg = async (src: HTMLCanvasElement): Promise<Uint8Array | null> => {
    const k = Math.min(1, 640 / Math.max(src.width, src.height));
    const out = document.createElement("canvas");
    out.width = Math.max(64, Math.round(src.width * k));
    out.height = Math.max(64, Math.round(src.height * k));
    out.getContext("2d")!.drawImage(src, 0, 0, out.width, out.height);
    for (const q of [0.78, 0.65, 0.5, 0.35]) {
      const blob = await new Promise<Blob | null>((res) => out.toBlob(res, "image/jpeg", q));
      if (blob && blob.size <= 190 * 1024) return new Uint8Array(await blob.arrayBuffer());
    }
    return null;
  };

  async function capture(): Promise<void> {
    if (busy) return;
    busy = true;
    const printing = chip("position:absolute;inset:0;display:grid;place-items:center;background:rgba(251,245,234,.5)");
    const card = chip("width:96px;height:128px;border-radius:12px;background:#FFFDF8;box-shadow:0 6px 18px rgba(74,63,58,.25)");
    if (!d.store.getRoot().player.settings.reducedMotion) card.animate([{ transform: "translateY(12px) rotate(-3deg)" }, { transform: "translateY(-12px) rotate(3deg)" }], { duration: 700, iterations: Infinity, direction: "alternate" });
    printing.appendChild(card);
    root.appendChild(printing);
    try {
      const pose = rig.settle();
      cam.apply(pose, pose.fov);
      const fr = currentFrame();
      const size = pickCaptureSize(s.ratio, "standard", "mid", d.engine.getCaps().maxTextureSize);
      if (!size) throw new Error("no_size");
      const raw = await capturePhoto(d.engine, cam, fx, pose, size, d.canvas.clientHeight, fr.h);
      applyPost(raw.data, raw.w, raw.h, post());
      const photo = toCanvas(raw);
      const taskKey = d.taskKey?.();
      const subjects = d.subjectTargets ? subjectsInFrame(d.subjectTargets(), projector.set(pose, { width: d.canvas.clientWidth, height: d.canvas.clientHeight }, pose.fov), fr) : [];
      d.store.dispatch({ type: "photo.record", payload: { kind: "island", ratio: s.ratio, subjects, ...(taskKey !== undefined ? { taskKey } : {}) } });
      shots++;
      review(photo);
    } catch (e) {
      console.info("[photo] capture_failed", String(e));
    } finally {
      printing.remove();
      busy = false;
    }
  }

  function review(photo: HTMLCanvasElement): void {
    const madeCards = new Set<string>();
    const templates = CARD_TEMPLATES.filter((x) => x.ratios.includes(s.ratio) && x.id !== "share.card.creation_made_01" && x.id !== "share.card.milestone_01");
    let tIx = -1;
    let current = compose(photo, null);
    const wrap = chip("position:absolute;inset:0;background:rgba(74,63,58,.82);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;pointer-events:auto");
    const view = document.createElement("img");
    view.style.cssText = "max-width:calc(100vw - 32px);max-height:calc(100vh - 160px);border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.3)";
    const show = () => (view.src = current.toDataURL("image/jpeg", 0.85));
    show();
    const row = chip("display:flex;gap:16px;pointer-events:auto");
    wrap.append(view, row);
    root.appendChild(wrap);
    wrap.dataset["photo"] = "review";
    btn(row, label("photo.ui.retake"), icon(undoIcon), () => wrap.remove(), 60).dataset["photo"] = "retake";
    btn(row, label("photo.ui.card"), CARD_SVG, () => {
      if (templates.length === 0) return;
      tIx = (tIx + 1) % templates.length;
      const id = templates[tIx]!.id;
      current = compose(photo, id);
      show();
      if (!madeCards.has(id)) {
        madeCards.add(id);
        d.store.dispatch({ type: "sharecard.record", payload: { template: id, ratio: s.ratio } });
      }
    }, 60).dataset["photo"] = "card";
    btn(row, label("photo.ui.share"), SHARE_SVG, () => void shareCurrent(), 60).dataset["photo"] = "share";
    const goOnline = d.soon?.() ? null : (d.online?.() ?? null);
    if (goOnline) {
      // Real flow: exit photo mode (the shell UI returns), then the blueprint publishing panel opens.
      btn(row, label("ui.online.publish.title"), iconSvg("icon.world.share", null), () => {
        wrap.remove();
        toggle();
        goOnline();
      }, 60).dataset["photo"] = "share-online";
    }
    const sendShowcase = d.soon?.() ? null : (d.showcase?.() ?? null);
    if (sendShowcase) {
      btn(row, label("ui.online.showcase.send_photo"), iconSvg("icon.world.theme", null), () => {
        void (async () => {
          const bytes = await showcaseJpeg(photo);
          if (bytes && (await sendShowcase(bytes))) {
            wrap.remove();
            toggle();
          }
        })();
      }, 60).dataset["photo"] = "showcase";
    }
    if (d.soon?.()) {
      // Online sharing does not exist yet: faded button + sprout badge, pressing shows a "Yakında" bubble (no network).
      const sb = btn(row, () => `${label("ui.soon.share")}, ${label("ui.soon.badge")}`, iconSvg("icon.world.share", null), () => {
        balloon.style.display = balloon.style.display === "none" ? "flex" : "none";
      }, 60);
      sb.dataset["photo"] = "share-online";
      sb.style.opacity = ".6";
      sb.style.position = "relative";
      const badge = document.createElement("span");
      badge.innerHTML = iconSvg("icon.world.soon", null);
      badge.style.cssText = "position:absolute;top:-6px;inset-inline-end:-6px;width:26px;height:26px;background:#FFFDF8;border-radius:50%;pointer-events:none";
      sb.appendChild(badge);
      const balloon = chip("display:none;align-items:center;gap:8px;padding:6px 14px;border-radius:18px;background:#FFFDF8;pointer-events:none");
      balloon.dataset["photo"] = "soon-balloon";
      balloon.setAttribute("role", "status");
      const bi = document.createElement("span");
      bi.innerHTML = iconSvg("icon.world.soon", null);
      bi.style.cssText = "width:32px;height:32px";
      const bt = document.createElement("b");
      const setTxt = () => (bt.textContent = label("ui.soon.badge"));
      setTxt();
      onLangChange(setTxt);
      balloon.append(bi, bt);
      wrap.appendChild(balloon);
    }
    async function shareCurrent(): Promise<void> {
      if (d.share.needsGate()) {
        const tok = await askParentGate(d.host, d.gate, "share");
        if (!tok) return;
        d.share.grant(tok);
      }
      const blob = await toBlob(current);
      if (!blob) return;
      const r = await d.share.shareImage({ data: blob, mime: "image/jpeg", fileName: neutralFileName(tIx >= 0 ? "kart" : "foto", shots, "image/jpeg") });
      console.info("[photo] share", r.ok ? r.value : r.code);
    }
  }

  // ---- enter/exit ----
  function toggle(): void {
    if (busy) return;
    active = !active;
    root.hidden = !active;
    entry.hidden = active || entryLocked;
    // The game UI (HUD, bottom menu, bubbles) is hidden during the photo: so it does not clash with the photo controls.
    for (const el of Array.from(d.host.children)) {
      if (el !== root && el !== entry && el instanceof HTMLElement) el.style.visibility = active ? "hidden" : "";
    }
    if (active) {
      rig.bounds = d.bounds();
      rig.reducedMotion = d.store.getRoot().player.settings.reducedMotion;
      rig.aspect = d.canvas.clientWidth / Math.max(1, d.canvas.clientHeight);
      rig.enter(d.gameRig.current);
      // Default light: the game's current sky state (K16: the choice applies only for the duration of the photo).
      const root0 = d.store.getRoot();
      const sky = world.skyState(root0, (root0.world as { anchorMs?: number }).anchorMs ?? 0);
      s.phase = sky.phase;
      s.dayPos = PHASE_DAY_POS[sky.phase];
      s.weather = sky.weather;
      saveLight();
      applyLight();
      cam.activate();
      fx ??= new PhotoPostFx(cam.camera, d.engine);
      mark3("ratio", s.ratio);
      mark3("phase", s.phase);
      mark3("filter", s.filterId);
      showFilterName();
      setUiHidden(false);
    } else {
      cam.deactivate();
      restoreLight();
    }
    d.onToggle?.(active);
  }

  return {
    get active() {
      return active;
    },
    toggle,
    setEntryHidden(hidden: boolean): void {
      entryLocked = hidden;
      entry.hidden = active || hidden;
    },
    handleIntent(i: Intent): boolean {
      if (!active) return false;
      if (busy) return true;
      switch (i.type) {
        case "cam.pan":
          rig.pan(i.dx, i.dy);
          break;
        case "cam.zoom":
          rig.zoom(i.scale);
          break;
        case "cam.yaw":
          rig.yaw(i.radians);
          break;
        case "cam.tilt":
          rig.tilt(i.dy);
          break;
        case "tap":
          // Tap on empty space: hide / restore the UI (docs/31 §3.5).
          setUiHidden(!uiHidden);
          break;
        default:
          break;
      }
      return true;
    },
    wheel(deltaY: number): void {
      if (active && !busy) rig.zoom(deltaY < 0 ? 1.1 : 1 / 1.1);
    },
    frame(dt: number, outCamPos: Vec3): void {
      const w = d.canvas.clientWidth;
      const h = d.canvas.clientHeight;
      rig.aspect = w / Math.max(1, h);
      const p = cam.update(dt, w, h);
      fx?.set(post(), currentFrame(), w, h);
      cameraPosition(p, outCamPos);
    },
  };
}
