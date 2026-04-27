#!/usr/bin/env node
// screencast — narrated product demos as code.
//
//   screencast record  --driver path.mjs --output demo.mov --beats beats.jsonl
//   screencast build   --plan narration.txt --video demo.mov --beats beats.jsonl
//                      --voice voice/ref.wav --voice-text voice/ref.txt
//                      --output final.mov [--trim head,tail] [--speed N]
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parsePlan, parseBeats, resolveDesiredStarts } from "../src/plan.mjs";
import { synthesizeSegments } from "../src/synth.mjs";
import { alignAndMix, probeDuration } from "../src/align.mjs";
import { muxAndEdit } from "../src/build.mjs";
import { record } from "../src/record.mjs";

function parseArgs(argv) {
  const out = { positional: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        out[k] = true;
      } else {
        out[k] = next;
        i++;
      }
    } else {
      out.positional.push(a);
    }
  }
  return out;
}

async function cmdRecord(args) {
  const driver = resolve(args.driver ?? required("--driver"));
  const output = resolve(args.output ?? "demo.mov");
  const beats = resolve(args.beats ?? "beats.jsonl");
  await record({ driver, output, beatsPath: beats });
  console.error(`[record] video=${output} beats=${beats}`);
}

async function cmdBuild(args) {
  const planPath = resolve(args.plan ?? required("--plan"));
  const video = resolve(args.video ?? required("--video"));
  const beatsPath = resolve(args.beats ?? "beats.jsonl");
  const voiceWav = resolve(args.voice ?? required("--voice"));
  const voiceText = readAll(args["voice-text"] ?? required("--voice-text"));
  const output = resolve(args.output ?? "final.mov");
  const segmentsDir = resolve(args["segments-dir"] ?? "segments");
  const trim = parseTrim(args.trim);
  const speed = args.speed ? parseFloat(args.speed) : 1;

  mkdirSync(dirname(output), { recursive: true });
  mkdirSync(segmentsDir, { recursive: true });

  const entries = parsePlan(planPath);
  const beats = parseBeats(beatsPath);
  const desiredStarts = resolveDesiredStarts(entries, beats);

  const segments = synthesizeSegments({
    entries,
    voiceWav,
    voiceText,
    outDir: segmentsDir,
  });

  const videoDur = probeDuration(video);
  const narrationWav = resolve(args["narration-wav"] ?? "narration.wav");
  const aligned = alignAndMix({
    segments,
    desiredStarts,
    totalDuration: videoDur,
    outputWav: narrationWav,
  });

  printPlan(entries, desiredStarts, aligned);

  muxAndEdit({ video, audio: narrationWav, output, trim, speed });
  console.error(`[build] ${output}`);
}

function parseTrim(spec) {
  if (!spec || spec === true) return null;
  const [head, tail] = spec.split(",").map(parseFloat);
  return { head: head || 0, tail: tail || 0 };
}

function readAll(path) {
  return readFileSync(path, "utf8");
}

function required(flag) {
  console.error(`missing ${flag}`);
  process.exit(2);
}

function printPlan(entries, desired, aligned) {
  const rows = entries.map((e, i) => ({
    seg: i,
    desired: desired[i].toFixed(2),
    actual: aligned.actual[i].toFixed(2),
    dur: aligned.durations[i].toFixed(2),
    text: e.sentence.length > 50 ? e.sentence.slice(0, 49) + "…" : e.sentence,
  }));
  console.error("seg | desired | actual |  dur | sentence");
  for (const r of rows) {
    console.error(`${r.seg.toString().padStart(3)} |   ${r.desired}  |  ${r.actual} | ${r.dur} | ${r.text}`);
  }
}

const [, , cmd, ...rest] = process.argv;
const args = parseArgs(rest);

if (cmd === "record") await cmdRecord(args);
else if (cmd === "build") await cmdBuild(args);
else {
  console.error("usage: screencast <record|build> [args]");
  console.error("  record  --driver record.mjs --output demo.mov [--beats beats.jsonl]");
  console.error("  build   --plan narration.txt --video demo.mov --beats beats.jsonl");
  console.error("          --voice voice/ref.wav --voice-text voice/ref.txt");
  console.error("          --output final.mov [--trim head,tail] [--speed N]");
  process.exit(2);
}
