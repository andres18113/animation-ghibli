import type {SortEvent, SortTrace} from "../../core/types";

export type SlotState = "idle" | "compare" | "swap" | "write" | "pivot";

export interface Slot {
  slot: number;
  id: string;
  fromId: string;
  offsetX: number;
  morph: number;
  state: SlotState;
  inRange: boolean;
  sorted: boolean;
}

export interface PlayerFrame {
  slots: Slot[];
  stepIndex: number;
  event: SortEvent | null;
  comparisons: number;
  swaps: number;
  writes: number;
  done: boolean;
}

type RangeEvent = Extract<SortEvent, {type: "range"}>;

interface ActiveRange {
  event: RangeEvent;
  step: number;
}

interface TracePrefix {
  ranges: (ActiveRange | undefined)[];
  sortedAt: number[];
  pivotCheckpoints: Uint32Array[];
  checkpointInterval: number;
}

const prefixes = new WeakMap<SortTrace, TracePrefix>();
const zeroCounts = {comparisons: 0, swaps: 0, writes: 0};
const smoothstep = (t: number): number => t * t * (3 - 2 * t);

function updatePivots(pivots: Uint32Array, event: SortEvent, step: number): void {
  // Step numbers start at one here so zero can represent a cleared pivot.
  if (event.type === "pivot") pivots[event.index] = step + 1;
  if (event.type === "sorted") pivots[event.index] = 0;
}

function getPrefix(trace: SortTrace): TracePrefix {
  const cached = prefixes.get(trace);
  if (cached) return cached;

  const slotCount = trace.input.length;
  const sortedAt = trace.input.map(() => Infinity);
  const pivotCheckpoints: Uint32Array[] = [];
  const pivots = new Uint32Array(slotCount);
  const checkpointInterval = Math.max(1, slotCount);
  let range: ActiveRange | undefined;

  // One pivot snapshot per slot-count of events bounds the work for an arbitrary seek.
  const ranges = trace.steps.map(({event}, index) => {
    if (event.type === "range") range = {event, step: index};
    if (event.type === "sorted") sortedAt[event.index] = Math.min(sortedAt[event.index], index);
    updatePivots(pivots, event, index);
    if (index % checkpointInterval === 0) pivotCheckpoints.push(pivots.slice());
    return range;
  });

  const prefix = {ranges, sortedAt, pivotCheckpoints, checkpointInterval};
  prefixes.set(trace, prefix);
  return prefix;
}

export function playTrace(
  trace: SortTrace,
  cursor: number,
  easing: (t: number) => number = smoothstep,
): PlayerFrame {
  const {steps} = trace;
  const position = Math.min(steps.length, Math.max(0, cursor || 0));
  const stepIndex = Math.floor(position);
  if (stepIndex === steps.length) {
    return {
      slots: trace.output.map((id, slot) => ({
        slot, id, fromId: id, offsetX: 0, morph: 1, state: "idle", inRange: true, sorted: true,
      })),
      stepIndex,
      event: null,
      ...trace.totals,
      done: true,
    };
  }

  const step = steps[stepIndex];
  const previous = steps[stepIndex - 1];
  const before = previous?.order ?? trace.input;
  const {event} = step;
  const progress = easing(position - stepIndex);
  const completedStep = progress >= 0.5 ? stepIndex : stepIndex - 1;
  const {comparisons, swaps, writes} = steps[completedStep] ?? zeroCounts;

  const {ranges, sortedAt, pivotCheckpoints, checkpointInterval} = getPrefix(trace);
  const activeRange = ranges[stepIndex];
  const range = activeRange?.event;
  const rangeStart = (activeRange?.step ?? -1) + 1;
  const checkpoint = Math.floor(stepIndex / checkpointInterval);
  const pivots = pivotCheckpoints[checkpoint].slice();
  for (let index = checkpoint * checkpointInterval + 1; index <= stepIndex; index++) {
    updatePivots(pivots, steps[index].event, index);
  }

  const slots = step.order.map<Slot>((id, slot) => ({
    slot,
    id,
    fromId: before[slot],
    offsetX: 0,
    morph: 1,
    state: pivots[slot] > rangeStart ? "pivot" : "idle",
    inRange: !range || (slot >= range.lo && slot <= range.hi),
    sorted: sortedAt[slot] <= completedStep,
  }));

  switch (event.type) {
    case "compare":
      slots[event.i].state = "compare";
      slots[event.j].state = "compare";
      break;
    case "swap": {
      slots[event.i].state = "swap";
      slots[event.j].state = "swap";
      const offset = (event.j - event.i) * (1 - progress);
      if (offset !== 0) {
        slots[event.i].offsetX = offset;
        slots[event.j].offsetX = -offset;
      }
      break;
    }
    case "write":
      slots[event.index].state = "write";
      slots[event.index].morph = progress;
      break;
  }

  return {slots, stepIndex, event, comparisons, swaps, writes, done: false};
}
