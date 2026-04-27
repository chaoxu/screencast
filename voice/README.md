# Voice reference

`screencast` clones your voice from a single reference clip plus its exact transcript.

## What to put here

- **`ref.wav`** — 30–60 seconds of clean speech. Quiet room, no background music, consistent volume. Sample rate 24kHz or higher.
- **`ref.txt`** — exact transcript of `ref.wav`, one paragraph, no timestamps. Punctuation matters; F5-TTS uses it for prosody.

## How to record a good reference

1. Find a quiet room.
2. Read a 5–8 sentence paragraph that covers the cadence of normal speech — ideally one that includes a few questions, one list, and one longer sentence.
3. Record into `~/voice-video-pipeline/input/chao_ref_raw.m4a` (or any path) with QuickTime / Audio Hijack / Reaper.
4. Normalize to `ref.wav`:

   ```bash
   ffmpeg -i raw.m4a -ac 1 -ar 24000 -af "loudnorm=I=-16:LRA=11:TP=-1.5" ref.wav
   ```

5. Save the transcript to `ref.txt`.

## Choosing a backend

`screencast` defaults to F5-TTS (`f5-tts_infer-cli`). To use ElevenLabs, OpenAI TTS, Piper, or anything else, set `SCREENCAST_TTS` to a path of a script that takes:

```
your-tts-script <ref.wav> <ref.txt> <gen-text-file> <out.wav>
```

and produces `out.wav`. See `src/synth.mjs` for the contract.

## Sample script (ElevenLabs adapter)

```bash
#!/usr/bin/env bash
# tts-elevenlabs.sh
ref_wav=$1; ref_txt=$2; gen_file=$3; out_wav=$4
# (Voice cloning happens once — store voice_id, then synthesize)
curl -s "https://api.elevenlabs.io/v1/text-to-speech/$VOICE_ID" \
  -H "xi-api-key: $ELEVENLABS_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"text\":\"$(cat "$gen_file")\",\"model_id\":\"eleven_multilingual_v2\"}" \
  | ffmpeg -y -i pipe:0 -ar 24000 "$out_wav"
```

Then `SCREENCAST_TTS=./tts-elevenlabs.sh screencast build ...`.
