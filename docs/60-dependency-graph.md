# 60 — System Dependency Graph

> Scope: 1.0 | 1.1–1.2 | online (1.5+) | 2.0 — the graph covers every release; 1.0 systems are filled in, and the systems of later releases are shown in a separate subgraph.

## 1. Purpose and principles

- Show in one place which system depends on which; prove that **the phase order (plan §11.1) is not arbitrary but derived from this graph**.
- There are two separate kinds of dependency, and they are never mixed:
  - **Code dependency:** one package imports another. It is constrained by the layer rule (plan §7.2): `ui`, `render`, `input` -> `core`; `services` -> `core`; `core` depends on nothing.
  - **Production dependency:** one system must exist for another to be meaningfully testable. This determines the phase order.
- Systems inside core do not call each other; they talk through commands and events. Therefore **there is no code dependency** between two core systems that have a production dependency (e.g. `placement` emits an event, `progression` listens).
- The graph is directed and acyclic. Every place where a cycle could occur is cut with an interface or an event in §3.4.
- Arrow direction: `A -> B` = "B depends on A" (A is built first).

## 2. Decisions

| Decision | Effect on the graph |
|---|---|
| K0, K12 | Online systems are a separate subgraph; the only bridge from the 1.0 graph to them is the service interfaces (TM08). No 1.0 system depends on an online system. |
| K1 | The spike (Phase 1) comes before the root of the graph: no node is final until the render and platform assumptions are validated. |
| K6, K7 | Creation Editor -> Baking -> Blueprint chain; there is no physics node. |
| K8, K9 | The command core and integer coordinates are the root of the graph; save, undo, sync and analytics are all fed from the same node. |
| K13, K19 | The geometry kit is the common ancestor of every system that produces content (decor, buildings, characters, icons). That is why it is in Phase 2. |
| K15 | There is no timer/queue node; "time" is only the injected clock for day/night and event windows. |
| K18 | Textless playability depends on the icon system and sound; the tutorial depends on it. |

## 3. Rules and flows

### 3.1 System nodes

Feature IDs are the same as in `docs/59`. One system node can cover several features.

| Node | System | Features | Package |
|---|---|---|---|
| N01 | Content schemas and compiler | TM03 | content |
| N02 | Command core | TM01 | core |
| N03 | Platform interfaces | TM04, TM13 | platform |
| N04 | Save and migration | TM02, YL09 | core + platform |
| N05 | Geometry kit | TM05 | geo |
| N06 | Icon system | TM06 | tools + ui |
| N07 | i18n | TM07 | i18n |
| N08 | Service interfaces | TM08, TM09, TM11 | services |
| N09 | Chunk render | TM12 | render |
| N10 | Debugging and QA tools | TM10 | tools |
| N11 | Island and parcels | AD01 | core + render |
| N12 | Camera | SN01 | render |
| N13 | Input machine | SN02 | input |
| N14 | UI skeleton | SN03, SN10 | ui |
| N15 | Pathfinding and movement | KR07 | core |
| N16 | Placement | YL01–YL08 | core + ui |
| N17 | Creation Editor | YR01–YR04, YR06, YR09–YR11, YR13, YR15–YR18 | core + ui |
| N18 | Baking | YR05, YR12, YR14 | render (worker) |
| N19 | Blueprint | YR07, YR08 | core |
| N20 | Character | KR01–KR04 | geo + render |
| N21 | Life and Affinity | KR05, KR06 | core |
| N22 | Economy | EK01, EK02, EK04 | core |
| N23 | Crafting | EK03 | core |
| N24 | Buildings and upgrades | BN01–BN04 | core + render |
| N25 | Progression (CP/AS) | EK07, AD02 | core |
| N26 | Research | EK05 | core |
| N27 | Economy simulator | EK08 | tools |
| N28 | Sound and VFX | SN06, SN07 | render + platform |
| N29 | Textless playability | SN11 | ui |
| N30 | Photo mode and sharing | SN04, SN05 | render + platform |
| N31 | NPC | CN01 (requests CN02, stories CN03 and the Market trader EK06 are added in layer 10) | core |
| N32 | Animals | CN04 | core |
| N33 | Quests | IL01, IL02, IL04 | core |
| N34 | Collections and discoveries | IL03, IL05 | core |
| N35 | Time, day/night, weather | SN08, SN09, AD07 | core + render |
| N36 | Terrain editing | AD03, AD04, AD05, AD06 | core + render |
| N37 | Event framework | IL06, IL07 | core + content |
| N38 | Mini-games | IL08 | core + ui |
| N39 | Tutorial | SN12 | core + ui |
| N40 | Store and entitlements | MG01, MG02 | services + platform |
| N41 | Parent gate and Kid Mode | MG03, MG04, MG06 | ui + core |
| N42 | Export/import | MG05 | core + platform |
| N43 | Local visit mode | IL09 | render |
| C01 | Account | CV01 | services (Firebase) |
| C02 | Cloud sync | CV02 | services |
| C03 | Moderation pipeline | CV10 | server |
| C04 | Friends, visits, reactions | CV03, CV04, CV05, CV11 | services |
| C05 | CDN and remote config | CV06, CV07 | services |
| C06 | Wallet (server-authoritative) and Pearl sales | CV09, CV14 | services + server |
| C07 | Challenges and discovery | CV12, CV13 | services + server |
| C08 | Product analytics and parent dashboard | CV08, CV16 | services |
| G01 | Chunk streaming, large island, second island | GL01, GL02 | render + core |
| G02 | Master Works | YR25 (predecessor YR24, 1.2) | core + render |
| G03 | Blueprint marketplace, co-building | GL03, GL04 | services + server |

