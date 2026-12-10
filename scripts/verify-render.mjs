import {spawnSync} from "node:child_process";
import {
  appendFileSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync,
} from "node:fs";
import {join, resolve} from "node:path";
import {fileURLToPath} from "node:url";

const project = fileURLToPath(new URL("../", import.meta.url));
const out = join(project, "out");
const logPath = join(out, "verify.log");
const stillsPath = join(out, "stills");
const stillName = /^frame-\d{3,}\.jpg$/;
const ffmpegOptions = ["-hide_banner", "-nostdin", "-nostats", "-loglevel", "verbose"];

function run(binary, args) {
  const command = ["remotion", binary, ...args];
  const result = spawnSync("npx", command, {cwd: project, encoding: "utf8", maxBuffer: 16 * 1024 * 1024});
  appendFileSync(logPath, `\n$ npx ${command.map((arg) => JSON.stringify(arg)).join(" ")}\n`
    + `${result.stdout ?? ""}${result.stderr ?? ""}`
    + `\nExit status: ${result.status ?? result.signal ?? result.error?.message ?? "unknown"}\n`);
  return result;
}

function probe(input) {
  const result = run("ffprobe", ["-v", "error", "-count_frames", "-show_format", "-show_streams", "-of", "json", input]);
  if (result.status !== 0) return {};
  try {
    return JSON.parse(result.stdout);
  } catch (error) {
    appendFileSync(logPath, `Could not parse ffprobe output: ${error.message}\n`);
    return {};
  }
}

function readMeasurement(value) {
  if (value === "-inf") return -Infinity;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function measureAudio(input, index, hasEbur128) {
  const method = hasEbur128 ? "ebur128=peak=true" : "loudnorm=print_format=json";
  const result = run("ffmpeg", [
    ...ffmpegOptions, "-i", input, "-map", `0:${index}`,
    "-af", `silencedetect=noise=-50dB:d=2.5,${method}`, "-f", "null", "-",
  ]);
  if (result.status !== 0) return {method, integrated: null, truePeak: null, silences: null};

  // loudnorm measures the input using EBU R128. Its normalized output goes to the null muxer.
  const log = result.stderr;
  const integrated = hasEbur128
    ? log.match(/Integrated loudness:\s*I:\s*(\S+)\s+LUFS/)?.[1]
    : log.match(/"input_i"\s*:\s*"([^"]+)"/)?.[1];
  const truePeak = hasEbur128
    ? log.match(/True peak:\s*Peak:\s*(\S+)\s+dB(?:FS|TP)/)?.[1]
    : log.match(/"input_tp"\s*:\s*"([^"]+)"/)?.[1];

  const silences = [];
  let start = null;
  for (const [, kind, value] of log.matchAll(/\bsilence_(start|end):\s*(\S+)/g)) {
    if (kind === "start") {
      start = Number(value);
    } else if (start !== null) {
      silences.push({start, end: Number(value)});
      start = null;
    }
  }
  if (start !== null) silences.push({start, end: null});

  return {method, integrated: readMeasurement(integrated), truePeak: readMeasurement(truePeak), silences};
}

function extractStills(input, video, hasFps) {
  const staging = mkdtempSync(join(out, ".stills-"));
  try {
    const duration = Number(video.duration);
    const expected = Number.isFinite(duration) && duration > 0 ? Math.max(1, Math.round(duration)) : null;
    const scale = "scale=iw/2:ih/2";
    const frameOptions = hasFps ? ["-vf", `fps=1,${scale}`] : ["-vf", scale, "-r", "1", "-fps_mode", "cfr"];
    // CFR output can round up at EOF. Limit it to the expected number of stills.
    if (!hasFps && expected !== null) frameOptions.push("-frames:v", String(expected));
    const result = run("ffmpeg", [
      ...ffmpegOptions, "-i", input, "-map", `0:${video.index}`,
      ...frameOptions, "-q:v", "2", join(staging, "frame-%03d.jpg"),
    ]);
    if (result.status !== 0) return null;

    const names = new Set(readdirSync(staging).filter((name) => stillName.test(name)));
    if (names.size > 0) {
      mkdirSync(stillsPath, {recursive: true});
      for (const name of names) renameSync(join(staging, name), join(stillsPath, name));
      for (const name of readdirSync(stillsPath)) {
        if (stillName.test(name) && !names.has(name)) rmSync(join(stillsPath, name));
      }
    }
    return {count: names.size, expected, method: hasFps ? "fps=1" : "-r 1"};
  } finally {
    rmSync(staging, {recursive: true, force: true});
  }
}

