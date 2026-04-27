// Spawn a screen capture and a user-supplied driver in parallel. Scrape
// `[t=X.XXs] label` lines from the driver's stderr into beats.jsonl while
// ffmpeg captures the screen.
//
// Capture backend defaults to ffmpeg avfoundation on macOS. Override with the
// SCREENCAST_CAPTURE_INPUT env var (e.g. ":0.0+100,200" for x11grab on Linux).
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const BEAT_RE = /\[t=([\d.]+)s\]\s*(.+)/;

export async function record({ driver, output, beatsPath, captureArgs, warmupMs = 1500 }) {
  const ffmpeg = spawn("ffmpeg", buildCaptureArgs(captureArgs ?? defaultCaptureArgs(), output), {
    stdio: ["pipe", "inherit", "inherit"],
  });
  await sleep(warmupMs);

  const beatsStream = createWriteStream(beatsPath);
  const t0 = Date.now();
  const child = spawn("node", [driver], {
    stdio: ["inherit", "inherit", "pipe"],
    env: { ...process.env, SCREENCAST_T0: String(t0) },
  });
  child.stderr.on("data", (chunk) => {
    process.stderr.write(chunk);
    for (const line of chunk.toString().split("\n")) {
      const m = line.match(BEAT_RE);
      if (m) {
        beatsStream.write(JSON.stringify({ t: parseFloat(m[1]), label: m[2].trim() }) + "\n");
      }
    }
  });
  await new Promise((resolve, reject) => {
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`driver exited ${code}`))));
    child.on("error", reject);
  });
  beatsStream.end();

  ffmpeg.stdin.write("q");
  ffmpeg.stdin.end();
  await new Promise((r) => ffmpeg.on("exit", r));
}

function defaultCaptureArgs() {
  if (process.platform === "darwin") {
    return ["-f", "avfoundation", "-framerate", "30", "-capture_cursor", "1", "-i", "0:none"];
  }
  if (process.platform === "linux") {
    return ["-f", "x11grab", "-framerate", "30", "-i", process.env.DISPLAY ?? ":0.0"];
  }
  throw new Error(`No default capture backend for ${process.platform}; set SCREENCAST_CAPTURE_INPUT.`);
}

function buildCaptureArgs(captureInput, output) {
  return [
    "-y",
    "-hide_banner",
    "-loglevel", "error",
    ...captureInput,
    "-c:v", "libx264",
    "-preset", "ultrafast",
    "-pix_fmt", "yuv420p",
    output,
  ];
}
