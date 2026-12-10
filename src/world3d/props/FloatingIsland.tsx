import React from "react";
import { Color } from "three";
import { rng } from "../../video/lib/motion";
import { cycle, Puffs } from "./atmosphere";
import { FlowSheet, type WaterPath } from "./FlowSheet";
import { ModelBuilder, ModelMeshes, palette, solid, surface, tau, useModel, wedge, type Point, type PropOptions } from "./model";

const layers = [
  [4.4, 0.35, -5.4, 0.38, "#766b79"], [4.7, 2.1, -5.1, 0.44, "#786b78"],
  [8.2, 4.4, -4.0, 0.69, "#867583"], [8.9, 4.9, -3.7, 0.56, "#957d82"],
  [9.4, 6.6, -4.0, 0.84, "#897581"], [13.8, 9.0, -2.9, 0.95, "#a18988"],
  [14.5, 9.4, -2.6, 0.75, "#7e6e7b"], [14.9, 11.2, -2.5, 1.2, "#907984"],
  [18.3, 13.2, -1.4, 1.34, "#a38887"], [19.9, 13.55, -1.0, 0.83, "#b59b8f"],
  [19.1, 14.14, -1.1, 0.59, "#887681"], [20.4, 16.9, -0.6, 1.28, "#967d85"],
  [23.9, 18.5, -0.4, 0.91, "#b0948d"], [24.8, 18.76, 0.0, 0.56, "#bca291"],
  [24.2, 19.45, 0.0, 0.87, "#8d7982"], [25.9, 21.7, 0.0, 1.19, "#a58b89"],
  [27.2, 23.1, 0.2, 1.05, "#ae9388"], [27.7, 23.37, 0.2, 0.65, "#c1a48d"],
  [27.0, 24.18, 0.1, 0.56, "#8f8476"], [28.4, 25.3, 0.0, 0.65, "#89916a"],
  [28.3, 26.1, 0.0, 0.74, "#7a925c"],
] as const;

function ring(angle: number, index: number): Point {
  const [size, height, shift, wiggle] = layers[index];
  const roughness = 1 + 0.065 * Math.sin(3 * angle + 0.8) + 0.050 * Math.cos(7 * angle - 0.7) +
    0.028 * Math.sin(13 * angle + 0.11 * index) + 0.024 * Math.cos(angle * 21 - index * 0.47);
  return [
    shift + size * roughness * Math.sin(angle),
    height + wiggle * (0.52 * Math.sin(3 * angle - 0.12 * index) + 0.35 * Math.sin(8 * angle + 0.7) +
      0.14 * Math.cos(angle * 15 - index * 0.27)),
    size * 0.67 * roughness * Math.cos(angle) + (26 - height) * 0.11,
  ];
}

function plateauHeight(x: number, z: number, edgeY = 26.1) {
  return edgeY + (2.84 + 0.92 * Math.sin(x * 0.14 - z * 0.16) +
    0.47 * Math.cos(x * 0.28 + z * 0.22)) * Math.max(0, 1 - (Math.hypot(x / 28, z / 18) ** 1.5));
}

function turfPoint(u: number, v: number): Point {
  const [edgeX, edgeY, edgeZ] = ring(u * tau, layers.length - 1);
  const x = edgeX * v;
  const z = edgeZ * v;
  const height = plateauHeight(x, z, 26.1 + (edgeY - 26.1) * v);
  return [x, v < 1 ? height : edgeY, z];
}

function tree(model: ModelBuilder, x: number, z: number, height: number, size: number, seed: number) {
  const random = rng(seed);
  const y = plateauHeight(x, z) - 0.27;
  const lean = (random() - 0.5) * height * 0.44;
  const bark = "#775844";
  model.tube([[x, y, z], [x - lean * 0.26, y + height * 0.38, z + 0.14],
    [x + lean * 0.6, y + height * 0.74, z - 0.23], [x + lean, y + height, z - 0.1]],
  0.22 * size, bark, 10, 6);
  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4 + random() * 0.9;
    model.tube([[x - lean * 0.21, y + height * 0.49, z],
      [x + 0.83 * size * Math.sin(a), y + height * 0.76, z + 0.68 * size * Math.cos(a)],
      [x + 1.48 * size * Math.sin(a), y + height * 0.86, z + 1.19 * size * Math.cos(a)]],
    0.089 * size, bark, 6, 5);
  }
  const tints = ["#678943", "#7b9d4e", "#567a49", "#8ba151", "#95a956", "#719350", "#547648"];
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.4 + seed * 0.8;
    const nearTop = i < 4;
    const rad = nearTop ? 0.58 + random() * 0.38 : 1.16 + random() * 0.92;
    const dx = size * rad * Math.sin(angle);
    const dz = size * rad * Math.cos(angle) * 0.79;
    const h = y + height * (nearTop ? 0.96 : 0.78) + random() * 0.78 * size;
    const mass = size * (0.94 + random() * 0.52);
    model.stone([x + lean * 0.73 + dx, h, z + dz], [mass * 1.16, mass * 0.70, mass * 0.98],
      palette(tints, random), seed * 7 + i, 1, [0.08, angle, (random() - 0.5) * 0.39]);
  }
}

