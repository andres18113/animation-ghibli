// Generates the sound-design palette with ElevenLabs Sound Effects.
// Usage: node --env-file=.env scripts/generate-sfx.mjs
import { writeFile, mkdir, access } from "node:fs/promises";

const effects = {
  "wind-swell": ["Soft warm wind gust rising and passing, airy, gentle whoosh through grass", 2.5],
  "paper-flight": ["Paper airplane gliding past with a light fluttering whoosh", 1.6],
  "chime": ["Delicate magical glockenspiel chime sparkle, warm and soft", 1.4],
  "pop": ["Soft wooden tick, tiny gentle click like a pebble placed on wood", 0.5],
  "firefly": ["Gentle twinkling bell shimmer, quiet night ambience sparkle", 2.0],
  "reveal": ["Warm orchestral harp glissando upward with soft shimmer", 2.5],
};
await mkdir(new URL("../public/audio/sfx/", import.meta.url), { recursive: true });
for (const [name, [text, duration_seconds]] of Object.entries(effects)) {
  const file = new URL(`../public/audio/sfx/${name}.mp3`, import.meta.url);
  if (await access(file).then(() => true, () => false)) continue;
  const res = await fetch("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ text, duration_seconds, prompt_influence: 0.6 }),
  });
  if (!res.ok) { console.error(`${name}: ${res.status} ${await res.text()}`); continue; }
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  console.log(`${name} ok`);
}
