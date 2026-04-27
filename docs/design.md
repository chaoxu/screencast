# Design notes

## Visuals first, audio adapts

The naive flow for a narrated demo is:

1. Write narration script
2. Synthesize voiceover
3. Try to drive the screen in time with the audio

This is what we tried first. It's hopeless. TTS sentence durations are unpredictable, and the pace of the visuals is what the viewer's eye tracks — if your demo runs `pnpm install` for 4 seconds, the narration that says "while it installs" needs to be 4 seconds, not 6 seconds with awkward pauses on either side.

The right flow is the inverse:

1. Write a driver that does the demo at a natural pace
2. Driver emits `[t=X.XXs] beat-name` checkpoints as visual events happen
3. Narration is a list of `(beat-name, sentence)` pairs
4. Synthesize each sentence independently
5. Drop each sentence at its beat's timestamp; if it would collide with the previous sentence, push it forward

This makes the demo **deterministic and cheap to iterate**. Change one sentence — re-mux is 10 seconds. Change a visual beat — re-record + re-mux is 90 seconds. You never open a video editor.

## Why per-sentence synthesis (not slicing)

We initially synthesized the whole narration as one WAV and tried to slice it on silences. Two problems:

1. **Silence detection is noisy.** TTS inserts pauses at commas, conjunctions, anywhere. You can't reliably distinguish "end of sentence" from "comma pause."
2. **You can't reorder or pad without re-synthesizing the seam.** If sentence 5 ends 0.4s late, you can't push sentence 6 back without leaving an obvious cut in the audio. Each sentence has its own intro inflection that doesn't cross-fade cleanly.

Per-sentence synthesis sidesteps both. Each sentence is its own clean WAV with its own natural beginning and end. Padding between sentences is just silence — no seams to hide.

## Caching

Sentences are keyed by exact text. If `narration.txt` line 5 is unchanged from the last build, segment 5's WAV is reused. This is what makes iterating sentence-by-sentence fast: typo in line 7? Re-synthesize one sentence (~30s on Apple Silicon with F5-TTS), re-align (instant), re-mux (instant).

## The no-overlap solver

Given desired start times `D[0..N]` and synthesized durations `L[0..N]`, compute actual starts:

```
S[0] = D[0]
for i in 1..N:
    S[i] = max(D[i], S[i-1] + L[i-1] + GAP)
```

`GAP` defaults to 0.2s — enough that two sentences sound like distinct utterances, not one run-on.

This means later sentences may slip past their desired beat if earlier sentences ran long. That's fine: when sentences slip, it's because the visuals took longer than expected, and the late sentence is still describing the right thing — just slightly behind.

If you find segments slipping consistently, the fix is shorter sentences, not a tighter solver.

## The `-shortest` trap

`ffmpeg -shortest` truncates the output to the shorter of audio/video. If your audio is 50s and video is 60s, you get 50s — losing the last 10 seconds of visual.

Almost every "mux audio onto video" Stack Overflow answer uses `-shortest`. Don't. Pad the audio with silence to match the video length, then mux without `-shortest`.

## Driver agnosticism

The framework treats your driver as a black box that prints stderr lines and produces visible screen activity. This is deliberate. A driver could be:

- Playwright/Puppeteer driving a web app
- AppleScript driving a native app
- A bash script running terminal commands
- A human pressing record and reading from a list

All you need is the `[t=X.XXs] label` convention on stderr.

## What we deliberately didn't build

- **Visual editor.** That's Descript / Final Cut. The whole point is to avoid one.
- **Realtime captions / subtitles.** Easy to add — sentences plus their start times are already structured. PRs welcome.
- **Avatar / talking-head generation.** Different category; see Synthesia.
- **Voice synthesis from scratch.** F5-TTS, ElevenLabs, etc. are commodity. Backend is pluggable.
