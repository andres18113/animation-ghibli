import React from "react";
import { Color, Vector3 } from "three";
import { islandResidents, ResidentKittens } from "../characters/ResidentKittens";
import { ISLAND } from "../landmarks";
import { cameraAt } from "../shots";
import { rng } from "../../video/lib/motion";
import { cycle, Puffs } from "./atmosphere";
import { FlowSheet, type WaterPath } from "./FlowSheet";
import { IslandCamphor } from "./GreatTree";
import { ModelBuilder, ModelMeshes, palette, solid, surface, tau, useModel, wedge, type Point, type PropOptions } from "./model";

const meadowRim = 26.1;
export const islandYaw = (time: number) => -.35 + Math.sin(time * .10) * .024;
const islandLift = (time: number) => .52 * Math.sin(time * .54);
const islandRoll = (time: number) => .009 * Math.sin(time * .37);
const up = new Vector3(0, 1, 0), forward = new Vector3(0, 0, 1);
const layers = [
  [0.22, -30.0, -9.6, 0.12, "#6e6375"], [3.8, -26.0, -8.7, 0.62, "#75687c"],
  [5.7, -20.2, -6.4, 0.98, "#897582"], [7.5, -18.8, -6.1, 0.77, "#a18588"],
  [7.0, -17.8, -5.6, 0.71, "#6f6579"], [10.3, -10.5, -5.0, 1.72, "#947c85"],
  [12.3, -9.4, -4.5, 1.33, "#aa8d89"], [11.8, -8.6, -4.5, 1.15, "#786a7b"],
  [14.7, -1.9, -4.2, 1.84, "#907982"], [17.6, 0.0, -2.9, 1.62, "#aa8c89"],
  [17.0, 0.8, -2.6, 1.51, "#7d7185"], [19.2, 7.4, -1.0, 1.72, "#987f89"],
  [22.6, 9.1, -1.2, 1.37, "#b0948d"], [22.0, 10.14, -1.15, 1.34, "#827483"],
  [24.6, 15.9, -0.7, 1.28, "#9c8289"], [26.3, 17.4, 0.0, 0.98, "#ba9c8c"],
  [25.7, 18.1, 0.0, 1.08, "#8e7783"], [27.4, 22.7, 0.15, 1.06, "#a98e87"],
  [27.0, 24.18, 0.1, 0.62, "#8f8476"], [28.4, 25.3, 0.0, 0.65, "#89916a"],
  [28.3, meadowRim, 0.0, 0.74, "#7a925c"],
] as const;

function ring(angle: number, index: number): Point {
  const [size, height, shift, wiggle] = layers[index];
  const cleft = Math.max(0, Math.sin(4 * angle + 0.13 * index - 0.6)) ** 9;
  const roughness = 1 + 0.07 * Math.sin(3 * angle + 0.8) + 0.050 * Math.cos(7 * angle - 0.7) +
    0.036 * Math.sin(13 * angle + 0.11 * index) + 0.024 * Math.cos(angle * 21 - index * 0.47) - 0.068 * cleft;
  return [
    shift + size * roughness * Math.sin(angle),
    height + wiggle * (0.74 * Math.sin(3 * angle - 0.12 * index) + 0.35 * Math.sin(8 * angle + 0.7) +
      0.18 * Math.cos(angle * 15 - index * 0.27)),
    size * 0.67 * roughness * Math.cos(angle) + (meadowRim - height) * 0.072,
  ];
}

function plateauHeight(x: number, z: number, edgeY = meadowRim) {
  return edgeY + (2.84 + 0.92 * Math.sin(x * 0.14 - z * 0.16) +
    0.47 * Math.cos(x * 0.28 + z * 0.22)) * Math.max(0, 1 - (Math.hypot(x / 28, z / 18) ** 1.5));
}

export const islandSurface = (x: number, z: number) => plateauHeight(x, z);