### 3.2 Text graph

**Root and foundation**
```
N01 Content schemas -> N02 Command core
N01 -> N05 Geometry kit -> N06 Icon system
N01 -> N07 i18n
N02 -> N04 Save           (N03 Platform -> N04)
N02 -> N08 Service interfaces
N03 Platform + N05 Geometry kit -> N09 Chunk render
N02 + N09 -> N10 QA tools
```
**World and input**
```
N02 + N09 -> N11 Island/parcels
N09 -> N12 Camera -> N13 Input machine
N06 + N07 -> N14 UI skeleton
N11 -> N15 Pathfinding
N11 + N13 + N14 -> N16 Placement
```
**Creation**
```
N16 -> N17 Creation Editor -> N18 Baking -> N19 Blueprint
N05 -> N17            (parts are recipes; handles are recipe parameters)
N09 -> N18            (the baked mesh enters the chunk as instanced)
N04 -> N19            (Blueprint slots live in the save)
N19 -> shares the same validator with N42 Export/import
```
**Character**
```
N05 -> N20 Character (body proxy, shells)
N20 + N15 -> N21 Life/Affinity
```
**Game loop**
```
N02 + N01 -> N22 Economy
N16 + N01 -> N24 Buildings
N22 + N24 -> N23 Crafting
N22 + N24 -> N25 Progression (CP/AS)
N22 + N21 + N24 -> N26 Research
N22 + N01 -> N27 Simulator
N17 <- N26            (research only UNLOCKS tools/part families; the editor has no code dependency on research)
```
**Presentation and living things**
```
N12 -> N30 Photo mode/sharing        (N03 -> N30)
N03 + N01 -> N28 Sound
N06 + N14 + N28 -> N29 Textless playability
N20 + N15 -> N31 NPC -> N32 Animals
N16 + N17 + N20 + N24 + N29 -> N39 Tutorial
```
**Content systems**
```
N02 + N01 -> N33 Quests
N25 + N01 -> N34 Collections/discoveries
N09 -> N35 Time/day-night
N11 + N15 + N16 -> N36 Terrain editing
N33 + N01 -> N37 Events
N24 + N21 -> N38 Mini-games
N31 + N33 -> requests; N35 + N34 -> conditional discoveries
```
**Sales, trust, backup**
```
N03 -> N40 Store/entitlements          (N22 -> N40: purchased content unlocks as recipes/parts)
N14 -> N41 Parent gate/Kid Mode -> N40, N30, N42 (the gate sits in front of these three)
N04 -> N42 Export/import -> N43 Local visit mode   (N09 -> N43)
```
**Online (1.5+)**
```
N08 -> C01 Account -> C02 Cloud sync      (N04 -> C02)
C01 -> C03 Moderation pipeline
C02 + C03 + N43 -> C04 Friends/visits/reactions
N08 + N01 -> C05 CDN/remote config
C01 + N40 -> C06 Wallet/Pearl sales
C04 + C03 + N37 -> C07 Challenges/discovery
C01 + N41 -> C08 Analytics/parent dashboard
```
**2.0**
```
N09 -> G01 Chunk streaming/second island
N18 + N19 -> G02 Master Works
C03 + N19 -> G03 Blueprint marketplace;  C02 + C04 -> G03 Co-building
```

