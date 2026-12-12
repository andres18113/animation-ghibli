import { Euler, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { active, SPIRITS, spiritPose } from "../src/world3d/characters/SpiritCast";
import { projectToScreen } from "../src/world3d/shots";

type Cue = keyof typeof SPIRITS;
function projection(cue: Cue, time: number) {
  const { position, rotation, scale, visible } = spiritPose(cue, time);
  expect(visible).toBe(true);
  return (x: number, y: number, z = 0) => projectToScreen(new Vector3(x, y, z)
    .multiplyScalar(scale).applyEuler(new Euler(...rotation)).add(new Vector3(...position)).toArray(), time);
}

function between(value: number, min: number, max: number) {
  expect(value).toBeGreaterThanOrEqual(min);
  expect(value).toBeLessThanOrEqual(max);
}

describe("Spirit cameos in film pixels", () => {
  it("keeps the wave and horns below the title and above the subtitles", () => {
    for (const time of [2.6, 3, 3.7, 4.5, 4.8]) {
      const point = projection("haku", time);
      const nose = point(5, 0);
      const tail = point(-60, 0);
      expect(nose.visible && tail.visible).toBe(true);
      between(nose.x - tail.x, 500, 900);
      const top = point(0, 10.5);
      const bottom = point(0, -10);
      between(top.y, 440, 900);
      between(bottom.y, 440, 900);
      between(bottom.y - top.y, 150, 280);
    }
    expect(projection("haku", 1)(5, 0).x).toBeLessThan(0);
    expect(projection("haku", 6.3)(-60, 0).x).toBeGreaterThan(1920);
  });

  it("keeps both ends of the running bus right of the request panel", () => {
    for (const time of [8, 9.4, 11.4, 13.9, 15.49]) {
      const point = projection("run", time);
      const front = point(3.7, 2);
      const rear = point(-5, 2);
      const base = point(0, 0);
      const top = point(0, 4);
      for (const p of [front, rear, base, top]) {
        between(p.x, 1400, 1880);
        between(p.y, 300, 920);
      }
      between(rear.x - front.x, 90, 160);
      between(base.y - top.y, 48, 65);
    }
  });

  it("flies above the race, clearing the two labels", () => {
    for (const time of [24.6, 25.7, 26.55, 27, 28.8, 30]) {
      const point = projection("riders", time);
      const shoe = point(0, -1.1);
      const bow = point(0, 1.1);
      between(bow.x, 0, 1920);
      between(bow.y, bow.x < 320 || bow.x > 1090 ? 60 : 40, 190);
      between(shoe.y, 40, 190);
      between(shoe.y - bow.y, 60, 120);
      between(point(1.43, 0).x - point(-1.87, 0).x, 60, 120);
    }
  });

  it("shows just the crown and ears above the panel edge", () => {
    for (const time of [24.6, 25.7, 26.55, 28, 29.9]) {
      const point = projection("peek", time);
      const ear = point(.41, 2.99);
      const crown = point(0, 2.81);
      between(ear.x, 600, 900);
      between(ear.y, 120, 150);
      between(crown.y, 120, 190);
      between(200 - ear.y, 50, 90);
      expect(point(0, 2.1).y).toBeGreaterThan(200);
    }
  });

  it("stages the ridge and tree below the closing text", () => {
    const samples: [Cue, number[], number, number, number, number, number][] = [
      ["turnip", [56.8, 57.1, 57.4, 57.55], 4, 0, 200, 40, 60],
      ["wait", [56.8, 57.8, 59, 60], 4, 400, 650, 55, 100],
      ["sit", [58.3, 59, 60], 3.2, 600, 820, 70, 140],
    ];
    for (const [cue, times, height, left, right, min, max] of samples) {
      for (const time of times) {
        const point = projection(cue, time);
        const base = point(0, 0);
        const top = point(0, height);
        for (const p of [base, top]) {
          between(p.x, left, right);
          between(p.y, 620, 920);
        }
        between(base.y - top.y, min, max);
      }
    }
  });

  it("limits the cast to two cameos even at handoffs", () => {
    const cues = Object.keys(SPIRITS) as Cue[];
    for (let frame = 0; frame < 3600; frame++) {
      expect(cues.filter(cue => active(cue, frame / 60)).length).toBeLessThanOrEqual(2);
    }
  });
});
