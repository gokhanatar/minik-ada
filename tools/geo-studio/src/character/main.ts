import { ArcRotateCamera, Color3, CreateGround, Engine, StandardMaterial, Vector3, type Scene } from "@babylonjs/core";
import {
  compileOutfit,
  CONTACT_POSES,
  FIT_POSES,
  HAIR_IXS,
  measure,
  measureStatic,
  poseFromKey,
  SKIN_IXS,
  type FitFailure,
  type PartDef,
  type Slot,
} from "@minik/character";
import { cellRgb } from "@minik/geo";
import { CharacterAnimator, CharacterView, type BaseState } from "@minik/render";
import { createStudioScene, hex } from "../scene";

/**
 * Geo Studio character page: live dress-up (slot strip, color, animation, sitting test) and
 * a contact sheet for product owner sign-off (8 outfits x 4 poses, front and 3/4 view).
 */

const defs = import.meta.glob<PartDef>("../../../../packages/content/defs/cpart/*.json", { eager: true, import: "default" });
const PARTS: PartDef[] = Object.values(defs).sort((a, b) => a.id.localeCompare(b.id));
const byId = (id: string) => PARTS.find((p) => p.id === id);
const SLOTS: Slot[] = ["hair", "top", "bottom", "shoes", "hat", "glasses", "bag"];
const REQUIRED = new Set<Slot>(["top", "bottom"]);

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

interface Look {
  parts: Partial<Record<Slot, PartDef>>;
  skin: number;
  hair: number;
}

const look: Look = {
  parts: { hair: byId("cpart.hair.bob_01")!, top: byId("cpart.top.tee_01")!, bottom: byId("cpart.bottom.pants_01")!, shoes: byId("cpart.shoes.sneaker_01")! },
  skin: SKIN_IXS[1]!,
  hair: HAIR_IXS[2]!,
};

function makeScene(engine: Engine): { scene: Scene; cam: ArcRotateCamera; view: CharacterView; shadows: ReturnType<typeof createStudioScene>["lights"]["shadows"] } {
  const { scene, lights, material } = createStudioScene(engine);
  scene.clearColor.set(0.984, 0.961, 0.918, 1);
  const ground = CreateGround("ground", { width: 8, height: 8 }, scene);
  const gm = new StandardMaterial("gm", scene);
  gm.diffuseColor = hex("#FBF5EA");
  gm.specularColor = Color3.Black();
  ground.material = gm;
  ground.receiveShadows = true;
  const cam = new ArcRotateCamera("cam", Math.PI / 2, 1.35, 3.4, new Vector3(0, 0.6, 0), scene);
  cam.fov = 0.5;
  cam.minZ = 0.05;
  const view = new CharacterView(scene, material);
  return { scene, cam, view, shadows: lights.shadows };
}

function compile(l: Look) {
  return compileOutfit({ parts: l.parts, skin: l.skin, colors: { hair: [l.hair] } });
}

// ---------------------------------------------------------------- live view

const engine = new Engine($("viewport"), true, { preserveDrawingBuffer: true, stencil: true });
const live = makeScene(engine);
live.cam.attachControl($("viewport"), true);
live.cam.wheelPrecision = 120;
const anim = new CharacterAnimator(3);
let fixedPose: string | null = null;

function rebuild(): void {
  const t0 = performance.now();
  const m = compile(look);
  const ms = performance.now() - t0;
  live.view.setMesh(m);
  live.shadows.getShadowMap()!.renderList = live.view.mesh ? [live.view.mesh] : [];
  $("stats").textContent = `${m.tris} üçgen, ${m.verts} köşe, 1 çizim çağrısı, derleme ${ms.toFixed(0)} ms` + (m.resolution.hidden.length ? ` - gizli: ${m.resolution.hidden.join(", ")}` : "");
  runFit(m);
  renderSlots();
}

function runFit(m: ReturnType<typeof compile>): void {
  const fails: FitFailure[] = [];
  const worst: Record<string, number> = {};
  const ctx = { combo: "canlı", pose: "", fail: (f: FitFailure) => fails.push(f), worst };
  measureStatic(m, ctx);
  for (const fp of FIT_POSES) measure(m, poseFromKey(fp), { ...ctx, pose: fp.id });
  const box = $("fit");
  box.replaceChildren();
  const head = document.createElement("div");
  head.className = "fit-line";
  head.textContent = fails.length ? `${fails.length} hata` : "20 poz: 0 hata";
  box.append(head);
  for (const [k, v] of Object.entries(worst)) {
    const d = document.createElement("div");
    d.className = "fit-line";
    d.textContent = `${k}: ${v.toFixed(2)}`;
    box.append(d);
  }
  for (const f of fails.slice(0, 12)) {
    const d = document.createElement("div");
    d.className = "fit-line";
    d.textContent = `${f.measure} ${f.value.toFixed(2)} ${f.pose} ${f.where}`;
    box.append(d);
  }
}