### 3.3 Mermaid

```mermaid
flowchart TD
  subgraph TEMEL[Foundation - Phase 2]
    N01[N01 Content schemas]
    N02[N02 Command core]
    N03[N03 Platform]
    N04[N04 Save]
    N05[N05 Geometry kit]
    N06[N06 Icon system]
    N07[N07 i18n]
    N08[N08 Service interfaces]
    N09[N09 Chunk render]
    N10[N10 QA tools]
  end
  subgraph DUNYA[World and input - Phase 3-4]
    N11[N11 Island and parcels]
    N12[N12 Camera]
    N13[N13 Input machine]
    N14[N14 UI skeleton]
    N15[N15 Pathfinding]
    N16[N16 Placement]
  end
  subgraph YARATIM[Creation - Phase 5]
    N17[N17 Creation Editor]
    N18[N18 Baking]
    N19[N19 Blueprint]
  end
  subgraph KARAKTER[Character - Phase 6]
    N20[N20 Character]
    N21[N21 Life and Affinity]
  end
  subgraph DONGU[Game loop - Phase 7]
    N22[N22 Economy]
    N23[N23 Crafting]
    N24[N24 Buildings and upgrades]
    N25[N25 Progression CP AS]
    N26[N26 Research]
    N27[N27 Simulator]
  end
  subgraph DILIM[Slice polish - Phase 8]
    N28[N28 Sound]
    N29[N29 Textless playability]
    N30[N30 Photo and sharing]
    N31[N31 NPC]
    N39[N39 Tutorial]
  end
  subgraph ICERIK[MVP systems - Phase 9]
    N32[N32 Animals]
    N33[N33 Quests]
    N34[N34 Collections and discoveries]
    N35[N35 Time and day-night]
    N36[N36 Terrain editing]
    N37[N37 Events]
    N38[N38 Mini-games]
  end
  subgraph SATIS[Store and backup - Phase 10]
    N40[N40 Store and entitlements]
    N41[N41 Parent gate and Kid Mode]
    N42[N42 Export import]
    N43[N43 Local visit mode]
  end
  subgraph CEVRIMICI[Online - Phase 14 and later]
    C01[C01 Account]
    C02[C02 Cloud sync]
    C03[C03 Moderation pipeline]
    C04[C04 Friends visits reactions]
    C05[C05 CDN and remote config]
    C06[C06 Wallet and Pearl sales]
    C07[C07 Challenges and discovery]
    C08[C08 Analytics and parent dashboard]
  end
  subgraph IKIYE[2.0]
    G01[G01 Chunk streaming and second island]
    G02[G02 Master Works]
    G03[G03 Blueprint marketplace and co-building]
  end

  N01 --> N02
  N01 --> N05
  N01 --> N07
  N05 --> N06
  N02 --> N04
  N03 --> N04
  N02 --> N08
  N03 --> N09
  N05 --> N09
  N02 --> N10
  N09 --> N10

  N02 --> N11
  N09 --> N11
  N09 --> N12
  N12 --> N13
  N06 --> N14
  N07 --> N14
  N11 --> N15
  N11 --> N16
  N13 --> N16
  N14 --> N16

  N16 --> N17
  N05 --> N17
  N17 --> N18
  N09 --> N18
  N18 --> N19
  N04 --> N19

  N05 --> N20
  N20 --> N21
  N15 --> N21

  N02 --> N22
  N16 --> N24
  N22 --> N23
  N24 --> N23
  N22 --> N25
  N24 --> N25
  N22 --> N26
  N21 --> N26
  N24 --> N26
  N22 --> N27

  N03 --> N28
  N06 --> N29
  N14 --> N29
  N28 --> N29
  N12 --> N30
  N03 --> N30
  N20 --> N31
  N15 --> N31
  N16 --> N39
  N17 --> N39
  N20 --> N39
  N24 --> N39
  N29 --> N39

  N31 --> N32
  N02 --> N33
  N25 --> N34
  N09 --> N35
  N11 --> N36
  N15 --> N36
  N16 --> N36
  N33 --> N37
  N24 --> N38
  N21 --> N38

  N03 --> N40
  N22 --> N40
  N14 --> N41
  N41 --> N40
  N04 --> N42
  N41 --> N42
  N42 --> N43
  N09 --> N43

  N08 --> C01
  C01 --> C02
  N04 --> C02
  C01 --> C03
  C02 --> C04
  C03 --> C04
  N43 --> C04
  N08 --> C05
  C01 --> C06
  N40 --> C06
  C04 --> C07
  C03 --> C07
  N37 --> C07
  C01 --> C08
  N41 --> C08

  N09 --> G01
  N18 --> G02
  N19 --> G02
  C03 --> G03
  N19 --> G03
  C04 --> G03
```

