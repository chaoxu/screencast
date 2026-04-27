// Parse a narration plan file. Each non-empty, non-comment line is one of:
//
//   beat-name | sentence text
//   12.5      | sentence text         (literal seconds; pinned start)
//
// Whitespace around `|` is trimmed. Lines starting with `#` are comments.
import { readFileSync } from "node:fs";

export function parsePlan(planPath) {
  const text = readFileSync(planPath, "utf8");
  const entries = [];
  for (const [i, raw] of text.split("\n").entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const pipe = line.indexOf("|");
    if (pipe < 0) {
      throw new Error(`${planPath}:${i + 1}: missing '|' separator`);
    }
    const key = line.slice(0, pipe).trim();
    const sentence = line.slice(pipe + 1).trim();
    if (!key) throw new Error(`${planPath}:${i + 1}: empty beat / time`);
    if (!sentence) throw new Error(`${planPath}:${i + 1}: empty sentence`);
    const numeric = Number(key);
    entries.push({
      lineNumber: i + 1,
      sentence,
      pinnedTime: Number.isFinite(numeric) ? numeric : null,
      beatName: Number.isFinite(numeric) ? null : key,
    });
  }
  return entries;
}

// Read beats.jsonl produced by `screencast record`.
// Each line is `{"t": 12.34, "label": "beat-name"}`.
export function parseBeats(beatsPath) {
  const text = readFileSync(beatsPath, "utf8");
  const out = new Map();
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const obj = JSON.parse(line);
    // Last occurrence wins (in case a driver re-uses a label).
    out.set(obj.label, obj.t);
  }
  return out;
}

export function resolveDesiredStarts(entries, beats) {
  return entries.map((entry) => {
    if (entry.pinnedTime !== null) return entry.pinnedTime;
    const t = beats.get(entry.beatName);
    if (t === undefined) {
      throw new Error(
        `narration plan line ${entry.lineNumber}: beat "${entry.beatName}" not found in beats.jsonl`,
      );
    }
    return t;
  });
}