function turfPoint(u: number, v: number): Point {
  const [edgeX, edgeY, edgeZ] = ring(u * tau, layers.length - 1);
  const x = edgeX * v;
  const z = edgeZ * v;
  const height = plateauHeight(x, z, meadowRim + (edgeY - meadowRim) * v);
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
      [reach, 1.7 + random() * 5.1, reach * (0.48 + random() * 0.29)],
      palette(crags, random), i * 7, 1, [0.28 * Math.sin(a), a * 0.6, (random() - 0.5) * 0.67]);
  }
  for (let i = 0; i < 12; i++) {
    const angle = 0.22 + i * 2.39996;
    const [x, y, z] = ring(angle, 4 + i % 12);
    const length = 4.1 + random() * 7.9;
    const width = 0.89 + random() * 1.2;
    const stone = new Color(palette(crags, random));
    model.add(surface(8, 6, (u, v) => {
      const theta = tau * u;
      const taper = width * ((1 - v) ** 0.81 + 0.02) * (1 + 0.2 * Math.cos(theta * 3 + v + i));
      return [x - Math.sin(angle) * (0.72 + 1.96 * v) + Math.sin(theta) * taper,
        y + 1.1 - length * v, z - Math.cos(angle) * 0.7 + Math.cos(theta) * taper * 0.72 + 0.62 * v * v];
    }, (u, v) => stone.clone().multiplyScalar(0.80 + 0.32 * (1 - v) + 0.16 * Math.cos(u * tau * 3)), true), stone);
  }
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.39996;
    const [x, y, z] = ring(angle, 18 + i % 2);
    const reach = 5.0 + random() * 9.1;
    const sway = (random() - 0.5) * 2.4;
    const diameter = 0.12 + random() * 0.14;
    const path: Point[] = [[x - 0.67 * Math.sin(angle), y + 1.1, z - 0.68 * Math.cos(angle)],
      [x, y - 0.9, z], [x + sway * 0.71, y - reach * 0.55, z + 0.31],
      [x + sway, y - reach, z + 0.19]];
    model.tube(path, diameter, i % 3 ? "#756345" : "#877251", 13, 5);
    model.tube([path[1], [x - sway * 0.41, y - reach * 0.43, z + 0.34],
      [x - sway * 0.75, y - reach * 0.68, z + 0.16]], diameter * 0.45, "#867252", 8, 4);
    for (let leaf = 1; leaf <= 6; leaf++) {
      if (i % 3 === 0) break;
      const v = leaf / 8;
      const side = leaf % 2 ? 1 : -1;
      const at: Point = [x + v * sway + side * 0.22, y - 1.04 - v * reach, z + 0.31];
      model.stone(at, [0.32, 0.44, 0.15], leaf % 2 ? "#708548" : "#4d734e", i * 11 + leaf,
        0, [0.10, angle, -side * 0.7]);
    }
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
    [-20.7, -2.0, 6.6, 1.49], [-17.7, -6.6, 6.7, 1.30], [-17.1, 5.3, 5.3, 1.32],
    [-7.7, -9.8, 5.5, 1.40], [18.9, -1.4, 5.5, 1.33], [19.6, -7.4, 5.2, 1.12],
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

