import type {Film} from "./types";

export interface NormalizationReport {
  received: number;
  accepted: number;
  rejected: {index: number; reason: string}[];
  conversions: number;
}

function trimString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeFilm(raw: unknown, report: NormalizationReport): Film | string {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return "Expected a film object";
  }

  const record = raw as Record<string, unknown>;
  const id = trimString(record.id);
  if (id === "") return "id must be a non-empty string";
  const title = trimString(record.title);
  if (title === "") return "title must be a non-empty string";

  function readInteger(field: string, min: number, max: number): number | string {
    const text = trimString(record[field]);
    if (!/^[+-]?\d+$/.test(text)) return `${field} must be an integer string`;

    const value = Number(text);
    report.conversions++;
    return value >= min && value <= max ? value : `${field} must be between ${min} and ${max}`;
  }

  const releaseYear = readInteger("release_date", 1900, 2100);
  if (typeof releaseYear === "string") return releaseYear;
  const durationMinutes = readInteger("running_time", 1, 600);
  if (typeof durationMinutes === "string") return durationMinutes;
  const rating = readInteger("rt_score", 0, 100);
  if (typeof rating === "string") return rating;

  return {
    id,
    title,
    originalTitle: trimString(record.original_title),
    director: trimString(record.director),
    producer: trimString(record.producer),
    releaseYear,
    durationMinutes,
    rating,
    description: trimString(record.description),
  };
}

export function validateAndNormalize(raw: unknown): {films: Film[]; report: NormalizationReport} {
  if (!Array.isArray(raw)) throw new TypeError("Expected an array of film records");

  const films: Film[] = [];
  const report: NormalizationReport = {received: raw.length, accepted: 0, rejected: [], conversions: 0};
  for (let index = 0; index < raw.length; index++) {
    const film = normalizeFilm(raw[index], report);
    if (typeof film === "string") report.rejected.push({index, reason: film});
    else films.push(film);
  }
  report.accepted = films.length;
  return {films, report};
}
