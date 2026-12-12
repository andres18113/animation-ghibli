# Ghibli Explorer

A 60-second educational film that explains how a proposed Studio Ghibli film explorer turns API data into a searchable collection. A paper plane carries the request across a procedural 3D valley, and the film replays real execution traces for bubble, insertion, merge, and quick sort, as well as linear and binary search.

**1920 × 1080 · 60 fps · English captions**

[Download the finished MP4](https://github.com/andres18113/animation-ghibli/releases/download/v2-painted-world/ghibli-explorer.mp4) · [English subtitles (SRT)](public/ghibli-explorer.en.srt)

## Preview and render

Requires Node.js 24+, FFmpeg and ffprobe on your `PATH`, and Chromium system libraries on Linux. Remotion uses SwANGLE software WebGL, so a dedicated GPU is optional. Allow network access for the initial browser download and font loading.

```bash
npm ci
npm run studio
```

Open `GhibliExplorer` in Remotion Studio to preview the film. `WorldPreview` shows the valley on its own, and `PropsPreview` shows the procedural models.

```bash
npm run typecheck
npm test
npm run render
npm run verify
```

The render writes `out/ghibli-explorer.mp4`. Verification checks the video format, duration, and audio, then saves a report and stills in `out/`. The checked-in dataset, execution traces, and audio are enough to render without a Studio Ghibli API connection or an ElevenLabs key.

## Source

| Path | Contents |
| --- | --- |
| [`src/core/`](src/core/) | TypeScript engine for film validation, sorting, and search |
| [`src/world3d/`](src/world3d/) | Procedural React Three Fiber valley, cameras, and paint effects |
| [`src/video/`](src/video/) | Remotion timeline, overlays, trace playback, and captions |
| [`scripts/`](scripts/) | Data generation, benchmarking, rendering, and verification |

The film uses Remotion’s frame index as the animation clock. Run `npm run traces` to regenerate the traces from the local snapshot or `npm run benchmark` to measure runtimes on your machine.

The 3D valley uses original procedural geometry. Its character cameos, in [`src/world3d/characters/`](src/world3d/characters/), are procedural homages to Studio Ghibli characters (Totoro, the Catbus, Kiki and Jiji, Haku, Turnip Head, Ponyo, Chihiro, and the soot sprites) for this non-commercial educational presentation; no Studio Ghibli artwork or models are copied. The kittens include two designs from the project owner. The film cards use posters and banners from the Studio Ghibli API snapshot. [Artwork credits](public/artwork/README.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## Narration cache

Narration is synthesised per scene block with ElevenLabs and stored in a content-addressable cache in [`public/audio/narration/`](public/audio/narration/). Each entry is named by the SHA-256 of the exact request: text, voice, model, seed, voice settings, and output format. It holds the MP3 and a JSON file with the character timestamps, duration, checksum, and request. `src/narration.json` is the single source for text and synthesis settings.

```bash
npm run narration:check        # dry run: hits, misses, and credits it would spend
npm run narration              # synthesise only new or changed blocks, then rebuild captions and SRT
npm run narration -- --force=sorting   # regenerate chosen blocks (or --force for all)
npm run narration -- --offline         # rebuild timelines from the cache; fail instead of calling the API
npm run narration -- --prune           # delete cache entries no longer referenced
```

Rendering never calls ElevenLabs. A test fails if any block in `src/narration.json` lacks a cache entry or if `captions.json` is stale. Concurrent runs share one request per block through per-hash lock files. One fixed voice, model, seed, and settings keep the delivery consistent across blocks. Set `voice.continuity` to `true` to send neighbouring text for smoother transitions. That changes the cache key, so the affected blocks are regenerated.
