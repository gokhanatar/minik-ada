import {
  buildRecipe,
  resolveParams,
  runRecipe,
  TRI_BUDGET,
  validateBuilt,
  type Detail,
  type RecipeOutput,
  type StyleIssue,
} from "@minik/geo";
import { composeSheet, ThumbRenderer, type SheetTile } from "./contact";
import { buildPartsSheet } from "./parts";
import { findRecipe, RECIPES, type RecipeEntry } from "./recipes";
import { Viewer, type OverlayFlags } from "./viewer";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

interface State {
  id: string;
  lod: Detail;
  params: Record<string, number>;
  flags: OverlayFlags;
  view: "preview" | "sheet";
}

function readHash(): Partial<State> {
  const q = new URLSearchParams(location.hash.slice(1));
  const out: Partial<State> = {};
  const id = q.get("r");
  if (id) out.id = id;
  const lod = Number(q.get("lod"));
  if (lod === 0 || lod === 1 || lod === 2) out.lod = lod;
  const p = q.get("p");
  if (p) {
    out.params = Object.fromEntries(
      p.split(",").map((kv) => {
        const [k, v] = kv.split(":");
        return [k ?? "", Number(v)];
      }),
    );
  }
  if (q.get("v") === "sheet") out.view = "sheet";
  return out;
}

const initial = readHash();
const state: State = {
  id: findRecipe(initial.id)?.recipe.id ?? RECIPES[0]?.recipe.id ?? "",
  lod: initial.lod ?? 0,
  params: initial.params ?? {},
  flags: { collision: true, footprint: true, sockets: true, scale: true, wire: false },
  view: initial.view ?? "preview",
};

function writeHash(): void {
  const p = Object.entries(state.params)
    .map(([k, v]) => `${k}:${v}`)
    .join(",");
  const q = new URLSearchParams({ r: state.id, lod: String(state.lod) });
  if (p) q.set("p", p);
  if (state.view === "sheet") q.set("v", "sheet");
  history.replaceState(null, "", `#${q.toString()}`);
}

const viewer = new Viewer($("viewport"));
// for inspection from the console
Object.assign(window, { geoStudio: { viewer, state } });

interface Evaluated {
  out: RecipeOutput;
  lods: [RecipeOutput["mesh"], RecipeOutput["mesh"], RecipeOutput["mesh"]];
  tris: [number, number, number];
  issues: StyleIssue[];
  error?: string;
}

