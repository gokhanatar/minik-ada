# 44 — Accessibility

> Scope: 1.0 — text-free playability (K18), the full set of visual/motor/hearing/cognitive accessibility settings, screen reader labels in menus, alignment with system settings. 1.1–1.2 — accessibility statement, expanded screen reader test list, "explain everything again" tutorial replay. 1.5+ — online surfaces follow the same rules. Future — external keyboard/mouse/switch and gamepad support.

## 1. Purpose and principles

In this game accessibility is not an "extra settings page"; the largest slice of the target audience (ages 4–6) cannot read, has not developed fine motor skills and has a short attention span. So the default design itself must be accessible.

1. **The default is for everyone.** An affordance a child needs cannot sit behind a setting (settings are behind the parent gate). Settings only fine-tune the default for the individual.
2. **No information is conveyed through a single channel.** Every state is communicated through at least two channels: shape + color, motion + sound, sound + vibration. Color only, sound only or text only is forbidden.
3. **Text is secondary.** The entire game is playable without text (K18); text helps as a label.
4. **Mistakes cost nothing.** Everything can be undone; there is no penalty for a wrong tap, no time pressure and no failure screen (K15, plan §5.4).
5. **Every two-finger gesture has a one-finger equivalent.** No function may be available only through multiple fingers, only through press-and-hold or only through dragging.
6. **Respect system preferences.** The device's text size, reduced motion, high contrast and dark mode preferences are read on first launch and become the defaults.
7. **Measurability.** Every rule is verified by an automated test or a child playtest criterion (§6).

## 2. Decisions

| Decision | Outcome in this document |
|---|---|
| K18 Text-free playability | with the `empty` language pack, the first 60 minutes and all core flows can be completed (§3.1) |
| K19 Icon rule | meaning is carried by icons; the icon quality gates (`docs/35` §3.13) are accessibility gates |
| K14 Target 4+ | 64 dp core buttons, one-finger alternatives, parent gate |
| K15 No timers | no time pressure, counters or timed gestures; accessibility needs no "extend time" setting |
| K2 Portrait orientation | fully playable one-handed; left/right hand layout |
| K17 i18n | text scale, `a11y.*` keys, RTL (`docs/45`) |
| Plan §5.3 | scalable UI/text, colorblind-safe status icons, high contrast, reduced motion/effects, vibration setting, separate audio sliders, screen reader labels (menus), tap-to-open instead of press-and-hold |
| Plan §5.4 | all play-without-reading rules |

## 3. Rules and flows

### 3.1 Text-free playability

**Test criterion:** with the `empty` language pack, in which every text key is empty (and voice guidance is also off), the first-60-minutes bot and the human test complete. Any screen that still depends on text is a bug.

**Rule per screen type:**

| Screen / element | Text-free communication |
|---|---|
| Button | distinctive icon (`docs/35` dictionary); animates the action when tapped; on press-and-hold, an enlarged loop + (if enabled) its name spoken aloud |
| Tutorial step | finger ghost (`icon.gest.*`) + the character performing the action itself + a hint animation on the target object (light bounce, glow). No sentences. Every step is skippable; no step locks the screen for more than 3 s (plan §3.16) |
| Quest bubble | picture of the goal (object render or action icon) + progress ring; tapping it moves the camera to the goal |
| NPC request | render of the requested object in the speech bubble + count dots + arrow + reward picture; the NPC speaks in murmur language (`docs/34`) |
| Cost / requirement | required materials are lined up as pictures: owned ones **filled and bright**, missing ones a **faded dashed outline** (`icon.st.missing`). Tapping a missing item moves the camera to where it can be found (`icon.st.path_to_source`). If there is enough, the confirm button bounces; otherwise it sleeps |
| Quantity | 1–5: a row of dots/pieces. 6+: a filling jar/bar (fill ratio). The number stays as small secondary information but is not needed for meaning |
| Comparison (before/after) | in the upgrade preview the new silhouette appears as a ghost over the building (plan §3.4); two pictures side by side + arrow |
| Locked item | silhouette + `icon.st.locked`; tapping shows a picture of what unlocks it (building, research, Island Level flag + dot row) |
| Invalid placement | color + ground pattern + animated pictogram + sound + vibration (5 channels; `docs/35` §3.12, `docs/34` §3.7) + one-tap fix button |
| Catalog | category = picture; filter = color circles + size silhouettes; "recently used" and "favorites" shelves at the top; search box is secondary |
| Naming | 3-pictogram **emblem** picker (e.g. sea + tower + star); text is optional. The emblem stands in for the name on the plaque, the notebook and the share card |
| Tier selection (Easy/Free/Master) | three picture cards (`icon.tier.*`), each plays a short demo when tapped |
| Confirm / cancel | color + shape + motion + position (`docs/35` §3.10) |
| Error / warning | status pictogram (`icon.st.*`) + a soft "didn't work" chime; no "wrong" sound, no screen full of red crosses, no failure screen |
| Waiting | none (K15). While loading, `icon.st.loading` (stacking blocks); no counter or percentage text |
| Settings, store, external sharing, export/import, external links | **deliberately text-based** and behind the parent gate; outside the text-free criterion, but icon + label are always given together |

