# 61 — The First 60 Minutes

> Scope: 1.0. The whole flow is offline; accounts, network, permission prompts, notifications, the store and the parent gate **never appear** in the first 60 minutes. The vertical slice covers the first 30 minutes of this flow. In 1.5+ **no** online step is added to the flow; the account prompt comes at the earliest after the first creation, and from the parent area.

## 0. Product owner decision (İP-23): a short tutorial

> Decision (final): "A 60-minute tutorial is too long." The §1-§8 flow below remains **the source of contextual hints**; it is not a mandatory rail. The guided tutorial lasts **~8-10 minutes**.

- **Core** (`tier: core`, sequential, all skippable): bottle/first tap, first outfit in the Ben ("Me") panel, unbox the House, first additional building (Garden box), place 3 decor items + rotate + undo, gather wood/stone. The invalid-placement hint stays reactive (appears on its own).
- **When the core finishes**, `hud.all` + `tut.core_done` are written: the full basic HUD opens (Build, Me, Island Level (AS), Coins (Sikke), undo, camera, overview (the Notebook opens with a contextual hint)...), the photo button appears, and the voice-guidance corner button is removed.
- **Contextual hints** (`tier: context`): editor, research, Cafe/visitor, parcel, photo, Market, terrain, Workshop/crafting, Library, sample island. When the player first reaches that place/feature (when the step condition becomes true), a **one-time** small illustrated hint appears: ring + finger ghost, textless. It is shown for at most 12 s while the target is on screen and the player is not busy, then closes on its own (counted as skipped); after a hint closes, the next one appears after at least 60 s of play time. If it is done as an optional quest, its reward is still paid. Playing out of order does not cause contextual steps to be skipped. Navigation hints (ring, camera, chest) come after the core.
- **No input is blocked for longer than 3 s** (`maxInputBlockMs` <= 3000); all steps and "skip all" (hold for 1 s) work.
- **Coins have a single source:** starting Coins are the `qst.tutorial.house_01` `onStart` gift (200). The chest no longer gives Coins (the old `tut.start.coins` 400 was removed; no double granting).
- **Starting island:** for a new profile, 2 trees + 1 rock are placed once when the tutorial opens (`tutorial.seedIsland`, free, grants no Liveliness Points (CP)); the gathering step runs on these.
- **Voice guidance:** no recorded clips. When the corner button is switched on, a murmur plays; while it is on, a murmur plays at the start of every step and an exclamation sound plays when the character points (`docs/adr/0009-voice-guidance-without-recordings.md`).

New step table (the last two digits of the step ID are the order):

| Tier | Step | Trigger | Note |
|---|---|---|---|
| Core | `tut.arrive.bottle_01` | Launch | Bottle; fog clears; CP 50; Me button appears |
| Core | `tut.self.outfit_05` | After the bottle | First outfit in the Me panel |
| Core | `tut.build.house_box_06` | After the outfit | House box; Build, AS, Coins appear |
| Core | `tut.build.garden_07` | After the House | First additional building (Garden box) |
| Core | `tut.place.decor_08` / `rotate_09` / `undo_11` | After the Garden | 3 decor items, rotate, undo; `tut.place.invalid_10` is reactive |
| Core | `tut.gather.wood_stone_12` | After decor | Wood/stone from the tree and rock; `hud.all` when finished |
| Contextual | `tut.arrive.walk_02` / `camera_03` / `chest_04` | When the core finishes | Ring, camera, chest (no Coins) |
| Contextual | `tut.upgrade.house_13`, `build.workshop_14`, `craft.bench_15`, `life.sit_16`, `craft.own_hint_17` | House exists + gathering done / AS 3-4 / Workshop exists | Upgrade, Workshop, crafting, sitting |
| Contextual | `tut.create.*_18..22`, `photo.first_23`, `expand.parcel_24` | Workshop + AS 4 / AS 5 | Editor, photo, parcel |
| Contextual | `tut.build.cafe_25`, `npc.*_26/27`, `quest.suggest_28` | AS 5 / Cafe exists | Cafe, visitor, request, notebook |
| Contextual | `tut.build.library_29`, `life.read_30`, `research.first_31`, `world.sample_island_32`, `next.silhouette_33` | AS 6 / Library exists | Library, research, sample island, next goal |

## 1. Purpose and principles

The first 60 minutes let the player live the game's whole fantasy on a small scale: arrive, dress up, build, gather, upgrade, make your own object, name it, photograph it, expand the island, host a resident, research, look at another island. At the end the player has AS 7, 6 parcels, 5 buildings, at least one creation of their own and a visible next goal.

Principles:

- **Textless teaching (decision K18).** Every step is conveyed through three channels: **icon** (what), **animation** (how), **sound** (did it work). There are no sentences. Every step is understandable even with the optional voice guidance off.
- **No timers (K15).** No step makes the player wait; every confirmation gives an instant result. The minutes below are a **target pace**, not a rule: steps are triggered by **events**, not by time.
- **No online (K0).** Everything, including the sample island tour, runs from on-device data.
- **Hints, not rails.** The tutorial does not push the player into a locked corridor. Every step can be skipped; a player who skips keeps progressing.
- **The 3-second rule.** No celebration or menu blocks input for longer than 3 seconds.
- **A meaningful unlock every 2–5 minutes** (`docs/06` §3.7).
- **No failure.** No "wrong" sound, no failure screen, no lost resources.

