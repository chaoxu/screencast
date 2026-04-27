// Mux audio onto video; optional trim and atempo speed.
//
// Crucially, NO `-shortest` flag — we pad audio to video length elsewhere.
// `-shortest` will silently drop the tail of your video if narration finishes
// early.
import { spawnSync } from "node:child_process";
import { probeDuration } from "./align.mjs";

export function muxAndEdit({ video, audio, output, trim, speed }) {
  const videoDur = probeDuration(video);
  const audioDur = probeDuration(audio);

  const args = ["-y", "-hide_banner", "-loglevel", "error"];
  if (trim) args.push("-ss", String(trim.head));
  if (trim) args.push("-t", String(Math.max(0, videoDur - trim.head - trim.tail)));
  args.push("-i", video, "-i", audio);

  const filters = [];
  if (speed && speed !== 1) {
    filters.push(`[0:v]setpts=PTS/${speed}[v]`);
    filters.push(`[1:a]atempo=${speed}[a]`);
  } else {
    filters.push(`[0:v]copy[v]`);
    filters.push(`[1:a]anull[a]`);
  }
  args.push("-filter_complex", filters.join(";"), "-map", "[v]", "-map", "[a]");
  args.push("-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p");
  args.push("-c:a", "aac", "-b:a", "192k");
  args.push(output);

  const r = spawnSync("ffmpeg", args, { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`ffmpeg mux/edit failed (status ${r.status})`);
  return { videoDur, audioDur, finalDur: probeDuration(output) };
}
