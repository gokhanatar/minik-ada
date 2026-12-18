# 30 — Sharing

> Scope: **1.0** = system share sheet (behind the parent gate), share card templates, offline Blueprint codes (text / QR / file), Blueprint import validator. **1.1–1.2** = sharing the orbit clip, new card templates. **Online (1.5)** = publishing Blueprints to friends. **1.6** = deep links for public islands. **2.0** = Blueprint marketplace (Coins (Sikke) only; outside the scope of this file).

---

## 1. Purpose and principles

1. **No cropping needed.** With a single tap the player gets a branded image at the right aspect ratio, ready to share.
2. **One exit gate.** Everything that leaves the game (images, Blueprint codes, files) goes through a single path: `ShareGateway` -> parent gate -> system share sheet. There are no social network SDKs.
3. **Outgoing content is reviewable.** Before the share sheet opens, the parent sees a preview of exactly what will leave.
4. **Sharing produces no personal data.** Images and Blueprint codes contain no player ID, device ID, location or timestamp (EXIF included).
5. **Everything incoming is untrusted.** Blueprint codes, QR codes and files are not written to state until they pass the size, format, schema, budget and name filters.
6. **Sharing is never rewarded.** There is no "share and earn Coins". Creating the first share card is a "Wow!" moment (14) and is stuck into the Island Notebook; whether the card is actually sent out is neither measured nor rewarded.
7. **The same validator.** The 1.0 Blueprint import validator is pure `core` code; in 1.5 it runs unchanged inside Cloud Functions.

---

## 2. Decisions

| Decision | Consequence in this file |
|---|---|
| K0, K10 | In 1.0 the only social output is photos / cards / Blueprint codes. No server, no short codes, no links. |
| K2 | Card aspect ratios are device-independent: 9:16, 1:1, 4:5, 16:9. |
| K6, plan §4.9 | Blueprint = MessagePack + deflate; 150 parts is about 2–4 KB. |
| K8 | All positions/angles/scales in a Blueprint are integers; ranges are checked on import. |
| K12 | No social network SDKs; only the system share sheet. |
| K14, plan §5.4 | External sharing and import/export sit behind the parent gate. Cards contain no clickable external links. |
| K17 | Card texts are ICU keys; sentences are never assembled from fragments. |
| K18 | A card's identity can also be carried by the emblem; there is a text-free card template. |
| K19 | Card ornaments and the watermark are generated from the game's geometry language. |
| Plan §3.13 (G0) | In 1.0 the card carries only the game name + emblem; no links/URLs/store links; deep links are 1.5+. QR codes are only displayed; QR scanning and camera permission do not exist in 1.0. |
| Plan §7.10 | Blueprint sharing is an offline code/QR/file; in 1.5 the import validator also runs on the server. |

---

## 3. Rules and flows

### 3.1 Scope line

| Item | 1.0 | 1.1–1.2 | 1.5 | 1.6 |
|---|---|---|---|---|
| Save photo to the in-game album | yes, ungated | yes | yes | yes |
| Save photo/card to the device gallery | yes, parent gate | yes | yes | yes |
| System share sheet | yes, parent gate | yes | yes | yes |
| Share card templates | 8 templates | +seasonal templates | yes | yes |
| Blueprint code: text (copy/paste) | yes | yes | yes | yes |
| Blueprint code: QR (single frame / multi-frame) | yes | yes | yes | yes |
| Blueprint file `.minikplan` | yes | yes | yes | yes |
| Orbit clip sharing | no | yes (docs/31) | yes | yes |
| Publishing Blueprints to friends | no | no | yes | yes |
| Deep links | no | no | no | yes (`public` islands only) |
| Short share code (stored on the server) | no | no | yes (friend circle) | yes |

### 3.2 External sharing flow (1.0)

```
[Photo mode output | Creation card | Blueprint]
   -> "Share" button (paper plane pictogram)
   -> Preview: exactly the image/code that will leave
   -> Parent gate (docs/42 §3.3; skipped if passed within the last 5 min)
   -> Output choice:  [Save to gallery] [Share...] [Save as file]
   -> Platform call (Share / Filesystem)
   -> Return: success / cancel / error  -> neutral feedback
```

Rules:

