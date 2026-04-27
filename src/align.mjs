// Solve non-overlapping segment placement and produce the mixed narration WAV.
//
//   actual[0]   = desired[0]
//   actual[i]   = max(desired[i], actual[i-1] + duration[i-1] + GAP)
import { spawnSync } from "node:child_process";

const GAP_SECONDS = 0.2;

export function alignAndMix({ segments, desiredStarts, totalDuration, outputWav }) {
  if (segments.length !== desiredStarts.length) {
    throw new Error("segments and desiredStarts length mismatch");
  }
  const durations = segments.map((s) => probeDuration(s.wavPath));
  const actual = [];
  let prevEnd = 0;
  desiredStarts.forEach((d, i) => {
    const earliest = i === 0 ? 0 : prevEnd + GAP_SECONDS;
    const start = Math.max(d, earliest);
    actual.push(start);
    prevEnd = start + durations[i];
  });
  const total = Math.max(totalDuration ?? 0, prevEnd);

  const filterParts = [];
  segments.forEach((_, i) => {
    const delayMs = Math.round(actual[i] * 1000);
    filterParts.push(`[${i}:a]adelay=${delayMs}|${delayMs},apad=whole_dur=${total}[a${i}]`);
  });
  const mixIns = segments.map((_, i) => `[a${i}]`).join("");
  const filter = `${filterParts.join(";")};${mixIns}amix=inputs=${segments.length}:dropout_transition=0:normalize=0[mix]`;

  const args = ["-y", "-hide_banner", "-loglevel", "error"];
  for (const seg of segments) args.push("-i", seg.wavPath);
  args.push("-filter_complex", filter, "-map", "[mix]", "-t", String(total), outputWav);
  const r = spawnSync("ffmpeg", args, { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`ffmpeg amix failed (status ${r.status})`);

  return { actual, durations, total };
}

export function probeDuration(path) {
  const r = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
    { encoding: "utf8" },
  );
  if (r.status !== 0) throw new Error(`ffprobe failed for ${path}`);
  return parseFloat(r.stdout.trim());
}
