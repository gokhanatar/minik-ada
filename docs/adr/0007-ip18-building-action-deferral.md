# ADR 0007 - Work package İP-18 building action strip: actions deferred to 1.1

Status: accepted. Scope: docs/66 İP-18, `packages/content/src/building-actions.ts`.

The action tiles in the building panel are now real buttons. Every action key is bound to one of three paths: open a panel/sub-screen, walk the character to an interaction point and run `life.doActivity`, or defer. The content validator (V-B05) treats any key missing from the table as an error. Deferred keys stay in the table as `defer` and are not drawn in the building panel ("no dead buttons").

Deferred actions and rationale:

1. (Moved out of deferral by İP-19) `music_layers`, `zone_music`, `island_song` work in the Music Studio panel (record and layer selection), `recording_room.record_sound` in drum/grid free play, `fishing`, `shell_collect`, `dive_pier.dive` in the fish/shell mini-game, and `rhythm_game` in the rhythm mini-game (docs/66 İP-19).
2. `exhibit_creation`: there is no exhibit object and no exhibit placement command.
3. `night_windows`: the house renderer has no support for a window-light appearance key.
4. `bulk_move`, `layout_slots`: the placement system has no command for multi-select moves or layout slots.
5. `surface_effects`, `mirror_chrome`: there is no renderer support for surface effects / chrome mirror material.

All other actions bind to a character activity (`act:`), an existing panel (`panel:`) or a building sub-screen (`view:`); the full per-key table lives in `building-actions.ts`.
