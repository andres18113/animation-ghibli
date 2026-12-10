// Generates the 60 s instrumental score with ElevenLabs Music, sectioned to the storyboard.
// Usage: node --env-file=.env scripts/generate-score.mjs
import { writeFile, mkdir } from "node:fs/promises";

const sections = [
  ["Dawn", 6700, ["solo felt piano", "soft high strings pad", "wind chimes", "gentle awakening"]],
  ["Journey", 10100, ["light pizzicato strings", "flute melody enters", "curious", "walking pace"]],
  ["Weaving", 7000, ["celesta arpeggios", "warm clarinet", "handcrafted, careful"]],
  ["Meadow Race", 15800, ["playful staccato strings", "marimba ostinato", "rising energy", "whimsical momentum"]],
  ["Lanterns", 10300, ["hushed piano", "harp", "mysterious, searching", "lower energy"]],
  ["Wonder", 10100, ["full warm orchestra swell", "soaring strings and horn", "joyful", "soft resolving final chord", "gentle fade at the end"]],
];
const plan = {
  positive_global_styles: ["pastoral orchestral film score", "acoustic", "warm", "nostalgic", "sense of wonder", "instrumental", "92 bpm"],
  negative_global_styles: ["vocals", "drums kit", "electronic", "synth bass", "distortion", "epic trailer"],
  sections: sections.map(([section_name, duration_ms, positive_local_styles]) => ({
    section_name, duration_ms, positive_local_styles, negative_local_styles: ["vocals"], lines: [],
  })),
};
const res = await fetch("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192", {
  method: "POST",
  headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" },
  body: JSON.stringify({ composition_plan: plan, model_id: "music_v1" }),
});
if (!res.ok) throw new Error(`ElevenLabs Music ${res.status}: ${await res.text()}`);
await mkdir(new URL("../public/audio/", import.meta.url), { recursive: true });
await writeFile(new URL("../public/audio/score.mp3", import.meta.url), Buffer.from(await res.arrayBuffer()));
console.log("score written");
