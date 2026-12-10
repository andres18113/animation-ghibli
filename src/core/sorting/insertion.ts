import type {Comparator, SortRecorder} from "../types";

export function insertionSort<T>(items: readonly T[], cmp: Comparator<T>, recorder?: SortRecorder<T>): T[] {
  const working = items.slice();

  for (let index = 1; index < working.length; index++) {
    for (let right = index; right > 0; right--) {
      const left = right - 1;
      const comparison = cmp(working[left], working[right]);
      recorder?.({type: "compare", i: left, j: right}, working);
      if (comparison <= 0) break;

      const item = working[left];
      working[left] = working[right];
      working[right] = item;
      recorder?.({type: "swap", i: left, j: right}, working);
    }
  }

  return working;
}
