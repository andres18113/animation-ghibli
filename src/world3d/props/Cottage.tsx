import React from "react";
import { rng } from "../../video/lib/motion";
import { cycle, Puffs } from "./atmosphere";
import { darkWood, roof, shutterWindow, steps, walls } from "./house";
import { ivy, masonry, ModelBuilder, ModelMeshes, palette, solid, tau, useModel, wedge, type Point, type PropOptions } from "./model";

const tiles = ["#ac5a45", "#be6749", "#c97653", "#a05246", "#ca795d", "#b7624b"];
const flowers = ["#ec966c", "#f1c16c", "#e7b8b0", "#f0d7a2", "#d57576"];
const foliage = ["#496e45", "#678950", "#8e9e55", "#527a49"];
const chimneyMouth: Point = [-2.32, 8.56, -0.68];

/** Local-space point just outside the front door, at handle height. */
export const COTTAGE_DOOR: Point = [0.35, 1.58, 2.87];

function flowerClump(model: ModelBuilder, at: Point, seed: number, count: number, spread: number) {
  const random = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = at[0] + (random() - 0.5) * spread;
    const z = at[2] + (random() - 0.5) * spread * 0.5;
    const size = 0.09 + random() * 0.07;
    const y = at[1] + 0.07 + random() * 0.3;
    const tip: Point = [x + (random() - 0.5) * 0.18, y, z + 0.065];
    model.timber([x, at[1], z], tip, 0.018, 0.016, "#5b743d", 0);
    model.stone([x, (at[1] + y) / 2, z], [size, 0.07, 0.08], palette(foliage, random), i);
    model.stone(tip, [size, size * 0.64, size], palette(flowers, random), i + 43);
  }
}

function chimney(model: ModelBuilder) {
  const random = rng(47);
  const center = (u: number): Point => [-2.02 - 0.30 * u + 0.07 * Math.sin(u * 6), 6.1 + u * 2.46, -0.55 - 0.13 * u];
  for (let i = 0; i < 10; i++) {
    const [x, y, z] = center(i / 10);
    const colors = ["#9d6961", "#bd8b75", "#9b7b6c", "#a96e66", "#c0987f"];
    model.box([x, y, z], [0.66, 0.27, 0.59], palette(colors, random), [0.02, i * 0.015, 0.10]);
    for (const side of [-1, 1]) {
      model.box([x + side * 0.16, y + 0.012, z + 0.299], [0.30, 0.219, 0.059], palette(colors, random),
        [0, 0, 0.10 + 0.02 * side]);
    }
  }
  for (const [y, w, d] of [[8.34, 0.83, 0.76], [8.47, 0.93, 0.83]]) {
    model.box([chimneyMouth[0], y, chimneyMouth[2]], [w, 0.14, d], "#b8816c", [0.03, -0.03, 0.08]);
  }
  model.box(chimneyMouth, [0.61, 0.016, 0.51], "#533b38", [0.03, -0.03, 0.08]);
}