1. The parent gate comes **after the preview** and before the platform call. A child can create the card and save it to the album; taking it off the device requires an adult.
2. If the gate fails, the card is not lost; it waits on the "waiting to be shared" shelf in the in-game album.
3. If the share sheet is cancelled, no error is shown. Because the iOS and Android share sheets do not reliably report the chosen target, "which app it was shared to" is neither stored nor asked.
4. The share text (the caption next to the image) is **empty** in 1.0: the image goes alone. No store link is added (external link ban). The game name is inside the image.
5. The image file is written to a temporary directory and deleted when the share returns and on every launch.
6. All metadata is stripped from the image: no EXIF, GPS, device model, software tag or creation time is written.
7. The file name is neutral: `minik-ada-kart-0001.png`. The island name or nickname never goes into the file name.

**`Share` platform interface (docs/46 platform layer)**

```
interface Share {
  canShare(kind: "image" | "file" | "text"): boolean
  shareImage(input: { path: string, mime: "image/png" | "image/jpeg" }): Promise<Result<ShareOutcome>>
  shareFile(input: { path: string, mime: string, displayName: string }): Promise<Result<ShareOutcome>>
  copyText(text: string): Promise<Result<void>>          // clipboard
  saveToGallery(input: { path: string }): Promise<Result<void>>   // add-only permission
}
type ShareOutcome = "completed" | "dismissed" | "unknown"
```

| Implementation | Behavior |
|---|---|
| iOS | `UIActivityViewController`; add-only permission for the gallery (full library access is never requested) |
| Android | `ACTION_SEND` + `FileProvider`; `MediaStore` for the gallery (no permission needed on Android 10+) |
| Web fake | Uses `navigator.share` if available, otherwise a download; records calls in tests |

`ShareGateway` (services layer) wraps `Share`: it produces the preview, invokes the parent gate, strips metadata, manages the temporary file and writes the analytics event (docs/43: `share_card_create`, `share_gate_pass`, `share_sheet_open`).

### 3.3 Share card templates

Card = photo mode output (or an automatically captured frame) + a template layer. A template is a **data definition** (`content/share/cards/*.json`); a new template = a new definition, no code.

| ID | Subject | Automatic frame | Title key (Turkish copy) | Ratios |
|---|---|---|---|---|
| `share.card.island_welcome_01` | whole island | overview camera, 45° tilt, sunset | "{islandName}" + subtitle "Hoş geldin" ("Welcome") | 9:16, 1:1, 4:5, 16:9 |
| `share.card.creation_made_01` | single creation | focused on the creation, 35° orbit, neutral background | "Ben yaptım" ("I made this") + subtitle "{creationName}" | 9:16, 1:1, 4:5 |
| `share.card.character_01` | character | close-up, selected pose | "{islandName}" (no subtitle) | 9:16, 1:1, 4:5 |
| `share.card.zone_01` | tagged zone | fitted to the zone's bounding box | "Minik köşem" ("My little corner") | 9:16, 1:1, 16:9 |
| `share.card.before_after_01` | 2 Island Diary frames | two diary entries side by side / stacked | "Bir zamanlar / Şimdi" ("Once / Now") | 9:16, 1:1 |
| `share.card.plan_qr_01` | Blueprint + QR | creation render + QR (if it fits in a single frame) | "Sen de kur" ("Build it too") + "{creationName}" | 9:16, 1:1 |
| `share.card.milestone_01` | AS / Master Work / collection page | celebration frame | "Yeni bir adım" ("A new step") | 9:16, 1:1 |
| `share.card.emblem_only_01` | text-free | any frame | no text; emblem + game mark | 9:16, 1:1, 4:5, 16:9 |

**Template rules**

1. **Suffix-free sentences.** A variable is never placed where it would need a Turkish suffix. The pattern "Gökhan'ın Adasına Hoş Geldin" ("Welcome to Gökhan's Island") is not used (the possessive and dative suffixes vary with the name, and K17 bans assembling sentences). The variable stands bare on its own line; the fixed sentence is on a separate line.
2. Variables come only from shareable text surfaces: `islandName`, `creationName` (docs/32 §3.1). Local labels cannot appear on a card.
3. If the variable's `nameStatus` is not `local_ok` or `picker_ok`, or the device is in Kid Mode, the **emblem** is printed instead of text; every template must have an emblem layout.
4. Safe area: 6% margin from the edges at every ratio; at 9:16 no important element goes in the top 12% or bottom 18% (UI overlays of target apps).
5. Text: at most 2 lines + automatic shrinking; overflow is checked by the layout scan (docs/45).
6. Watermark: game mark (pictogram) + the text "Minik Ada" at the bottom right. On/off is a photo mode setting (docs/31 §3.9); on by default. The watermark is not a clickable link.
7. Output resolution comes from the presets in the docs/31 §3.10 table; the card layer is composited on a 2D canvas at the target resolution.
8. Color: a template cannot use colors outside the palette (style validator, docs/35).
9. Template titles are pre-written sentences; the player **picks** a title, never types one (docs/31 §3.8).