function evaluate(entry: RecipeEntry, params: Record<string, number>): Evaluated | { error: string } {
  try {
    const out = buildRecipe(entry.recipe, params, 0);
    const l1 = runRecipe(entry.recipe, params, 1);
    const l2 = runRecipe(entry.recipe, params, 2);
    const issues = validateBuilt(entry.recipe, { lods: [out, l1, l2], meta: out.meta, source: entry.source });
    return { out, lods: [out.mesh, l1.mesh, l2.mesh], tris: [out.tris, l1.tris, l2.tris], issues };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const statusOf = (issues: readonly StyleIssue[]): "ok" | "warn" | "bad" =>
  issues.some((i) => i.level === "error") ? "bad" : issues.length ? "warn" : "ok";

// list status dots are computed once with default parameters
const listStatus = new Map<string, "ok" | "warn" | "bad">();
for (const e of RECIPES) {
  const r = evaluate(e, {});
  listStatus.set(e.recipe.id, "issues" in r ? statusOf(r.issues) : "bad");
}

function renderList(): void {
  const q = ($("search") as HTMLInputElement).value.trim().toLowerCase();
  const ul = $("recipe-list");
  ul.replaceChildren();
  for (const e of RECIPES) {
    if (q && !e.recipe.id.includes(q) && !e.recipe.tags.some((t) => t.includes(q))) continue;
    const li = document.createElement("li");
    li.className = e.recipe.id === state.id ? "active" : "";
    const name = document.createElement("span");
    name.textContent = e.recipe.id.split(".").slice(2).join(".");
    const cat = document.createElement("span");
    cat.className = "cat";
    cat.textContent = e.category;
    const dot = document.createElement("span");
    dot.className = `dot ${listStatus.get(e.recipe.id) ?? "bad"}`;
    const left = document.createElement("span");
    left.append(name, document.createTextNode(" "), cat);
    li.append(left, dot);
    li.onclick = () => select(e.recipe.id);
    ul.append(li);
  }
}

function renderParams(entry: RecipeEntry): void {
  const box = $("params");
  box.replaceChildren();
  const resolved = resolveParams(entry.recipe, state.params);
  const specs = Object.entries(entry.recipe.params);
  if (!specs.length) box.textContent = "Parametre yok.";
  for (const [k, s] of specs) {
    const wrap = document.createElement("div");
    wrap.className = "param";
    const row = document.createElement("div");
    row.className = "row";
    const label = document.createElement("span");
    label.textContent = k;
    const val = document.createElement("strong");
    val.textContent = String(resolved[k]);
    row.append(label, val);
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(s.min);
    input.max = String(s.max);
    input.step = String(s.step);
    input.value = String(resolved[k]);
    input.oninput = () => {
      state.params = { ...resolved, ...state.params, [k]: Number(input.value) };
      val.textContent = input.value;
      schedule(false);
    };
    wrap.append(row, input);
    box.append(wrap);
  }
}

function renderValidator(issues: readonly StyleIssue[], error?: string): void {
  const box = $("validator");
  box.replaceChildren();
  const verdict = document.createElement("div");
  verdict.className = "verdict";
  const dot = document.createElement("span");
  const st = error ? "bad" : statusOf(issues);
  dot.className = `dot ${st}`;
  verdict.append(dot, document.createTextNode(error ? "Reçete hatası" : st === "bad" ? "Geçmedi" : st === "warn" ? "Geçti (uyarılı)" : "Geçti"));
  box.append(verdict);
  const ul = document.createElement("ul");
  ul.className = "issues";
  if (error) {
    const li = document.createElement("li");
    li.className = "error";
    li.textContent = error;
    ul.append(li);
  }
  for (const i of issues) {
    const li = document.createElement("li");
    li.className = i.level;
    li.textContent = `${i.rule} ${i.message}${i.found !== undefined ? ` (bulunan ${i.found}${i.expected ? `, beklenen ${i.expected}` : ""})` : ""}`;
    ul.append(li);
  }
  box.append(ul);
}

function kv(rows: [string, string | Node][]): HTMLElement {
  const dl = document.createElement("dl");
  dl.className = "kv";
  for (const [k, v] of rows) {
    const dt = document.createElement("dt");
    dt.textContent = k;
    const dd = document.createElement("dd");
    if (typeof v === "string") dd.textContent = v;
    else dd.append(v);
    dl.append(dt, dd);
  }
  return dl;
}

function renderDerived(ev: Evaluated, entry: RecipeEntry): void {
  const m = ev.out.meta;
  const f = m.footprint;
  const mask = document.createElement("div");
  mask.className = "mask";
  mask.style.gridTemplateColumns = `repeat(${f.w}, 12px)`;
  for (let z = f.d - 1; z >= 0; z--) {
    for (let x = 0; x < f.w; x++) {
      const s = document.createElement("span");
      if (f.mask[x + z * f.w]) s.className = "on";
      mask.append(s);
    }
  }
  const fp = document.createElement("div");
  fp.append(document.createTextNode(`${f.w} x ${f.d} hücre${f.parityOk ? "" : " (parite uymadı)"}`), document.createElement("br"), mask);
  const box3 = (b: { min: readonly number[]; max: readonly number[] }) => `[${b.min.join(", ")}] .. [${b.max.join(", ")}]`;
  $("derived").replaceChildren(
    kv([
      ["Üçgen", `${ev.tris[0]} / ${ev.tris[1]} / ${ev.tris[2]} (bütçe ${TRI_BUDGET[entry.recipe.sizeClass]})`],
      ["LOD1 oranı", (ev.tris[1] / ev.tris[0]).toFixed(2)],
      ["Görsel sınır", box3(m.visualBounds)],
      ["Yükseklik", `${m.height} U (${(m.height / 16).toFixed(2)} m)`],
      ["Çarpışma", m.collision.map(box3).join("\n") + (m.collisionCoarse ? "\n(kaba)" : "")],
      ["Ayak izi", fp],
      ["Soketler", m.sockets.length ? m.sockets.map((s) => `${s.id} ${s.type} ${s.normal} [${s.pos.join(", ")}]${s.auto ? " oto" : ""}`).join("\n") : "-"],
      ["İşaretler", m.marks.length ? m.marks.map((k) => `${k.kind}:${k.id} [${k.pos.join(", ")}]`).join("\n") : "-"],
      ["Özet", ev.out.hash],
    ]),
  );
  for (const dd of $("derived").querySelectorAll("dd")) dd.style.whiteSpace = "pre-line";
}

let pending = 0;
let refitNext = true;
function schedule(refit: boolean): void {
  refitNext = refitNext || refit;
  if (pending) return;
  pending = requestAnimationFrame(() => {
    pending = 0;
    update(refitNext);
    refitNext = false;
  });
}

function update(refit: boolean): void {
  const entry = findRecipe(state.id);
  if (!entry) return;
  writeHash();
  $("recipe-title").textContent = entry.recipe.id;
  $("recipe-sub").textContent = `${entry.recipe.sizeClass} - ${entry.recipe.interactive ? "etkileşimli (B bandı)" : entry.recipe.themed ? "doğa (D bandı)" : "A bandı"} - ${entry.recipe.tags.join(", ")}`;
  const ev = evaluate(entry, state.params);
  if ("error" in ev && !("out" in ev)) {
    renderValidator([], ev.error);
    return;
  }
  const e = ev as Evaluated;
  viewer.show(e.lods[state.lod], e.out.meta, state.flags, refit);
  renderValidator(e.issues);
  renderDerived(e, entry);
  $("stats").textContent = `LOD${state.lod}: ${e.tris[state.lod]} üçgen - ${e.lods[state.lod].positions.length / 3} köşe`;
  for (const b of document.querySelectorAll<HTMLButtonElement>("#lod-seg button")) b.classList.toggle("on", Number(b.dataset["lod"]) === state.lod);
}

function select(id: string): void {
  if (id !== state.id) state.params = {};
  state.id = id;
  const entry = findRecipe(id);
  if (entry) renderParams(entry);
  renderList();
  schedule(true);
}

// controls
$("search").addEventListener("input", renderList);
for (const b of document.querySelectorAll<HTMLButtonElement>("#lod-seg button")) {
  b.onclick = () => {
    state.lod = Number(b.dataset["lod"]) as Detail;
    schedule(false);
  };
}
const toggles: [string, keyof OverlayFlags][] = [
  ["t-collision", "collision"],
  ["t-footprint", "footprint"],
  ["t-sockets", "sockets"],
  ["t-scale", "scale"],
  ["t-wire", "wire"],
];
for (const [id, key] of toggles) {
  const el = $<HTMLInputElement>(id);
  el.checked = state.flags[key];
  el.onchange = () => {
    state.flags[key] = el.checked;
    schedule(key === "scale");
  };
}
$("reset-params").onclick = () => {
  state.params = {};
  const entry = findRecipe(state.id);
  if (entry) renderParams(entry);
  schedule(false);
};
window.addEventListener("keydown", (ev) => {
  if ((ev.target as HTMLElement).tagName === "INPUT") return;
  if (ev.key === "1" || ev.key === "2" || ev.key === "3") {
    state.lod = (Number(ev.key) - 1) as Detail;
    schedule(false);
  }
});

// contact sheet; `#v=sheet&f=deco.` lays out only the recipes with that prefix (decor catalog review)
const sheetFilter = new URLSearchParams(location.hash.slice(1)).get("f") ?? "";
const SHEET_RECIPES = RECIPES.filter((e) => e.recipe.id.startsWith(sheetFilter));
let thumbs: ThumbRenderer | null = null;
let sheetBuilt = false;
async function buildSheet(): Promise<void> {
  thumbs ??= new ThumbRenderer(384);
  const grid = $("sheet-grid");
  grid.replaceChildren();
  const tiles: SheetTile[] = [];
  let pass = 0;
  for (const entry of SHEET_RECIPES) {
    const ev = evaluate(entry, {});
    if (!("out" in ev)) continue;
    const e = ev as Evaluated;
    const status = statusOf(e.issues);
    if (status !== "bad") pass++;
    const tile: SheetTile = {
      id: entry.recipe.id,
      lod0: await thumbs.render(e.lods[0]),
      lod1: await thumbs.render(e.lods[1]),
      tris: e.tris,
      status,
      issues: e.issues.length,
    };
    tiles.push(tile);
    const el = document.createElement("div");
    el.className = "tile";
    el.title = e.issues.map((i) => `${i.rule} ${i.message}`).join("\n") || "stil doğrulayıcı: temiz";
    const img = document.createElement("div");
    img.className = "img";
    const i0 = new Image();
    i0.src = tile.lod0;
    i0.alt = tile.id;
    const i1 = new Image();
    i1.src = tile.lod1;
    i1.className = "lod1";
    i1.alt = `${tile.id} LOD1`;
    img.append(i0, i1);
    const cap = document.createElement("div");
    cap.className = "cap";
    const idl = document.createElement("div");
    idl.className = "id";
    const dot = document.createElement("span");
    dot.className = `dot ${status}`;
    idl.append(dot, document.createTextNode(tile.id));
    const nums = document.createElement("div");
    nums.className = "nums";
    nums.textContent = `üçgen ${tile.tris.join(" / ")} - ${entry.recipe.sizeClass}`;
    cap.append(idl, nums);
    el.append(img, cap);
    el.onclick = () => {
      setView("preview");
      select(entry.recipe.id);
    };
    grid.append(el);
    await new Promise((r) => setTimeout(r, 0));
  }
  $("sheet-summary").textContent = `${pass} / ${SHEET_RECIPES.length} doğrulayıcıdan geçti`;
  ($("sheet-download") as HTMLAnchorElement).href = await composeSheet(tiles, tiles.length > 60 ? 10 : 5);
  sheetBuilt = true;
}
$("sheet-render").onclick = () => void buildSheet();

/** Dev server endpoint: writes the PNG under tools/geo-studio/out/. */
async function saveToDisk(name: string, dataUrl: string): Promise<string> {
  const r = await fetch(`/__save?name=${encodeURIComponent(name)}`, { method: "POST", body: dataUrl });
  if (!r.ok) throw new Error(`kaydedilemedi (${r.status})`);
  return ((await r.json()) as { path: string }).path;
}
$("sheet-save").onclick = async () => {
  const href = ($("sheet-download") as HTMLAnchorElement).href;
  try {
    $("sheet-summary").textContent = `kaydedildi: ${await saveToDisk("temas-sayfasi.png", href)}`;
  } catch (e) {
    $("sheet-summary").textContent = (e as Error).message;
  }
};
Object.assign(window, { geoStudioSave: saveToDisk });

// Build parts sheet: the tab and view are added in code (60 parts + assembled structures, a single PNG).
const partsTab = document.createElement("button");
partsTab.className = "tab";
partsTab.textContent = "Parçalar";
document.querySelector(".tabs")?.append(partsTab);
const partsView = document.createElement("main");
partsView.className = "view sheet-view";
partsView.hidden = true;
const partsBar = document.createElement("div");
partsBar.className = "sheet-bar";
const partsInfo = document.createElement("span");
partsInfo.className = "muted";
const partsSave = document.createElement("button");
partsSave.textContent = "Diske kaydet (parca-temas.png)";
partsBar.append(partsInfo, partsSave);
const partsImg = new Image();
partsImg.style.maxWidth = "100%";
partsView.append(partsBar, partsImg);
document.body.append(partsView);
let partsUrl = "";
let largeThumbs: ThumbRenderer | null = null;
async function renderParts(): Promise<string> {
  thumbs ??= new ThumbRenderer(384);
  largeThumbs ??= new ThumbRenderer(768);
  partsUrl = await buildPartsSheet(thumbs, largeThumbs, (d, t) => (partsInfo.textContent = `${d} / ${t}`));
  partsImg.src = partsUrl;
  partsInfo.textContent = "hazır";
  return partsUrl;
}
partsSave.onclick = async () => {
  try {
    partsInfo.textContent = `kaydedildi: ${await saveToDisk("parca-temas.png", partsUrl || (await renderParts()))}`;
  } catch (e) {
    partsInfo.textContent = (e as Error).message;
  }
};
partsTab.onclick = () => {
  $("view-preview").hidden = true;
  $("view-sheet").hidden = true;
  partsView.hidden = false;
  for (const t of document.querySelectorAll<HTMLButtonElement>(".tab")) t.setAttribute("aria-selected", String(t === partsTab));
  if (!partsUrl) void renderParts();
};
// automation: generate the sheet and write it as tools/geo-studio/out/parca-temas.png
const geoStudioParts = async (): Promise<string> => saveToDisk("parca-temas.png", await renderParts());
Object.assign(window, { geoStudioParts });
// automation: `#v=sheet&f=deco.&auto=sheet` generates the contact sheet and writes it as out/temas-<önek>.png
if (new URLSearchParams(location.hash.slice(1)).get("auto") === "sheet") {
  const name = `temas-${sheetFilter.replace(/[^a-z0-9]+/g, "") || "hepsi"}.png`;
  void (async () => {
    while (!sheetBuilt) await new Promise((r) => setTimeout(r, 500));
    return saveToDisk(name, ($("sheet-download") as HTMLAnchorElement).href);
  })().then((path) => (document.title = `kaydedildi ${path}`), (e: Error) => (document.title = `hata ${e.message}`));
}
if (new URLSearchParams(location.hash.slice(1)).get("auto") === "parts") {
  void geoStudioParts().then((path) => (document.title = `kaydedildi ${path}`), (e: Error) => (document.title = `hata ${e.message}`));
}

function setView(v: State["view"]): void {
  state.view = v;
  partsView.hidden = true;
  $("view-preview").hidden = v !== "preview";
  $("view-sheet").hidden = v !== "sheet";
  for (const t of document.querySelectorAll<HTMLButtonElement>(".tab")) t.setAttribute("aria-selected", String(t.dataset["view"] === v));
  writeHash();
  if (v === "preview") viewer.engine.resize();
  if (v === "sheet" && !sheetBuilt) void buildSheet();
}
for (const t of document.querySelectorAll<HTMLButtonElement>(".tab")) t.onclick = () => setView(t.dataset["view"] as State["view"]);

select(state.id);
setView(state.view);
