// Generates per-scene narration with ElevenLabs (text-to-speech with character timestamps) through a
// content-addressable cache, then rebuilds word timing (src/generated/captions.json) and the SRT subtitles.
// Only blocks whose request (text, voice, model, seed, settings, format) changed are synthesised.
//
// Usage: node --env-file-if-exists=.env scripts/generate-narration.mjs [options]
//   --force            regenerate every block (spends credits)
//   --force=id,id      regenerate only these scene blocks
//   --offline          never call ElevenLabs; fail on any cache miss
//   --dry-run          report hits/misses and estimated credits, write nothing
//   --prune            delete cache entries no longer referenced by src/narration.json
import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { buildRequest, createTtsCache, estimateCredits, readEntry, requestHash } from "./tts-cache.mjs";

const root = new URL("..", import.meta.url);
const cacheDir = fileURLToPath(new URL("public/audio/narration/", root));
const cfg = JSON.parse(await readFile(new URL("src/narration.json", root), "utf8"));
const args = process.argv.slice(2);
const forceArg = args.find((a) => a === "--force" || a.startsWith("--force="));
const forceIds = forceArg?.includes("=") ? new Set(forceArg.split("=")[1].split(",").filter(Boolean)) : null;
const force = (id) => Boolean(forceArg) && (!forceIds || forceIds.has(id));
const offline = args.includes("--offline");
const dryRun = args.includes("--dry-run");
const prune = args.includes("--prune");
const unknown = args.filter((a) => !/^--(force(=.*)?|offline|dry-run|prune)$/.test(a));
if (unknown.length) throw new Error(`Unknown option(s): ${unknown.join(" ")}`);
if (forceIds) for (const id of forceIds) if (!cfg.scenes.some((s) => s.id === id)) throw new Error(`--force: unknown scene "${id}"`);
await mkdir(cacheDir, { recursive: true });
await mkdir(new URL("src/generated/", root), { recursive: true });

const MAX_PARALLEL = 3; // ElevenLabs Starter plan concurrency limit.
let active = 0;
const queue = [];
const slot = () => new Promise((resolve) => {
  const go = () => { active++; resolve(() => { active--; queue.shift()?.(); }); };
  active < MAX_PARALLEL ? go() : queue.push(go);
});

async function synthesize(request) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error("ELEVENLABS_API_KEY is not set (put it in .env); needed only for cache misses.");
  const release = await slot();
  try {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(
        `https://api.elevenlabs.io/v1/${request.endpoint.replace("text-to-speech", `text-to-speech/${request.voiceId}`)}?output_format=${request.outputFormat}`,
        { method: "POST", headers: { "xi-api-key": apiKey, "content-type": "application/json" }, body: JSON.stringify(request.body) },
      );
      if ((res.status === 429 || res.status >= 500) && attempt < 5) {
        await new Promise((r) => setTimeout(r, 1500 * 2 ** (attempt - 1)));
        continue;
      }
      if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
      const body = await res.json();
      return { audio: Buffer.from(body.audio_base64, "base64"), alignment: body.alignment };
    }
  } finally {
    release();
  }
}

const blocks = cfg.scenes.map((scene, i) => ({
  scene,
  request: buildRequest(cfg.voice, scene.text, { previous: cfg.scenes[i - 1]?.text, next: cfg.scenes[i + 1]?.text }),
}));

if (dryRun) {
  let saved = 0, needed = 0;
  for (const { scene, request } of blocks) {
    const hash = requestHash(request);
    const credits = estimateCredits(request.body.model_id, request.body.text.length);
    const hit = !force(scene.id) && (await readEntry(cacheDir, hash));
    hit ? (saved += credits) : (needed += credits);
    console.log(`${scene.id.padEnd(10)} ${hit ? "hit " : "MISS"} ${hash.slice(0, 12)} ${String(credits).padStart(4)} credits`);
  }
  console.log(`dry run: would spend ~${needed} credits, reuse ~${saved}`);
  process.exit(0);
}

