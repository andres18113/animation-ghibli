import {describe, expect, it} from "vitest";
import type {SortStep, SortTrace} from "../src/core/types";
import {sortRace} from "../src/generated/traces.json";
import {playTrace} from "../src/video/lib/tracePlayer";

const input = ["a", "b", "c"];

function makeTrace(
  steps: SortStep[],
  output = steps[steps.length - 1]?.order ?? input,
): SortTrace {
  const {comparisons = 0, swaps = 0, writes = 0} = steps[steps.length - 1] ?? {};
  return {
    algorithm: "quick",
    key: "durationMinutes",
    direction: "asc",
    input,
    steps,
    output,
    totals: {comparisons, swaps, writes},
  };
}

function staticStep(event: SortStep["event"]): SortStep {
  return {event, order: input, comparisons: 0, swaps: 0, writes: 0};
}

const actions = makeTrace([
  {event: {type: "compare", i: 0, j: 2}, order: input, comparisons: 1, swaps: 0, writes: 0},
  {event: {type: "swap", i: 0, j: 2}, order: ["c", "b", "a"], comparisons: 1, swaps: 1, writes: 2},
  {event: {type: "write", index: 1, id: "d"}, order: ["c", "d", "a"], comparisons: 1, swaps: 1, writes: 3},
]);

describe.each(sortRace as SortTrace[])("generated $algorithm trace", (trace) => {
  it("shows the input at the start and the final output at the end", () => {
    const start = playTrace(trace, 0);
    expect(start.slots.map(({id}) => id)).toEqual(trace.input);
    expect(start).toMatchObject({stepIndex: 0, event: trace.steps[0].event, done: false});

    const end = playTrace(trace, trace.steps.length);
    expect(end).toMatchObject({...trace.totals, stepIndex: trace.steps.length, event: null, done: true});
    expect(end.slots).toEqual(trace.output.map((id, slot) => ({
      slot, id, fromId: id, offsetX: 0, morph: 1, state: "idle", inRange: true, sorted: true,
    })));
  });

  it("keeps each sorted flag set through the remainder of the trace", () => {
    const fixed = new Set<number>();
    const sortedFlags = () => trace.input.map((_, slot) => fixed.has(slot));
    trace.steps.forEach(({event}, stepIndex) => {
      const before = playTrace(trace, stepIndex + 0.49);
      expect(before.slots.map(({sorted}) => sorted)).toEqual(sortedFlags());
      if (event.type === "sorted") fixed.add(event.index);
      const after = playTrace(trace, stepIndex + 0.5);
      expect(after.slots.map(({sorted}) => sorted)).toEqual(sortedFlags());
    });
  });
});

it("moves swapped slots from their source positions to their destinations", () => {
  expect(playTrace(actions, 1).slots).toMatchObject([
    {id: "c", fromId: "a", offsetX: 2, morph: 1, state: "swap"},
    {id: "b", fromId: "b", offsetX: 0, morph: 1, state: "idle"},
    {id: "a", fromId: "c", offsetX: -2, morph: 1, state: "swap"},
  ]);
  expect(playTrace(actions, 1.25).slots.map(({offsetX}) => offsetX)).toEqual([1.6875, 0, -1.6875]);
  expect(playTrace(actions, 1.5, () => 1).slots.map(({offsetX}) => offsetX)).toEqual([0, 0, 0]);
});

it("blends only the written slot using the supplied easing", () => {
  expect(playTrace(actions, 2).slots[1]).toMatchObject({id: "d", fromId: "b", morph: 0, state: "write"});
  expect(playTrace(actions, 2.25, (t) => t).slots.map(({morph}) => morph)).toEqual([1, 0.25, 1]);
  expect(playTrace(actions, 2.75, () => 1).slots[1].morph).toBe(1);
});

it("highlights comparisons and shows cumulative counters at eased halfway progress", () => {
  expect(playTrace(actions, 0.49)).toMatchObject({comparisons: 0, swaps: 0, writes: 0});
  const compared = playTrace(actions, 0.25, (t) => t * 2);
  expect(compared).toMatchObject({comparisons: 1, swaps: 0, writes: 0});
  expect(compared.slots.map(({state}) => state)).toEqual(["compare", "idle", "compare"]);
  expect(playTrace(actions, 1.49)).toMatchObject({comparisons: 1, swaps: 0, writes: 0});
  expect(playTrace(actions, 1.5)).toMatchObject({comparisons: 1, swaps: 1, writes: 2});
  expect(playTrace(actions, 2.49)).toMatchObject({comparisons: 1, swaps: 1, writes: 2});
  expect(playTrace(actions, 2.5)).toMatchObject({comparisons: 1, swaps: 1, writes: 3});
});

it("preserves each pivot until its slot is sorted or the active range changes", () => {
  const trace = makeTrace([
    staticStep({type: "range", lo: 0, hi: 1}),
    staticStep({type: "pivot", index: 1}),
    staticStep({type: "compare", i: 0, j: 1}),
    staticStep({type: "pivot", index: 0}),
    staticStep({type: "sorted", index: 1}),
    staticStep({type: "range", lo: 1, hi: 2}),
  ]);

  const currentRange = playTrace(trace, 5);
  expect(currentRange.slots.map(({state, inRange}) => [state, inRange])).toEqual([
    ["idle", false], ["idle", true], ["idle", true],
  ]);
  expect(playTrace(trace, 1).slots.map(({state}) => state)).toEqual(["idle", "pivot", "idle"]);
  expect(playTrace(trace, 2).slots.map(({state}) => state)).toEqual(["compare", "compare", "idle"]);
  expect(playTrace(trace, 3).slots.map(({state, inRange}) => [state, inRange])).toEqual([
    ["pivot", true], ["pivot", true], ["idle", false],
  ]);
  expect(playTrace(trace, 4).slots.map(({state, sorted}) => [state, sorted])).toEqual([
    ["pivot", false], ["idle", false], ["idle", false],
  ]);
});

it("clamps cursors outside the trace", () => {
  expect(playTrace(actions, -10)).toEqual(playTrace(actions, 0));
  expect(playTrace(actions, 10)).toEqual(playTrace(actions, actions.steps.length));
});

it("returns the final frame for an empty trace", () => {
  expect(playTrace(makeTrace([], []), 0)).toEqual({
    slots: [], stepIndex: 0, event: null, comparisons: 0, swaps: 0, writes: 0, done: true,
  });
});
