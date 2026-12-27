# Station 4 sound sources

The seven recordings in this table are high-quality MP3 preview encodes from
[Freesound](https://freesound.org/) and were published under
[Creative Commons Zero 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
Attribution is not required, but the sources are documented here for provenance.

| File | Work | Creator | Source |
| --- | --- | --- | --- |
| `hum.mp3` | Computer Hum 1 | elle-trudgett | https://freesound.org/people/elle-trudgett/sounds/146949/ |
| `beep.mp3` | 1005hz Harmonic Censor beep | Sadiquecat | https://freesound.org/people/Sadiquecat/sounds/843092/ |
| `steam.mp3` | Steam.wav | SukritSen | https://freesound.org/people/SukritSen/sounds/398077/ |
| `click.mp3` | click | OtisJames | https://freesound.org/people/OtisJames/sounds/215772/ |
| `clack.mp3` | ClickClack.WAV | raficacosta | https://freesound.org/people/raficacosta/sounds/576113/ |
| `clank.mp3` | Mechanical1.wav | BMacZero | https://freesound.org/people/BMacZero/sounds/94120/ |
| `ticker.mp3` | Ticker Tape Machine FF652.aif | martinimeniscus | https://freesound.org/people/martinimeniscus/sounds/199484/ |

Downloaded 2026-07-30. The game does not make network requests for audio during
play; these local files are shipped with the build.

## New cues and edits

- `contact-1.wav`, `contact-2.wav`, `contact-3.wav`: single throws cut from
  raficacosta's CC0 `clack.mp3` at 1.324, 3.766 and 4.517 seconds, respectively.
  Each is 230 ms, 24 kHz mono, with a 5 ms attack and 70 ms fade out.
- `door.mp3`: original generated Foley for Station 4 (OpenAI Sound).
  Direction: a heavy machine-room door catches, then a firmer pull seats
  the latch with a double click. Trimmed to 0.48–2.50 s of the source,
  +10 dB, 15 ms fade in, 180 ms fade out. Not a Freesound recording.
- The room tones, cabinet voices, footsteps, keyboard, cup, casing taps,
  hum, scanner, switches and closing score are synthesized in
  `src/engine/audio.ts`. No score recording is required.

## Playback

| State / trigger | Perspective and priority | Exit / variation |
| --- | --- | --- |
| Old room | Low continuous air and motors; Jerry left, Mike center, Linda right | 6.4 s turns, 1 s bed crossfade. Mike's contact is absent during the fault. |
| Listen / replay | One foreground cabinet or part at a time | Cancels other phrases and steam. IPA and component names also describe the sound. |
| Working by ear | Two rounds of knuckle taps; a hum from just below the fan | Second round matches the timing core; the hum rises from 158 to 165 Hz. |
| Transfer | The two resonances of the tape gate follow the brass contact to the centre | No further tape motor or index reed. |
| Interactions | One local sample per effect; repeats replace the previous one | Contact throws rotate through three cuts. Scene changes stop effects. |
| Modern room | Centered ventilation, no answering phrases | Superseded on return to the old room. |
| Four o'clock | Two surviving voices in time, alternating upper and lower measures | The unfinished first afternoon cadence resolves 4.84 s in. Continues into the next morning. |
| Power off | Last contact settles; all motors and the score fall away | Only the same door latch as the technician's departure can still sound. |

Mute covers samples and synthesis. Missing media or an unavailable Web Audio
context never interrupts the text or blocks progress.