function swatch(ix: number, on: boolean, fn: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  const [r, g, bl] = cellRgb(ix & 15, ix >> 4);
  b.style.background = `rgb(${r},${g},${bl})`;
  if (on) b.className = "on";
  b.onclick = fn;
  return b;
}

function renderSlots(): void {
  const box = $("slots");
  box.replaceChildren();
  for (const slot of SLOTS) {
    const h = document.createElement("h3");
    h.textContent = slot;
    const chips = document.createElement("div");
    chips.className = "chips";
    const opts: (PartDef | null)[] = [...(REQUIRED.has(slot) ? [] : [null]), ...PARTS.filter((p) => p.slot === slot)];
    for (const p of opts) {
      const b = document.createElement("button");
      b.textContent = p ? p.id.split(".")[2]!.replace(/_\d+$/, "") : "-";
      if ((look.parts[slot] ?? null) === p) b.className = "on";
      b.onclick = () => {
        if (p) look.parts[slot] = p;
        else delete look.parts[slot];
        rebuild();
      };
      chips.append(b);
    }
    box.append(h, chips);
  }
  for (const [label, list, key] of [
    ["ten", SKIN_IXS, "skin"],
    ["saç rengi", HAIR_IXS, "hair"],
  ] as const) {
    const h = document.createElement("h3");
    h.textContent = label;
    const sw = document.createElement("div");
    sw.className = "swatches";
    for (const ix of list) sw.append(swatch(ix, look[key] === ix, () => ((look[key] = ix), rebuild())));
    box.append(h, sw);
  }
}

const ANIMS: [string, BaseState | "wave"][] = [
  ["boşta", "idle"],
  ["yürü", "walk"],
  ["koş", "run"],
  ["otur", "sit"],
  ["zıpla", "jump"],
  ["el salla", "wave"],
];
for (const [label, st] of ANIMS) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = () => {
    fixedPose = null;
    if (st === "wave") anim.setWaving(true);
    else {
      anim.setWaving(false);
      anim.setState(st);
    }
  };
  $("anim-seg").append(b);
}
const poseSel = document.createElement("select");
poseSel.append(new Option("poz: (animasyon)", ""));
for (const fp of FIT_POSES) poseSel.append(new Option(fp.id.replace("pose.fit.", ""), fp.id));
poseSel.onchange = () => (fixedPose = poseSel.value || null);
$("pose-seg").append(poseSel);

let last = performance.now();
engine.runRenderLoop(() => {
  const now = performance.now();
  const dt = Math.min(50, now - last);
  last = now;
  const fp = fixedPose ? FIT_POSES.find((p) => p.id === fixedPose) : null;
  live.view.applyPose(fp ? poseFromKey(fp) : anim.update(dt));
  live.scene.render();
});
window.addEventListener("resize", () => engine.resize());
rebuild();

// ---------------------------------------------------------------- contact sheet

const OUTFITS: { name: string; ids: string[]; skin: number; hair: number }[] = [
  { name: "kısa saç + tişört + pantolon + spor + kep", ids: ["hair.crop", "top.tee", "bottom.pants", "shoes.sneaker", "hat.cap"], skin: 1, hair: 2 },
  { name: "küt + elbise + sandalet + bant + yuvarlak", ids: ["hair.bob", "top.dress", "shoes.sandal", "hat.band", "glasses.round"], skin: 4, hair: 0 },
  { name: "uzun + kazak + etek + bot + bere + çapraz", ids: ["hair.long", "top.sweater", "bottom.skirt", "shoes.boot", "hat.beanie", "bag.cross"], skin: 0, hair: 4 },
  { name: "at kuyruğu + çizgili + şort + spor + güneş + bel", ids: ["hair.ponytail", "top.stripe", "bottom.shorts", "shoes.sneaker", "glasses.sun", "bag.belt"], skin: 6, hair: 3 },
  { name: "topuz + gömlek + kapri + çizme + hasır", ids: ["hair.bun", "top.shirt", "bottom.capri", "shoes.rainboot", "hat.straw"], skin: 2, hair: 6 },
  { name: "kıvırcık + atlet + bol + sandalet + kare", ids: ["hair.curly", "top.tank", "bottom.wide", "shoes.sandal", "glasses.square"], skin: 7, hair: 1 },
  { name: "kısa saç + gömlek + bol + bot + bere + çapraz", ids: ["hair.crop", "top.shirt", "bottom.wide", "shoes.boot", "hat.beanie", "bag.cross"], skin: 5, hair: 7 },
  { name: "uzun + tişört + etek + çizme + hasır + yuvarlak + bel", ids: ["hair.long", "top.tee", "bottom.skirt", "shoes.rainboot", "hat.straw", "glasses.round", "bag.belt"], skin: 3, hair: 5 },
];

const ANGLES: [string, number][] = [
  ["ön", 90],
  ["3/4", 50],
];

