# Agent rules for this repository

- Remotion film project (1920x1080, 60 fps, 3600 frames). Read `docs/WORLD_SPEC.md` (3D world) and `docs/ENGINE_SPEC.md` (algorithms).
- Determinism: all animation derives from Remotion's `useCurrentFrame()`. Never use `Math.random`, `Date`, `performance.now`, THREE.Clock or delta-time accumulation. Use seeded `rng()` from `src/video/lib/motion.ts`.
- Rendering runs headless with SwANGLE software WebGL (`remotion.config.ts`). Measure: `npx remotion still <CompositionId> out/dev/<name>.png --frame=<n> --scale=0.5`.
- Do not modify `src/core/**`, `src/generated/**`, `src/narration.json`, `public/audio/**`, or tests you did not write. Do not git commit (the lead commits).
- English only for identifiers, comments and docs. TypeScript strict. Keep `npx tsc --noEmit` and `npx vitest run` green.
- Vendored reference skills live in `.claude/skills/` (MIT). Re-implement techniques; keep license notices when copying code.
