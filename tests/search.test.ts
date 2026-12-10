import {describe, expect, it} from "vitest";
import rawFilms from "../data/films.raw.json";
import {binarySearch, buildTitleIndex, linearSearch, validateAndNormalize} from "../src/core";

const {films} = validateAndNormalize(rawFilms);

it("finds all case-insensitive substring matches in API order and scans every film", () => {
  const matches = [films[0].id, films[12].id];
  expect(linearSearch(films, "CaStLe")).toEqual({
    matches,
    steps: films.map(({id}, index) => ({index, id, matched: matches.includes(id)})),
    comparisons: 22,
  });
});

describe("binary search", () => {
  const index = buildTitleIndex(films);
  const maxSteps = Math.ceil(Math.log2(index.length + 1));

  it("builds an ascending index of lowercased, trimmed titles", () => {
    expect(buildTitleIndex([
      {...films[0], title: "  Zulu "}, {...films[1], title: " alpha  "},
    ])).toEqual([
      {key: "alpha", id: films[1].id, title: " alpha  "},
      {key: "zulu", id: films[0].id, title: "  Zulu "},
    ]);
    expect(index.map(({key}) => key)).toEqual(films.map(({title}) => title.toLowerCase()).sort());
  });

  it("finds every title with case and surrounding whitespace ignored", () => {
    for (const film of films) {
      const {foundAt, steps, comparisons} = binarySearch(index, ` ${film.title.toUpperCase()} `);
      expect(index[foundAt]?.id).toBe(film.id);
      expect(steps.at(-1)).toMatchObject({mid: foundAt, key: film.title.toLowerCase(), outcome: "match"});
      expect(steps.length).toBeLessThanOrEqual(maxSteps);
      expect(comparisons).toBe(steps.length);
    }
  });

  it("reports missing exact titles within the same comparison bound", () => {
    for (const query of ["", "Totoro", "Zzz"]) {
      const {foundAt, steps, comparisons} = binarySearch(index, query);
      expect(foundAt).toBe(-1);
      expect(steps.every(({outcome}) => outcome !== "match")).toBe(true);
      expect(steps.length).toBeLessThanOrEqual(maxSteps);
      expect(comparisons).toBe(steps.length);
    }
    expect(binarySearch([], "Totoro")).toEqual({foundAt: -1, steps: [], comparisons: 0});
  });
});