**Sample template definition**

```json
{
  "id": "share.card.creation_made_01",
  "ver": 1,
  "ratios": ["9:16", "1:1", "4:5"],
  "autoShot": { "preset": "photo.preset.orbit_focus_01", "phase": "day" },
  "layers": [
    { "type": "photo", "fit": "cover" },
    { "type": "band", "anchor": "bottom", "heightPct": 22, "paletteIndex": 3, "cornerRadius": 28 },
    { "type": "text", "key": "share.card.creation_made_01.title", "anchor": "band.top", "maxLines": 1, "style": "title" },
    { "type": "name", "source": "creationName", "fallback": "emblem", "anchor": "band.center", "maxLines": 1, "style": "subtitle" },
    { "type": "watermark", "anchor": "bottom-right" }
  ],
  "unlock": { "type": "always" }
}
```

### 3.4 Blueprint sharing: three carriers, one envelope

A Blueprint (docs/14) is placed in a single binary **envelope**; the text code, QR code and file are three carriers of the same envelope.

**Envelope (`MNKP`)**

| Section | Size | Content |
|---|---|---|
| `magic` | 4 bytes | ASCII `MNKP` |
| `envVer` | 1 byte | envelope version, `1` in 1.0 |
| `flags` | 1 byte | bit0: has drawing data; bit1: has moving parts; bit2: has nested modules |
| `payloadLen` | 4 bytes (LE) | compressed payload length |
| `payload` | variable | MessagePack(Blueprint) + raw deflate |
| `crc32` | 4 bytes (LE) | CRC-32 over `magic..payload` |

**Not** in the envelope: `playerId`, `deviceId`, timestamps, thumbnails (to save space and avoid carrying untrusted images; the thumbnail is regenerated on the receiving side), baked meshes (re-baked on the receiving side).

**Carriers**

| Carrier | Format | When | Limit |
|---|---|---|---|
| Text code | `MNK1.` + Base64url(envelope), unpadded | always; meant for **copy/paste**, not typing by hand | at most 24,000 characters |
| Single-frame QR | the text above, byte mode, error correction M | text <= 1,000 characters | QR version <= 27 |
| Multi-frame QR | per frame `MNK1/<k>/<n>/<crc8>/` + a slice of the text; an on-screen sequence cycling at 4 frames/s | text > 1,000 characters | at most 8 frames |
| File | the envelope itself, extension `.minikplan`, MIME `application/x-minik-plan` | always; the only reliable path for large Blueprints | at most 64 KB |

Selection rule (automatic on the export screen): if the text is <= 1,000 characters, all three carriers are offered. Between 1,000 and 8,000 characters: text + multi-frame QR + file. Above 8,000: text + file (no QR). The UI shows each carrier as a pictogram (clipboard, square pattern, paper).

Expected sizes: a 40-part creation is about 0.7–1.2 KB -> most fit in a single QR. 150 parts is about 2–4 KB -> 4–6 frames. 300 parts (v1.2) -> file or text.

**Using the Blueprint QR on a card:** `share.card.plan_qr_01` is offered only for Blueprints that fit in a single frame; otherwise the template does not appear in the list and file sharing is suggested.

### 3.5 Blueprint export flow

1. Workshop Blueprint shelf or the creation's context ring -> "Share".
2. Precondition check: the creation is in the "Finish" state (a draft Blueprint cannot be exported; unsupported parts are allowed).
3. Name check: if `nameStatus` is not acceptable, no name is written to the envelope, only the emblem.
4. The envelope is generated (worker) and the carrier options are shown.
5. Parent gate.
6. Chosen carrier: `copyText` / QR screen (display only; the gate is still required, because data leaves to another device) / `shareFile` / card.

