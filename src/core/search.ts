import {compareText} from "./compare";
import {mergeSort} from "./sorting/merge";
import type {Film} from "./types";

export interface TitleIndexEntry {
  key: string;
  id: string;
  title: string;
}

interface LinearSearchStep {
  index: number;
  id: string;
  matched: boolean;
}

interface BinarySearchStep {
  lo: number;
  hi: number;
  mid: number;
  key: string;
  outcome: "match" | "go-left" | "go-right";
}

export function linearSearch(
  films: readonly Film[], query: string,
): {matches: string[]; steps: LinearSearchStep[]; comparisons: number} {
  const needle = query.toLowerCase();
  const matches: string[] = [];
  const steps = films.map(({title, id}, index) => {
    const matched = title.toLowerCase().includes(needle);
    if (matched) matches.push(id);
    return {index, id, matched};
  });
  return {matches, steps, comparisons: steps.length};
}

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase();
}

export function buildTitleIndex(films: readonly Film[]): TitleIndexEntry[] {
  const index = films.map(({id, title}) => ({key: normalizeTitle(title), id, title}));
  return mergeSort(index, (a, b) => compareText(a.key, b.key));
}

export function binarySearch(
  index: readonly TitleIndexEntry[], query: string,
): {foundAt: number; steps: BinarySearchStep[]; comparisons: number} {
  const needle = normalizeTitle(query);
  const steps: BinarySearchStep[] = [];
  let lo = 0;
  let hi = index.length - 1;

  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    const {key} = index[mid];
    const comparison = compareText(needle, key);
    const outcome = comparison === 0 ? "match" : comparison < 0 ? "go-left" : "go-right";
    steps.push({lo, hi, mid, key, outcome});

    if (outcome === "match") return {foundAt: mid, steps, comparisons: steps.length};
    if (outcome === "go-left") hi = mid - 1;
    else lo = mid + 1;
  }

  return {foundAt: -1, steps, comparisons: steps.length};
}