### 3.4 How the phase order follows from this graph

Method: take a topological sort of the graph; split the nodes into sets that are "testable at the same time"; pull sets forward according to their risk. Layer rule: a feature's layer cannot be lower than the layer of its dependencies; within the same layer, dependency order is preserved.

| Layer | Nodes | Phase | Why in this order | Gate |
|---|---|---|---|---|
| - | (spike) a throwaway pre-version of N03 + N09 | 1 | If the graph's two root assumptions (WebView memory, instancing performance) are wrong, every `render` and `platform` node changes. This is killed first. | G1 |
| 0 | N01, N02, N03 | 2 | Nodes with no incoming arrows. Everything depends on them. | G2 |
| 1 | N04, N05, N07, N08 | 2 | Depend only on layer 0. Why N04 comes early: the state of every later system goes through save and migration tests from day one. Why N05 comes early: decor, buildings, characters and icons depend on the same kit; style approval (G2) must happen before content. | G2 |
| 2 | N06, N09, N10 | 2–3 | N06 depends on N05; N09 depends on N03 and N05. N10 is the measurement tool for every later gate. | G2 |
| 3 | N11, N12, N13, N14, N15 | 3 | The four preconditions of placement: island, camera, input, UI. Object dragging cannot be written until gesture conflicts are resolved. | G3 |
| 4 | N16 | 4 | The editor reuses placement's validator, snapping and undo as is; the simpler case (island placement) is proven first. | G4 |
| 5 | N17, N18 | 5 | The highest-risk node (YR01, R = 5). It comes **before** the economy and content, because if the editor is not fun, the game has no reason to exist (K20) and the economy is built for nothing. | G5 |
| 6 | N19 and the advanced features of N17/N18 (YR12, YR14, YR15, YR18) | 5 | Blueprint depends on baking and save; Animate and modules depend on baking's keep-separate rule. | G5 |
| 7 | N20, N21 | 6 | Depend only on N05 and N15; in the graph they run parallel to the editor. On a one-person team they are done serially and placed after the editor, because this is the second-riskiest node (KR02, R = 5) and two R = 5 items are never opened at the same time. | G6 |
| 8 | N22, N23, N24, N25, N26, N27 | 7 | Buildings depend on placement; progression depends on economy and buildings; research depends on life (Inspiration). Content counts are not locked until the simulator validates the target curve. | G7 |
| 9 | N28, N29, N30, N31, N39 | 8 | The ring that makes the vertical slice "playable": the tutorial depends on all four previous major systems (placement, editor, character, buildings). | G8 |
| 10 | N32, N33, N34, N35, N36, N37, N38 | 9 | Content is not expanded until the core is proven (if G8 fails, this layer is not started). Terrain height (AD04) comes last: it is the most expensive interaction, with chunks, pathfinding and footprints. | G9 |
| 11 | N40, N41, N42, N43 (+ YR08, TM08 contract tests) | 10 | The content to sell and the save format to export are fixed only once content is complete. Visit mode reads the very same export file. | G10 |
| 12 | (cross-cutting) optimization, accessibility, layout scan | 11 | Not a new node; budget verification of every node. Budget tests have run since Phase 2; here the real-device matrix is closed out. | G11 |
| 13 | (cross-cutting) QA, closed beta, soft launch | 12–13 | - | G12, G13 |
| 14 | C01–C08 | 14 | No node of the 1.0 graph depends on these; that is why they can move to after release (K0). | G14 |
| 15 | G01–G03 | 2.0 | Depend on chunk streaming and server validation. | `docs/55` |