### 3.6 Blueprint import flow

Entry points (all under World -> "Get Blueprint", behind the parent gate):

| Entry | Path | Permission |
|---|---|---|
| Paste from clipboard | "Paste" button; the clipboard is read only on this tap | no permission needed (iOS shows its paste notice) |
| Scan QR (1.5+) | camera preview; progress ring for multi-frame codes (k/n) | camera permission, on first use, behind the gate. Not in 1.0 (G0: QR codes are only displayed) |
| From a QR image (1.5+) | pick an image via the system photo picker | no permission needed; not in 1.0 (no QR scanning) |
| Open file | system file picker or "open with" from another app | no permission needed |

Opening a `.minikplan` from another app: the app opens, the file is copied to a temporary area and the **parent gate** is shown; if it is not passed, the file is deleted.

**Validation pipeline (fixed order; stops at the first failure)**

| # | Step | Rejection reason code |
|---|---|---|
| 1 | Carrier limit: text <= 24,000 chars, file <= 64 KB, QR frame count <= 8 | `too_large` |
| 2 | Prefix/`magic` and `envVer` recognized | `not_a_plan` / `newer_envelope` |
| 3 | CRC-32 matches (for multi-frame codes, also the per-frame crc8) | `corrupt` |
| 4 | Inflate, output cap 512 KB (decompression bomb protection) | `too_large` |
| 5 | MessagePack decode: depth <= 8, array/map element count <= 4,096, string <= 256 bytes | `corrupt` |
| 6 | Zod schema (`Blueprint`, docs/47) | `schema` |
| 7 | `formatVer` <= supported; `contentVer` <= the app's content version | `newer_format` / `newer_content` |
| 8 | Range check: positions inside the size box, angle 0–359, scale step valid for its class, color/palette indices in range | `out_of_range` |
| 9 | Asset resolution: same version -> remap -> legacy mesh -> placeholder (plan §4.9). No asset ever drops a Blueprint for being "unknown" | — (warning: `legacy_parts`) |
| 10 | Budget: part count <= absolute technical cap, size box, moving parts <= 8, module nesting depth <= 3 | `over_budget` |
| 11 | Connection graph: edges point to existing parts; support BFS; no cyclic module references | `bad_graph` |
| 12 | Drawing data: 64x64, valid palette indices, drawing count <= 8 | `bad_drawing` |
| 13 | Name: local filter (docs/32 §3.5) -> if it fails, the name is dropped and the emblem stays; in Kid Mode the name is always hidden | — (warning: `name_dropped`) |
| 14 | `hash` is recomputed; if it does not match the envelope's value, the Blueprint is still accepted but `hash` is replaced with the local value | — |
| 15 | Re-bake + thumbnail generation (worker) | `bake_failed` |

Result screen (illustrated): Blueprint preview, part count, **list of missing recipes** ("3 parts missing" + a picture of what unlocks each missing one, plan §4.9), legacy part warning. Buttons: "Put on shelf" / "Cancel".

An accepted Blueprint is written to the Blueprint shelf with `origin: "imported"`. Putting it on the shelf is always free; the conditions for **building** it on the island (recipe ownership, Workshop budget) are in docs/14. An imported Blueprint can be opened in the Free Workshop at no cost.

**A Blueprint with unsupported parts** (parts unreachable by the BFS in step 11) is not rejected; it goes onto the shelf as a "draft" and opens in the editor with purple ghosts (plan §4.4 behavior).

### 3.7 Island file (`.minik`) sharing

Exporting/importing island backups/snapshots is the subject of docs/41. The `ShareGateway` in this file routes them through the same gate; the only differences are the MIME type (`application/x-minik-island`) and size.

### 3.8 In-game album and gallery

- Photo mode output lands in the **in-game album** first (docs/31 §3.11). Deleting from the album does not affect the copy in the device gallery.
- "Save to gallery" sits behind the parent gate: the moment an image reaches the device's shared storage, it leaves the game's control.
- Only **add** permission is requested for saving to the gallery; the library is never read.

### 3.9 Target design for the online era (1.5+)

