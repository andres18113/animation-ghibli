// Generates per-scene narration with ElevenLabs (text-to-speech with character timestamps),
// then builds word-level timing (src/generated/captions.json) and an SRT subtitle file.
// Usage: node --env-file=.env scripts/generate-narration.mjs [--force]
import { readFile, writeFile, mkdir, access } from "node:fs/promises";

const root = new URL("..", import.meta.url);
const cfg = JSON.parse(await readFile(new URL("src/narration.json", root), "utf8"));
const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) throw new Error("ELEVENLABS_API_KEY is not set (use node --env-file=.env).");
const force = process.argv.includes("--force");
await mkdir(new URL("public/audio/narration/", root), { recursive: true });
await mkdir(new URL("src/generated/", root), { recursive: true });

const exists = (u) => access(u).then(() => true, () => false);

async function synthesize(scene) {
  const mp3Url = new URL(`public/audio/narration/${scene.id}.mp3`, root);
  const alignUrl = new URL(`public/audio/narration/${scene.id}.alignment.json`, root);
  if (!force && (await exists(mp3Url)) && (await exists(alignUrl))) {
    return JSON.parse(await readFile(alignUrl, "utf8"));
  }
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${cfg.voice.id}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        text: scene.text,
        model_id: cfg.voice.model,
        seed: 1986,
        voice_settings: { stability: 0.55, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, speed: 1.08 },
      }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
  const body = await res.json();
  await writeFile(mp3Url, Buffer.from(body.audio_base64, "base64"));
  await writeFile(alignUrl, JSON.stringify(body.alignment));
  return body.alignment;
}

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
for (const scene of cfg.scenes) {
  const alignment = await synthesize(scene);
  const offset = scene.startSec + scene.offsetSec;
  const words = toWords(alignment, offset);
  const duration = alignment.character_end_times_seconds.at(-1);
  const sceneEnd = offset + duration;
  if (sceneEnd > scene.endSec) console.warn(`WARNING: ${scene.id} narration ends at ${sceneEnd.toFixed(2)}s, after scene end ${scene.endSec}s`);
  const cues = toCues(words);
  // Keep each cue on screen until the next one starts (max +0.6 s) for readability.
  cues.forEach((c, i) => { const next = cues[i + 1]?.start ?? scene.endSec; c.end = Math.min(Math.max(c.end, c.end + 0.6), next - 0.02, scene.endSec - 0.05); });
  allCues.push(...cues);
  out.scenes.push({ id: scene.id, audio: `audio/narration/${scene.id}.mp3`, startSec: offset, durationSec: duration, words, cues });
  console.log(`${scene.id.padEnd(10)} ${offset.toFixed(2)}s -> ${sceneEnd.toFixed(2)}s (slot ends ${scene.endSec}s)`);
}
await writeFile(new URL("src/generated/captions.json", root), JSON.stringify(out, null, 1));
const srt = allCues.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join("\n");
await writeFile(new URL("public/ghibli-explorer.en.srt", root), srt);
console.log(`cues: ${allCues.length}`);
