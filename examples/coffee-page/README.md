# Example: coffee-page

A 10-second narrated demo of a one-page coffee shop.

## Run it

```bash
# 0. Make sure ffmpeg + F5-TTS are installed and you have voice/ref.wav + voice/ref.txt
# 1. Install Playwright (only needed for this example's driver)
npm install playwright
npx playwright install chromium

# 2. Record (drives the page; produces demo.mov + beats.jsonl)
node ../../bin/screencast.mjs record \
  --driver record.mjs \
  --output demo.mov \
  --beats beats.jsonl

# 3. Build (synthesizes narration + muxes)
node ../../bin/screencast.mjs build \
  --plan narration.txt \
  --video demo.mov \
  --beats beats.jsonl \
  --voice ../../voice/ref.wav \
  --voice-text ../../voice/ref.txt \
  --segments-dir segments \
  --output final.mov \
  --speed 1.05
```

## Iterating

Re-running `build` is fast because synth caches per sentence. To change the third sentence, edit line 3 of `narration.txt` and run `build` again — only that segment is re-synthesized. To change the demo flow, edit `record.mjs` and re-run `record`.

## What you'll see

Roughly 10–13 seconds of:

1. Page intro
2. "Add to cart" button click; cart appears
3. Click again; quantity goes to 2
4. Type address into the input
5. Pay button enables; click it; toast says "Order placed"
6. Quiet beat to end

With your cloned voice over the top.
