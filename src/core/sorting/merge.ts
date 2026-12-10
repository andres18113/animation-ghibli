import type {Comparator, SortRecorder} from "../types";

export function mergeSort<T>(items: readonly T[], cmp: Comparator<T>, recorder?: SortRecorder<T>): T[] {
  const working = items.slice();
  const buffer = new Array<T>(working.length);

  function sortRange(lo: number, hi: number): void {
    if (lo >= hi) return;
    recorder?.({type: "range", lo, hi}, working);
    const mid = lo + Math.floor((hi - lo) / 2);
    sortRange(lo, mid);
    sortRange(mid + 1, hi);

    let left = lo;
    let right = mid + 1;
    let next = lo;

    // Complete comparisons before writing back so both operands are still at their recorded indices.
    while (left <= mid && right <= hi) {
      const comparison = cmp(working[left], working[right]);
      recorder?.({type: "compare", i: left, j: right}, working);
      buffer[next++] = comparison <= 0 ? working[left++] : working[right++];
    }
    while (left <= mid) buffer[next++] = working[left++];
    while (right <= hi) buffer[next++] = working[right++];

    for (let index = lo; index <= hi; index++) {
      const value = buffer[index];
      working[index] = value;
      recorder?.({type: "write", index, value}, working);
    }
  }

  sortRange(0, working.length - 1);
  return working;
}
