# Painted Valley World — Art Direction & Engineering Spec (v2)

Goal: replace the flat SVG backdrop and the primitive low-poly intro with ONE persistent, living, hand-painted 3D world
(Ghibli-*inspired*, fully original designs — no copyrighted characters, buildings or shots) that the camera travels through for the whole 60 s film.
Educational HTML overlays (Remotion) sit on top and must stay readable.

## Art direction (what "good" looks like)
- **Painted, not rendered.** Few flat tones per surface (lit / mid / shade) with soft banded transitions (half-Lambert bands),
  warm sunlight, cool lavender-blue shadows, saturated mid-greens, creamy highlights. Never grey, never plastic, no specular glints except water.
- **Organic silhouettes.** Nothing perfectly straight or primitive-looking: roofs sag and curve, walls lean slightly, trees are clustered
  blobs of foliage with broken, leafy edges and rim light, hills are layered and soft.
- **Atmospheric depth.** Strong aerial perspective: distant layers dissolve into the sky colour (height fog + distance fog tinted by sky horizon).
  At least 4 depth planes in every shot (foreground framing, subject, midground, painted far mountains/sky).
- **Living world.** Everything moves gently and deterministically: grass waves in wind gusts, canopies sway, clouds drift, chimney smoke curls,
  water glints and flows, mill wheel turns, pollen/seeds float by day, fireflies at dusk, birds occasionally.
- **Brush finish.** A final paint pass (Kuwahara / anisotropic Kuwahara style) + subtle paper grain + gentle bloom + split-tone grade
  (warm highlights, cool shadows) so the frame reads as gouache.
- Reference techniques (studied, re-implemented): `.claude/skills/threejs-ghibli-toon-shading`, `threejs-ghibli-sky-clouds`,
  `threejs-procedural-vegetation`, `threejs-postprocessing-anime-grade`, `threejs-stylized-rock-material`, `threejs-floating-island-landmark`,
  `threejs-day-cycle-lighting`, `threejs-night-lights-lanterns`, `threejs-webgl-waterfall-effect`, `three-anime-style`;
  Painted Valley (flat lit/shade palette per object, brush strokes following slope, baked painted far-mountain strip, flat-toned clouds, Kuwahara finish).

## Hard technical rules
- Remotion drives time: all animation reads `useCurrentFrame()` (absolute film frame) → seconds. No `Clock`, no `performance.now`, no `Math.random`
  (use the seeded `rng` in `src/video/lib/motion.ts`). Any frame rendered in isolation must be identical to the same frame in a sequence.
- Rendering runs in headless Chrome with **SwANGLE (software WebGL2)**. Budget: ≤ 1.6 s per 1920×1080 frame per worker (measure with `npx remotion still`).
  Keep geometry instanced; ≤ ~400k triangles visible; ≤ 3 full-screen post passes at full resolution (half-res allowed for bloom).
- three r0.187, @react-three/fiber 9, @remotion/three (`ThreeCanvas`). Postprocessing via `three/examples/jsm/postprocessing/*` (no new npm deps
  unless essential; if added, MIT/Apache/CC0 only and pinned).
- Textures: procedurally generated at init (seeded CanvasTexture / DataTexture) or local files under `public/` loaded with Remotion `staticFile`
  + `delayRender/continueRender`. No network at render time.
- English identifiers/comments. TypeScript strict. `npm run typecheck` and `npm test` must stay green.

## World map (metres; +x east/right, -z north/away from default camera, y up). Valley floor ≈ 0 m.
| Landmark | Position (x, z) | Notes |
|---|---|---|
| `COTTAGE` (client) | (-42, 18) | On a gentle rise west of the river, garden, fence, path to river. Faces south-east. |
| `OBSERVATORY` (server) | (58, -72) | Stone observatory tower with brass dome on the far eastern hill, ~22 m tall. |
| `MILL` | (6, 26) | Timber water mill straddling a mill race off the river; turning wheel. |
| `BRIDGE` | (-6, -8) | Arched stone bridge over the river; path from cottage to observatory crosses it. |
| `MEADOW` | (40, 40) | Wide open flowered meadow, scattered lone trees. |
| `LAKE` + `DOCK` | (-70, -40) | Small lake at forest edge, wooden dock with lanterns. |
| `GREAT_TREE` | (-18, -46) | Huge camphor-like tree on a grassy hilltop (y≈18 m). |
| `ISLAND` | (30, y=150, -230) | Floating sky island landmark above the cloud sea (y 95–120). |
| River | flows from (-90,-160) through (-6,-8), (6,26) to (60,180) | Winding, 6–10 m wide, carved into terrain. |
| Far mountains | ring at r = 350–700 m | Painted backdrop strip / low-detail meshes dissolving into haze. |

`terrainHeight(x, z)` is the single source of truth for ground placement (exported from `src/world3d/landmarks.ts`).

## Shots (absolute seconds; cuts at scene boundaries are hidden by a 2D painted cloud/leaf wipe in Remotion)
| t (s) | Scene | Lighting preset | Camera | Overlay safe-zones (keep subject visible) |
|---|---|---|---|---|
| 0.0–6.7 | Journey | dawn gold above clouds | Starts low in the cloud sea, cranes up and forward toward the floating island (right of centre); last 1.3 s tilts down and dives into the clouds. | Title occupies centre-top (y 180–520): keep island below/right. |
| 6.7–16.8 | Fetch | fresh morning | Wide establishing shot of the valley; slow lateral dolly. Cottage framed in left third, observatory on far hill in right third, river between. | JSON panel covers x 560–1360, y 150–850. |
| 16.8–23.8 | Transform | late morning | Mill by the river, slow push-in, wheel turning, water. | Panels cover most of the frame; mill reads in bottom-right / behind. |
| 23.8–39.6 | Sorting | golden afternoon | Meadow, low camera in tall grass looking across waves of wind towards lone trees and hills; very slow crane up. | Lanes cover x 70–1850, y 215–890; sky/hill band at the top must look gorgeous. |
| 39.6–49.9 | Search | dusk → blue hour | Lake & dock with glowing lanterns, fireflies, stars appearing; slow drift. | Dark panels cover x 90–1830, y 150–920. |
| 49.9–60.0 | Finale | sunset glow | Hilltop with GREAT_TREE silhouetted against sunset, slow orbit; valley below with warm window lights. | App window centre (x 160–1760, y 92–948) until 56 s, then full vista behind title. |

## Module layout & contracts
- `src/world3d/World3D.tsx` — `<World3D />`: full-bleed `ThreeCanvas` (1920×1080) reading the absolute frame; owns scene, lights, camera, post.
- `src/world3d/shots.ts` — `cameraAt(t)`, `lightingAt(t)`, `projectToScreen([x,y,z], t) → {x, y, visible}` in 1920×1080 pixels (pure math, used by HTML overlays to anchor labels on 3D landmarks).
- `src/world3d/landmarks.ts` — landmark constants above + `terrainHeight(x, z)` + `riverDistance(x, z)`.
- `src/world3d/props/*.tsx` — architecture & props (workstream B). Each: origin-based, base at y = 0, front faces +z, real-world metres,
  `MeshStandardMaterial` (colour/roughness or vertex colours; the environment's painted-shading patch converts every standard material),
  accepts `time` (seconds) for its own animation, plus documented props (e.g. `windowGlow`).
- Previews: composition `WorldPreview` renders `<World3D/>` alone; `PropsPreview` renders the prop line-up.
