import {describe, expect, it} from "vitest";
import rawFilms from "../data/films.raw.json";
import {validateAndNormalize} from "../src/core";

describe("validateAndNormalize", () => {
  it("normalizes all 22 films in snapshot order", () => {
    const {films, report} = validateAndNormalize(rawFilms);
    expect(report).toEqual({received: 22, accepted: 22, rejected: [], conversions: 66});
    expect(films.map(({id}) => id)).toEqual(rawFilms.map(({id}) => id));
    expect(films[0]).toMatchObject({
      title: "Castle in the Sky",
      originalTitle: "天空の城ラピュタ",
      releaseYear: 1986,
      durationMinutes: 124,
      rating: 95,
    });
  });

  it("trims strings and accepts the range endpoints", () => {
    const {films, report} = validateAndNormalize([{
      id: " id ", title: " Title ", original_title: " 原題 ", director: " Director ",
      producer: " Producer ", description: " Description ", release_date: " 1900 ",
      running_time: " 600 ", rt_score: " 0 ",
    }]);
    expect(films).toEqual([{
      id: "id", title: "Title", originalTitle: "原題", director: "Director",
      producer: "Producer", description: "Description", releaseYear: 1900,
      durationMinutes: 600, rating: 0,
    }]);
    expect(report.conversions).toBe(3);
  });

  it("rejects non-array inputs", () => {
    expect(() => validateAndNormalize({films: rawFilms})).toThrow(/array/i);
  });

  it("reports malformed records by index and counts conversions performed", () => {
    const film = rawFilms[0];
    const {films, report} = validateAndNormalize([
      null,
      {...film, id: " "},
      {...film, title: 2},
      {...film, release_date: 1986},
      {...film, running_time: "120.5"},
      {...film, rt_score: "101"},
      film,
    ]);
    expect(films.map(({id}) => id)).toEqual([film.id]);
    expect(report).toMatchObject({received: 7, accepted: 1, conversions: 7});
    expect(report.rejected).toEqual([
      {index: 0, reason: expect.stringMatching(/object/)},
      {index: 1, reason: expect.stringMatching(/id/)},
      {index: 2, reason: expect.stringMatching(/title/)},
      {index: 3, reason: expect.stringMatching(/release_date/)},
      {index: 4, reason: expect.stringMatching(/running_time/)},
      {index: 5, reason: expect.stringMatching(/rt_score/)},
    ]);
  });
});
