# ADR 0009 - İP-23 voice guidance: no recorded clips

Status: accepted. Scope: `apps/game/src/features/tutorial`, docs/61 §3.2.

The design (docs/61 §3.2, beat 2) called for short recorded audio. The repository contains no recorded clips (the `voice.*` keys in the step content are empty references), and 1.0 uses synthesized audio only. The speaker button in the corner toggled the `settings.voiceGuide` key but played no sound, which violated the "no button that does nothing" principle.

Decision: the button stays and plays a real step-hint sound using a synthesized audio cue.

1. When the button is switched on, it immediately plays `char.murmur` (a murmur), so the player can hear that the button works.
2. While it is on, `char.murmur` plays at the start of every new step; when the character points (the 14-second beat), `char.exclaim` plays. There are no sentences (decision K18); the sound is only a "look here" cue.
3. The button is visible only during the core tutorial (the short-tutorial decision); when the setting is on, contextual hints play the same cues.

If recorded clips are added, the `voice` field is bound to a clip ID; this decision keeps the synthesized cue as a fallback. Nothing else changes: the setting key and the save schema stay the same.
