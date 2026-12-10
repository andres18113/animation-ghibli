# Ghibli Explorer: Final Storyboard

60 s · 1920 × 1080 · 60 fps · 3600 frames. Scene boundaries come from `src/narration.json` and are applied in `src/video/timeline.ts`, so the picture and the voice stay in sync.

**Visual through-line (v2):** a single persistent, painterly 3D valley (`src/world3d`) is filmed across one day. Each scene is its own shot, and painted cloud wipes hide the cuts:
- the dawn sky island above a sea of clouds;
- the morning valley, with the cottage (client) and the domed observatory (server) across the river;
- the water mill at late morning;
- the golden wind-combed meadow;
- the blue-hour lake with lanterns and fireflies;
- the sunset hilltop under the Great Tree.

| Time | Scene | Narration (ElevenLabs, voice "George") | Visual metaphor and educational content |
|---|---|---|---|
| 0.0–6.7 s | **The Journey Begins** | "Meet Ghibli Explorer: our proposed web app for exploring Studio Ghibli films through algorithms." | A crane shot rises through towering dawn cumulus toward a deep floating island with ruins, a crowned tree and a waterfall breaking into mist, with smaller islets for scale. The camera then dives into the clouds. The hand-lettered title animates in letter by letter. |
| 6.7–16.8 s | **1 · Fetching the Data** | "First, one REST request: GET slash films, on the Studio Ghibli API. It answers in JSON: twenty-two films, with every number sent as text." | A wide valley establishing shot. Labels pinned to the 3D cottage (CLIENT) and the observatory (SERVER · ghibliapi.vercel.app) track them through the camera projection. A 3D paper plane carries `GET /films` across the river, and a `200 OK` plane returns, and a parchment unfurls with the **real** first two records. A callout points out that `release_date`, `running_time` and `rt_score` arrive as strings. |
| 16.8–23.8 s | **2 · From Data to Films** | "Each record is validated, normalized, and converted into a typed Film object, ready to sort and search." | At the water mill, whose turning wheel stands for the transformation pipeline, three signposts (Validate → Normalize → Transform) light up on the spoken words. The featured record gains ✓ marks with their rules, its keys become camelCase, `"124"` becomes `124`, and it turns into `const film: Film`. Next to it appear the `interface Film` and the resulting card, which shows the real film banner. All 22 cards then cascade in, with the normalization report: 22 received · 22 valid · 0 rejected · 66 conversions. |
| 23.8–39.6 s | **3 · Sorting Algorithms** | "Films can be sorted by title, year, duration, or rating. Here, four algorithms sort them by duration. Bubble and Insertion Sort grow quadratically; Merge and Quick Sort divide and conquer, in n log n on average." | In the golden meadow, **Part A** has a shelf of 22 poster spines that reorders through the four real key orders, each on its spoken word. **Part B:** a four-lane race replays the **actual execution traces** (compare, swap, write, pivot, range, sorted) at one tick per comparison, swap or write. Live counters show 230 vs 141 vs 70 vs 97 comparisons. The lanes for the quadratic pair, then the divide-and-conquer pair, are highlighted as the narration names them. |
| 39.6–49.9 s | **4 · Searching the Collection** | "Linear Search scans every title for partial matches. For exact titles, Binary Search halves a sorted index, and finds Spirited Away in just a few steps." | By the blue-hour lake, with fireflies, mist and lantern reflections, a lantern scans all 22 titles for "castle" and finds 2 matches in 22 comparisons. Binary search runs over the sorted title index: a lo/hi bracket narrows, and the 4 real probes (mid = 10 → 16 → 13 → 14) are logged. The worst-case bound ⌈log₂(n+1)⌉ = 5 is shown. |
| 49.9–60.0 s | **The Final Experience** | "Finally, the interface and its Sorting Lab compare complexity, real timings, and operations. Ghibli Explorer: where algorithms meet wonder." | On the sunset hilltop beneath the Great Tree, the interface concept rises, showing film banners, search, sort-key and algorithm selectors, and cards sorted by duration. The Sorting Lab columns light up on "complexity", "real timings" and "operations". Times are **measured** medians at n = 2,000 and are labelled with the environment. A search-cost comparison follows (22 vs 4). The window dissolves to reveal the vista behind the closing title. |

## Sound design
- **Score:** ElevenLabs Music, generated from a six-section composition plan that matches the scene lengths (Dawn → Journey → Weaving → Meadow Race → Lanterns → Wonder). It is ducked under the narration.
- **SFX:** ElevenLabs Sound Effects (wind swells for transitions, paper flight, chimes, wooden ticks, firefly shimmer, harp reveal). Each one is placed on a visual beat in `src/video/Film.tsx`.

## Assumption
No asset for the approved interface was available in the workspace. The finale shows an interface concept built from the brief: search, sort keys, algorithm selection, film cards and a Sorting Lab. Film cards use the poster and banner artwork that the API references (see `public/artwork/README.md`), shown for this non-commercial educational presentation. All 3D environments and architecture are original procedural designs.