const cache = createTtsCache({ dir: cacheDir, synthesize, force, offline });
const results = await Promise.all(blocks.map(({ scene, request }) => cache.get(request, scene.id)));

/** Groups character timings into words. */
function toWords(alignment, offset) {
  const { characters, character_start_times_seconds: s, character_end_times_seconds: e } = alignment;
  const words = [];
  let cur = null;
  characters.forEach((ch, i) => {
    if (/\s/.test(ch)) { if (cur) words.push(cur); cur = null; return; }
    if (!cur) cur = { text: "", start: s[i] + offset, end: e[i] + offset };
    cur.text += ch;
    cur.end = e[i] + offset;
  });
  if (cur) words.push(cur);
  return words;
}

/** Splits words into subtitle cues of at most ~42 chars, breaking after punctuation when possible. */
function toCues(words) {
  const cues = [];
  let line = [];
  const flush = () => { if (line.length) cues.push({ text: line.map((w) => w.text).join(" "), start: line[0].start, end: line.at(-1).end }); line = []; };
  for (const w of words) {
    const len = line.map((x) => x.text).join(" ").length + w.text.length + 1;
    if (line.length && len > 42) flush();
    line.push(w);
    if (/[.:,;!?]$/.test(w.text) && line.map((x) => x.text).join(" ").length > 18) flush();
  }
  flush();
  return cues;
}

const srtTime = (t) => {
  const ms = Math.round(t * 1000);
  const p = (n, l = 2) => String(n).padStart(l, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};

const out = { voice: cfg.voice, scenes: [] };
const allCues = [];
cfg.scenes.forEach((scene, i) => {
  const { entry, status } = results[i];
  const alignment = entry.alignment;
  const offset = scene.startSec + scene.offsetSec;
  const words = toWords(alignment, offset);
  const duration = entry.durationSec;
  const sceneEnd = offset + duration;
  if (sceneEnd > scene.endSec) console.warn(`WARNING: ${scene.id} narration ends at ${sceneEnd.toFixed(2)}s, after scene end ${scene.endSec}s`);
  const cues = toCues(words);
  // Keep each cue on screen until the next one starts (max +0.6 s) for readability.
  cues.forEach((c, j) => { const next = cues[j + 1]?.start ?? scene.endSec; c.end = Math.min(Math.max(c.end, c.end + 0.6), next - 0.02, scene.endSec - 0.05); });
  allCues.push(...cues);
  out.scenes.push({ id: scene.id, hash: entry.hash, audio: `audio/narration/${entry.hash}.mp3`, startSec: offset, durationSec: duration, words, cues });
  console.log(`${scene.id.padEnd(10)} ${status.padEnd(6)} ${entry.hash.slice(0, 12)} ${offset.toFixed(2)}s -> ${sceneEnd.toFixed(2)}s (slot ends ${scene.endSec}s)`);
});
await writeFile(new URL("src/generated/captions.json", root), JSON.stringify(out, null, 1));
const srt = allCues.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join("\n");
await writeFile(new URL("public/ghibli-explorer.en.srt", root), srt);

if (prune) {
  const keep = new Set(out.scenes.map((s) => s.hash));
  const stale = (await readdir(cacheDir)).filter((f) => /^[0-9a-f]{64}\.(mp3|json)$/.test(f) && !keep.has(f.slice(0, 64)));
  await Promise.all(stale.map((f) => rm(new URL(f, `file://${cacheDir}`))));
  console.log(`pruned ${stale.length} stale cache file(s)`);
}
const { hits, misses, forced, savedCredits, spentCredits } = cache.stats;
console.log(`cues: ${allCues.length}`);
console.log(`cache: ${hits} hit(s), ${misses} miss(es)${forced ? ` (${forced} forced)` : ""}; ElevenLabs credits ~${spentCredits} spent, ~${savedCredits} saved`);
