# Audio provenance and implementation

The runtime soundscape uses the two recordings already supplied with Ontrack. Their primary Freesound pages both explicitly state Creative Commons 0, which permits modification and redistribution including commercial use.

| Runtime asset             | Original recording                                                                                                                 | Author    | Licence                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------- |
| `public/audio/train.mp3`  | [Train ride (inside the car), sound 509145](https://freesound.org/people/Mixigodo/sounds/509145/)                                  | Mixigodo  | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/audio/nature.mp3` | [Birds in the Slovenian Forest, Processed w/ Generated Noise, sound 850507](https://freesound.org/people/GammaGool/sounds/850507/) | GammaGool | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

Checked against the primary source pages on 9 December 2026. Original source WAVs remain unchanged in the repository. Attribution is retained here even though CC0 does not require it.

## Preparation

Run `node scripts/prepare-audio.mjs` with FFmpeg installed to reproduce the runtime files. The train segment uses original seconds 12 through 76, before the larger changes visible later in the recording. The birds segment uses seconds 3 through 59, excluding the low-level opening and closing tails. The selected segments receive conservative high-pass and low-pass filters and loudness normalization. Each segment ends with a two-second equal-power crossfade from its tail to its head. The next loop sample then continues from that head segment, rather than jumping into silence.

Source waveform plots and per-frame RMS were inspected. Processed output measured with FFmpeg `volumedetect`:

| Loop   | Duration   | Download | Mean volume | Maximum volume |
| ------ | ---------- | -------- | ----------- | -------------- |
| Train  | 62 seconds | 970 KiB  | -25.3 dBFS  | -8.4 dBFS      |
| Nature | 54 seconds | 845 KiB  | -32.1 dBFS  | -8.1 dBFS      |

Output is 44.1 kHz stereo MP3 at 128 kbps. Web Audio decodes each file once and uses native sample-buffer loops, avoiding a JavaScript loop scheduler that can stall in hidden tabs. Audio is fetched after a user explicitly enables sound. This limits the initial page transfer. Human listening evaluation was not available to the agent; waveform continuity and signal levels were inspected, and runtime state behaviour was tested. A final headphone listening pass remains useful before public release.

## Kohi inspection and replacements

Reviewed [Kohi](https://github.com/Jyozaa/kohi), including `public/audio/ambient/`, `src/audio/focusSounds.ts`, `src/hooks/useFocusAudio.ts` and `src/hooks/usePomodoroTimer.ts`. Useful ideas were decoded-buffer caching, direct-gesture AudioContext activation, gain envelopes and a quiet synthesized completion chime. This mixer is implemented independently and supports simultaneous channels rather than Kohi's single active ambience.

Kohi's four MP3 files do not include a redistribution licence or source attribution record in the repository. Embedded artist metadata names Ambiyora, Just Relaxing Sounds, Relaxing Escapes and KeyboardSounds ASMR. Those files are not copied into Ontrack.

Lake wash, rain, ventilation, distant cafe room texture, typing, fire crackle and supplementary wheel rhythm are original procedural waveforms in `src/audio/synthesis.ts`. They contain no third-party samples or intelligible speech. The cafe layer is a synthesized distant room texture, not a recorded cafe. Fire crackle is an optional personal sound preference and does not represent a carriage fireplace.

## Lifecycle and environment

The independent channel gains feed a master gain and gentle protective compressor. Every volume change uses a smooth AudioParam envelope. Recorded files and in-flight decoding promises are cached. Concurrent activation is deduplicated, stale decoding results cannot create nodes after disposal, and failed fetches can be retried. Optional procedural channels are created lazily. Persistent settings include all layer gains, master level and mute. Playback is never automatically enabled on page load.

Train volume follows speed, the nature channel follows passing flocks and becomes quieter at night and in rain, rain follows weather intensity, and ventilation responds to speed, storms and the window latch. A separate stereo water texture fades with exposed lake area through the nature channel. It shares that filter, level and mute. The latch also changes exterior filtering. Completion tones respect master volume and mute. Browser interruption updates the enabled state so the interface can offer a direct-gesture resume. The app does not stop audio simply because a focus timer pauses or the tab is hidden.