function verify(input) {
  mkdirSync(out, {recursive: true});
  writeFileSync(logPath, `Verifying ${input}\n`);

  const {format, streams = []} = probe(input);
  const video = streams.find((stream) => stream.codec_type === "video" && !stream.disposition?.attached_pic);
  const audio = streams.find((stream) => stream.codec_type === "audio");
  const checks = [];
  function check(name, pass, actual, expected) {
    checks.push({name, pass: Boolean(pass), actual: actual ?? "Unavailable", expected});
  }

  const brand = format?.tags?.major_brand;
  const mp4Brand = /^(?:iso[m0-9]|mp4[12]|avc1|dash|M4[VP] |MSNV|f4v |cmf[cs])$/;
  check("Container", format?.format_name?.split(",").includes("mp4") && mp4Brand.test(brand),
    brand ?? format?.format_name, "MP4");
  check("Video codec", video?.codec_name === "h264", video?.codec_name, "H.264");
  check("Resolution", video?.width === 1920 && video.height === 1080,
    video && `${video.width}x${video.height}`, "1920x1080");
  check("Frame rate", video?.avg_frame_rate === "60/1", video?.avg_frame_rate, "60/1 fps");
  const duration = Number(format?.duration);
  const videoDuration = Number(video?.duration ?? format?.duration);
  const withinDuration = (seconds) => seconds >= 59.95 && seconds <= 60.05;
  check("Duration", withinDuration(duration) && withinDuration(videoDuration),
    Number.isFinite(duration) && Number.isFinite(videoDuration)
      ? `${videoDuration} s video, ${duration} s container`
      : null,
    "60.0 s ± 0.05 s");
  check("Frame count", Number(video?.nb_read_frames) === 3600, video?.nb_read_frames, "3600");

  check("Audio stream", !!audio, audio ? "Present" : "Missing", "Present");
  check("Audio codec", audio?.codec_name === "aac", audio?.codec_name, "AAC");
  check("Sample rate", [48000, 44100].includes(Number(audio?.sample_rate)),
    audio?.sample_rate && `${audio.sample_rate} Hz`, "48000 or 44100 Hz");
  check("Audio layout", audio?.channels === 2 && audio.channel_layout === "stereo", audio?.channel_layout, "Stereo");

  const filters = video || audio ? run("ffmpeg", ["-hide_banner", "-filters"]).stdout ?? "" : "";
  const measurements = audio && measureAudio(input, audio.index, /^\s*[.A-Z]{3}\s+ebur128\s/m.test(filters));
  const {integrated = null, truePeak = null, silences = null} = measurements ?? {};
  const longSilences = silences?.filter(({start, end}) => start < 59 && (end ?? Infinity) > 0);
  check("Integrated loudness", integrated !== null && integrated >= -20 && integrated <= -12,
    integrated === null ? null : `${integrated} LUFS`, "-20 to -12 LUFS");
  check("True peak", truePeak !== null && truePeak < -0.5,
    truePeak === null ? null : `${truePeak} dBTP`, "Below -0.5 dBTP");
  check("Long silence", longSilences?.length === 0, longSilences && `${longSilences.length} segment(s)`, "None in 0–59 s");

  const stills = video && extractStills(input, video, /^\s*[.A-Z]{3}\s+fps\s/m.test(filters));
  check("Contact sheet", stills && stills.count > 0 && (stills.expected === null || stills.count === stills.expected),
    stills && `${stills.count} JPEG(s)`, "1 JPEG/s at half resolution");

  const pass = checks.every((entry) => entry.pass);
  writeFileSync(join(out, "verify-report.json"), `${JSON.stringify({
    input, pass, checks, audio: measurements, longSilences, stills,
  }, (_, value) => value === -Infinity ? "-inf" : value, 2)}\n`);
  console.table(Object.fromEntries(checks.map(({name, pass, actual, expected}) => [
    name, {Result: pass ? "PASS" : "FAIL", Actual: actual, Expected: expected},
  ])));
  return pass;
}

if (process.argv.length !== 3) {
  console.table({Input: {Result: "FAIL", Expected: "node scripts/verify-render.mjs out/ghibli-explorer.mp4"}});
  process.exitCode = 1;
} else {
  process.exitCode = verify(resolve(process.argv[2])) ? 0 : 1;
}