| Item | Design |
|---|---|
| Publishing Blueprints to friends (1.5) | The Blueprint envelope is uploaded to `plans-incoming/{playerId}/{planId}.minikplan` (Storage rule: owner + `publishPlans` consent + 64 KB + `application/x-minik-plan` + audience metadata) -> the `planPublish` Storage trigger runs steps 1–14 of the §3.6 pipeline **with the same code** -> the name passes the server filter -> `publishedBlueprints/{planId}` metadata is written -> only an APPROVED Blueprint becomes visible, and only to friends. The thumbnail sent by the client is not used; the server or the receiver generates it. Details in §3.9.1. |
| Short code (1.5) | A 10-character Blueprint ID stored on the server; resolves only within the friend circle. The offline envelope format stays unchanged and always works. |
| Deep link (1.6) | Only for the `public` island of a verified `adult` profile. Link = an unguessable 128-bit token; the owner revokes it with a single tap; after revocation the old link returns `not_found`. No link can be generated for a child profile. An app opened from a link shows the parent gate before the visit (content from an external source). |
| Link/QR on the card (1.6) | Only for islands with a deep link, optional. |
| Publishing rate limit | account age >= 7 days; 5 Blueprint publications per day (docs/33 §3.6) |
| Withdrawal | the owner withdraws immediately; copies **already saved** to friends' shelves remain (local data); the server copy is deleted |

The Blueprint publishing methods on the `SocialService` side (`publishPlan`, `unpublishPlan`, `listPublishedPlans`, `listFriendPlans`) are defined in 1.0 and return `unavailable` (empty lists) in `LocalSocialService` (the docs/29 §3.5 rules apply). Capability flag: `publishPlans` (online + publishing consent).

#### 3.9.1 Blueprint publishing: implementation (B4, behind `VITE_ONLINE` + `online.publish`)

**Flow (client):** World > Blueprints > "Publish" (`online.publish` panel) -> pick a Blueprint -> preview (the thumbnail is generated LOCALLY, ref `-<creationId>`; it never goes to the server, SHR-C05) -> publish -> status: **pending / published / rejected / under review** (under review = a Blueprint hidden after a report, not a wait; status shown in World; no notifications; for a pending Blueprint the panel polls every 4 s) -> "Remove" (immediate). The "share online" button in photo review opens the same flow: with the share online button, the photo itself does NOT go to the server; only the separate "send to showcase" button (weekly showcase, B5, docs/28 §3.7.1) sends the raw in-game capture as a ≤ 640 px JPEG, without metadata, to human review, and there is NO link open to the outside network (deep links are 1.6, only for a `public` adult island); online sharing = publishing Blueprints to friends. The system share sheet (parent gate) stays as it is.

**Name and gate by age band (ADR 0010):**

| Band | Name | Gate / consent | Server decision |
|---|---|---|---|
| Under 13 (and `audienceMode = kids`) | NONE: emblem only (`ad = null` in the Blueprint body, until a closed-set name enters the wire format as an ID) | parental consent scope `publishPlans` (verified VPC) + parent gate (`share`) | an unnamed Blueprint is automatically `approved`; a named Blueprint is rejected with `name_not_allowed` |
| 13-17 | NONE (closed set) | scope `publishPlans`; no gate | same |
| Adult | free-text name (optional, an "add name" toggle in the UI); `moderationCheck` (server filter) runs first, a rejected name is never uploaded | own consent (scope) | a named Blueprint goes to human review (`pending`, queue `plan_<id>`, P3); an unnamed Blueprint is automatically `approved` |

**Server-authoritative checks (`planPublish`, the client is not trusted):** upload consent (`publishPlans`, also in the Storage rule), account age >= 7 days, 5 publications per day (rate limit; retries do not consume quota), size <= 64 KB, envelope/CRC/schema/part budget/name filter (the §3.6 pipeline, same code as `core`), name ban for under-13 + 13-17, `public` only for verified adults and always with human review; if a `planId` collides with another profile's Blueprint, the document is not taken over (`plan_id_taken`). `publishedBlueprints` and the Blueprint file are visible to friends ONLY while `approved` (Firestore + Storage rules, tested on the emulator); the owner sees every status. The rejection reason reaches the owner as a CATEGORY (`name | plan | limit | consent | review`; no raw codes or free-text explanations). Withdrawal via `planUnpublish`: the blob, the document and any open review record are deleted.

