import {mkdirSync, writeFileSync} from "node:fs";
import {cpus, platform, release, type} from "node:os";
import raw from "../data/films.raw.json" with {type: "json"};
import {bubbleSort, createFilmComparator, insertionSort, mergeSort, quickSort, validateAndNormalize} from "../src/core";
import type {Film, SortAlgorithmName} from "../src/core";

const seed = 2026;
const warmUpRuns = 5;
const minimumRuns = 15;
const minimumNanoseconds = 200_000_000n;
const sorters = {bubble: bubbleSort, insertion: insertionSort, merge: mergeSort, quick: quickSort};
const algorithms: SortAlgorithmName[] = ["bubble", "insertion", "merge", "quick"];
const compareFilms = createFilmComparator("durationMinutes", "asc");

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
  };
}

function makeDataset(films: readonly Film[], size: number): Film[] {
  const dataset = Array.from({length: size}, (_, index) => {
    const film = films[index % films.length];
    return {...film, id: `${film.id}-${index}`};
  });

  const random = mulberry32(seed);
  for (let index = dataset.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [dataset[index], dataset[other]] = [dataset[other], dataset[index]];
  }
  return dataset;
}

function quantile(sorted: readonly number[], fraction: number): number {
  const position = (sorted.length - 1) * fraction;
  const lo = Math.floor(position);
  const hi = Math.ceil(position);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (position - lo);
}

function benchmark(algorithm: SortAlgorithmName, dataset: readonly Film[]) {
  const run = sorters[algorithm];
  for (let index = 0; index < warmUpRuns; index++) run(dataset, compareFilms);

  const durations: number[] = [];
  let elapsed = 0n;
  do {
    const start = process.hrtime.bigint();
    run(dataset, compareFilms);
    const duration = process.hrtime.bigint() - start;
    elapsed += duration;
    durations.push(Number(duration) / 1_000);
  } while (durations.length < minimumRuns || elapsed < minimumNanoseconds);

  const sortedDurations = mergeSort(durations, (a, b) => a - b);
  const totals = {comparisons: 0, swaps: 0, writes: 0};
  run(dataset, compareFilms, (event) => {
    switch (event.type) {
      case "compare":
        totals.comparisons++;
        break;
      case "swap":
        totals.swaps++;
        totals.writes += 2;
        break;
      case "write":
        totals.writes++;
        break;
    }
  });

  return {
    algorithm,
    n: dataset.length,
    runs: durations.length,
    medianMicros: quantile(sortedDurations, 0.5),
    p25Micros: quantile(sortedDurations, 0.25),
    p75Micros: quantile(sortedDurations, 0.75),
    ...totals,
  };
}

const {films} = validateAndNormalize(raw);
if (films.length === 0) throw new Error("The film snapshot contains no valid records");

const results = [22, 500, 2000].flatMap((size) => {
  const dataset = makeDataset(films, size);
  return algorithms.map((algorithm) => benchmark(algorithm, dataset));
});
const cpuInfo = cpus();
const environment = {
  nodeVersion: process.version,
  os: `${type()} ${release()}`,
  platform: platform(),
  cpuModel: cpuInfo[0]?.model ?? "Unknown",
  cores: cpuInfo.length,
  timestamp: new Date().toISOString(),
  method: `Fisher–Yates shuffle with mulberry32 seed ${seed} for each size. `
    + `${warmUpRuns} warm-up runs, then process.hrtime.bigint() per sort until at least ${minimumRuns} runs and 200 ms of measured time. `
    + "Timings include the sort's input copy and exclude event recording. Percentiles interpolate sample times in microseconds. "
    + "Operation counts come from one separate run on the same input.",
};

const generated = new URL("../src/generated/", import.meta.url);
mkdirSync(generated, {recursive: true});
writeFileSync(new URL("benchmark.json", generated), `${JSON.stringify({environment, results}, null, 2)}\n`);
