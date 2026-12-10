export interface Film {
  id: string;
  title: string;
  originalTitle: string;
  director: string;
  producer: string;
  releaseYear: number;
  durationMinutes: number;
  rating: number;
  description: string;
}

export type SortKey = "title" | "releaseYear" | "durationMinutes" | "rating";
export type SortDirection = "asc" | "desc";
export type SortAlgorithmName = "bubble" | "insertion" | "merge" | "quick";

export type SortEvent =
  | {type: "compare"; i: number; j: number}
  | {type: "swap"; i: number; j: number}
  | {type: "write"; index: number; id: string}
  | {type: "pivot"; index: number}
  | {type: "range"; lo: number; hi: number}
  | {type: "sorted"; index: number};

export interface SortStep {
  event: SortEvent;
  order: string[];
  comparisons: number;
  swaps: number;
  writes: number;
}

export interface SortTrace {
  algorithm: SortAlgorithmName;
  key: SortKey;
  direction: SortDirection;
  input: string[];
  steps: SortStep[];
  output: string[];
  totals: {comparisons: number; swaps: number; writes: number};
}

export type Comparator<T> = (a: T, b: T) => number;

export type SortRecorder<T> = (
  event: Exclude<SortEvent, {type: "write"}> | {type: "write"; index: number; value: T},
  working: readonly T[],
) => void;
