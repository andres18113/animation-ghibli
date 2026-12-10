import { Color } from "three";
import { rng } from "../../video/lib/motion";
import { ModelBuilder, palette, solid, surface, type Point } from "./model";

export const darkWood = "#674438";
const plaster = ["#eed4a2", "#e3c99d", "#f0dbb3"];

export function walls(model: ModelBuilder, width: number, depth: number, floor: number, eave: number, ridge: number,
  cladding: "plaster" | "planks", offset: Point = [0, 0, 0]) {
  const colors = cladding === "plaster" ? plaster : ["#a4724d", "#926342", "#ad7b56", "#b7865b", "#9e6d48"];
  const random = rng(81);
  for (let face = 0; face < 4; face++) {
    const front = face % 2 === 0;
    const length = front ? width : depth;
    const edge = (front ? depth : width) / 2;
    const angle = Math.PI * face / 2;
    const count = cladding === "plaster" ? 5 : Math.ceil(length / 0.35);
    const point = (u: number, v: number, bulge = 0): Point => {
      const s = (u - 0.5) * length + 0.08 * v * Math.sin(face + 0.7);
      const z = edge - v * 0.08 + bulge;
      const top = front ? eave : eave + (ridge - eave) * (1 - Math.abs(u * 2 - 1) ** 0.82);
      return [offset[0] + s * Math.cos(angle) + z * Math.sin(angle),
        offset[1] + floor + (top - floor) * v, offset[2] + z * Math.cos(angle) - s * Math.sin(angle)];
    };
    model.add(surface(16, 2, (u, v) => point(u, v)), colors[0]);
    for (let i = 0; i < count; i++) {
      const gap = cladding === "planks" ? 0.052 : 0;
      const color = new Color(palette(colors, random));
      model.add(surface(2, 3,
        (u, v) => point((i + gap + u * (1 - 2 * gap)) / count, v,
          0.018 + 0.027 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + (cladding === "planks" ? 0.032 : 0)),
        (u, v) => color.clone().multiplyScalar(0.89 + 0.15 * v + 0.045 * Math.sin(5 * v + i + u * 4))), color);
    }
  }
}

export function roof(model: ModelBuilder, width: number, depth: number, eave: number, rise: number,
  colors: readonly string[], seed: number, offset: Point = [0, 0, 0], rows = 9, tileWidth = 0.54) {
  const random = rng(seed);
  const columns = Math.ceil(width / tileWidth);
  const point = (u: number, v: number, side: number, lift = 0): Point => {
    const x = (u - 0.5) * width;
    const bow = Math.sin(Math.PI * u);
    return [offset[0] + x + 0.16 * v * v,
      offset[1] + eave + rise * (1 - v ** 0.81) - 0.19 * bow * (1 - v) +
        (0.09 * Math.sin(u * 8 + side) + 0.11 * (1 - bow)) * v ** 3 + lift,
      offset[2] + side * v * (depth / 2 + 0.12 * Math.sin(u * 9))];
  };
  for (const side of [-1, 1]) {
    model.add(surface(14, 10, (u, v) => point(u, v, side), undefined, side === 1),
      "#69433e", undefined, undefined, undefined, "twoSided");
    for (let row = 0; row < rows; row++) {
      const start = row / rows;
      const length = 1 / rows;
      const count = columns + row % 2;
      for (let i = 0; i < count; i++) {
        const color = new Color(palette(colors, random));
        const offsetU = 0.09 * Math.sin(i * 14 + row);
        model.add(surface(3, 2, (u, v) => point(
          (i + u * 0.94 + 0.03 + offsetU * 0.35) / count,
          start + v * length * 1.035, side,
          0.037 + 0.075 * Math.sin(u * Math.PI) + 0.052 * v * v,
        ), (u, v) => color.clone().multiplyScalar(0.91 + 0.16 * Math.sin(u * Math.PI) + 0.10 * v), side === 1), color);
      }
    }
    model.tube(Array.from({ length: 11 }, (_, i) => point(i / 10, 1.02, side, -0.023)), 0.098,
      "#573c35", 20, 5);
    for (const edge of [0, 1]) {
      model.tube(Array.from({ length: 7 }, (_, i) => point(edge, i / 6, side, -0.055)), 0.113,
        "#794e3e", 12, 5);
    }
  }
  for (let i = 0; i < columns; i++) {
    const start = point(i / columns, 0, 1, 0.09);
    const end = point((i + 1.03) / columns, 0, 1, 0.09);
    model.tube([start, end], 0.15, palette(colors, random), 1, 7);
  }
}

export function shutterWindow(model: ModelBuilder, x: number, y: number, z: number, w: number, h: number,
  shutter = "#537168") {
  const frame = "#75503c";
  model.box([x, y, z], [w + 0.22, h + 0.25, 0.18], "#55423f");
  model.box([x, y, z + 0.1], [w, h, 0.045], "#c8894e", undefined, "glass");
  model.box([x, y, z + 0.15], [0.073, h, 0.08], frame);
  model.box([x, y + h * 0.02, z + 0.15], [w, 0.073, 0.08], frame);
  model.box([x, y - h * 0.55, z + 0.13], [w + 0.34, 0.12, 0.37], "#ae7b52");
  model.timber([x - w * 0.60, y + h * 0.53, z], [x + w * 0.60, y + h * 0.59, z], 0.14, 0.25, frame);
  for (const side of [-1, 1]) {
    const sx = x + side * w * 0.78;
    model.box([sx, y - 0.02 * side, z + 0.12], [w * 0.38, h * 1.02, 0.095],
      shutter, [0, side * -0.28, side * 0.025]);
    for (let i = 0; i < 5; i++) {
      model.box([sx, y + (i - 2) * h / 6, z + 0.166], [w * 0.35, 0.042, 0.09],
        "#799084", [0.22, side * -0.28, side * 0.025]);
    }
  }
}

export function steps(model: ModelBuilder, at: Point, width: number, count: number, rise: number, tread: number) {
  for (let i = 0; i < count; i++) {
    const top = (i + 1) * rise;
    model.add(solid([[-width / 2, -top / 2], [width / 2, -top / 2],
      [width / 2 - 0.03, top / 2 - 0.05], [-width / 2 + 0.07, top / 2 - 0.035]], tread, 0.038),
    i % 2 ? "#b29b87" : "#9d8b7f", [at[0] + i * 0.024, at[1] + top / 2, at[2] - i * tread * 0.88]);
  }
}
