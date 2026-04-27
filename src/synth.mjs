// Per-sentence synthesis with caching.
//
// Backend is pluggable: by default we shell out to `f5-tts_infer-cli`. To use
// a different backend, set SCREENCAST_TTS to a script that takes
// (ref_wav, ref_text_file, gen_text_file, out_wav) as positional args and
// produces an output WAV. ElevenLabs / OpenAI TTS / Piper all fit this shape.
//
// Cache key is the exact sentence text; identical text reuses a prior WAV.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export function synthesizeSegments({ entries, voiceWav, voiceText, outDir }) {
  mkdirSync(outDir, { recursive: true });
  const segments = [];
  entries.forEach((entry, i) => {
    const txtPath = join(outDir, `seg_${i}.txt`);
    const wavPath = join(outDir, `seg_${i}.wav`);
    const cached =
      existsSync(txtPath) &&
      existsSync(wavPath) &&
      readFileSync(txtPath, "utf8").trim() === entry.sentence.trim();
    if (!cached) {
      writeFileSync(txtPath, `${entry.sentence}\n`);
      runTtsBackend({
        refWav: voiceWav,
        refTextFile: writeRefTextFile(voiceText, outDir),
        genFile: txtPath,
        outWav: wavPath,
      });
      console.error(`[synth] ${i}: ${truncate(entry.sentence, 70)}`);
    } else {
      console.error(`[cache] ${i}: ${truncate(entry.sentence, 70)}`);
    }
    segments.push({ index: i, wavPath, sentence: entry.sentence });
  });
  return segments;
}

function writeRefTextFile(refText, outDir) {
  const path = join(outDir, "_ref.txt");
  writeFileSync(path, refText);
  return path;
}

function runTtsBackend({ refWav, refTextFile, genFile, outWav }) {
  const custom = process.env.SCREENCAST_TTS;
  if (custom) {
    const result = spawnSync(custom, [refWav, refTextFile, genFile, outWav], {
      stdio: "inherit",
    });
    if (result.status !== 0) {
      throw new Error(`SCREENCAST_TTS backend exited with status ${result.status}`);
    }
    return;
  }
  const refText = readFileSync(refTextFile, "utf8").trim();
  const outDir = outWav.slice(0, outWav.lastIndexOf("/"));
  const outName = outWav.slice(outWav.lastIndexOf("/") + 1);
  const result = spawnSync(
    "f5-tts_infer-cli",
    [
      "--model", "F5TTS_v1_Base",
      "--ref_audio", refWav,
      "--ref_text", refText,
      "--gen_file", genFile,
      "--output_dir", outDir,
      "--output_file", outName,
      "--remove_silence",
      "--device", process.env.SCREENCAST_TTS_DEVICE ?? "mps",
    ],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  if (result.status !== 0) {
    throw new Error(
      "f5-tts_infer-cli failed. Install F5-TTS or set SCREENCAST_TTS to a custom backend script.",
    );
  }
}

function truncate(s, n) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