**Wire contract:** `packages/schema/src/plan-wire.ts` (`planList({scope: mine|friends})`, `planUnpublish({planId})`, path/type constants). Free-text Blueprint names are never sent to an under-13 viewer (`planList` friends scope).

---

## 4. Data

```json
{
  "Blueprint": {
    "formatVer": 1,
    "contentVer": "1.0.0",
    "name": "Rüya Fenerim",
    "emblem": { "glyphs": ["emblem.glyph.wave_01", "emblem.glyph.tower_01", "emblem.glyph.star_01"], "bg": 7 },
    "parts": [
      { "a": "part.basic.cylinder_01", "v": 1, "p": [0, 0, 0], "r": [0, 0, 0], "s": [4, 12, 4], "c": [14], "g": 0, "h": {} }
    ],
    "graph": [[0, 1, "socket"], [1, 2, "surface"]],
    "anim": [{ "part": 5, "behavior": "anim.spin_01", "param": 2 }],
    "drawings": [],
    "modules": [],
    "budget": { "parts": 9, "cost": 41 },
    "hash": "b3a1c9e27f104d55"
  },
  "PlanShelfEntry": {
    "planId": "pl_0012",
    "origin": "own | imported | sample | friend",
    "nameStatus": "local_ok",
    "missingRecipes": ["research.curved_parts_01"],
    "legacyParts": 0,
    "importedAt": 0
  },
  "ShareRecord": {
    "kind": "card | photo | plan_text | plan_qr | plan_file | island_file",
    "templateId": "share.card.creation_made_01",
    "ratio": "9:16",
    "outcome": "completed | dismissed | unknown"
  }
}
```

- The sample name "Rüya Fenerim" means "My Dream Lighthouse".
- Field names in the envelope are short (`a, v, p, r, s, c, g, h`) so that it fits in a QR code. Their meanings: asset ID, asset version, position (sub-unit integer), rotation (integer degrees), scale (integer multiple of 0.25 steps: 4 = 1.0), color channels, group, shape handle values.
- `ShareRecord` is not written to the save; it is only the set of fields of the analytics event (docs/43).
- Asset IDs are not written to the envelope as full strings but as indices into a **dictionary table** at the start of the envelope (repeated IDs appear only once).

---

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Share sheet could not open | platform error, file could not be written | space check in the temporary directory | `Share` -> `internal` | the card stays in the album; "that didn't work" sound; diagnostic log |
| Gallery permission denied | the user declined | permission is requested only behind the gate, at the moment of use | `denied` | the share sheet option remains available; redirect to settings only in the parent area |
| Pasted text is not a Blueprint | wrong clipboard content | prefix check | step 2 | "this is not a Blueprint" pictogram; clipboard content is not stored |
| Code truncated (trimmed by a messaging app) | long text | CRC; file suggested above 8,000 chars | step 3 | "arrived incomplete" pictogram + "ask for it as a file" suggestion (parent area text) |
| Missing frame in a multi-frame QR | the camera missed it | the sequence loops forever; per-frame `k/n` | set of collected frames | the progress ring shows the missing slices; scanning continues |
| Decompression bomb | malicious file | output cap 512 KB | step 4 | rejected with `too_large`; memory allocation never exceeds the cap |
| Blueprint from a newer version | the receiving app is outdated | `formatVer`/`contentVer` | step 7 | "update" pictogram; the Blueprint is not stored |
| Removed asset | content changed | permanent IDs + remap | step 9 | legacy mesh or placeholder; the Blueprint is accepted |
| Over-budget Blueprint | tampered | absolute cap | step 10 | rejected with `over_budget` |
| Baking fails | memory, unexpected geometry | worker + timeout | step 15 | the Blueprint does **not** go onto the shelf; envelope hash in the diagnostic log |
| Blueprint with an inappropriate name | external source | local filter | step 13 | the name is dropped, the emblem stays |
| Card text overflows | long name | 24-grapheme limit + shrinking | layout scan | 2 lines + minimum shrink; if it still overflows, the emblem layout instead of clipping |
| Temporary files accumulate | a share was interrupted | cleanup at launch | directory size | the temporary directory is emptied |

---

## 6. Tests and acceptance criteria

**Unit / property**

