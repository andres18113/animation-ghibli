# Engine Specification (contract between the algorithm engine and the video)

All code is TypeScript, English identifiers/comments, no runtime dependencies.
`src/core/**` must be pure and browser-safe (no `node:` imports). Scripts in `scripts/` may use Node APIs.

## Data
- Snapshot input: `data/films.raw.json` (array returned by `GET https://ghibliapi.vercel.app/films`).
  Numeric fields (`release_date`, `running_time`, `rt_score`) arrive as strings.

## src/core/types.ts
```ts
export interface Film {
  id: string; title: string; originalTitle: string; director: string; producer: string;
  releaseYear: number; durationMinutes: number; rating: number; description: string;
}
export type SortKey = "title" | "releaseYear" | "durationMinutes" | "rating";
export type SortDirection = "asc" | "desc";
export type SortAlgorithmName = "bubble" | "insertion" | "merge" | "quick";
export type SortEvent =
  | { type: "compare"; i: number; j: number }          // indices in the CURRENT working array
  | { type: "swap"; i: number; j: number }
  | { type: "write"; index: number; id: string }        // merge write-back
  | { type: "pivot"; index: number }
  | { type: "range"; lo: number; hi: number }           // active sub-array (inclusive)
  | { type: "sorted"; index: number };                  // position is final
export interface SortStep { event: SortEvent; order: string[]; comparisons: number; swaps: number; writes: number; }
export interface SortTrace {
  algorithm: SortAlgorithmName; key: SortKey; direction: SortDirection;
  input: string[]; steps: SortStep[]; output: string[];
  totals: { comparisons: number; swaps: number; writes: number };
}
```
Counters: `comparisons` = calls to the film comparator; `swaps` = element exchanges; `writes` = individual array element assignments (a swap counts as 2 writes). `order` = film ids of the working array AFTER the event (for merge sort, the working array state as written back).

## src/core/normalize.ts
`validateAndNormalize(raw: unknown): { films: Film[]; report: NormalizationReport }`
- Rejects non-array input (throws). Per record: requires non-empty string `id`, `title`; numeric-string `release_date`, `running_time`, `rt_score` (integer, sane ranges: year 1900..2100, duration 1..600, score 0..100). Invalid records are skipped and listed in `report.rejected` with `{ index, reason }`.
- Trims strings, maps snake_case -> camelCase Film.
- `report`: `{ received, accepted, rejected, conversions: number }` (conversions = number of string->number conversions performed).

## src/core/compare.ts
`compareText(a,b)`: deterministic, locale-independent (lowercase + code-point comparison).
`createFilmComparator(key, direction)`: primary key, ties broken by title asc then id asc (so every algorithm yields an identical total order).

## src/core/sorting/{bubble,insertion,merge,quick}.ts + index.ts
Educational implementations written from scratch (NO Array.prototype.sort / toSorted anywhere in src/core or scripts).
- Bubble: with early-exit flag; marks tail positions `sorted`.
- Insertion: adjacent swaps (so every move is visible as `swap`).
- Merge: top-down, auxiliary buffer, emits `range`, `compare`, `write`.
- Quick: Lomuto partition, last element pivot, emits `range`, `pivot`, `compare`, `swap`, `sorted`.
Each exports a generic `xxxSort<T>(items: readonly T[], cmp, recorder?)` returning a NEW array, and `index.ts` exports
`traceSort(films: Film[], algorithm, key, direction): SortTrace` and `sortFilms(films, algorithm, key, direction): Film[]`.

## src/core/search.ts
- `linearSearch(films, query)` — case-insensitive partial (substring) title match. Returns `{ matches: string[]; steps: { index: number; id: string; matched: boolean }[]; comparisons: number }`. Scans every element.
- `buildTitleIndex(films)` — `{ key: string; id: string; title: string }[]` sorted by normalized title using the project's own mergeSort.
- `binarySearch(index, query)` — exact (case-insensitive, trimmed) match. Returns `{ foundAt: number; steps: { lo: number; hi: number; mid: number; key: string; outcome: "match" | "go-left" | "go-right" }[]; comparisons: number }`.

## scripts/generate-traces.ts  -> src/generated/{films.json,traces.json}
- films.json: `{ source, fetchedFrom: "https://ghibliapi.vercel.app/films", report, films }`.
- traces.json:
  - `sortRace`: four SortTrace objects (bubble, insertion, merge, quick) sorting films in API order by `durationMinutes` asc.
  - `orders`: final id orders for every SortKey (title asc, releaseYear asc, durationMinutes asc, rating desc).
  - `linear`: linearSearch(films, "castle").
  - `titleIndex` + `binary`: binarySearch(titleIndex, "Spirited Away").
  - `rawSample`: first 2 raw records restricted to fields id,title,release_date,running_time,rt_score,director.

## scripts/benchmark.ts -> src/generated/benchmark.json
Real measurements only. For each algorithm and n in [22, 500, 2000]: dataset = the films replicated and shuffled with a seeded PRNG (mulberry32, seed 2026; ids suffixed for uniqueness), key `durationMinutes` asc.
Warm-up, then measure with `process.hrtime.bigint()` over enough runs (>= 15 runs or >= 200 ms) and report median, p25, p75 in microseconds, plus comparisons/swaps/writes for that input.
Include `environment`: node version, os/platform, cpu model, cores, ISO timestamp, method description.

## Tests (vitest, tests/*.test.ts)
- Each algorithm matches a reference order (tests MAY use native sort as an oracle) for every key/direction, incl. empty, single, duplicates, reverse-sorted.
- Stability for bubble/insertion/merge.
- Trace replay: applying each event to the input reproduces `step.order` for every step and the final `output`; counters monotonic and equal to totals.
- normalize: accepts snapshot (22 films), rejects malformed records with reasons, counts conversions.
- search: linear finds all substring matches; binary finds every title, returns -1 for missing, steps <= ceil(log2(n+1)).
- A guard test that greps src/core and scripts for `.sort(` / `toSorted(` and fails if present.
