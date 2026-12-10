// Renders the film, fails on any WebGL shader compile/link error, then masters the audio.
// Usage: node scripts/render.mjs
import { spawn, spawnSync } from "node:child_process";
import { createWriteStream, mkdirSync } from "node:fs";

mkdirSync("out", { recursive: true });
const log = createWriteStream("out/render.log");
const raw = "out/ghibli-explorer.raw.mp4";
let shaderErrors = 0;

const code = await new Promise((resolve) => {
  const child = spawn("npx", ["remotion", "render", "GhibliExplorer", raw], { stdio: ["ignore", "pipe", "pipe"] });
  const onData = (chunk) => {
    const text = chunk.toString();
    log.write(text);
    shaderErrors += (text.match(/Shader Error|VALIDATE_STATUS false|Program Info Log/g) ?? []).length;
    const progress = text.match(/Rendered (\d+)\/(\d+)/g);
    if (progress) process.stdout.write(`\r${progress.at(-1)}   `);
  };
  child.stdout.on("data", onData);
  child.stderr.on("data", onData);
  child.on("close", resolve);
});
log.end();
console.log();
if (code !== 0) throw new Error(`remotion render failed with exit code ${code} (see out/render.log)`);
if (shaderErrors > 0) throw new Error(`${shaderErrors} WebGL shader error line(s) during render (see out/render.log)`);

const master = spawnSync("node", ["scripts/master-audio.mjs", raw, "out/ghibli-explorer.mp4"], { stdio: "inherit" });
process.exit(master.status ?? 1);
