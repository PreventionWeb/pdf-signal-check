# Story audio (AI-generated)

Optional audio for the animation embedded on About (`#about-video`); existing `story.html` links forward there. Nothing here is a recording of a person or a performance by a musician: both the narration and the music are **AI-generated**.

The page requests no audio at startup. Play or seeking loads the locally assembled soundtrack; Mute, Volume, and independent Music Level controls manage its sound. Captions and the transcript also explain the story. Playback always uses the soundtrack as its clock, including when muted and when showing reduced-motion stills. The separate clips and music bed are assembly inputs; the browser does not play them individually.

## Narration: `01-…` to `18-….mp3`

- Model: Microsoft MAI-Voice-2.1 (`microsoft/mai-voice-2.1`), through OpenRouter's `/api/v1/audio/speech`
- Voice: `en-GB-Emily:MAI-Voice-2.1` with Azure speaking style `{ "style": "narrator", "styledegree": 1.0 }`
- Generated: 2026-12-14. Auditioned head-to-head (Scenes 5 and 18, forward and reversed order via `google/gemini-3.1-pro-preview` + FFmpeg telemetry) against Mistral Voxtral TTS 3 Harriet (`mistralai/voxtral-mini-tts-3-0`, `voice_590`). Emily won 4–0 across both scenes and orders on natural cadence, warmth, and clean pronunciation of `U N D R R` and `Prevention Web`, whereas Harriet inserted halting mid-sentence pauses (`3.43 s` internal silence on Scene 5 vs `0 s` for Emily).
- Script: `src/story/script.js` (`speak`, or else `narration`, per scene), with plain punctuation and no inserted pauses (`[breath]` tags are never used). Numbers and years are spelled out for the voice. The manifest with each clip's text and duration is `src/story/narration.json`.
- Processing: loudness-normalised to −16 LUFS, mono, 24 kHz, 64 kbit/s MP3 (eliminating the double-encoded `32k -> 32k` sibilance artefacts of earlier builds). The 18 current clips total 162.90 seconds, with all internal gaps `< 0.9 s` and all clips verified via `google/gemini-3.8-flash` audio QA.
- Regenerate: `node --env-file=<path to .env with OPENROUTER_API_KEY> scripts/generate-story-narration.mjs` (supports `--dry-run` and `--force --scene <id>` for targeted retakes). Unchanged lines matching model, voice, settings, and bitrate are kept, and `test/story-narration.test.js` fails if the script and clips drift apart.

## Music bed: `music-bed.mp3`

- Model: Google Lyria 3 Pro (`google/lyria-3-pro-preview`), through OpenRouter streamed chat completions (`modalities: ["text", "audio"]`, generated via `scripts/generate-story-music.mjs`)
- Generated: 2026-12-14 (third candidate after Rule 5 screening rejected Candidates 1 and 2 for background chatter at `0:36–0:45` and vocal humming + lo-fi drums).
- Prompt: “Pure acoustic chamber instrumental underscore only. Instrumental only, no vocals, no speech, no background chatter, no drums or percussion. Begins immediately on beat one at 0:00 with clean, dry acoustic pizzicato cello and viola playing a gentle, curious, steady 102 BPM ostinato in D minor with warm Dorian and F major harmonies, joined by soft close-miked felt upright piano chords and a quiet warm low string sustain. Clean studio chamber production inspired by modern European documentary explainers: warm rolled-off highs, spacious midrange pocket for spoken narration, completely steady and understated for seamless looping, no dramatic crescendos or sudden impacts. Create an instrumental bed suitable for looping beneath spoken narration. No vocals or speech.”
- Screening (Rule 5): `0.0–0.5 s` RMS measured `-18.1 dBFS` (`> -28 dBFS` immediate onset), `0.5–1.0 s` `-24.1 dBFS`. Full `180.06 s` track screened (`0–45 s` via `google/gemini-3.1-pro-preview`, `45–180 s` via `google/gemini-3.8-flash`) with zero vocals, zero chatter, and zero drums.
- Processing: single-pass `180.06 s` bed loudness-normalised to −20 LUFS, mono, 24 kHz, 128 kbit/s MP3 (`2,882,349` bytes).
- Rights: generated output from Google's Lyria model under the provider's terms of use; no third-party samples were supplied.

## Single-clock soundtrack: `soundtrack.mp3` & `soundtrack-channels.mp3`

Run `npm run story:audio` after changing narration, music, or visual timing. This is entirely local (`scripts/build-story-soundtrack.mjs`), uses `ffmpeg` and the existing audio, and never calls a paid API or network endpoint. It applies scene `narrationLeadInMs` (`adelay`), joins clips to scene lengths, trims `music-bed.mp3` (or loops it with a `6 s` equal-power quarter-sine crossfade when shorter than the timeline), applies spectral vocal-carving EQ (`highpass=f=45:p=2`, `-2 dB` at `240 Hz`, `-3 dB` at `2400 Hz`, `lowpass=f=6500:p=2`), fades in (`0.4 s`) and out (`2.5 s`) at `level: 0.42`, and ducks smoothly via RMS sidechain compression (`threshold=0.04:ratio=3.5:attack=45:release=950:knee=4:detection=rms:link=average`).

In a single FFmpeg pass, it emits two files sharing one timeline clock (`src/story/playback.json` records scene cues and SHA-256 hashes):

- `soundtrack.mp3`: mixed mono `24 kHz`, `64 kbit/s` MP3 (`-17.5 LUFS`, `1,380,717` bytes at `172.51 s`) fallback.
- `soundtrack-channels.mp3`: independent dual-mono stereo (`-joint_stereo 0`), `24 kHz`, `128 kbit/s` MP3 (`2,761,389` bytes) with narration on Left (`-17.3 LUFS`, `-91 dBFS` during the opening lead-in) and pre-ducked music scaled by `1 / 0.75` on Right (`-32.8 LUFS`) so Web Audio can adjust music gain independently around `defaultLevel: 0.75`.

A single media element owns playback time, mute, volume, speed, and buffering. All stage animations are paused Web Animations sampled at the current media position. Reduced motion changes the visual presentation, not the timeline.