**"Show labels" setting:** on by default. When off, the label area is not removed from the layout; icon positions do not change (muscle memory is preserved). In the `empty` pack the label row collapses to 0 height and the layout is still complete.

**Voice guidance:** short recorded audio; part of the language pack (`docs/45`), behavior rules in `docs/34` §3.9. On by default (proposed; §8). Everything must still be understandable when it is off: the text-free test runs with audio off.

**Prohibited:** icons containing letters/numbers; two options that differ only by text; confirmation dialogs that cannot be passed without reading the text (in the child UI); "read to continue" content.

### 3.2 Settings table

All settings are stored under `Player.settings.accessibility` (§4). The settings screen is behind the parent gate (plan §5.4); settings with "yes" in the **quick access** column open from the profile menu with an icon and no gate (harmless, for the child's own comfort).

| Setting | Values | Default | Quick access | Effect |
|---|---|---|---|---|
| Text scale | 85%, 100%, 115%, 130%, 150% | mapped from the system text size (100% if none) | no | all text; layout flexes (`docs/45`) |
| UI scale | 100%, 115%, 130% | 100% (100% on tablet) | no | icon buttons and spacing; the 64 dp core button becomes 74 / 83 dp |
| Show labels | on / off | on | no | text under icons |
| High contrast | on / off | from system preference | no | §3.4 |
| Color assist | off / patterned | off | no | patterns and thick outlines on status colors (§3.4) |
| Reduced motion | on / off | from system preference | no | §3.7 |
| Reduced effects | on / off | off (on in the low profile) | no | §3.7 |
| Vibration | off / light / full | full | yes | `docs/19` vibration language; "light" only for confirm and invalid |
| Master volume | 0–100 | 100 | yes (on/off) | `docs/34` |
| Music, ambience, UI, building, character, environment, event | separate 0–100 sliders | `docs/34` §3.2 | music: yes (on/off) | 7 buses |
| Voice guidance | on / off | on | yes | `docs/34` §3.9 |
| Single-channel audio (mono) | on / off | off | no | left-right panning disabled |
| Hand layout | right / left | right | no | toolbar, the dense side of the context ring; not the confirm position (that follows reading direction) |
| Carry mode | drag / tap-to-pick, tap-to-drop | drag (both active in Easy Build) | no | §3.5 |
| Press-and-hold duration | 350 ms / 600 ms / 900 ms | 350 ms | no | long-press threshold (plan §5.2 rule 4) |
| Touch tolerance | normal / wide | normal (wide in Easy Build) | no | drag start threshold 8 px -> 16 px; double-tap interval 300 -> 500 ms |
| Magnet radius | normal / wide | wide in Easy Build | no | socket magnet 12 px -> 24 px screen radius |
| Camera inertia | on / off | on (off with reduced motion) | no | `docs/18` |
| Camera help buttons | always / automatic | always | no | zoom in, zoom out, rotate buttons in the HUD (§3.5) |
| Flashing limit | always on (not a setting) | — | — | §3.8 |
| Gentle break suggestion | on / off | on in Kid Mode (1.1) | no | plan §13 item 20 |

A settings change applies immediately; no restart. If the system preference changes later, a choice the player made manually is kept (if the setting is still in its "system" state, the new preference is followed).

### 3.3 Vision: scale and layout

- The layout is flexible: no fixed-width text boxes; smallest target screen 320 x 568 dp; text scale 150% together with UI scale 130% produces no overflow (Playwright layout scan; `docs/45` §6).
- At 130% and above, the label under an icon may wrap to 2 lines; the bottom button bar keeps its 4 buttons (instead of overflowing, the label shrinks, down to 85% of its role).
- Minimum text size: body 16 sp, label 13 sp (Latin, 100%). At 85% scale, labels never go below 11 sp.
- Touch target: at least 48 x 48 dp with >= 8 dp between them; core buttons 64 dp (plan §5.2, §5.4). Even if the visible icon is small, the touch area has these dimensions.
- If the screen projection of a selectable object in the 3D world is below 40 dp, its touch area is expanded to 40 dp; for overlapping candidates there is a selection cycle (tap-tap; plan §13 item 29).
- Safe area: `env(safe-area-inset-*)` for the notch, Dynamic Island and home indicator; no touch target lies outside the safe area.
- System dark mode: the UI switches to the "night paper" theme (`docs/35` §3.15); the world is not affected.

### 3.4 Vision: contrast and color

| Rule | Threshold | Where it is checked |
|---|---|---|
| Body text / background | >= 4.5:1 | design token test |
| Large text (>= 22 sp) and main icon mass / background | >= 3:1 | icon gate Q5 |
| Interactive element boundary / background | >= 3:1 (4.5:1 in high contrast) | design token test |
| Placement ghost / world (4 times of day) | >= 3:1 | reference scene render |
| Status color pairs (green/yellow/red/purple) | CIEDE2000 >= 20 under colorblindness simulation | icon gate Q4 |
| Night playability | darkest object pixel >= sRGB 40 | `docs/35` S21 |

**No reliance on color:** the four placement status groups are distinguishable without color too: ground pattern (solid glow / dotted / hatched / dashed), pictogram motion (settling / approaching and receding / bumping and bouncing / floating), sound and vibration. The "missing" state in the inventory is conveyed by an outline + absence of fill, not by color.

**High contrast mode:** text and icon strokes darken (`#2B2320`), buttons get a 2 dp border, icon stroke 4 -> 5 units, faded/disabled states are shown with a hatched pattern instead of opacity, the world behind a bottom sheet is dimmed by 40%, ghost objects get a 2 px dark outer outline, and the selection ring thickens (3 -> 5 px).

**Color assist (patterned):** a fixed pattern is overlaid on the four status colors (green solid, yellow dots, red diagonal hatching, purple vertical dashes). In the color picker, instead of a hue name icon next to each color, **position** is fixed (the palette grid is always in the same order), the selected color is shown with a thick ring + growth, and there is a recently-used colors strip. For a colorblind player, a color name label ("Mercan 2" ("Coral 2")) is shown when labels are on.

### 3.5 Motor: one finger and alternatives

Every gesture has a button or one-finger equivalent (plan §5.4):

| Gesture | Equivalent | Where |
|---|---|---|
| Pinch (zoom in/out) | `icon.cam.zoom_in`, `icon.cam.zoom_out` buttons (continuous while held) | HUD camera cluster |
| Two-finger twist (yaw) | `icon.cam.turn` left/right buttons (45° per tap) | HUD camera cluster |
| Two-finger vertical (tilt) | `icon.cam.tilt` button: cycles through 3 presets (low / default / bird's-eye) | HUD camera cluster |
| One-finger drag to pan | no screen-edge arrow buttons; instead: double-tap a spot on the map -> camera goes there; overview button; tap the quest bubble -> go to the goal | world |
| Dragging an object | **tap-to-pick, tap-to-drop**: tap the object (it is selected, "held" state: the object lifts slightly), tap the target cell (it moves there), confirm. Optional nudge arrows (1 step) | placement and editor |
| Long press (quick pick-and-move, hint) | `icon.edit.move` in the selected object's context ring; for hints, `icon.act.what_is_this` mode: tap it first, then the button to learn about | everywhere |
| Double tap (focus) | `icon.cam.focus` in the context ring | selected object |
| Lasso (multi-select) | `icon.edit.add_select` mode: add objects by tapping them one by one | editor |
| Dragging the rotate handle | `icon.edit.rotate`: one step per tap (90°; the selected angle step in the Free tier) | ring |
| Height handle | `icon.edit.height`: up/down step buttons | ring |
| Scale handle | plus/minus step buttons (0.25 steps; K8) | ring |
| Dragging a slider | tapping the slider track + step buttons at the ends | settings, photo mode |
| Dragging a bottom sheet open/closed | tap the handle = cycles between half/full/closed; `icon.nav.close` | all bottom sheets |
| Line-drag (fence/path) | tap the start cell, tap the end cell | placement |
| Drawing Board drawing | painting cells by tapping (without dragging), stamp and fill tools | Drawing Board |

Additional motor rules:
- No moving without selecting (plan §5.2 rule 1): an accidental drag moves the camera, not the object.
- A dragged object is shown 48 px above the finger; in "tap-to-pick" mode the object is shown over the target cell, not hidden under the finger.
- No timed input: apart from double tap and long press there are no time-dependent gestures; both have button equivalents and adjustable thresholds (§3.2).
- Tremor / involuntary taps: with "wide" touch tolerance, contacts shorter than 40 ms are ignored; a second tap on the same button within 250 ms counts as one (prevents double purchases and double deletes). Destructive actions already require confirmation and can be undone (plan §4.10).
- One hand: all tools are within thumb reach in the bottom 45% of the screen; the undo/redo buttons at the very top move down to the bottom toolbar in "one-hand mode" (plan §13 item 34). In the left-hand layout the toolbar and the dense side of the ring are mirrored.
- Tablet: side panel in landscape (1.1; plan §13 item 43); touch targets use the same dp sizes.
- Mini-games (fishing, rhythm; plan §12): no speed pressure; no penalty for a missed beat in the rhythm game, and there is a "watch" mode; every mini-game is skippable and its reward can also be received through the activity animation.

### 3.6 Hearing: a visual equivalent for every sound

The game is fully playable silent (master volume 0). Sound is only a supporting channel.

| Sound event | Visual equivalent | Vibration |
|---|---|---|
| Placement confirmation ("pop") | the object squashes and settles, base ring | short single pulse |
| Socket snap | the socket point glows, the part is pulled in for 1 frame | very short tick |
| Invalid placement | color + pattern + pictogram | pattern per state (`docs/34` §3.7) |
| Resource gathering | the resource icon flies to the HUD, the counter jar fills | short tick |
| Level up, quest complete | confetti, flag animation, balloon | long and soft |
| NPC talking (murmur) | speech bubble + mouth/body movement; the bubble is pictorial | none |
| NPC has a request | picture bubble above the NPC + HUD quest bubble | none |
| Rare discovery nearby (audio hint) | a soft glow at the screen edge pointing the direction + discovery marker pictogram | light pulse |
| Animal sound | small sound ring (`arc`) animation above the animal | none |
| Voice guidance sentence | at the same time, the finger ghost and the target glow; if labels are on, one line of the sentence's text next to the target | none |
| Music layer change (sunset) | the light and LUT transition is already visible | none |
| "Didn't work" chime | pictogram + button shake | two short horizontal |
| Save warning | persistent HUD pictogram `icon.st.save_warning` | single long |

Rules: no game information is given through sound alone (validator: the `visualCue` field of every `sfx` event must be filled; `docs/34` §4). In the rhythm mini-game the beats also arrive visually. The mono setting disables left-right panning. No sudden loud sounds (limiter; `docs/34` §3.10).

### 3.7 Reduced motion and reduced effects

| Element | Default | Reduced motion | Reduced effects |
|---|---|---|---|
| Camera inertia | on | off; stops on release | — |
| Camera transitions (focus, go to goal) | 0.4–0.8 s spring | 150 ms crossfade / instant | — |
| Camera shake | none (in every mode) | — | — |
| Squash & stretch (placement, buttons) | on | no scale change; confirmed with opacity/glow | — |
| Unboxing celebration (2–4 s) | full | 0.5 s soft fade-in | no confetti |
| Icon `act` animation | animated | two-frame crossfade (`docs/35` §3.11) | — |
| Status pictogram loop | continuous | 2 frames, alternating every 1 s | — |
| Finger ghost | animated | alternating start and end pose | — |
| Bottom sheet opening | slides | appears (150 ms) | — |
| Swaying leaves, water waves, bird flocks | on | amplitude 30%, bird flocks off | water waves static, leaves static |
| Time-of-day transition | 45 s | same (because it is slow) | — |
| Particles (confetti, dust, sparkle) | profile budget | 50% | 0–25% (only those that carry meaning: gathering fly-in) |
| Rain, snow | on | on | sparse (30%) |
| Tilt-shift, vignette | profile | — | off |
| Night light spots | on | — | half as many |
| "Animate" behaviors (spin, sway, bounce, blink as set by the player) | play | speed x 0.5; "blink" becomes a soft transition | particle emission off |
| Parallax, screen-edge glow | on | glow static | — |

Rule: no animation that carries meaning is removed entirely; it is converted to its **static equivalent** (start + end frame). Reduced effects is also a step on the performance quality ladder (`docs/37` §3.9); if the player turned it on manually, adaptive quality cannot turn it back off.

### 3.8 Light sensitivity (photosensitivity)

- No more than 3 brightness changes per second over an area larger than 10% of the screen; no full-screen white flash (the photo shutter flash: to the screen's cream tone for 80 ms, opacity at most 35%).
- No icon or pictogram flashes faster than 2 Hz (`docs/35` §3.11).
- The player's "Animate: blink" behavior runs at a fixed 1 Hz with a soft transition (not a hard square wave); more than 8 blinking parts next to each other run in the same phase (no flicker field forms).
- No large-area flashing of saturated red (signal red only on ghosts and small pictograms).
- These limits are not settings; they always apply. Automated test: frame-by-frame brightness difference analysis on reference scenes.

### 3.9 Cognitive accessibility and ages 4–6

- One quest bubble in the HUD at a time; a new player sees only the **Kur** ("Build") and **Ben** ("Me") buttons (plan §5.3). New content badges are gathered in one place.
- Easy Build is the default: 6 buttons, attaching by magnet only, automatic support; it is impossible to do it "wrong" (plan §4.11).
- Consistency: one concept has the same icon everywhere (icon dictionary), the same position (confirm bottom right, undo top left / at the bottom in one-hand mode), the same sound.
- Results are instant (K15); no counter/clock/percentage text anywhere.
- Error language: "didn't work" + an animation showing what to do + a one-tap fix; no blaming wording, no red warning screen, no loss of points.
- Choice load: at most 3 suggestions at a time (daily suggestion, 2 specialization options, Inspiration cards in threes); "recently used" and "favorites" shelves in the catalog.
- Memory load: an in-game reminder for unfinished projects (`icon.st.half_project`); the quest goal is always visible in the bubble; the tutorial shows any step again on request (`icon.act.repeat_help`).
- Reversibility: deep undo (100 steps per session, 200 in the editor; not "unlimited"), Recycle Bin, automatic drafts (plan §4.10). The child experiments without the fear of "breaking" something.
- Natural stopping point at session end; no "you should keep going" pressure, no streaks, no missed rewards (plan §13 item 19).
- For children who can read and for adults, labels are short, concrete and in everyday language (`docs/45` `ui.icon.*` <= 14 graphemes).

### 3.10 Screen readers and assistive technology

Scope (1.0, plan §5.3): **menus**. Interaction inside the 3D world is not fully playable with a screen reader; this is an honest limitation and is stated in the accessibility statement (1.1).

| Area | Rule |
|---|---|
| UI layer | Svelte/DOM; real `button`, `input`, `dialog` elements. The `aria-label` of every icon-only button comes from an `a11y.*` or `ui.icon.*` key (no text hard-coded; `docs/45`) |
| Focus | when a bottom sheet or dialog opens, focus moves inside it; when it closes, focus returns to the button that opened it; focus trap inside dialogs; focus order matches visual order |
| Status announcements | resource gains, level up, errors: short text in an `aria-live="polite"` region; the same message is not repeated within 2 s |
| Switches and sliders | `role="switch"`, `aria-checked`; `aria-valuenow/min/max` and step buttons on sliders |
| Decorative elements | inner SVG nodes of animated icons are `aria-hidden`; only the button label is read |
| 3D canvas | `role="img"` + a summary label (island name, Island Level); the canvas is a single stop in the focus order. When the selected object changes, the object's name and state are read in a live region |
| Parent area | fully readable and navigable: settings, store, backup, data deletion. The parent gate question can be solved with a screen reader (the arithmetic question is read as text; it is not only a visual puzzle) |
| Catalog | `aria-setsize` / `aria-posinset` in the virtualized list; each item's name + ownership state is read |
| Language and direction | `lang` and `dir` on the root element come from the language pack |
| `empty` pack | since labels will be empty, the screen reader test runs on the `tr` pack; `empty` is only the visual text-free test |

External keyboard/mouse/switch and gamepad: outside the 1.0 scope (plan §13 item 44, future). As preparation, the UI layer already has real focusable elements and a visible focus ring (3 px `ui.accent`, contrast >= 3:1).

### 3.11 Parent gate and Kid Mode accessibility

- The parent gate is deliberately text-based (a child should not get through). It must be accessible for adults: the question text follows the text scale, is read by screen readers, has no time limit, and a wrong answer has no penalty (a new question).
- Every screen behind the gate shows icon + label together; no parent setting is left with an icon only.
- The purchase flow uses the store's own accessible dialogs; our layer only lists the product contents as picture + text (`docs/25`).
- Quick access settings (sound, music, vibration, voice guidance) have no gate: a child can turn them off for their own comfort; none of them involves data, money or external links.

### 3.12 Mapping to system preferences

Read on first launch; changes in the system are followed as long as the player has not changed the setting.

| System preference | Source | Game setting |
|---|---|---|
| Text size (Dynamic Type / font scale) | platform plugin `DeviceInfo.fontScale` | text scale: nearest step (85%–150%) |
| Reduce motion | `prefers-reduced-motion` | reduced motion |
| Increase contrast | `prefers-contrast: more` | high contrast |
| Dark mode | `prefers-color-scheme` | UI theme |
| Low power mode | platform plugin | reduced effects suggestion + 30 fps (`docs/37`) |
| Mono audio | platform (if available) | mono |
| Screen reader active | platform plugin `DeviceInfo.screenReader` | camera help buttons always on; auto-dismissing notification strips become persistent; buttons are promoted over press-and-hold gestures |
| Silent switch (iOS) | audio session category | sounds mute; the game is complete through visual channels (`docs/34` §3.11) |

## 4. Data

Schema in `docs/47` (`Player.settings`). Example:

```json
{
  "accessibility": {
    "textScale": 1.15,
    "uiScale": 1.0,
    "showLabels": true,
    "highContrast": false,
    "colorAssist": "off",
    "reducedMotion": "system",
    "reducedEffects": false,
    "haptics": "full",
    "monoAudio": false,
    "voiceGuide": true,
    "handSide": "right",
    "carryMode": "drag",
    "longPressMs": 350,
    "touchTolerance": "normal",
    "magnetRadius": "auto",
    "cameraInertia": true,
    "cameraHelpButtons": "always",
    "userOverrides": ["textScale", "voiceGuide"]
  }
}
```

- The `"system"` value: the system preference is followed. `userOverrides`: fields the player changed manually (kept even if the system changes).
- Settings are part of the save file; they travel with export/import. A settings change is written as a command but does not enter the undo history.
- Content-side fields: `visualCue` on every `sfx` event (required; `docs/34`), `labelKey`, `voiceKey`, `a11yKey` on every icon entry; `pattern` on every status pictogram (for patterned color assist).

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Screen that depends on text | a new feature was not conveyed with icons | design rule §3.1, mandatory icon dictionary | text-free build bot + human test | the feature does not ship; icon/animation added |
| Overflow at 150% text | fixed sizes | flexible layout, `maxLen` | Playwright layout scan | automatic shrinking, 2 lines |
| State distinguished by color only | pattern/shape forgotten | mandatory pictogram + pattern fields | grayscale test (Q4) | build fails |
| Function without a one-finger equivalent | a new gesture was added | gesture table (§3.5) as a documentation gate | "one-finger bot": first-60-min scenario with multi-finger and drag input disabled | button equivalent added |
| Unlabeled icon button (screen reader) | missing `aria-label` | component type makes the label mandatory | automated accessibility scan (axe) | build fails |
| Focus lost | no focus return when a dialog closes | shared dialog component | Playwright focus test | — |
| Loss of meaning with reduced motion | animation removed entirely | static equivalent mandatory (`docs/35` Q8) | text-free bot in reduced motion mode | two-frame equivalent added |
| System preference could not be read | no plugin/environment query | capability check | diagnostics | default values; setting turned on manually |
| Fast flashing | content or player behavior | fixed 1 Hz, phase sync | frame brightness analysis | behavior speed throttled |
| Touch target too small/overlapping | dense layout | component minimum sizes | target measurement in the layout scan | build fails |
| Information given by sound but not shown | empty `visualCue` | required schema field | content validator | build fails |
| Child turned a setting off by accident (sound) | quick access | quick access only for harmless settings; can be turned back on from the same place | — | the icon stays visible in its "off" pose |

## 6. Tests and acceptance criteria

**Automated (CI):**
- Text-free build: `empty` pack + audio off -> the first-60-min bot completes (plan §9).
- One-finger bot: with multi-finger gestures, dragging and long press disabled, the first-60-min scenario completes with taps only.
- Layout scan: 6 screens x 5 language packs x text scale 150% x UI scale 130% -> 0 overflows; all touch targets >= 48 dp, spacing >= 8 dp.
- Contrast: all text/icon-background pairs computed from design tokens meet the §3.4 thresholds; in the light, dark and high-contrast themes.
- Icon gates Q1–Q9 (`docs/35`), including grayscale.
- Visual regression in reduced motion mode: every animated icon and pictogram has a static equivalent.
- Flashing analysis: frame brightness difference limit on 20 reference scenes.
- Screen reader scan (axe): 0 critical violations on menu screens; every interactive element has an accessible name.
- 100% of `sfx` events have `visualCue` filled.

**Human:**
- Child playtest (plan §9, §10.1): >= 4 of 5 children aged 4–6 complete the first building, an outfit change and the first Easy Build Creation in the text-free build without help; every icon and gesture they get stuck on is recorded. A separate session for ages 7–10.
- Manual screen reader test (VoiceOver, TalkBack): the launch, profile menu, parent gate, settings, store, backup/restore and data deletion flows end to end.
- One-hand test: in right- and left-hand layouts, on a 6.7-inch phone, the first 30 minutes with the thumb only.
- Colorblind check: telling placement states apart under three simulations (5 adults, 10 states, no errors).
- Audio-off test: the first 60 minutes silent; 0 pieces of missed information.

**Target level:** WCAG 2.2 AA criteria are used as guidance for menus (contrast, target size, focus, reflow, motion preferences); for the 3D play area, the rules in this document apply.

## 7. Dependencies

- `docs/35` (icon dictionary, quality gates, pictograms, contrast and dark theme), `docs/45` (text scale, `a11y.*` keys, RTL), `docs/34` (audio buses, voice guidance, `visualCue`).
- `docs/19` (gesture state machine, vibration language, touch targets), `docs/18` (camera bounds, inertia).
- `docs/14`, `docs/15` (Easy Build, validator states, fix buttons), `docs/36` (static animation equivalents).
- `docs/37` (reduced effects and quality ladder), `docs/25`, `docs/42` (parent gate, purchases), `docs/33` (Kid Mode).
- `docs/47` (`Player.settings` schema), `docs/49`, `docs/50` (bots, child playtest, checklists), `docs/61` (first 60 minutes).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Text scale steps | 85%, 100%, 115%, 130%, 150% | plan: 85%–150% range |
| UI scale steps | 100%, 115%, 130% | the plan only says "scalable UI" |
| Quick access settings | master volume, music, vibration, voice guidance without a gate | the plan puts settings in the parent area; proposed exception for these four |
| Voice guidance default | on | the plan says "optional"; on is proposed because a 4-year-old cannot turn it on themselves |
| Press-and-hold duration options | 350 / 600 / 900 ms | 350 ms is the plan value |
| Wide touch tolerance | drag threshold 16 px, double-tap interval 500 ms, contacts under 40 ms ignored | normal: 8 px (plan) |
| Double-trigger protection | a second tap on the same button within 250 ms counts as one | |
| Wide magnet radius | 24 px (normal 12 px) | 12 px is the plan value |
| Minimum touch area for 3D objects | 40 dp | |
| Camera rotate button step | 45° | |
| Tilt presets | 3 (low / default / bird's-eye) | angles in `docs/18` |
| Contrast thresholds | body 4.5:1, large text and icons 3:1, ghost 3:1 | |
| World dimming in high contrast | 40% | |
| Reduced motion transition | 150 ms crossfade; celebration 0.5 s | |
| Nature amplitude with reduced motion | 30% | |
| Particle ratios | reduced motion 50%, reduced effects 0–25% | |
| Flashing limits | <= 3 changes/s over an area larger than 10% of the screen; icons <= 2 Hz; "blink" behavior 1 Hz | |
| Shutter flash | 80 ms, opacity <= 35% | |
| Focus ring | 3 px `ui.accent` | |
| Live region repeat interval | 2 s | |
| Minimum text size | label 11 sp (at 85% scale) | |
