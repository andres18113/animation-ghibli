import {mkdirSync, writeFileSync} from "node:fs";
import raw from "../data/films.raw.json" with {type: "json"};
import {binarySearch, buildTitleIndex, linearSearch, sortFilms, traceSort, validateAndNormalize} from "../src/core";
import type {SortAlgorithmName} from "../src/core";

const {films, report} = validateAndNormalize(raw);
const algorithms: SortAlgorithmName[] = ["bubble", "insertion", "merge", "quick"];
const sortRace = algorithms.map((algorithm) => traceSort(films, algorithm, "durationMinutes", "asc"));
const titleIndex = buildTitleIndex(films);

const filmsData = {
  source: "data/films.raw.json",
  fetchedFrom: "https://ghibliapi.vercel.app/films",
  report,
  films,
};

const tracesData = {
  sortRace,
  orders: {
    title: sortFilms(films, "merge", "title", "asc").map(({id}) => id),
    releaseYear: sortFilms(films, "merge", "releaseYear", "asc").map(({id}) => id),
    durationMinutes: sortFilms(films, "merge", "durationMinutes", "asc").map(({id}) => id),
    rating: sortFilms(films, "merge", "rating", "desc").map(({id}) => id),
  },
  linear: linearSearch(films, "castle"),
  titleIndex,
  binary: binarySearch(titleIndex, "Spirited Away"),
  rawSample: raw.slice(0, 2).map(({id, title, release_date, running_time, rt_score, director}) => (
    {id, title, release_date, running_time, rt_score, director}
  )),
};

const generated = new URL("../src/generated/", import.meta.url);
mkdirSync(generated, {recursive: true});
writeFileSync(new URL("films.json", generated), `${JSON.stringify(filmsData, null, 2)}\n`);
writeFileSync(new URL("traces.json", generated), `${JSON.stringify(tracesData, null, 2)}\n`);
