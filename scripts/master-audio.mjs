// Two-pass EBU R128 loudness mastering of the rendered film (video stream copied untouched).
// Usage: node scripts/master-audio.mjs out/ghibli-explorer.raw.mp4 out/ghibli-explorer.mp4
import { spawnSync } from "node:child_process";

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("usage: master-audio.mjs <input.mp4> <output.mp4>");
const TARGET = { I: -16, TP: -1.5, LRA: 11 };
const base = `loudnorm=I=${TARGET.I}:TP=${TARGET.TP}:LRA=${TARGET.LRA}`;

const pass1 = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", input, "-af", `${base}:print_format=json`, "-f", "null", "-"], { encoding: "utf8" });
if (pass1.status !== 0) throw new Error(pass1.stderr);
const m = JSON.parse(pass1.stderr.slice(pass1.stderr.lastIndexOf("{"), pass1.stderr.lastIndexOf("}") + 1));
console.log(`measured: ${m.input_i} LUFS, ${m.input_tp} dBTP, LRA ${m.input_lra}`);

const filter = `${base}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true:print_format=summary,aresample=48000`;
const pass2 = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-y", "-i", input, "-c:v", "copy", "-af", filter, "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-t", "60", "-movflags", "+faststart", output], { encoding: "utf8" });
if (pass2.status !== 0) throw new Error(pass2.stderr);
const out = pass2.stderr.match(/Output Integrated:\s*(-?[\d.]+) LUFS[\s\S]*?Output True Peak:\s*([+-]?[\d.]+)/);
console.log(out ? `mastered: ${out[1]} LUFS, ${out[2]} dBTP -> ${output}` : `mastered -> ${output}`);
