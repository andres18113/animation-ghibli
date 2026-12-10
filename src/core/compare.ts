import type {Comparator, Film, SortDirection, SortKey} from "./types";

function compareCodePoints(a: string, b: string): number {
  if (a === b) return 0;

  const sharedLength = Math.min(a.length, b.length);
  for (let index = 0; index < sharedLength;) {
    const left = a.codePointAt(index)!;
    const right = b.codePointAt(index)!;
    if (left !== right) return left < right ? -1 : 1;
    index += left > 0xffff ? 2 : 1;
  }
  return a.length < b.length ? -1 : 1;
}

export function compareText(a: string, b: string): number {
  return compareCodePoints(a.toLowerCase(), b.toLowerCase());
}

export function createFilmComparator(key: SortKey, direction: SortDirection): Comparator<Film> {
  const sign = direction === "asc" ? 1 : -1;

  if (key === "title") {
    return (a, b) => sign * compareText(a.title, b.title) || compareCodePoints(a.id, b.id);
  }

  return (a, b) => (
    sign * (a[key] - b[key]) || compareText(a.title, b.title) || compareCodePoints(a.id, b.id)
  );
}
