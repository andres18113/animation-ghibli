import {describe, expect, it} from "vitest";
import rawFilms from "../data/films.raw.json";
import {
  bubbleSort, compareText, createFilmComparator, insertionSort, mergeSort,
  sortFilms, traceSort, validateAndNormalize,
} from "../src/core";
import type {Film, SortAlgorithmName, SortDirection, SortKey} from "../src/core";

const {films} = validateAndNormalize(rawFilms);
const algorithms: SortAlgorithmName[] = ["bubble", "insertion", "merge", "quick"];
const keys: SortKey[] = ["title", "releaseYear", "durationMinutes", "rating"];
const directions: SortDirection[] = ["asc", "desc"];

function compareValues(a: string | number, b: string | number): number {
  return a < b ? -1 : Number(a > b);
}

function referenceComparator(key: SortKey, direction: SortDirection) {
  return (a: Film, b: Film) => {
    const titleOrder = compareValues(a.title.toLowerCase(), b.title.toLowerCase());
    const primary = key === "title" ? titleOrder : compareValues(a[key], b[key]);
    return primary * (direction === "asc" ? 1 : -1) || titleOrder || compareValues(a.id, b.id);
  };
}

describe("text and film comparison", () => {
  it("compares lowercase Unicode code points", () => {
    expect(compareText("PoNyO", "ponyo")).toBe(0);
    expect(compareText("a", "aa")).toBeLessThan(0);
    expect(compareText("\uE000", "\u{10000}")).toBeLessThan(0);
    expect(compareText("\u{10001}", "\u{10000}")).toBeGreaterThan(0);
  });

  it("keeps title and id tie-breaks ascending even for descending sorts", () => {
    const film = films[0];
    const a = {...film, title: "Alpha", id: "a"};
    const b = {...film, title: "alpha", id: "b"};
    const z = {...film, title: "Zulu", id: "0"};
    const compareRating = createFilmComparator("rating", "desc");
    expect(compareRating(a, z)).toBeLessThan(0);
    expect(compareRating(a, b)).toBeLessThan(0);
    expect(createFilmComparator("title", "desc")(a, b)).toBeLessThan(0);
  });
});

describe.each(algorithms)("%s sort", (algorithm) => {
  for (const key of keys) {
    it.each(directions)(`matches a reference ${key} order in %s direction`, (direction) => {
      const reference = referenceComparator(key, direction);
      const duplicates = [films[2], films[0], {...films[2]}, films[1], films[0]];
      const reversed = [...films].sort(reference).reverse();

      for (const input of [films, [], [films[0]], duplicates, reversed]) {
        const original = input.slice();
        const expected = input.slice().sort(reference);
        const actual = sortFilms(input, algorithm, key, direction);
        expect(actual).toEqual(expected);
        expect(actual).not.toBe(input);
        expect(input).toEqual(original);
      }
    });
  }

  it("replays every event and derives the running totals", () => {
    const trace = traceSort(films, algorithm, "durationMinutes", "asc");
    const order = films.map(({id}) => id);
    const totals = {comparisons: 0, swaps: 0, writes: 0};
    const finalized = new Map<number, string>();
    expect(trace).toMatchObject({algorithm, key: "durationMinutes", direction: "asc", input: order});

    for (const {event, order: snapshot, comparisons, swaps, writes} of trace.steps) {
      switch (event.type) {
        case "compare":
          expect(order[event.i]).toBeDefined();
          expect(order[event.j]).toBeDefined();
          totals.comparisons++;
          break;
        case "swap":
          expect(event.i).not.toBe(event.j);
          [order[event.i], order[event.j]] = [order[event.j], order[event.i]];
          totals.swaps++;
          totals.writes += 2;
          break;
        case "write":
          order[event.index] = event.id;
          totals.writes++;
          break;
        case "sorted":
          finalized.set(event.index, order[event.index]);
          break;
      }
      expect(snapshot).toEqual(order);
      expect({comparisons, swaps, writes}).toEqual(totals);
      for (const [index, id] of finalized) expect(order[index]).toBe(id);
    }

    expect(trace.output).toEqual(order);
    expect(trace.totals).toEqual(totals);
    expect(trace.output).toEqual([...films].sort(referenceComparator("durationMinutes", "asc")).map(({id}) => id));
  });
});

it.each([bubbleSort, insertionSort, mergeSort])("%s preserves the input order of equal elements", (sort) => {
  const input = [{rank: 2, id: "a"}, {rank: 1, id: "b"}, {rank: 2, id: "c"}, {rank: 1, id: "d"}];
  expect(sort(input, (a, b) => a.rank - b.rank).map(({id}) => id)).toEqual(["b", "d", "a", "c"]);
});

it("stops bubble sort after one pass when the input is sorted", () => {
  const input = films.slice(0, 5).sort(referenceComparator("durationMinutes", "asc"));
  const {steps, totals} = traceSort(input, "bubble", "durationMinutes", "asc");
  expect(totals).toEqual({comparisons: 4, swaps: 0, writes: 0});
  expect(steps.flatMap(({event}) => event.type === "sorted" ? [event.index] : [])).toEqual([4, 3, 2, 1, 0]);
});

it("points merge comparison events at their operands in the current working array", () => {
  const compared: number[][] = [];
  const recorded: number[][] = [];
  mergeSort([4, 1, 5, 2, 6, 3], (a, b) => {
    compared.push([a, b]);
    return a - b;
  }, (event, order) => {
    if (event.type === "compare") recorded.push([order[event.i], order[event.j]]);
  });
  expect(compared.length).toBeGreaterThan(0);
  expect(recorded).toEqual(compared);
});
