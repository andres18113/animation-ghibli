import narration from "../narration.json";

export const FPS = 60;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const DURATION_IN_FRAMES = 60 * FPS;

export type SceneId = "journey" | "fetch" | "transform" | "sorting" | "search" | "finale";

export interface SceneTiming {
  id: SceneId;
  from: number;
  durationInFrames: number;
  /** Frame (relative to the scene) at which the narration starts. */
  narrationFrom: number;
}

/** Scene boundaries are derived from the narration script so picture and voice stay locked. */
export const scenes: SceneTiming[] = narration.scenes.map((s) => {
  const from = Math.round(s.startSec * FPS);
  const to = Math.round(s.endSec * FPS);
  return {
    id: s.id as SceneId,
    from,
    durationInFrames: to - from,
    narrationFrom: Math.round(s.offsetSec * FPS),
  };
});

export const scene = (id: SceneId): SceneTiming => {
  const found = scenes.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scene ${id}`);
  return found;
};

/** Seconds -> frames. */
export const sec = (s: number) => Math.round(s * FPS);