## 2. Decisions

| Decision | Effect on the first session |
|---|---|
| K18, plan §5.4 | Tutorial = finger ghost + the character performing the action + the object's hint animation; textless build test |
| K15 | Construction, upgrades, crafting and research are instant |
| K0, K12 | 0 network calls; no account screen |
| K14 | No age question; the store and external links are not visible |
| K19 | All hints use the game's own icons and pictograms |
| K20 | Basic parts are free in the first creation; "I ran out of material" never happens |
| plan §3.16 | Table of 6 time slices; every step can be skipped; no menu lock lasts longer than 3 s |
| plan §5.3 | Progressive unlocking: a new player sees only Build and Me; World at AS 8 |
| plan §3.2 (G0) | "Active" profile, cumulative time: 10 min: AS 3; 30 min: AS 5, first creation, first photo, 5th parcel; 1 hour: AS 7, Cafe, first visitor, crafting, Library L1, 6 parcels |
| plan §14 | The first creation is not mandatory but is guided |

Closed in G0: plan §3.16 defines each step as "finger ghost + the character demonstrating in person + optional voice guidance (no sentences, K18)"; this document has **no sentences** (`docs/01` §5.2 row 6).

## 3. Rules and flows

### 3.1 Teaching language

| Channel | What it carries | Example |
|---|---|---|
| Icon | The identity of the action | The "Döndür" ("Rotate") icon rotates itself when tapped |
| Object hint | "Tap me" | The target object sways slightly and pulses a soft ring at its base |
| Finger ghost | The gesture itself | A semi-transparent hand loops a tap, drag or pinch motion |
| Character | The result of the action | The character looks at the target, points, and performs the action itself if needed |
| Sound | Confirmation and direction | "Ding" on a valid placement, "tick" on a magnet snap, a jingle that grows louder as you get closer |
| Haptics | Contact | Magnet snap, confirmation, celebration |
| Illustrated bubble | Target and amount | Render of the requested object + 1–5 dots + progress ring |

Forbidden: written instructions, arrow characters, icons containing letters, a single lit button on a darkened screen (screen lock), mandatory confirmation dialogs.

### 3.2 Hint ladder

Every step uses the same ladder. Durations are how long the player has **been idle** (play time; not a game rule but a UI delay).

