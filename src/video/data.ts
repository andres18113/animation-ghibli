// Typed access to the artifacts produced by the algorithm engine (scripts/generate-traces.ts, scripts/benchmark.ts).
// Nothing in the video is hand-typed: every number on screen comes from these files.
import filmsFile from "../generated/films.json";
import tracesFile from "../generated/traces.json";
import benchmarkFile from "../generated/benchmark.json";
import captionsFile from "../generated/captions.json";
import type { Film, SortKey, SortTrace } from "../core/types";

export const films = filmsFile.films as Film[];
export const normalizationReport = filmsFile.report as { received: number; accepted: number; rejected: { index: number; reason: string }[]; conversions: number };
export const filmById = new Map(films.map((f) => [f.id, f]));

interface Traces {
  sortRace: SortTrace[];
  orders: Record<SortKey, string[]>;
  linear: { matches: string[]; steps: { index: number; id: string; matched: boolean }[]; comparisons: number };
  titleIndex: { key: string; id: string; title: string }[];
  binary: { foundAt: number; steps: { lo: number; hi: number; mid: number; key: string; outcome: "match" | "go-left" | "go-right" }[]; comparisons: number };
  rawSample: Record<string, string>[];
}
export const traces = tracesFile as unknown as Traces;

export interface BenchmarkRow {
  algorithm: string;
  n: number;
  medianMicros: number;
  p25Micros: number;
  p75Micros: number;
  comparisons: number;
  swaps: number;
  writes: number;
  runs: number;
}
export const benchmark = benchmarkFile as unknown as { environment: Record<string, string | number>; results: BenchmarkRow[] };

export interface Cue {
  text: string;
  start: number;
  end: number;
}
export const captions = captionsFile as unknown as {
  scenes: { id: string; audio: string; startSec: number; durationSec: number; cues: Cue[]; words: Cue[] }[];
};
