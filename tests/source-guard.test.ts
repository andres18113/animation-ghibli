import {readdirSync, readFileSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {expect, it} from "vitest";

function findNativeSortCalls(directory: string): string[] {
  return readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return findNativeSortCalls(path);
    if (!/\.[cm]?[jt]sx?$/.test(entry.name)) return [];
    return /\.\s*sort\s*\(|\btoSorted\s*\(/.test(readFileSync(path, "utf8")) ? [path] : [];
  });
}

it("keeps native array sorting out of engine and script code", () => {
  const directories = ["../src/core/", "../scripts/"];
  const violations = directories.flatMap((directory) => (
    findNativeSortCalls(fileURLToPath(new URL(directory, import.meta.url)))
  ));
  expect(violations).toEqual([]);
});