function ruin(model: ModelBuilder, x: number, z: number, scale: number, angle: number, seed: number, broken = false) {
  const random = rng(seed);
  const y = plateauHeight(x, z) - 0.26;
  const local = (s: number, h: number, d: number): Point => [x + s * Math.cos(angle) + d * Math.sin(angle),
    y + h, z - s * Math.sin(angle) + d * Math.cos(angle)];
  const face: Point = [0, angle, 0];
  const tint = ["#c6ad8c", "#d2b795", "#bcab96", "#bcb298", "#b6a088", "#ceb595"];
  const r = 1.66 * scale;
  const spring = 2.82 * scale;
  const blocks = 5;
  for (const side of [-1, 1]) {
    const base = side * (r + 0.48 * scale);
    model.box(local(base, 0.15 * scale, 0), [1.31 * scale, 0.38 * scale, 1.30 * scale], "#a19077", face);
    for (let i = 0; i < blocks; i++) {
      const height = spring / blocks;
      model.add(solid([[-0.46, -0.25], [0.47, -0.28], [0.51, 0.23], [-0.49, 0.26]], 0.94, 0.06),
        palette(tint, random), local(base - side * 0.045 * i * scale, (i + 0.5) * height, 0),
        [scale, scale, scale], [0, angle + 0.04 * (random() - 0.5), (random() - 0.5) * 0.13]);
    }
  }
  const count = 13;
  for (let i = 0; i < count; i++) {
    if (broken && i >= 3 && i <= 8) continue;
    const a = Math.PI * i / count;
    const end = a + Math.PI / count;
    const size = r + scale * (0.65 + 0.27 * random() + (i === 6 ? 0.13 : 0));
    model.add(solid(wedge(r, size, a + 0.017, end - 0.014), 0.82 * scale, 0.058 * scale),
      palette(tint, random), local(0, spring, 0), undefined, face);
  }
  for (let i = 0; i < 7; i++) {
    const sx = (random() - 0.5) * scale * 5.4;
    model.stone(local(sx, 0.19 + random() * 0.13, 0.78 + random() * 0.5),
      [0.41 * scale, 0.30 * scale, 0.35 * scale], palette(tint, random), seed + i, 1);
  }
}

function buildIsland() {
  const model = new ModelBuilder();
  const random = rng(9571);
  const bands = layers.map((item) => new Color(item[4]));
  const rock = surface(74, layers.length - 1, (u, v) => ring(u * tau, Math.round(v * (layers.length - 1))),
    (u, v) => {
      const angle = u * tau;
      const tone = bands[Math.round(v * (layers.length - 1))].clone();
      return tone.multiplyScalar(0.92 + 0.13 * Math.sin(angle * 9 + v * 5) +
        0.08 * Math.cos(angle * 29 - v * 9) + 0.06 * Math.cos(angle * 3));
    });
  const facets = rock.toNonIndexed();
  facets.computeVertexNormals();
  model.add(facets, "#a28a83");
  rock.dispose();

  model.add(surface(74, 10, turfPoint, (u, v) => new Color("#8d9f5c")
    .lerp(new Color("#597b4d"), 0.37 + 0.27 * Math.sin(u * tau * 8 + 4 * v) + 0.22 * Math.cos(u * tau * 4 - 5 * v))
    .multiplyScalar(0.96 + 0.11 * Math.cos(u * tau * 15 + v * 13)), true), "#809d58");
  const crags = ["#967f87", "#a88e87", "#937b83", "#ad9188", "#bca08e", "#897584"];
  for (let i = 0; i < 31; i++) {
    const a = i * 2.3999;
    const index = i < 11 ? 2 + i % 7 : 10 + i % 10;
    const [x, y, z] = ring(a, index);
    const reach = 1.3 + random() * 2.5;
    model.stone([x - 0.42 * Math.sin(a), y - 0.91, z - 0.42 * Math.cos(a)],
      [reach, Math.min(y, 1.45 + random() * 4.8), reach * (0.48 + random() * 0.29)],
      palette(crags, random), i * 7, 1, [0.28 * Math.sin(a), a * 0.6, (random() - 0.5) * 0.67]);
  }
  for (let i = 0; i < 10; i++) {
    const angle = 0.89 + i * 0.21;
    const [x, y, z] = ring(angle, 18 + i % 2);
    const reach = 3.0 + random() * 7.1;
    const sway = (random() - 0.5) * 2.4;
    const diameter = 0.12 + random() * 0.14;
    const path: Point[] = [[x - 0.67 * Math.sin(angle), y + 1.1, z - 0.68 * Math.cos(angle)],
      [x, y - 0.9, z], [x + sway * 0.71, y - reach * 0.55, z + 0.31],
      [x + sway, y - reach, z + 0.19]];
    model.tube(path, diameter, i % 3 ? "#756345" : "#877251", 13, 5);
    model.tube([path[1], [x - sway * 0.41, y - reach * 0.43, z + 0.34],
      [x - sway * 0.75, y - reach * 0.68, z + 0.16]], diameter * 0.45, "#867252", 8, 4);
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 0.41 - 0.83;
    const [x, y, z] = turfPoint(a / tau, 0.93 + 0.031 * Math.sin(i * 7));
    model.stone([x, y + 0.17, z], [0.83 + random() * 0.88, 0.36 + random() * 0.44, 0.75 + random() * 0.83],
      palette(["#849551", "#6f8a50", "#71864c", "#8d9b57"], random), i, 1);
  }

  ruin(model, -10.9, 6.9, 1.41, -0.08, 61);
  ruin(model, -4.75, 5.74, 1.02, 0.18, 23, true);
  ruin(model, -13.77, 1.38, 0.95, -0.74, 24, true);
  const grove: [number, number, number, number][] = [
    [-20.7, -2.0, 6.6, 1.49], [-16.8, -6.6, 7.7, 1.38], [-22.4, -6.0, 5.2, 1.19],
    [-17.1, 5.3, 5.3, 1.32], [-8.2, -7.8, 5.5, 1.43], [4.0, -8.7, 7.1, 1.62],
    [9.4, -5.1, 8.3, 1.61], [15.8, -3.76, 6.1, 1.45], [12.0, 0.0, 5.9, 1.42],
    [7.6, -1.2, 6.3, 1.25], [18.9, -1.4, 5.5, 1.33], [17.0, -7.4, 5.2, 1.12],
  ];
  grove.forEach(([x, z, height, size], i) => tree(model, x, z, height, size, 71 + i * 52));
  for (let i = 0; i < 28; i++) {
    const x = -21 + random() * 43;
    const z = -8 + random() * 20;
    const y = plateauHeight(x, z) + 0.17;
    const size = 0.28 + random() * 0.47;
    model.stone([x, y, z], [size, 0.32 + random() * 0.34, size * 1.26],
      palette(["#789752", "#8aa25a", "#69874d", "#94a859"], random), i * 19, 1);
  }
  return model.finish();
}