- Round trip: random valid creation -> envelope -> text -> envelope -> Blueprint; resulting `hash` is equal (fast-check, 10,000 samples).
- Multi-frame QR: slice -> shuffle -> reassemble = original text; reassembly is rejected when a frame is missing.
- Fuzzing: random bytes of the envelope are corrupted -> the validator never throws, never allocates more than 512 KB and always returns a defined rejection code.
- At least one golden file per rejection code (`tests/fixtures/plans/bad_*.minikplan`).
- Golden Blueprints with older `formatVer` values are loaded on every build.
- The validator is a pure function inside `core`: the same tests pass in a Node environment (equivalent to Cloud Functions).

**Contract tests (`SHR-Cxx`)**

| ID | Criterion |
|---|---|
| SHR-C01 | `ShareGateway` never calls `Share` methods without the parent gate being passed |
| SHR-C02 | Generated PNG/JPEG files contain no EXIF/text chunks |
| SHR-C03 | The envelope contains no `playerId`, `deviceId` or timestamp (byte scan) |
| SHR-C04 | `publishPlan` is `unavailable` in `LocalSocialService`; on the fake server the validation pipeline produces the same rejection codes as the client (testkit `PLN-W01..W14`, on 3 backends) |
| SHR-C05 | The server ignores the client's thumbnail and baked mesh (no such fields in the wire schema; e2e: only `plans-incoming/*.minikplan` goes to Storage) |

**Playwright / device**

- 8 templates x supported ratios x (Turkish, pseudo-long, pseudo-rtl, pseudo-cjk, empty): 0 overflows, 0 safe-area violations.
- In the default state (Kid Mode; no free-text relaxation), no card contains free text (checked from the layer tree, not by OCR on the image).
- iOS <-> Android: Blueprint transfer via text and file works in all four directions (no QR scanning in 1.0).
- QR readability (preparation for scanning in 1.5+; in 1.0 QR codes are only generated and pass a round-trip test with a decoder): a single-frame QR shown on the min device screen is read by the min device camera from 30 cm within 3 s; a multi-frame code (6 frames) completes within 15 s.

**Acceptance criteria (1.0)**

1. At most 3 taps + the parent gate from photo mode to the share sheet.
2. The envelope of a 150-part Blueprint is <= 4 KB (target; if exceeded, the short field names and dictionary table are revisited).
3. Import validation of 150 parts takes <= 300 ms on the min device (excluding baking).
4. 0 crashes in the fuzz test.
5. 0 requests leave the sharing flow in network monitoring (except the share sheet itself, which is the operating system).

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/14 | Blueprint content, build conditions, budgets, baking |
| docs/31 | photo mode output, resolution presets, album, watermark setting |
| docs/32 | shareable text surfaces, `nameStatus`, emblem, local filter |
| docs/41 | `.minik` container, island export/import |
| docs/42 | parent gate, hardening of the import parser, permissions |
| docs/29 | `SocialService`, friend circle, visibility |
| docs/33 | publication pre-screening, rate limits |
| docs/43 | sharing events |
| docs/45 | ICU keys, layout scan |
| docs/35 | card ornaments, palette, style validator |
| docs/47 | `Blueprint` schema |

---

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Number of card templates (1.0) | 8 | counted by the content validator |
| Card safe area | 6% edges; at 9:16, top 12%, bottom 18% | based on target app overlays; verified on device |
| Text code prefix | `MNK1.` | `MNK2.` if the envelope version changes |
| Envelope `magic` | `MNKP` | — |
| Text code cap | 24,000 characters | headroom for a 300-part Blueprint |
| Text per QR frame | 1,000 characters, error correction M, version <= 27 | verified with the min device camera |
| Multi-frame QR | at most 8 frames, 4 frames/s | verified on device |
| QR offer threshold | text <= 8,000 characters | — |
| Blueprint file cap | 64 KB | — |
| Deflate output cap (Blueprint) | 512 KB | — |
| MessagePack limits | depth 8, collections of 4,096 elements, strings of 256 bytes | — |
| Drawings per Blueprint | <= 8 | to be reconciled with docs/14 |
| Module nesting depth | <= 3 | to be reconciled with docs/14 |
| Parent gate session length | 5 min | single definition in docs/42 |
| Account age for publishing (1.5) | 7 days | same as docs/33 |
| Daily Blueprint publications (1.5) | 5 | same as docs/33 |
| Deep link token (1.6) | 128 bits | — |
