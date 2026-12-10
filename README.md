# Ghibli Explorer

**A 60-second educational film about the algorithms behind a film explorer.**

Ghibli Explorer follows a paper plane through a hand-painted-style 3D valley as a proposed web app retrieves, validates, sorts, and searches a collection of Studio Ghibli films. Each scene pairs a step in the data pipeline with a location in the valley, from the cottage and observatory to the water mill and lantern-lit lake.

**Format** · 1920 × 1080 · 60 fps · 3,600 frames · H.264 MP4 with English captions

[Storyboard](docs/STORYBOARD.md) · [Painted valley specification](docs/WORLD_SPEC.md) · [Algorithm engine specification](docs/ENGINE_SPEC.md) · [English subtitles (SRT)](public/ghibli-explorer.en.srt)

## What the film shows

| Scene | What happens on screen |
| --- | --- |
| The Journey Begins | A dawn shot rises through the clouds toward a floating island and introduces the app proposal. |
| Fetching the Data | A paper plane carries `GET /films` between the client and server. The returning JSON shows numeric fields represented as strings. |
| From Data to Films | The water mill illustrates how the engine validates and normalizes 22 API records into typed `Film` objects. |
| Sorting Algorithms | Bubble, insertion, merge, and quick sort race to order the same films by duration. Each lane replays its recorded comparisons, swaps, and writes. |
| Searching the Collection | Linear search scans titles for `castle`. Binary search finds `Spirited Away` in four comparisons using a sorted title index. |
| The Final Experience | The proposed interface shows the Sorting Lab, which compares time complexity, measured runtimes, and operation counts. |

## Run locally

Install Node.js 24 or later and make sure `ffmpeg` and `ffprobe` are on your `PATH`. On Linux, install Chromium’s system dependencies, including NSS and NSPR. The project uses headless Chromium with SwANGLE software WebGL, so rendering can run without a dedicated GPU.

```bash
npm ci
npm run studio
```

In Remotion Studio, open **GhibliExplorer** for the complete film, **WorldPreview** for the valley without overlays, or **PropsPreview** to inspect the procedural models.

The production render uses the checked-in film snapshot, traces, benchmark results, narration, music, and sound effects. It requires no Studio Ghibli API calls or ElevenLabs key. Allow network access for the initial browser download and Google Fonts loading.

## Render and verify

```bash
npm run typecheck
npm test
npm run render
npm run verify
```

The render command writes `out/ghibli-explorer.mp4` and captures Chromium output in `out/render.log`. It fails on WebGL shader errors and applies a two-pass audio master targeting −16 LUFS and −1.5 dBTP. The verifier checks the codec, resolution, frame rate, duration, frame count, audio format, and loudness. It writes `out/verify-report.json` and extracts one still per second into `out/stills/`. The `out/` directory is ignored by Git.

To inspect a specific shot at half resolution, render a still from the full film.

```bash
npx remotion still GhibliExplorer out/dev/meadow.png --frame=1800 --scale=0.5
```

## How it works

| Path | Role |
| --- | --- |
| [`data/films.raw.json`](data/films.raw.json) | The Studio Ghibli API snapshot used by the film. |
| [`src/core/`](src/core/) | Browser-safe TypeScript for validation, normalization, sorting, and search. |
| [`scripts/`](scripts/) | Trace generation, benchmarking, audio generation, rendering, and verification. |
| [`src/generated/`](src/generated/) | Normalized records, execution traces, benchmark measurements, and timed captions. |
| [`src/world3d/`](src/world3d/) | The persistent React Three Fiber valley, shot cameras, procedural models, and Kuwahara paint pass. |
| [`src/video/`](src/video/) | The Remotion timeline, HTML overlays, trace playback, captions, and audio mix. |

Remotion’s frame index drives the camera, lighting, transitions, and procedural motion. Seeded randomness lets an individual frame reproduce the same animation state as a full sequence. The overlays read recorded traces from the TypeScript engine, so the visible counters follow the actual algorithm operations. The Sorting Lab displays median runtimes measured after warm-up. Operation counts come from a separate counted run on the same input.

### Regenerate inputs

```bash
npm run traces
npm run benchmark
```

The trace script reads the local snapshot. Benchmark results vary by machine, and the film displays the corresponding measurement environment. To regenerate narration and captions, the score, or sound effects, set `ELEVENLABS_API_KEY` in a local `.env` file and run the relevant command.

```bash
npm run narration -- --force
npm run score
npm run sfx
```

## Artwork and credits

The landscape and architecture use original procedural geometry. The film cards use posters and banners referenced by the Studio Ghibli API for this educational presentation. Set `USE_FILM_ARTWORK` to `false` in `src/video/components/ui.tsx` to use procedural illustrations on the cards. [Artwork sources and usage notes](public/artwork/README.md) · [Third-party reference licenses](.claude/skills/THIRD_PARTY_NOTICES.md)
