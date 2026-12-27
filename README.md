# Station 4

A browser-first, single-screen interactive stage play about a technician's
last shifts in an old machine room. A complete first-draft arc is playable:
day 9,997, the recurring red square on day 9,998, a modern-station interlude,
day 10,000's retirement, unattended 4 AM harmony, and the successor's day 1.

## Run it

```powershell
npm.cmd install
npm.cmd run dev
```

Open the local address Vite prints. A production build is generated with:

```powershell
npm.cmd run build
```

The contents of `dist/` are a standalone static web game. They can be hosted as
a website or wrapped later with Tauri for Windows/macOS/Linux app packaging.

## Playing

Choose a location directly or from the round list. The list also lets you
revisit a stop before the round ends. Routine walks can be skipped. Press
Tab to move between buttons and Enter to activate one.

On the terminal, open listings for details. At a cabinet, each part of the
phonetic transcription plays its own mechanism. A glowing control on the
machine and its matching dialogue action do the same thing. The first
round ends with an optional listening exercise. Listen first or choose
**Read the notation**. With sound off, the sheet opens automatically.
No answer blocks progress. Try **With felt** at the tape bank and
**Before repair** at the timing core to hear what each last sound does.

## Structure

- `src/engine/` — reusable stage, dialogue, choice-memory, movement, and audio
- `src/content/sceneOne.ts` — all authored content and hotspot layout for scene 1
- `src/content/sceneTwo.ts` — daily fault, modernization, remembered answers
- `src/content/laterScenes.ts` — modern room, retirement, and epilogue
- `src/content/voice.ts` — shared layout and authoring helpers
- `src/engine/machines.ts` — machine names, approximate IPA, physical sound mapping
- `src/engine/terminal.ts` — parts listings, calendar, and mail (art notes in `docs/terminal.md`)
- `src/engine/staging.ts` — moving pieces registered to the original room painting
- `src/engine/performer.ts` — cast poses, footsteps and registration (sheets and prompts in `docs/cast.md`)
- `public/assets/station4/` — staged artwork
- `public/audio/` — local effects, generated cues, and source record

Choices store interpretations of the technician's past. They do not gate or
branch scene events. Each answer gets a several-line local response; selected
interpretations are recalled on later shifts. Visit order is free. Jerry is
always the donor, and the conclusion never changes.

## Sound and artwork

Headphones help with the quiet, spatially separated machine voices. The original
Web Audio score grows out of motors, gates, fan noise, and timing contacts, rather
than human speech or a conventional music track. IPA is an approximate rendering
of perceived syllables, not a literal transcription of spoken names. Mike's
missing final contact is omitted in both notation and sound; clearing the square
does not turn on the circle. A little brass ring changes cabinets when the
technician moves the contact. At 4 AM, the surviving pair agree and Jerry's silence
becomes part of the measure. The green circle has no congratulatory text.

Existing CC0 effects remain in use for hand actions. Their sources are recorded
in `public/audio/SOURCES.md`. See `docs/ART-AND-SOUND.md` for asset provenance and
the timing-panel generation prompt. Noto Serif is used directly for IPA.

Run `npm.cmd test` and `npm.cmd run build` for content invariants and a production
build. The cast uses stepped poses and a fixed stage camera; inspect the
movement at game scale when adjusting the frame anchors.