async function buildSheet(): Promise<string> {
  const size = 300;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const eng = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, false);
  const sc = makeScene(eng);
  const cols = CONTACT_POSES.length * ANGLES.length;
  const capH = 22, pad = 8, headH = 44, labelW = 0;
  const W = labelW + cols * (size + pad) + pad;
  const H = headH + OUTFITS.length * (size + capH + pad) + pad;
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const g = out.getContext("2d")!;
  g.fillStyle = "#FBF5EA";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#4A3F3A";
  g.font = "bold 18px Segoe UI, sans-serif";
  g.fillText("Minik Ada - karakter temas sayfası (8 kıyafet x 4 poz: dinlenme, oturma, el sallama, öne eğilme; ön ve 3/4)", pad, 28);
  let fails = 0;
  for (let r = 0; r < OUTFITS.length; r++) {
    const o = OUTFITS[r]!;
    const parts: Partial<Record<Slot, PartDef>> = {};
    for (const id of o.ids) {
      const p = PARTS.find((q) => q.id.startsWith(`cpart.${id}_`));
      if (p) parts[p.slot] = p;
    }
    const m = compile({ parts, skin: SKIN_IXS[o.skin]!, hair: HAIR_IXS[o.hair]! });
    const fl: FitFailure[] = [];
    for (const fp of FIT_POSES) measure(m, poseFromKey(fp), { combo: o.name, pose: fp.id, fail: (f) => fl.push(f), worst: {} });
    fails += fl.length;
    sc.view.setMesh(m);
    sc.shadows.getShadowMap()!.renderList = sc.view.mesh ? [sc.view.mesh] : [];
    const y0 = headH + r * (size + capH + pad);
    g.fillStyle = "#4A3F3A";
    g.font = "bold 13px Segoe UI, sans-serif";
    g.fillText(`${r + 1}. ${o.name}  (${m.tris} üçgen, oturma testi ${fl.length} hata)`, pad, y0 + 15);
    let c = 0;
    for (const pid of CONTACT_POSES) {
      const fp = FIT_POSES.find((p) => p.id === pid)!;
      for (const [, deg] of ANGLES) {
        sc.view.applyPose(poseFromKey(fp));
        const sitting = pid.includes("sit");
        sc.cam.target = new Vector3(0, sitting ? 0.42 : 0.62, 0);
        sc.cam.alpha = (deg * Math.PI) / 180;
        sc.cam.beta = 1.38;
        sc.cam.radius = 3.3;
        await sc.scene.whenReadyAsync();
        sc.scene.render();
        sc.scene.render();
        const img = await loadImage(canvas.toDataURL("image/png"));
        const x0 = labelW + pad + c * (size + pad);
        g.fillStyle = "#FFFDF8";
        g.fillRect(x0, y0 + capH, size, size);
        g.drawImage(img, x0, y0 + capH, size, size);
        c++;
      }
    }
  }
  // column headers
  g.font = "12px Segoe UI, sans-serif";
  g.fillStyle = "#8C7F77";
  let c = 0;
  for (const pid of CONTACT_POSES) for (const [an] of ANGLES) g.fillText(`${pid.replace("pose.fit.", "")} / ${an}`, labelW + pad + (c++) * (size + pad) + 4, headH - 4);
  eng.dispose();
  $("sheet-summary").textContent = `${OUTFITS.length} kıyafet, toplam oturma hatası ${fails}`;
  return out.toDataURL("image/png");
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
}

async function saveToDisk(name: string, dataUrl: string): Promise<string> {
  const r = await fetch(`/__save?name=${encodeURIComponent(name)}`, { method: "POST", body: dataUrl });
  if (!r.ok) throw new Error(`kaydedilemedi (${r.status})`);
  return ((await r.json()) as { path: string }).path;
}

let sheetUrl = "";
async function renderSheet(): Promise<void> {
  $("sheet-summary").textContent = "üretiliyor...";
  sheetUrl = await buildSheet();
  ($("sheet-download") as HTMLAnchorElement).href = sheetUrl;
  const img = new Image();
  img.src = sheetUrl;
  $("sheet-img").replaceChildren(img);
}
$("sheet-render").onclick = () => void renderSheet();
$("sheet-save").onclick = async () => {
  if (!sheetUrl) await renderSheet();
  try {
    $("sheet-summary").textContent = `kaydedildi: ${await saveToDisk("karakter-temas.png", sheetUrl)}`;
  } catch (e) {
    $("sheet-summary").textContent = (e as Error).message;
  }
};

function setView(v: "live" | "sheet"): void {
  $("view-live").hidden = v !== "live";
  $("view-sheet").hidden = v !== "sheet";
  if (v === "live") engine.resize();
  if (v === "sheet" && !sheetUrl) void renderSheet();
}
for (const t of document.querySelectorAll<HTMLButtonElement>(".tab[data-view]")) t.onclick = () => setView(t.dataset["view"] as "live" | "sheet");
Object.assign(window, { charStudio: { look, rebuild, renderSheet, saveSheet: () => saveToDisk("karakter-temas.png", sheetUrl), anim } });
if (location.hash === "#sheet") setView("sheet");