function buildCottage() {
  const model = new ModelBuilder();
  masonry(model, 7.85, 5.35, 1.17, 3, 37);
  walls(model, 7.73, 5.12, 1.13, 4.57, 7.51, "plaster");
  roof(model, 9, 6.85, 4.38, 3.32, tiles, 51);
  for (const side of [-1, 1]) {
    const z = side * 2.55;
    model.timber([-3.87, 1.22, z], [3.91, 1.29, z], 0.22, 0.22, darkWood);
    model.timber([-3.91, 4.41, z], [3.82, 4.48, z], 0.23, 0.22, darkWood);
    for (const x of [-3.74, -1.33, 1.43, 3.74]) {
      model.timber([x, 1.22, z], [x - 0.13 * Math.sign(x), 4.53, z * 0.98], 0.19, 0.23, darkWood);
    }
    for (const x of [-3.67, 3.67]) {
      model.timber([x, 1.37, z], [x - 0.68 * Math.sign(x), 2.04, z], 0.13, 0.15, "#8b6247");
      model.timber([x, 4.35, z], [x - 0.68 * Math.sign(x), 3.76, z], 0.14, 0.15, "#8b6247");
    }
    model.timber([side * 3.85, 1.2, -2.62], [side * 3.78, 1.31, 2.62], 0.21, 0.2, darkWood);
    model.timber([side * 3.78, 4.45, -2.65], [side * 3.81, 4.49, 2.6], 0.2, 0.2, darkWood);
    model.timber([side * 3.84, 1.2, 0.16], [side * 3.80, 7.17, -0.08], 0.17, 0.18, darkWood);
    for (const zEnd of [-2.38, 2.38]) {
      model.timber([side * 3.85, 1.29, zEnd], [side * 3.83, 2.34, zEnd * 0.61], 0.15, 0.17, darkWood);
      model.timber([side * 3.83, 4.48, zEnd], [side * 3.82, 5.82, zEnd * 0.33], 0.16, 0.17, darkWood);
    }
  }
  shutterWindow(model, -2.5, 2.91, 2.61, 1.16, 1.36);
  shutterWindow(model, 2.58, 2.81, 2.62, 1.04, 1.31, "#5c796d");
  shutterWindow(model, -0.96, 3.29, 2.57, 0.39, 0.56, "#7e8064");
  for (const side of [-1, 1]) {
    const x = -side * 2.52;
    model.box([x, 2.14, 2.86], [1.44, 0.27, 0.34], "#8c5b48");
    model.box([x, 2.27, 2.87], [1.49, 0.075, 0.39], "#a46e52");
    flowerClump(model, [x, 2.31, 2.95], 92 + side, 14, 1.4);
  }
  const doorX = COTTAGE_DOOR[0];
  const doorMiddle = 1.48;
  const radius = 0.81;
  const stretch = 1.24;
  const threshold = 0.39;
  const oval = (r: number): [number, number][] => Array.from({ length: 24 }, (_, i) => {
    const a = i * tau / 24;
    return [r * Math.cos(a), Math.max(threshold - doorMiddle, stretch * r * Math.sin(a))];
  });
  model.add(solid(oval(radius + 0.11), 0.20, 0.032), "#674939", [doorX, doorMiddle, 2.64]);
  model.add(solid(oval(radius), 0.11, 0.016), "#4d7770", [doorX, doorMiddle, 2.78]);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.202;
    const outerEdge = Math.abs(x) + 0.092;
    const arcHeight = stretch * Math.sqrt(radius ** 2 - outerEdge ** 2);
    const low = Math.max(threshold, doorMiddle - arcHeight + 0.012);
    const high = doorMiddle + arcHeight - 0.014;
    model.box([doorX + x, (low + high) / 2, 2.846], [0.187, high - low, 0.034],
      i % 2 ? "#537e72" : "#618478", [0, 0, 0.004 * i]);
  }
  const stoneTrim = ["#b99a79", "#c5aa89", "#ae9178"];
  for (let i = 0; i < 16; i++) {
    const a = -0.71 + i * 0.291;
    const arch = wedge(radius + 0.038, radius + 0.189 + 0.034 * Math.sin(i), a + 0.012, a + 0.275);
    model.add(solid(arch, 0.17, 0.031), stoneTrim[i % 3], [doorX, doorMiddle, 2.76], [1, stretch, 1]);
  }
  for (const side of [-1, 1]) {
    model.stone([doorX + 0.55 * side, 0.54, 2.77], [0.18, 0.21, 0.14], stoneTrim[1],
      13 + side, 0, [0, 0, -0.55 * side]);
  }
  model.round([doorX + 0.42, 1.54, 2.891], [0.056, 0.06, 0.056], "#c59048", 9, [Math.PI / 2, 0, 0], "brass");
  steps(model, [doorX, 0, 3.26], 1.58, 2, 0.18, 0.33);

  const dormer: Point = [1.16, 5.46, 1.24];
  walls(model, 1.74, 1.63, 0, 1.06, 1.78, "plaster", dormer);
  roof(model, 2.18, 2.25, 1.04, 0.81, tiles, 42, dormer, 5);
  shutterWindow(model, 1.16, 6.06, 2.08, 0.65, 0.75);
  chimney(model);

  ivy(model, [-3.62, 0.43, 2.76], 3.88, 1.06, 64);
  ivy(model, [3.55, 0.08, 2.77], 2.58, 1.00, 29);
  const random = rng(613);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = side * (1.46 + 0.45 * i);
      const z = 5.26 - 0.035 * i * i;
      const height = 0.71 + random() * 0.20;
      const color = palette(["#bc996e", "#c6a77d", "#b98e64", "#ceb18a"], random);
      model.add(solid([[-0.086, 0], [0.094, 0], [0.10, height * 0.81], [0.02, height], [-0.081, height * 0.86]],
        0.07, 0.018), color, [x, 0.02, z], [1, 1, 1], [(random() - 0.5) * 0.15, side * 0.15, (random() - 0.5) * 0.1]);
      if (i > 0) {
        for (const y of [0.28, 0.58]) {
          model.timber([x - 0.45 * side, y, 5.2 - 0.035 * (i - 1) ** 2], [x, y + 0.03, z - 0.06],
            0.07, 0.08, "#a4805b", 0.013);
        }
      }
    }
    const plotX = side * 2.65;
    for (let i = 0; i < 3; i++) {
      model.stone([plotX, 0.08, 3.47 + i * 0.39], [0.89, 0.12, 0.25], "#715248", i + 20, 1);
    }
    flowerClump(model, [plotX, 0.17, 3.76], 81 + side, 24, 1.61);
  }
  for (let i = 0; i < 6; i++) {
    const x = 0.35 + 0.35 * Math.sin(i * 0.72);
    model.stone([x, 0.055, 3.7 + i * 0.53], [0.46 + random() * 0.17, 0.065, 0.24],
      palette(stoneTrim, random), i + 28, 1);
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5 - row; i++) {
      const at: Point = [-3.71 + (i + 0.5 * row) * 0.26, 0.15 + row * 0.21, 2.92 + row * 0.034];
      const length = 0.52 + random() * 0.21;
      model.round(at, [0.127, length, 0.138], "#69493c", 7, [Math.PI / 2, 0, 0]);
      model.round([at[0], at[1], at[2] + length / 2 + 0.012], [0.104, 0.025, 0.107], "#c39664",
        7, [Math.PI / 2, 0, 0]);
    }
  }
  return model.finish({ grounded: true });
}

export const Cottage: React.FC<PropOptions> = ({ time = 0, windowGlow = 0 }) => {
  const model = useModel(buildCottage);
  return <group name="Cottage">
    <ModelMeshes model={model} windowGlow={windowGlow} />
    <Puffs color="#e7d8c6" puffs={Array.from({ length: 8 }, (_, i) => {
      const age = cycle(time / 5.8 + i / 8);
      const size = 0.42 + 2.12 * age;
      return {
        at: [chimneyMouth[0] + 2.02 * age ** 1.6 + 0.22 * Math.sin(age * 9) * age,
          chimneyMouth[1] + 2.95 * age, chimneyMouth[2] - 0.65 * age],
        size: [size, size * 0.74],
        opacity: 0.53 * Math.sin(Math.PI * age) * (1 - 0.67 * age),
        roll: i * 0.8 - age,
      };
    })} />
  </group>;
};
