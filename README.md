# Ghibli Explorer: Cinematic Project Proposal

This is a 60-second educational film (1920 × 1080, 60 fps, MP4). It presents **Ghibli Explorer**, a proposed web application built on the Studio Ghibli API, to a professor of algorithms and data structures. The film covers REST consumption, JSON validation and normalization, four sorting algorithms, linear vs binary search, and the planned Sorting Lab.

Every number on screen comes from real executions. The film plays back recorded traces and real measurements; none of them are hand-typed values.

## Deliverables

| Item | Location |
|---|---|
| Final video | `out/ghibli-explorer.mp4` (rendered output, not tracked in git) |
| English subtitles (SRT) | `public/ghibli-explorer.en.srt` (also burned into the video) |
| Storyboard | `docs/STORYBOARD.md` |
| Engine contract | `docs/ENGINE_SPEC.md` |
| Narration (6 clips + character alignment) | `public/audio/narration/` |
| Score and sound effects | `public/audio/score.mp3`, `public/audio/sfx/` |
| API snapshot | `data/films.raw.json` (fetched from `https://ghibliapi.vercel.app/films`) |
| Generated traces, benchmarks and captions | `src/generated/` |
| Render verification report | `out/verify-report.json`, `out/stills/` |

## Architecture

```
data/films.raw.json ──► src/core (pure TypeScript, browser-safe)
                         ├─ normalize.ts      validation + normalization → Film[]
                         ├─ compare.ts        deterministic comparator (key, then title, then id)
                         ├─ sorting/*.ts      bubble · insertion · merge · quick (from scratch, traced)
                         └─ search.ts         linear (partial) · title index · binary (exact)
scripts/generate-traces.ts ─► src/generated/films.json, traces.json
scripts/benchmark.ts      ─► src/generated/benchmark.json   (hrtime medians, n = 22 / 500 / 2000)
scripts/generate-*.mjs    ─► ElevenLabs narration (+ timestamps → captions.json + SRT), score, SFX
src/video (Remotion)
  ├─ timeline.ts        scene frames derived from narration timing
  ├─ lib/motion.ts      GSAP easing evaluated per frame (Remotion frame = single clock)
  ├─ lib/tracePlayer.ts fractional trace cursor → per-slot animation state
  ├─ components/        World (painted day), Subtitles, UI primitives
  └─ scenes/            Journey (R3F) · Fetch · Transform · Sorting · Search · Finale
```

All animation is deterministic and frame-based. Nothing uses wall-clock time or `Math.random`: procedural decoration uses a seeded mulberry32 generator. Native `Array.prototype.sort` is never used in the engine or scripts, and a test enforces this.

## Reproducing the render

Requirements: Node 24+, FFmpeg/ffprobe on PATH (used for verification), and Chrome's system libraries (NSS/NSPR). WebGL runs through Chrome's software **SwANGLE** backend (`remotion.config.ts`), so the render needs no GPU and gives identical results across machines.

```bash
npm install
npm test             # 66 tests: algorithms, trace replay, normalization, search, trace player
npm run typecheck
npm run render       # → out/ghibli-explorer.mp4  (h264, CRF 16, yuv420p, AAC)
npm run verify       # checks resolution / fps / duration / audio / loudness / silence, extracts stills
npm run studio       # interactive preview
```

The rendered video uses the committed snapshot artifacts (API data, traces, benchmark, audio), so it can be reproduced exactly without network access or API keys.

### Regenerating inputs (optional)
```bash
npm run traces                     # re-derive traces from data/films.raw.json
npm run benchmark                  # re-measure timings (values will differ per machine)
npm run narration -- --force       # needs ELEVENLABS_API_KEY in .env
npm run score && npm run sfx       # needs ELEVENLABS_API_KEY in .env
```
Re-running the benchmark updates the Sorting Lab numbers, and the environment label on screen updates automatically.

## Production notes
- **Multi-agent workflow:** Claude Code handled creative direction, architecture, scenes, audio, integration and review. OpenAI Codex (`codex exec`) implemented the algorithm engine, trace generation, benchmark and tests from `docs/ENGINE_SPEC.md`, then the trace player and render verifier. Claude Code reviewed all of it before integration, including a probe confirming that the bubble-vs-insertion timing gap is real (branch prediction) and not a harness artifact.
- **Benchmark honesty:** times are wall-clock medians of at least 15 runs after warm-up, measured with `process.hrtime.bigint()` on the recorded machine (Node v24.24.0, Intel i9-14900HX, WSL2). Operation counts come from one separate counted run on the same input.
- **Interface concept:** no asset for the approved interface was available in the workspace, so the finale shows a concept built from the brief (see `docs/STORYBOARD.md`).