| Rung | Idle time | What happens |
|---|---|---|
| 0 | 0 s | The target object plays its hint animation; the quest bubble shows a picture of the target |
| 1 | 6 s | The finger ghost loops the gesture |
| 2 | 14 s | The character turns to the target and points; if voice guidance is on, a short recorded sound plays |
| 3 | 25 s | The camera eases just enough to frame the target (if there is no player gesture); the skip icon bounces once |
| 4 | 45 s | The character **offers to do the action itself**: a "do it for me" pictogram above the target (the character's hand + the object); if tapped, the character does it |

The ladder resets whenever the player gives any command. If the player is busy with something else (placing, in the editor, rotating the camera), the ladder does not advance.

### 3.3 Progressive appearance of the UI

On the first frame, the HUD is **empty**. Each element appears the first time it is needed, animating its action once.

| Element | Icon description | When it appears |
|---|---|---|
| Voice guidance toggle | Speaker geometry (cone + two arcs) | In the corner on the first frame; pulses gently once; opens no dialog |
| Zoom in, zoom out, rotate buttons | A growing and shrinking circle; a rotating arc | Step A3 |
| Me | Character bust | Step A4 (when the mirror comes out of the chest) |
| Build | Open cardboard box | Step A6 (first tap on the House box) |
| Confirm and cancel | Green round "settling" shape; grey "retreating" shape (color + shape + motion) | On the first ghost placement |
| AS bar | A band filling inside an island silhouette | First CP gain (A1 or A6) |
| Quest bubble | Picture of the target + progress ring | Step A6 |
| Undo, redo | Rewinding strip; fast-forwarding strip | After the first placement (B2) |
| Coins indicator | Render of the Coin model | First Coin gain (A4) |
| Material strip | Material renders | First gathering (B6) |
| Inspiration jar | A jar filling with sparkles | First activity (C3) |
| Photo button | Small camera with a shutter | Step D6 |
| Notebook | Notebook with a cover | Step E4 |
| Overview button | Island silhouette from above | After the first parcel is unlocked (D7) |
| World | Balloon and horizon | Does **not appear** in the first session (AS 8) |
| Store, Settings | Inside the profile menu | A small gear in the Me panel; the store only behind the parent gate |

Rule: at most 1 new HUD element appears at a time; at least 20 s of play time between two appearances.

### 3.4 Minute-by-minute flow

Columns: **Player** (what they do), **Icon**, **Animation** (teaching), **Sound and haptics**, **Result**.

#### 3.4.1 Block A — minutes 0–5: arrival, character, first building

| Min | Step | Player | Icon | Animation | Sound and haptics | Result |
|---|---|---|---|---|---|---|
| 0:00 | `tut.arrive.bottle_01` | Taps the bottle (first tap) | None; a world object | A foggy, washed-out island; a bottle on the shore bobs with the waves, its glass glinting; at rung 1 the finger ghost taps | Wave ambience; bottle clink; cork "pop" on tap. Haptics: a single short tap | "Wow!" ("Vay!") 1: the letter (a textless drawing), the fog clears, colors come up. Discovery CP 50 |
| 0:30 | `tut.arrive.walk_02` | Taps the ring on the shore; the character walks (tap-to-move) | Nested pulsing rings on the ground | The character steps off the boat and looks around; the ring pulses in the sand; the finger ghost taps the ring; the character walks, leaving footprints | Sand step "pff"; "bling" on arrival. Haptics: light on arrival | Tap-to-move learned |
| 1:00 | `tut.arrive.camera_03` | Zooms in with a pinch or a button | Growing circle (zoom in), shrinking circle (zoom out) | A chest glinting in the distance; two finger ghosts pinch open; at the same time the zoom-in button bounces | A soft "vwoop" while zooming in; the jingle grows as the chest gets closer | Camera learned. Condition: zoom changed by 20% **or** the chest was reached |
| 1:30 | `tut.self.chest_04` | Taps the chest | Chest (world object) | The lid springs open; a hand mirror, clothes and a Coin purse pop out; the Me button flies from the mirror to the HUD | Hinge creak, "poof", Coin jingle. Haptics: medium | Me button; starting Coins (§8) |
| 1:45 | `tut.self.outfit_05` | Picks hair, hair color and top; confirms | Bust (Me); real part renders on shelves; color circles | The wardrobe opens from the bottom; the character steps forward; with each choice the part "jumps" onto the character and the character turns; the finger ghost points to the first shelf; after 1 choice the confirm shape bounces | Cloth "fsh" on selection; "plop" on color; "ding" on confirm | "Wow!" 2: looking in the mirror. First outfit set |
| 3:00 | `tut.build.house_box_06` | Taps the cardboard box washed up on the shore; places the House ghost; confirms | Open box (Build); confirm and cancel shapes | The box washes ashore on a wave and wobbles; on tap, a semi-transparent ghost of the House appears 48 px above the finger; the base glows green on a valid spot; the finger ghost drags; the confirm shape bounces | Box "tok"; a soft tick as the ghost moves; "ding" on a valid spot; an unboxing sound sequence on confirm. Haptics: part by part | "Wow!" 3: unboxing. House L1; 5 decor recipes pop out of the box; CP 150 -> AS 2; the AS bar appears |

#### 3.4.2 Block B — minutes 5–10: garden, decor, gathering

| Min | Step | Player | Icon | Animation | Sound and haptics | Result |
|---|---|---|---|---|---|---|
| 5:00 | `tut.build.garden_07` | Places the second box (Garden) on their own | Build; box | A new box washes ashore; this time only the rung-0 hint (the box wobbles) | Same box sound, one tone higher | Garden L1; CP 150 |
| 6:00 | `tut.place.decor_08` | Picks 3 decor items from the Build shelf and places them | Shelf: real model renders; "new" sparkle | The bottom sheet opens at half height; 5 decor items bounce on the shelf; tapping gives a ghost; on placement, a "pit" bounce | By material: wood "tick", stone "tok", flower pot "tink". Haptics: light | 3 unique decor items; CP 3 x 15; the undo button appears |
| 6:45 | `tut.place.rotate_09` | Rotates the selected object | Rotating arc | The context ring opens; the rotate icon rotates itself; the finger ghost taps; the object springs through a 90-degree turn | "Vrrt" on rotation; a tick when it settles | Rotation learned |
| — | `tut.place.invalid_10` | (Only if it happens on its own) drags to an invalid spot | Status pictogram (two blocks colliding and bouncing apart; occupied-cell hatching) | Base turns red; the overlapping volume is hatched; the "slide to the nearest valid spot" button (sliding block) bounces | Soft "didn't work" chime; "ding" when fixed. Haptics: a soft double tap | Valid vs. invalid distinction; one-tap fix |
| 7:30 | `tut.place.undo_11` | Taps Undo (optional) | Rewinding strip | When the button appears, it plays its own action once; on tap, the last object rewinds back onto the shelf | Rewind "frrrt" | Trust: everything can be undone |
| 8:00 | `tut.gather.wood_stone_12` | Taps a tree and a rock to gather wood and stone | Material render above the object | The tree and rock sway; on tap the character goes over and gathers in 3 hits; the materials arc into the HUD strip; the depleted spot fades and shows a "filling jar" pictogram | Axe "tak", pickaxe "tok"; "plop" on gathering. Haptics: light on each hit | Wood and stone (§8); AS 3 |

#### 3.4.3 Block C — minutes 10–20: upgrade, Workshop, crafting

| Min | Step | Player | Icon | Animation | Sound and haptics | Result |
|---|---|---|---|---|---|---|
| 10:00 | `tut.upgrade.house_13` | Taps the House; sees the upgrade preview; confirms | A shape that grows and adds a floor (upgrade) | The upgrade pictogram pulses above the House; on tap, the new silhouette appears as a ghost above the building; the required materials are lined up as pictures (filled and bright); the confirm shape bounces | Two rising notes in the preview; spring tension + "poof" + arpeggio on confirm | "Wow!" 4: silhouette change. House L2 (instant); a new action unlocks; CP 110 |
| 12:00 | `tut.build.workshop_14` | Builds the Workshop from the box silhouette that fills up in the Build catalog | Box silhouette -> full box | During the AS 3 celebration, a picture of the Workshop box appears; in the catalog the silhouette fills and bounces; if materials are missing, a faded outline, and tapping it moves the camera to the source | Box sound; tapping a missing item plays an "I'm here" jingle at the source | Workshop L1; CP 150 -> AS 4 |
| 15:00 | `tut.craft.bench_15` | Taps the Workshop; selects the bench recipe; confirms; places the bench | Workbench (crafting); bench render on the recipe shelf | The crafting panel opens from the building; the recipe's inputs are shown as pictures; on confirm, the materials fly to the workbench, the bench springs "out" and comes to hand as a ghost | Saw, hammer, "ding" (total <= 2 s). Haptics: medium | Bench (instant); CP 15 |
| 17:00 | `tut.life.sit_16` | Taps the bench; the character sits | Interaction point pictogram above the object (sitting figure) | The character walks over, sits and stretches; the Inspiration jar appears and fills with sparkles | Contented hum; "shing" in the jar | First Inspiration; the concept of activities |
| 18:30 | `tut.craft.own_hint_17` | (Hint) Notices the glowing parts on the Workshop workbench | A small shape built from blocks (editor gate) | Three basic parts above the workbench join and separate on their own; at AS 4 the lock silhouette fills | Soft magnet "tick tick" | Editor gate open |

#### 3.4.4 Block D — minutes 20–30: first creation, name, photo, parcel

| Min | Step | Player | Icon | Animation | Sound and haptics | Result |
|---|---|---|---|---|---|---|
| 20:00 | `tut.create.enter_18` | Enters the Creation Editor from the Workshop; picks an Inspiration card or starts blank | Editor gate; illustrated Inspiration cards (sign, gazebo) | The camera descends to the workbench; an isolated scene opens (Easy Build); two cards and a blank base on the shelf | Paper-folding sound on the scene transition | Editor: 6 buttons; free basic parts |
| 20:30 | `tut.create.snap_19` | Snaps the first two parts together | Parts shelf; magnet | The first part bounces on the shelf; when dragged, the base socket glows; on the second part, compatible sockets pulse toward each other; when the magnet catches, the part is "pulled" into place | "Tick" on snap; material sound on settle. Haptics: a sharp short tap on snap | Sockets and magnets learned |
| 22:00 | `tut.create.build_20` | Adds 6–10 parts; changes colors | Color circles; budget indicator (filling box) | If a card was chosen, the target silhouette stays as a faded guide (following it is not mandatory); on the 6th part, the finish shape appears | A rising pentatonic note for each part | Creation body; budget indicator understood |
| 25:00 | `tut.create.name_21` | Taps Finish; picks an emblem from 3 pictograms (optional text) | Flagged confirm (finish); emblem shelf; small keyboard icon (optional) | Pictograms bounce into three slots; the confirm comes alive with at least 1 pictogram | Stamp "pat"; hammer blows on confirm | "Wow!" 6: the nameplate is nailed up. The creation is baked; CP 80 (at AS 4) |
| 26:00 | `tut.create.place_22` | Places the creation on the island | Thumbnail of the creation (real render) | On leaving the editor the creation is in hand as a ghost; when placed, the character claps; a thumbnail of the creation glows on the Workshop shelf (Blueprint shelf hint) | Placement sound + short applause | CP 20; first trace of the Blueprint concept |
| 27:00 | `tut.photo.first_23` | Taps the photo button; presses the shutter | Camera with a shutter; large shutter | The photo button appears and "takes a shot" once; in photo mode the framing is preset to creation + character; the UI hides; the shutter pulses | Shutter; paper slide. Haptics: a single sharp tap | "Wow!" 14: the card goes into the in-game album. Photo quest CP 40. External sharing is **not offered** |
| 28:30 | `tut.expand.parcel_24` | Picks one of the foggy parcels at the border; confirms | Parcel silhouette; discovery marker pictogram (wreck, rocky outcrop, ancient stone) | During the AS 5 celebration the island edges glow; selectable parcels pulse as outlines over the fog; a parcel with a discovery marker shows its marker; the cost is illustrated | Wind, tile wave, open chord. Haptics: wave | "Wow!" 5: the fog lifts. 5th parcel; discovery marker -> recipe + CP 50; the overview button appears |

#### 3.4.5 Block E — minutes 30–45: Cafe, visitor, suggestions

| Min | Step | Player | Icon | Animation | Sound and haptics | Result |
|---|---|---|---|---|---|---|
| 31:00 | `tut.build.cafe_25` | Builds the Cafe | Build; box | The Cafe box fills in the catalog; only the rung-0 hint | Box sound | Cafe L1; CP 150 |
| ~32:00 | (scenario) | Watches the first sunset and the night lights | — | See §3.8 | Evening music layer | "Wow!" 7 and 8 (non-blocking) |
| 34:00 | `tut.npc.visitor_26` | Taps the visitor who arrives by boat | Illustrated bubble above the visitor's head | A sailboat on the horizon; it docks; the visitor waves; the bubble shows a render of the requested object + 1 dot + a picture of the reward | Boat bell; humming greeting | "Wow!" 9. First resident and request |
| 36:00 | `tut.npc.request_27` | Places or crafts the requested object | The object in the bubble; progress ring | The quest bubble shows the request; when the object is placed, the ring fills; the visitor jumps for joy; Coins and a recipe card fly from the visitor to the player | Joyful hum; Coin jingle; paper "frt" for the recipe | Coins; a new recipe; CP 40. Declining is possible: hold the bubble -> "şimdi değil" ("not now") |
| 39:00 | `tut.quest.suggest_28` | Opens the Notebook; looks at 3 suggestions; pins one or closes it | Notebook with a cover; pin | The Notebook button appears; inside, 3 illustrated cards sit **calmly** on a shelf (no blinking); tapping one pushes in a pin; closing does nothing | Page turn; "tick" on the pin | The suggestion concept: only if you want. The first collection page is visible |
| 40:00–45:00 | (free) | A second request, some decor, a second creation | — | No guidance; only a single quest bubble | — | AS 6 |

#### 3.4.6 Block F — minutes 45–60: Library, research, sample island, next goal

| Min | Step | Player | Icon | Animation | Sound and haptics | Result |
|---|---|---|---|---|---|---|
| 45:00 | `tut.build.library_29` | Builds the Library | Build; box | The Library box appears during the AS 6 celebration | Box sound | Library L1; CP 150 |
| 48:00 | `tut.life.read_30` | Taps the bookcase; the character reads | Open book (interaction point) | The character takes a book and turns the pages; sparkles flow into the jar | Page rustle; "shing" | Inspiration; the reading activity |
| 50:00 | `tut.research.first_31` | Picks a branch from the research tree; confirms | A branching tree; at the tip of each branch an **animated** icon of the tool it unlocks | The tree opens from the Library; tier I nodes pulse (`docs/65`); each icon plays its own action (curved part family: a rod bends; animation: a part wobbles and jumps; pattern variety: dots are sprinkled onto a surface); the Inspiration cost is shown with a jar picture | Bell on selection; "unlock" arpeggio on confirm | First research (instant); a new tool or part family |
| 53:00 | `tut.world.sample_island_32` | Taps the invitation bottle that arrives at the Pier; tours the sample island; returns with the home icon (skippable) | Invitation bottle (world object); home (return) | A small bottle washes ashore with a picture of a tiny island inside; on tap the camera rises and the sample island opens through a cloud transition; the UI shows only the camera, photo and home buttons | Wind during the cloud transition; the sample island's own music layer | First "another island" feeling; read-only visit mode; optional Inspiration pin (`docs/07` §3.6) |
| 57:00 | `tut.next.silhouette_33` | Sees the silhouette of the next parcel and what is missing | Parcel silhouette + pictures of the missing items; pin | On return, the outline of the next parcel pulses at the island's edge; the quest bubble shows what is missing; the character gazes at the horizon | A single long note | Session stop: the next goal is clear. AS 7 |

### 3.5 Block summary

| Minutes | Learns | Unlocks / rewards | Reason to continue |
|---|---|---|---|
| 0–5 | Tap, tap-to-move, camera, place-and-confirm | House L1, 5 decor recipes, first outfit set, AS 2 | The island is empty; the urge to fill it |
| 5–10 | Ghost, valid and invalid states (color + pictogram), rotation, undo, gathering | Garden L1, AS 3, Coins, wood, stone | The first upgrade is visible |
| 10–20 | Upgrade preview, illustrated costs, recipes, crafting, activities and Inspiration | House L2, Workshop L1, bench, AS 4 | The "your own object" hint |
| 20–30 | Editor basics, sockets and magnets, budget, emblem, Blueprint trace, photo, parcel choice | First creation, first photo, 5th parcel, AS 5, photo mode | The new area is empty |
| 30–45 | Residents, illustrated requests, declining, suggestions, Notebook | Cafe L1, first visitor, recipe, Coin flow, AS 6 | The request's reward is a recipe |
| 45–60 | Research, spending Inspiration, other islands, the next goal | Library L1, first research, 6th parcel (if the player unlocks it), AS 7 | A half-finished project and a visible silhouette |

### 3.6 CP and resource budget

Values are `docs/06` §8 proposals; validated with the economy simulator. AS thresholds `50 * n^1.8` (n <= 20 range; for n > 20 see `docs/24` §3.3): AS 2 = 174, AS 3 = 361, AS 4 = 606, AS 5 = 906, AS 6 = 1,182, AS 7 = 1,494 (first-hour multiplier x0.94 / x0.90 for AS 6 and 7).

| Block | CP items | Block total | Cumulative | AS |
|---|---|---|---|---|
| 0–5 | Bottle discovery 50 + House 150 | 200 | 200 | 2 |
| 5–10 | Garden 150 + 3 decor 45 | 195 | 395 | 3 |
| 10–20 | House L2 110 + Workshop 150 + bench 15 | 275 | 670 | 4 |
| 20–30 | Creation 80 + placement 20 + photo 40 + parcel discovery 50 + 5 decor 75 | 265 | 935 | 5 |
| 30–45 | Cafe 150 + 2 requests 80 + 4 decor 60 + 2nd creation 90 + placement 20 | 400 | 1,335 | 6 |
| 45–60 | Library 150 + request 40 + 6th parcel discovery 50 + Garden L2 110 + 3 decor 45 | 395 | 1,730 | 7 |

Margin: 29 CP at AS 5, 236 CP at AS 7 (AS 7 threshold 1,494). The margin at AS 5 is tight; in the simulator, the "slow player" profile (who places half of the decor) must reach AS 7 by minute 75 at the latest (§8).

Resource guarantees:

| Rule | Description |
|---|---|
| Free boxes | The House and Garden boxes are free (they wash ashore) |
| Starting Coins | Come out of the chest; enough to cover the Coin cost of the Workshop and the first parcel (§8) |
| Tutorial affordability | Every cost in the first session (House L2, Workshop, bench, 5th parcel, Cafe, Library) requires at most 70% of the resources earned in the flow up to that point (§8; simulator) |
| Getting stuck is impossible | Resource nodes refill with the effort counter; poverty floor (`docs/06` §3.8) |
| First research | Its Inspiration cost is below the Inspiration earned from the bench + reading + 1 creation (§8) |
| First creation | Can be completed with free basic parts only |

### 3.7 Skipping and progression rules

| Rule | Description |
|---|---|
| Skipping a step | Hold the quest bubble or tap the skip icon (a figure leaping forward): that step's hints go quiet and the step becomes `skipped` |
| Skipped goal | The goal does not disappear; it stays in the Notebook as a suggestion; its reward is granted in full when done later |
| Skip all | Hold the skip icon for 1 s: all tutorial hints go quiet; the full HUD (everything unlocked at that AS) appears immediately. Can be turned back on in Settings |
| Dependencies | Steps depend on **state**, not on each other: the Workshop step starts on the condition "AS >= 3 and no Workshop", not "the House L2 step is done" |
| Playing out of order | If the player does something on their own before its hint, the step silently becomes `done`; the hint never plays |
| Skipping the creation | A player who skips the first creation reaches AS 5 through decor and buildings; the editor gate stays open in the Workshop |
| Skipping the photo | The photo button still appears; the quest remains as a suggestion |
| Skipping the sample island | The invitation bottle stays at the Pier; the World tab still opens at AS 8 |
| Blocking | No step locks another menu, button or action |

### 3.8 Day-phase scenario (first session)

The standard cycle is 40 minutes and is not tied to real time (K16). To make sure "Wow!" 7 and 8 are not missed in the first session, a one-time scenario applies:

| Rule | Value |
|---|---|
| Start | Morning; the day-phase clock is **held at daytime** |
| Release | The "first parcel unlocked" event **or** minute 35 of play (whichever comes first) |
| Sunset | Starts 2 min after release; only while in island view (if in the editor, it waits until exit) |
| Afterwards | Continues with the standard phase durations (§8) |
| Readability | The night color curve does not darken interactive objects; the selected object and the ghost have the same brightness in every phase (`docs/35`) |

This scenario is not a timer: it does not make the player wait or delay any action; it only determines when the visual phase changes.

### 3.9 What is deliberately absent from the first session

| Absent | Why |
|---|---|
| A screen asking for name or age | K14; island name and emblem later, when the player wants |
| Account, sign-in, network | K0 |
| Permission prompts (notifications, tracking, photo gallery) | No notifications; saving to the gallery is behind the parent gate and is not offered in the first session |
| Store, prices, Founder's Pack offer | K14; there is no store in the HUD the child sees |
| Parent gate | No step requires it |
| Suggestion to share externally | `docs/07`: sharing is unrewarded and behind the gate |
| Pearls | Visible only in the store; no earning presentation in the first session |
| Free and Master Build tools | Arrive through research |
| Terrain editing, animals, Market, Blueprint shelf UI | `docs/62` |
| Loading screen, logo wall | The island itself appears; the game logo floats over the sea for 1.5 s, non-blocking |
| Counters, clocks, "ready soon" | K15 |

### 3.10 Pace by age band

The flow is the same; only speed and hint usage change (`docs/04`).

| Band | Expected time (Blocks A–D) | Expected time (all) | Typical difference |
|---|---|---|---|
| 4–7 | 35–50 min (spread over several sessions) | 80–120 min | Often uses rung 1–2 hints; camera via buttons; naming via emblem; spends a lot of time on the first creation |
| 8–14 | 25–35 min | 55–70 min | Does most things without seeing the hints; tries a second creation early |
| 15+ | 20–30 min | 45–60 min | Skips steps; reads labels; looks for depth in the editor |

If a session is interrupted (common for ages 4–7), the flow continues from the **state** where it was left; a "where you left off" bubble shows the next goal (`docs/07` §3.7).

## 4. Data

Tutorial step definition (content; added to the `docs/47` schema as `TutorialStep`). Step IDs appear in tutorial data; the ban on content IDs in code does not apply to tutorial data.

```json
{
  "id": "tut.build.house_box_06",
  "ver": 1,
  "targetMinute": 3,
  "startWhen": { "all": [ { "type": "flag", "key": "tut.self.outfit_05", "in": ["done", "skipped"] }, { "type": "building_count", "asset": "bld.home.house_01", "eq": 0 } ] },
  "doneWhen": { "type": "building_count", "asset": "bld.home.house_01", "gte": 1 },
  "spawn": { "kind": "gift_box", "asset": "bld.home.house_01", "at": "shore_anchor_1" },
  "reveals": ["hud.build", "hud.confirm_cancel", "hud.quest_balloon"],
  "hints": [
    { "afterIdleSec": 0, "kind": "object_wiggle", "target": "gift_box" },
    { "afterIdleSec": 6, "kind": "ghost_finger", "gesture": "tap_then_drag", "target": "gift_box" },
    { "afterIdleSec": 14, "kind": "character_point", "voice": "voice.tut.place_box_01" },
    { "afterIdleSec": 25, "kind": "camera_nudge" },
    { "afterIdleSec": 45, "kind": "offer_do_it_for_me" }
  ],
  "balloon": { "image": "bld.home.house_01", "progress": { "of": 1 } },
  "celebration": "wow.first.unbox_03",
  "skippable": true,
  "maxInputBlockMs": 3000,
  "network": false
}
```

Player state:

```json
{
  "tutorial": {
    "steps": {
      "tut.arrive.bottle_01": "done",
      "tut.arrive.walk_02": "done",
      "tut.arrive.camera_03": "skipped",
      "tut.build.house_box_06": "active"
    },
    "allHintsMuted": false,
    "revealedHud": ["hud.self", "hud.build", "hud.confirm_cancel"],
    "firstSessionDayHold": true
  }
}
```

Step states: `locked` (condition not met) -> `active` -> `done` | `skipped`. A `skipped` step becomes `done` when its `doneWhen` condition is met later.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| The app closes in the middle of the tutorial | Backgrounding, crash | Step state is in the command log; steps depend on state | An `active` step on load | The same step resumes from rung 0; rewards already granted are not granted again |
| The box is somewhere it cannot be placed | The player filled the starting parcels | The box waits in the inventory; if there is no valid cell, a "store" suggestion | Valid cell count is 0 | The quest bubble shows how to store a decor item |
| The player spends the starting Coins on decor and cannot afford the Workshop | Free spending | Affordability rule; requests and discoveries give Coins | `TIKALI_KAYNAK` (`docs/06`) | The bubble shows a Coin source (request, discovery) |
| The player deletes the House | Accident | Deleting a building asks for confirmation; Recycle Bin | — | Undo or restore from the bin |
| The ghost stays under the finger | Small screen | Ghost 48 px above; automatic edge scrolling | — | — |
| The child cannot pinch | Motor skills | Buttons; the A3 condition also passes with "the chest was reached" | A3 reaching rung 3 | The step completes on its own |
| The player gets lost in the editor | Too many buttons | Easy Build, 6 buttons; a "back to Easy Build" hint | 30 s of only invalid attempts | Rung 4: the character snaps a part on |
| "Finish" with an unsupported part | UNSUPPORTED | Automatic support in Easy Build | — | The draft is saved; purple ghost + one-tap fix |
| Leaving without picking an emblem | Giving up | The creation is stored as a draft | Half-finished project candidate | Return bubble |
| The first photo asks for gallery permission | Wrong implementation | The first photo goes only to the in-game album | Test: permission prompt count is 0 | — |
| Sample island data missing or corrupt | Pack error | Validation in the content build | Load error | Step `skipped`; the invitation bottle does not appear; the session continues |
| Sunset starts while in the editor | Scenario | The transition is deferred until island view | — | — |
| The child cannot select objects in the dark of night | Color curve | Brightness floor for interactive objects | T-A observation | The night curve is lightened (`docs/35`) |
| A hint interrupts the player's action | Ladder timing | The ladder resets on commands; it does not advance while busy | Playtest | — |
| The player gets lost after "skip all" | Adult pace | Locked silhouettes and a single quest bubble remain | < 2 buildings in the first 15 min | The row for re-enabling hints in Settings is highlighted once |
| Two HUD elements appear at the same time | AS increase + step | Appearance queue, 20 s gap | UI test | — |
| A visitor request asks for a recipe the player does not have | Request pool | The first request pool uses only owned recipes | Validator | — |
| Unboxing stutters on the min device | Particles + camera | Budget | Frame time | Reduced profile |

## 6. Tests and acceptance criteria

- **First-60-min bot (headless):** completes the 33 steps of §3.4 in order; the AS target holds at the end of each block (§3.6); total network calls 0; permission prompts 0.
- **Textless build:** the same bot and the T-A human test complete with the `empty` language pack; any screen that still depends on text counts as a defect.
- **Zero timers:** throughout the flow, 0 counters, clocks or wait indicators are shown to the player; the results of building, upgrade, crafting and research commands are in the state in the same frame.
- **3-second rule:** automated measurement; input blocking > 3,000 ms in no step.
- **Skipping:** 33 scenarios in which each step is skipped individually + a "skip all" scenario; the bot reaches AS 7 in all of them.
- **Out-of-order bot:** a bot that does the steps in a shuffled order (gathering first, then the House) does not get stuck; hints do not point to the wrong target.
- **Slow player profile:** a bot that places half of the decor reaches AS 7 by minute 75 at the latest.
- **Interruption:** process kill at every step; on relaunch the step state is consistent and no reward is granted twice.
- **Child playtest (T-A):** >= 4 of 5 children complete the first building, the outfit change and the first Easy Build creation without help (gate condition).
- **General playtest:** >= 6 of 8 players make their second creation without guidance (gate condition).
- **"Wow!" coverage:** the bot triggers moments 1, 2, 3, 4, 5, 6, 9 and 14; thanks to the scenario, 7 and 8 also play.
- **Unlock interval:** in the first 60 minutes, the time between meaningful unlocks is <= 8 min (from the bot trace).
- **HUD:** number of new elements appearing at the same time <= 1; number of HUD elements on the first frame is 1 (the voice-guidance toggle).
- **Performance:** 30 fps on the min device throughout the flow; from cold start to the moment the bottle can be tapped <= 5 s.

## 7. Dependencies

| Depends on | Why |
|---|---|
| `docs/02` | "Wow!" moments |
| `docs/04` | Age bands, T-A protocol |
| `docs/06` | Core loop, CP values, anti-stuck rules |
| `docs/07` | Return bubble, Inspiration pin, sample islands |
| `docs/10`, `docs/11` | Building AS requirements and costs |
| `docs/09` | Parcel unlock costs and discovery markers |
| `docs/14`, `docs/15` | Editor, Easy Build, sockets, support |
| `docs/18`, `docs/19` | Camera buttons, gesture alternatives, ghost offset |
| `docs/20` | First visitor and request pool |
| `docs/22`, `docs/23`, `docs/24` | Crafting, resource nodes, economy |
| `docs/27` | Quest bubble, suggestions, condition language |
| `docs/31` | Photo mode, in-game album |
| `docs/34`, `docs/35`, `docs/36` | Audio, art, animation |
| `docs/49` | First-60-min bot |
| `docs/62` | Later sessions |

## 8. New constants (proposal)

Economy values are to be validated with the simulator; building AS requirements are owned by `docs/10`.

| Name | Value | Description |
|---|---|---|
| Number of steps | 33 (`tut.*`) | §3.4 |
| `tut.hint.idle_sec` | 0, 6, 14, 25, 45 | Hint ladder rungs (idle time; UI delay) |
| `tut.hud.reveal_min_gap_sec` | 20 | Play time between two HUD element appearances |
| `tut.skip_all.hold_ms` | 1000 | Hold duration for "skip all" |
| `tut.camera.pass_zoom_delta` | 20% | Pass condition of step A3 |
| `tut.start.coins` | (removed) | İP-23: Coins come from a single source, `qst.tutorial.house_01` `onStart` 200; the chest gives no Coins |
| `tut.start.decor_recipes` | 5 | Recipes that come out of the House box (plan: "5 decor") |
| `tut.gather.first_yield` | wood 6, stone 6 | First gathering target |
| `tut.affordability_max_share` | 0.7 | Upper bound on the ratio of first-session costs to earned resources |
| `tut.first_research.cost` | 30 Inspiration | Assuming bench 10 + reading 15 + creation 10 = 35 Inspiration |
| `tut.slow_player.as7_max_min` | 75 | Upper bound for the slow player profile to reach AS 7 |
| Free boxes | House, Garden | Gift boxes that wash ashore |
| First-session building AS requirements | House 1, Garden 1, Workshop 3, Cafe 5, Library 6 | Closed in G0: same as `docs/10` §3.2 |
| Editor gate | AS 4 | Level at which the Creation Editor unlocks |
| Photo mode | AS 4–5 (after the first creation) | Plan: at minutes 20–30 |
| First parcel | AS 5 | Plan: "first parcel (5th)" at minute 30 |
| Day-phase durations | Sunrise 5, day 18, sunset 5, night 12 min | Total 40 min (K16); closed in G0: owned by `docs/08` §3.12 |
| `day.first_session.hold_until` | First parcel event or minute 35 of play | First-session scenario |
| `day.first_session.sunset_delay_min` | 2 | From release to sunset |
| Invitation bottle | One-time world object for the first sample island tour | Because the World tab opens at AS 8 (see `docs/01` §5.2 row 8) |
| "Benim yerime yap" ("Do it for me") | Rung 4 pictogram | The character performs the step on the player's behalf |
| Expected times by age band | 4–7: 80–120 min; 8–14: 55–70 min; 15+: 45–60 min | Tuned through playtests |
| Logo display | 1.5 s, non-blocking | Over the sea at launch |