**Differences from the brief's sample order (section 84) and why**

| Brief | This plan | Graph rationale |
|---|---|---|
| Camera as a separate phase before character and placement | Camera + input + island in one phase | N12, N13 and N11 cannot be tested independently of each other (an island cannot be explored without a camera; a camera without an island has no bounds). |
| Character (Phase 3) before placement (Phase 4) | Character after the editor | N20 does not depend on N16/N17; risk decides the order. |
| Progression and crafting as separate phases after construction | Buildings + economy + progression in one phase | N22–N26 form a single loop; separately they cannot answer "is it fun?". |
| Social (Phase 8), economy (Phase 9) | No social in 1.0; online in Phase 14 | K0. |
| Optimization at the end (Phase 11) | Spike first (Phase 1), budget tests in every phase | Brief section 37: "don't leave it to the end". |
| Architecture in Phase 0 | Documentation in Phase 0, architecture skeleton in Phase 2 | The spike result can change the architecture (Godot fallback). |

### 3.5 Cycle-breaking rules

| Possible cycle | How it was broken |
|---|---|
| Editor tools are unlocked by research; research needs Inspiration; Inspiration comes from life; life needs the character | The editor reads "is the tool unlocked?" from a selector (`unlocks`). In Phase 5 all tools are on via a flag; in Phase 7 the selector is wired to research. No code dependency. |
| Placement grants CP; AS unlocks parcels; parcels provide placement area | `placement` emits an event (`object.placed`); `progression` listens. `placement` does not know about `progression`. |
| Buildings offer crafting; crafting produces the building's recipe | A building only declares a "crafting point"; the recipe list is content data. |
| NPC requests use the quest system; quests use the NPC | A request = a condition type of the quest system; the NPC carries only the quest ID. |
| Save knows every system; systems write to save | Systems declare a state slice and a schema; save only walks these declarations. |
| The store unlocks content; content refers to the store record | Content declares `unlock: {type: "entitlement", id}`; the entitlement selector is read from the `wallet` module. |
| The tutorial touches every system | The tutorial only listens to events and emits UI hints; systems do not know about the tutorial. |

### 3.6 Critical path

The longest chain (1.0): `N01 -> N05 -> N09 -> N11 -> N16 -> N17 -> N18 -> N19 -> N42 -> N43`. Any delay on this chain delays the release. Off-chain work (N07 i18n, N28 sound, N33 quests) can move forward while a gate on the critical path is pending.

