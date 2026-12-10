import type {Comparator, SortRecorder} from "../types";

export function quickSort<T>(items: readonly T[], cmp: Comparator<T>, recorder?: SortRecorder<T>): T[] {
  const working = items.slice();
  const ranges: [number, number][] = [[0, working.length - 1]];

  function swap(i: number, j: number): void {
    if (i === j) return;
    const item = working[i];
    working[i] = working[j];
    working[j] = item;
    recorder?.({type: "swap", i, j}, working);
  }

  // Process the left partition first without relying on the call stack for unbalanced inputs.
  while (ranges.length > 0) {
    const [lo, hi] = ranges.pop()!;
    if (lo > hi) continue;
    if (lo === hi) {
      recorder?.({type: "sorted", index: lo}, working);
      continue;
    }

    recorder?.({type: "range", lo, hi}, working);
    recorder?.({type: "pivot", index: hi}, working);
    const pivot = working[hi];
    let boundary = lo;

    for (let index = lo; index < hi; index++) {
      const comparison = cmp(working[index], pivot);
      recorder?.({type: "compare", i: index, j: hi}, working);
      if (comparison <= 0) swap(boundary++, index);
    }

    swap(boundary, hi);
    recorder?.({type: "sorted", index: boundary}, working);
    if (boundary < hi) ranges.push([boundary + 1, hi]);
    if (lo < boundary) ranges.push([lo, boundary - 1]);
  }

  return working;
}
