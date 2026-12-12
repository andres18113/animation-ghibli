import { Euler, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { totoroPose } from "../src/world3d/characters/ForestSpirits";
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

  it("keeps the broom clear of both pills and west of the peek until Totoro leaves", () => {
    for (let frame = 1452; frame < 1770; frame++) {
      const time = frame / 60;
      const point = projection("riders", time);
      const shoe = point(0, -.9);
      const bow = point(0, .9);
      const straw = point(-1.87, -.3);
      const handle = point(1.43, -.35);
      between(bow.y, 140, 200);
      between(shoe.y, 140, 200);
      between(shoe.y - bow.y, 46, 60);
      between(handle.x - straw.x, 90, 120);
      expect(straw.x).toBeGreaterThanOrEqual(600);
      if (time < 27.6) expect(handle.x).toBeLessThan(1500);
    }
    expect(projection("riders", 29.49)(-1.87, -.3).x).toBeGreaterThan(1920);
  });

  it("peeks above the right treeline and ducks before the header arrives", () => {
    for (const time of [25, 25.62, 26, 26.5, 26.95]) {
      const point = projection("peek", time);
      const pose = totoroPose(time, true);
      const headPoint = (v: Vector3) => {
        v.applyEuler(new Euler(...pose.rotation));
        return point(v.x, (2.08 + v.y) * pose.breath, v.z);
      };
      const tips = [-1, 1].map(side => {
        const ear = headPoint(new Vector3(0, .52 * pose.earScale, 0)
          .applyEuler(new Euler(0, 0, pose.earAngle(side))).add(new Vector3(side * .409, .59, 0)));
        const eye = headPoint(new Vector3(side * .354, pose.eyeHeight, .65));
        for (const p of [ear, eye]) {
          between(p.x, 1500, 1800);
          between(p.y, 80, 200);
        }
        return ear.y;
      });
      const leafEdge = point(.12 * .8, 1.68 * pose.breath, 1.06);
      between(leafEdge.y - Math.min(...tips), 110, 150);
    }
    expect(totoroPose(25.62, true).blink).toBeLessThan(.1);
    for (const time of [24.3, 27.59]) {
      expect(projection("peek", time)(0, 3.2).y).toBeGreaterThan(330);
    }
    expect(active("peek", 27.6)).toBe(false);
    expect(active("peek", 27.8)).toBe(false);
  });

  it("stages the ridge and tree below the closing text", () => {
    const samples: [Cue, number[], number, number, number, number, number][] = [
      ["turnip", [56.8, 57.1, 57.4, 57.55], 4, 0, 200, 40, 60],
      ["wait", [56.8, 57.8, 59, 60], 4, 350, 650, 75, 110],
      ["sit", [58.3, 59, 60], 3.2, 600, 820, 100, 145],
    ];
    for (const [cue, times, height, left, right, min, max] of samples) {
      for (const time of times) {
        const point = projection(cue, time);
        const base = point(0, 0);
        const top = point(0, height);
        for (const p of [base, top]) {
          between(p.x, left, right);
          between(p.y, cue === "turnip" ? 620 : 680, 920);
        }
        between(base.y - top.y, min, max);
        if (cue === "wait") {
          // The three-quarter view runs from the rear window to the far front paw.
          const window = point(-2.24, 3.25, 1.65);
          const paw = point(2.61, .21, -1.32);
          between(paw.x - window.x, 140, 180);
        }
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