| Chain | Phase total (plan §11.1) |
|---|---|
| Foundation (Phase 2) | 3 weeks |
| Camera + input + island (Phase 3) | 2 weeks |
| Placement (Phase 4) | 2 weeks |
| Creation Editor (Phase 5) | 6 weeks |
| Character (Phase 6) | 4 weeks |
| Buildings + economy (Phase 7) | 3 weeks |
| Slice polish (Phase 8) | 2 weeks |
| Total up to the vertical slice (Phase 0–8) | 24 weeks |

## 4. Data

The graph is generated from the feature file in `docs/59` §4; it is not drawn by hand. Node definition:

```json
{
  "node": "N18",
  "name": "Pişirme",
  "features": ["YR05", "YR12", "YR14"],
  "packages": ["render"],
  "layer": 5,
  "phase": 5,
  "gate": "G5",
  "dependsOn": ["N17", "N09"]
}
```

Package-level code dependencies are kept in a separate file and feed a lint rule (allowed directions: `ui -> core`, `render -> core`, `input -> core`, `services -> core`, `* -> content schema types`, `* -> platform interfaces`). For data schemas, see `docs/47`.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Circular import | Two core systems called each other directly | Ban on cross-system calls; commands/events only | A cycle check in CI breaks the build | The call is turned into an event (§3.5) |
| Layer violation | DOM or Babylon imported from inside `core` | Lint rule | CI | The code moves to the `render`/`ui` side, leaving an interface in core |
| Hidden online assumption | 1.0 code referenced a `Firebase*` type directly | UI and core know only the interface (plan §7.10) | Lint: concrete classes inside `services` cannot be imported from outside | Moved into DI registration |
| Phase skipping | Work on the next layer started before the gate was passed | Gate rule | Weekly risk list review | The work is frozen; back to the gate |
| Graph drifts from reality | The code gained a new dependency and the document was not updated | The graph is generated from the feature file | CI: the package dependency graph is compared with the allowed directions in this file | ADR + file update |
| Delay on the critical path | The editor or character phase ran long | Cut order (`docs/52` §3.5) | Weekly cadence: gate date slip > 1 week | An off-critical-path feature moves to the next release; the critical path is not cut |

## 6. Tests and acceptance criteria

- Graph script: no cycles; no feature's layer is lower than its dependencies' layer; no arrows from 1.0 nodes to C or G nodes.
- CI lint: no imports outside the allowed directions in §4; no circular imports.
- The `core` package runs headless without DOM, Babylon or Capacitor (plan §7.2); this proves that layers 0–8 can be tested without rendering.
- The online subgraph passes contract tests against a fake server (TM08); G14 does not close until the real backend passes the same tests.
- Each phase's gate (G1–G14) is tied to a row in this file's layer table; there is no unbound gate and no layer without a gate.

## 7. Dependencies

- `docs/00` §7.2 (layers), §10.5 (summary graph), §11.1 (phases and gates).
- `docs/59` (feature IDs, scores).
- `docs/46` (architecture; package boundaries and lint rules), `docs/47` (data models).
- `docs/52`, `docs/53` (scope and slice), `docs/54`, `docs/55` (later releases).

## 8. New constants (proposal)

| Constant | Value | Note |
|---|---|---|
| System node ID | `N01`–`N43` (1.0), `C01`–`C08` (online), `G01`–`G03` (2.0) | Production management ID |
| Number of layers (1.0) | 12 layers + 2 cross-cutting closing layers | §3.4 |
| Critical path | N01, N05, N09, N11, N16, N17, N18, N19, N42, N43 | §3.6 |
| Time to vertical slice | 24 weeks (Phase 0–8 total) | Sum of the plan §11.1 durations |
| Gate date slip alarm | > 1 week | Triggers the cut order |
| Number of R = 5 items open at once | at most 1 | The editor and the full seating system are done serially |
