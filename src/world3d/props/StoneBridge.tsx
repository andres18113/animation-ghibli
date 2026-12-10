import React from "react";
import { Color } from "three";
import { rng } from "../../video/lib/motion";
import { ModelBuilder, ModelMeshes, palette, solid, surface, useModel, wedge, type PropOptions } from "./model";

const halfSpan = 7;
const halfDeck = 1.68;
const archRadius = 4.27;
const archHeight = 3.85;
const top = (x: number) => 1.07 + 3.66 * (1 - (Math.abs(x) / halfSpan) ** 1.58);
const inner = (x: number) => archHeight * Math.sqrt(Math.max(0, 1 - (x / archRadius) ** 2));
const grade = (x: number) => Math.atan2(top(x + 0.01) - top(x - 0.01), 0.02);

function buildBridge() {
  const model = new ModelBuilder();
  const random = rng(170);
  const faceColors = ["#ac9487", "#b6a08f", "#a8928c", "#c2ae9b", "#9d8c89", "#a9a08b"];
  const wetTone = new Color("#70806b");
  for (const side of [-1, 1]) {
    model.add(surface(54, 11, (u, v) => {
      const x = (u * 2 - 1) * halfSpan;
      const y = inner(x) + (top(x) - inner(x)) * v;
      return [x, y, side * (halfDeck - 0.1 + 0.047 * Math.cos(x * 0.9 + v * 4))];
    }, (u, v) => new Color("#8b7b80").lerp(wetTone, (1 - v) * (0.3 + 0.23 * Math.sin(u * 12))), side < 0), "#8b7b80");
    for (let row = 0; row < 11; row++) {
      const y = 0.19 + row * 0.41;
      for (let i = 0; i < 23; i++) {
        const x = -6.76 + (i + (row % 2 ? 0.36 : 0)) * 0.595 + (random() - 0.5) * 0.13;
        const archEdge = 1.15 * inner(x / 1.15) + 0.20;
        if ((Math.abs(x) < archRadius + 0.62 && y < archEdge) || y > top(x) - 0.17) continue;
        const color = new Color(palette(faceColors, random));
        color.lerp(wetTone, (0.44 + 0.45 * random()) * Math.max(0, 1 - y / 1.53));
        model.stone([x, y, side * 1.58], [0.35 + 0.06 * random(), 0.235 + 0.04 * random(), 0.19], color,
          row * 87 + i, 0, [0, 0, (random() - 0.5) * 0.27]);
      }
    }
    for (let i = 0; i < 19; i++) {
      const begin = Math.PI * i / 19 + 0.013;
      const end = Math.PI * (i + 1) / 19 - 0.013;
      const outer = archRadius + 0.49 + random() * 0.16 + (i === 9 ? 0.11 : 0);
      const color = new Color(palette(["#c1aa99", "#b49c91", "#c6ac94", "#b9a299"], random));
      color.lerp(wetTone, 0.63 * Math.abs(Math.cos((begin + end) / 2)) ** 5);
      model.add(solid(wedge(archRadius - 0.025, outer, begin, end), 0.38, 0.037),
        color, [0, 0.036, side * 1.55], [1, archHeight / archRadius, 1]);
    }
    for (let i = 0; i < 23; i++) {
      const x = -6.72 + i * 0.61;
      const y = top(x) + 0.19;
      const z = side * (halfDeck - 0.07 + 0.035 * Math.sin(x));
      model.stone([x, y - 0.023, z], [0.41, 0.42, 0.28], palette(faceColors, random), i, 0, [0, 0, grade(x)]);
      model.add(solid([[-0.292, -0.07], [0.291, -0.068], [0.285, 0.075], [-0.29, 0.089]], 0.43, 0.044),
        palette(["#c8b29a", "#bba594", "#c3aa94", "#b09b91"], random),
        [x, y + 0.31 + 0.018 * Math.sin(i), z], [1, 1, 1], [0, 0, grade(x)]);
      if (i % 3 === 2) {
        model.stone([x + 0.06, y + 0.362, z + side * 0.08], [0.18, 0.028, 0.12], "#879460", i + 45);
      }
    }
    for (const x of [-6.74, 6.74]) {
      model.add(solid([[-0.25, 0], [0.23, 0], [0.26, 0.80], [-0.24, 0.84]], 0.49, 0.08),
        "#ab9687", [x, top(x) - 0.14, side * 1.60]);
      model.stone([x, top(x) + 0.74, side * 1.60], [0.29, 0.13, 0.33], "#c6ac93", x, 1);
    }
  }
  model.add(surface(42, 5, (u, v) => [
    archRadius * Math.cos(Math.PI * u), archHeight * Math.sin(Math.PI * u), halfDeck * (2 * v - 1),
  ], (u, v) => new Color("#8b7980").lerp(wetTone, 0.48 * Math.abs(2 * u - 1) + 0.1 * Math.sin(v * 21)), true), "#8b7980");
  for (let i = 0; i < 17; i++) {
    const a = Math.PI * (i + 0.52) / 17;
    model.stone([archRadius * Math.cos(a), archHeight * Math.sin(a) - 0.024, 0],
      [0.15, 0.082, halfDeck * 0.97], "#a3918a", i, 0, [0, 0, a + Math.PI / 2]);
  }
  model.add(surface(40, 7, (u, v) => {
    const x = halfSpan * (2 * u - 1);
    return [x, top(x), halfDeck * (1 - 2 * v)];
  }), "#aa9083");
  for (let i = 0; i < 21; i++) {
    const x = -6.84 + i * 0.68;
    for (let j = -1; j <= 1; j++) {
      const px = x + j * 0.055;
      model.stone([px, top(px) + 0.036, j * 0.92 + (random() - 0.5) * 0.1],
        [0.38 + random() * 0.07, 0.10, 0.55 + random() * 0.10], palette(faceColors, random), i + j * 22,
        0, [0, 0, grade(px)]);
    }
  }
  for (const x of [-halfSpan, halfSpan]) {
    model.box([x, top(x) / 2, 0], [0.09, top(x), 3.2], "#948883");
  }
  return model.finish({ grounded: true });
}

export const StoneBridge: React.FC<PropOptions> = () => {
  const bridge = useModel(buildBridge);
  // The near approach enters at +Z. The arch opens across the width of the deck.
  return <group name="StoneBridge" rotation-y={-Math.PI / 2}><ModelMeshes model={bridge} /></group>;
};