function buildCompanionRock() {
  const model = new ModelBuilder();
  const contours = [
    [0.19, -6.6, -0.9, "#74687b"], [2.45, -3.9, -0.5, "#85717d"],
    [3.29, -1.9, -0.25, "#9a8087"], [3.20, -1.3, -0.15, "#796b7b"],
    [4.12, 0.4, 0, "#af908a"], [3.78, 1.4, 0.05, "#879466"], [0.05, 1.68, 0.15, "#7a945d"],
  ] as const;
  const colors = contours.map((item) => new Color(item[3]));
  const shard = surface(21, contours.length - 1, (u, v) => {
    const [size, y, shift] = contours[Math.round(v * (contours.length - 1))];
    const angle = tau * u;
    const r = size * (1 + 0.18 * Math.sin(3 * angle + v) + 0.10 * Math.cos(7 * angle - v));
    return [shift + r * Math.sin(angle), y + 0.23 * Math.sin(4 * angle + v), 0.73 * r * Math.cos(angle)];
  }, (u, v) => colors[Math.round(v * (contours.length - 1))].clone()
    .multiplyScalar(0.91 + 0.17 * Math.sin(u * tau * 8)), false);
  const facets = shard.toNonIndexed();
  facets.computeVertexNormals();
  model.add(facets, "#9a8187");
  shard.dispose();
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
    const fray = Math.max(0, (fall - 0.72) / 0.28);
    const side = (u - 0.5) * width * (1 + 0.17 * Math.sin(fall * 12) - fall * 0.23 - fray * 0.22);
    return [
      fallLip[0] + offset + side + 1.65 * fall ** 0.67 + drift - (1 - tip) * 1.31,
      fallLip[1] + 0.28 + (1 - tip) * 0.40 - fall * drop + (0.14 + fray * 0.92) * Math.sin(time * 3 + fall * 27 + u * 18),
      fallLip[2] + depth - (1 - tip) * 3.09 + Math.sqrt(fall) * (3.8 + 0.28 * Math.cos(u * 6 + fall * 7)) +
        0.18 * Math.sin(Math.PI * u),
    ];
  };
}

const wideSheet = fallPath(-0.14, 0.02, 3.75, 46.7);
const mainSheet = fallPath(0.25, 0.30, 2.80, 48.4);
const silverThread = fallPath(-1.37, 0.36, 0.52, 42.8);

export const FloatingIsland: React.FC<PropOptions & { residents?: boolean }> = ({ time = 0, residents = false }) => {
  const island = useModel(buildIsland);
  const companion = useModel(buildCompanionRock);
  const eye = new Vector3(...cameraAt(time).position).sub(new Vector3(...ISLAND))
    .applyAxisAngle(up, -islandYaw(time)).sub(new Vector3(0, islandLift(time), 0))
    .applyAxisAngle(forward, -islandRoll(time)).toArray();
  return <group name="FloatingIsland" position-y={islandLift(time)} rotation-z={islandRoll(time)}>
    {residents && <group userData={{ castLighting: true }}>
      <ResidentKittens marks={islandResidents} time={time} eye={eye} surface={islandSurface} />
    </group>}
    <ModelMeshes model={island} />
    <group position={[8.6, plateauHeight(8.6, -3.1) - 0.13, -3.1]} scale={0.39} rotation-y={0.30}>
      <IslandCamphor time={time} />
    </group>
    <group position={[15.2 + 0.6 * Math.sin(time * 0.39), -25.5 + 0.66 * Math.sin(time * 0.64), 6.2]}
      rotation={[0.07, -0.18 + time * 0.017, -0.18]}>
      <ModelMeshes model={companion} />
    </group>
    <FlowSheet path={wideSheet} time={time} opacity={0.88} speed={3.8} rows={55} colors={["#5f9f9b", "#e8ebcd"]} />
    <FlowSheet path={mainSheet} time={time} opacity={0.75} speed={4.9} rows={55} colors={["#aed5ca", "#f3f6de"]} />
    <FlowSheet path={silverThread} time={time} opacity={0.79} speed={4.2} rows={26} columns={5} />
    <Puffs color="#e6efe0" puffs={Array.from({ length: 13 }, (_, i) => {
      const age = cycle(time / 4.1 + i / 13);
      const spread = age * (i % 2 ? 1 : -1);
      const size = 2.55 + 8.3 * age;
      return {
        at: [fallLip[0] + 1.46 + spread * 5.4 + 0.84 * Math.sin(i * 1.87),
          -21.6 + 9.2 * age + 1.3 * Math.sin(i * 2.4), fallLip[2] + 3.54 + age * 1.42],
        size: [size, size * 0.53],
        opacity: 0.51 * Math.sin(age * Math.PI) * (1 - 0.51 * age),
        roll: 0.31 * Math.sin(i * 1.2),
      };
    })} />
  </group>;
};