const fallsAngle = 0.54;
const fallLip = ring(fallsAngle, layers.length - 1);

function fallPath(offset: number, depth: number, width: number, drop: number): WaterPath {
  return (u, v, time) => {
    const slide = 0.15;
    const tip = Math.min(1, v / slide);
    const fall = Math.max(0, (v - slide) / (1 - slide));
    const drift = Math.sin(fall * 19 - time * 1.65 + offset * 2) * 0.18 * fall;
    const side = (u - 0.5) * width * (1 + 0.17 * Math.sin(fall * 12) - fall * 0.23);
    return [
      fallLip[0] + offset + side + 1.65 * fall ** 0.67 + drift - (1 - tip) * 1.31,
      fallLip[1] + 0.28 + (1 - tip) * 0.40 - fall * drop + 0.14 * Math.sin(time * 3 + fall * 27 + u * 4),
      fallLip[2] + depth - (1 - tip) * 3.09 + Math.sqrt(fall) * (3.8 + 0.28 * Math.cos(u * 6 + fall * 7)) +
        0.18 * Math.sin(Math.PI * u),
    ];
  };
}

const wideSheet = fallPath(-0.14, 0.02, 3.75, 23.9);
const mainSheet = fallPath(0.25, 0.30, 2.80, 24.8);
const silverThread = fallPath(-1.37, 0.36, 0.52, 20.7);

export const FloatingIsland: React.FC<PropOptions> = ({ time = 0 }) => {
  const island = useModel(buildIsland);
  return <group name="FloatingIsland" position-y={0.52 * Math.sin(time * 0.54)}
    rotation-z={0.009 * Math.sin(time * 0.37)}>
    <ModelMeshes model={island} />
    <FlowSheet path={wideSheet} time={time} opacity={0.88} speed={3.8} colors={["#5f9f9b", "#e8ebcd"]} />
    <FlowSheet path={mainSheet} time={time} opacity={0.75} speed={4.9} colors={["#aed5ca", "#f3f6de"]} />
    <FlowSheet path={silverThread} time={time} opacity={0.79} speed={4.2} rows={26} columns={5} />
    <Puffs color="#e6efe0" puffs={Array.from({ length: 13 }, (_, i) => {
      const age = cycle(time / 4.1 + i / 13);
      const spread = age * (i % 2 ? 1 : -1);
      const size = 2.2 + 6.1 * age;
      return {
        at: [fallLip[0] + 1.46 + spread * 5.4 + 0.84 * Math.sin(i * 1.87),
          2.62 + 5.8 * age + 0.9 * Math.sin(i * 2.4), fallLip[2] + 3.54 + age * 1.42],
        size: [size, size * 0.53],
        opacity: 0.51 * Math.sin(age * Math.PI) * (1 - 0.51 * age),
        roll: 0.31 * Math.sin(i * 1.2),
      };
    })} />
  </group>;
};
