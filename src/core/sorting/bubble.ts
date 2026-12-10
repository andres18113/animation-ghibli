import type {Comparator, SortRecorder} from "../types";

export function bubbleSort<T>(items: readonly T[], cmp: Comparator<T>, recorder?: SortRecorder<T>): T[] {
  const working = items.slice();

  for (let end = working.length - 1; end > 0; end--) {
    let swapped = false;

    for (let left = 0; left < end; left++) {
      const right = left + 1;
      const comparison = cmp(working[left], working[right]);
      recorder?.({type: "compare", i: left, j: right}, working);
      if (comparison > 0) {
        const item = working[left];
        working[left] = working[right];
        working[right] = item;
        swapped = true;
        recorder?.({type: "swap", i: left, j: right}, working);
      }
    }

    recorder?.({type: "sorted", index: end}, working);
    if (!swapped) {
      if (recorder) {
        for (let index = end - 1; index >= 0; index--) recorder({type: "sorted", index}, working);
      }
      return working;
    }
  }

  if (working.length > 0) recorder?.({type: "sorted", index: 0}, working);
  return working;
}
