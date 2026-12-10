import React, { useEffect, useMemo } from "react";
import { CatmullRomCurve3, Color, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from "three";
import { rng } from "../../video/lib/motion";
import { Lantern, LANTERN_HOOK_HEIGHT } from "./Lantern";
import { ModelBuilder, ModelMeshes, palette, surface, tau, useModel, type Point, type PropOptions } from "./model";

type Limb = { points: Point[]; radii: number[] };
const trunk: Limb = {
  points: [[0, 0, 0], [-0.42, 3.1, 0.35], [-0.72, 6, -0.3], [-0.1, 9.8, -0.2], [0.9, 14.2, -1.1], [1.5, 21, -1.9]],
  radii: [4.4, 3.1, 2.67, 2.18, 1.38, 0.34],
};
const limbs: Limb[] = [
  { points: [[-0.85, 5.6, 0.25], [-4.1, 8.2, 0.93], [-7.6, 10.3, 0.45], [-11, 14, 1.7], [-15.8, 18.6, 1.1]], radii: [2, 1.86, 1.35, 0.92, 0.22] },
  { points: [[-0.65, 8, -0.5], [-4.3, 10.9, -4.2], [-7.4, 15.6, -6.9], [-11.8, 19.8, -9.7]], radii: [1.74, 1.32, 0.9, 0.24] },
  { points: [[-0.55, 9.5, -1.2], [-2.9, 13.7, -5.7], [-3.8, 18.5, -8.3], [-3.1, 23.7, -11.4]], radii: [1.52, 1.18, 0.72, 0.19] },
  { points: [[0.63, 9.1, -0.82], [4, 12.8, -4.2], [7.1, 16.2, -6.6], [11, 19.8, -8.7]], radii: [1.75, 1.23, 0.68, 0.2] },
  { points: [[0.74, 6.5, 0.04], [4.3, 9.3, 0.17], [8.1, 10.7, -0.27], [12.2, 12.7, 1.2], [17.3, 17.8, 0.9]], radii: [2.16, 1.69, 1.33, 0.78, 0.22] },
  { points: [[0.75, 7.3, 0.85], [4, 10, 4.5], [7.9, 11, 7.8], [11, 15.6, 10.2]], radii: [1.71, 1.28, 0.95, 0.24] },
  { points: [[-0.85, 7.1, 1.05], [-3.1, 10.7, 5], [-5.5, 13.5, 8.2], [-6.7, 17.4, 11.2]], radii: [1.48, 1.06, 0.62, 0.22] },
];

function wood(model: ModelBuilder, { points, radii }: Limb, seed: number, grounded: boolean, sides: number) {
  const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
  const rows = 4 * (points.length - 1);
  const frames = curve.computeFrenetFrames(rows, false);
  const bark = new Color("#7d654e");
  const shade = new Color("#403d3b");
  const moss = new Color("#596e45");
  model.add(surface(sides, rows, (u, v) => {
    const row = Math.round(v * rows);
    const a = tau * u;
    const step = v * (radii.length - 1);
    const i = Math.min(Math.floor(step), radii.length - 2);
    const radius = radii[i] + (radii[i + 1] - radii[i]) * (step - i);
    const ribs = 1 + 0.13 * Math.sin(5 * a + seed + v * 3) + 0.07 * Math.cos(3 * a - v * 4 + seed);
    const p = curve.getPointAt(v)
      .addScaledVector(frames.normals[row], radius * ribs * Math.cos(a))
      .addScaledVector(frames.binormals[row], radius * ribs * Math.sin(a));
    return [p.x, grounded ? Math.max(0, p.y) : p.y, p.z];
  }, (u, v) => {
    const stripe = 0.5 + 0.5 * Math.sin(u * tau * 7 + Math.sin(v * 13 + seed) * 0.35);
    const color = bark.clone().lerp(shade, 0.16 + 0.30 * stripe + 0.14 * Math.sin(u * tau + seed));
    return grounded ? color.lerp(moss, Math.max(0, 1 - 4.4 * v) * (0.31 + 0.29 * stripe)) : color;
  }), bark);
}

const crowns: { at: Point; radius: Point }[] = [
  { at: [-15.9, 21.5, 1.1], radius: [5.9, 4.4, 5.7] },
  { at: [-11.4, 24.7, -9.9], radius: [6.1, 4.6, 5.1] },
  { at: [-3.45, 27.4, -10.5], radius: [5.9, 5.1, 5.1] },
  { at: [9.5, 25.1, -8.2], radius: [6.2, 4.45, 5.1] },
  { at: [15.7, 21.7, 0.6], radius: [6, 4.5, 5.6] },
  { at: [10.25, 20.8, 9.3], radius: [5.95, 4, 5.3] },
  { at: [-6.05, 20.5, 10.1], radius: [6.7, 4.15, 5.45] },
  { at: [0.9, 28.8, 0.5], radius: [7.55, 5.3, 6.9] },
  { at: [-2.1, 22.6, 4.05], radius: [6.1, 3.5, 5.5] },
  { at: [5.7, 24.9, 5.35], radius: [5.0, 3.5, 5.1] },
];

function puff(model: ModelBuilder, at: Point, size: Point, phase: number, detail: number, tone: number) {
  const geometry = new IcosahedronGeometry(1, detail);
  const positions = geometry.getAttribute("position");
  const colors = new Float32Array(positions.count * 3);
  const low = new Color("#294c4b");
  const mid = new Color("#557c46");
  const high = new Color("#a4b852");
  const pigment = new Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const lobes = Math.sin(7.5 * x + 4.6 * y + phase) * Math.cos(6.3 * y - 6.1 * z - phase);
    const tips = Math.sin(16 * x - 13 * z + phase) * Math.cos(17 * y + 8 * z);
    const bulge = 1 + 0.11 * lobes + 0.048 * tips + 0.045 * Math.cos(5 * z + 8 * y + phase);
    positions.setXYZ(i, x * bulge, y * bulge, z * bulge);
    const band = 0.61 * y - 0.14 * x + 0.085 * lobes + tone;
    pigment.copy(mid).lerp(band < 0 ? low : high, Math.min(1, 1.62 * Math.abs(band)));
    pigment.multiplyScalar(0.95 + 0.095 * lobes + 0.04 * tips).toArray(colors, 3 * i);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  model.add(geometry, mid, at, size, [0, phase * 0.24, 0]);
}

function makeCrown(small: boolean) {
  return crowns.map(({ at, radius }, sector) => {
    const random = rng(512 + 179 * sector);
    const model = new ModelBuilder();
    const total = small ? 3 : 7;
    for (let i = 0; i < total; i++) {
      const theta = tau * (i - 1) / (total - 1) + 0.45 * sector;
      const scale = i === 0 ? 0.86 : 0.42 + 0.14 * random();
      const offset: Point = i === 0 ? [0, 0.32, 0] : [
        0.56 * radius[0] * Math.sin(theta), (i % 3 - 1) * 0.94 + 0.48 * random(),
        0.57 * radius[2] * Math.cos(theta),
      ];
      const size: Point = [scale * radius[0], scale * radius[1] * (0.87 + 0.19 * random()), scale * radius[2]];
      puff(model, offset, size, random() * tau, small ? 2 : i === 0 ? 5 : 4,
        (i === 0 ? 0.04 : -0.02) + (random() - 0.5) * 0.13);
    }
    return { at, model: model.finish() };
  });
}

const rootStones = ["#7e8167", "#8e9278", "#8e8c7b", "#747d68"];
const rootMoss = ["#58754c", "#718648", "#829254", "#687f50"];
const lanternBranch: Point = [7.59, 10.05, 7.5];

function makeBody(small: boolean) {
  const model = new ModelBuilder();
  const random = rng(299);
  wood(model, trunk, 2.28, true, small ? 10 : 18);
  limbs.forEach((limb, i) => {
    wood(model, limb, i * 2.17, false, small ? 7 : 12);
    const base = limb.points[limb.points.length - 2];
    const tip = limb.points[limb.points.length - 1];
    const sign = i % 2 ? 1 : -1;
    for (let fork = 0; fork < (small ? 1 : 2); fork++) {
      const side = fork ? -sign : sign;
      wood(model, {
        points: [base, [base[0] + (tip[0] - base[0]) * 0.27 - side * 1.08, (base[1] + tip[1]) / 2,
          base[2] + (tip[2] - base[2]) * 0.24 + side * 1.85],
        [tip[0] - side * 2.9, tip[1] + 1 + fork, tip[2] + side * 2.7]],
        radii: [0.82 - fork * 0.16, 0.55, 0.12],
      }, i + 8 + fork, false, small ? 6 : 9);
    }
  });
  wood(model, {
    points: [[0.3, 11.6, -0.57], [1.3, 15.7, 1.3], [3.25, 19.7, 3.1], [5.6, 23.3, 5.0]],
    radii: [1.35, 1.04, 0.63, 0.19],
  }, 3.44, false, small ? 7 : 12);
  const roots = small ? 5 : 9;
  for (let i = 0; i < roots; i++) {
    const a = i * tau / roots + 0.17 + 0.28 * random();
    const reach = 6.8 + 3.6 * random();
    const drift = 0.42 * (random() - 0.5);
    const point = (distance: number, height: number, bend: number): Point =>
      [distance * Math.sin(a + bend * drift), height, distance * Math.cos(a + bend * drift)];
    wood(model, {
      points: [point(1.55, 3.55 + random() * 0.83, 0), point(3.9, 1.72, 0.3),
        point(reach * 0.75, 0.45, -0.6), point(reach, 0.04, 1)],
      radii: [1.63, 1.27, 0.6, 0.10],
    }, i * 2.8, true, small ? 7 : 11);
    for (let j = 0; j < (small ? 1 : 3); j++) {
      const at = point(reach * (0.58 + 0.44 * random()), 0.22 + 0.23 * random(), 2.8 * random());
      const size = 0.43 + 0.66 * random();
      model.stone(at, [size, 0.61 * size, 0.80 * size], palette(rootStones, random), i * 6 + j, 1);
      model.stone([at[0] - size * 0.17, at[1] + size * 0.41, at[2]], [size * 0.66, 0.24 * size, size * 0.62],
        palette(rootMoss, random), 3 * i + j, 0);
    }
  }
  return model.finish({ grounded: true });
}

const heroBody = () => makeBody(false);
const islandBody = () => makeBody(true);

function makeTether() {
  const model = new ModelBuilder();
  model.tube([[0, 0, 0], [0.015, -0.78, 0], [-0.02, -1.55, 0.02]], 0.061, "#837253", 9, 5);
  return model.finish();
}

const TreeLantern: React.FC<Required<PropOptions>> = ({ time, windowGlow }) => {
  const rope = useModel(makeTether);
  const scale = 0.83;
  return <group position={lanternBranch} rotation={[0.06 * Math.sin(0.88 * time), 0, -0.09 * Math.sin(0.71 * time)]}>
    <ModelMeshes model={rope} />
    <group position={[-0.02, -1.55 - LANTERN_HOOK_HEIGHT * scale, 0.02]} scale={scale}>
      <Lantern time={time} windowGlow={windowGlow} />
    </group>
  </group>;
};

const Camphor: React.FC<PropOptions & { small: boolean }> = ({ time = 0, windowGlow = 0, small }) => {
  const body = useModel(small ? islandBody : heroBody);
  const canopy = useMemo(() => makeCrown(small), [small]);
  useEffect(() => () => canopy.forEach(({ model }) => Object.values(model).forEach((geometry) => geometry.dispose())), [canopy]);
  return <group name={small ? "Island camphor" : "GreatTree"}>
    <ModelMeshes model={body} />
    {canopy.map(({ at, model }, i) => (
      <group key={i} position={at} rotation={[
        0.022 * Math.sin(time * 0.69 + i * 0.64),
        0.013 * Math.sin(time * 0.43 + i),
        0.026 * Math.sin(time * 0.57 + i * 0.46),
      ]}>
        <ModelMeshes model={model} />
      </group>
    ))}
    {!small && <TreeLantern time={time} windowGlow={windowGlow} />}
  </group>;
};

export const GreatTree: React.FC<PropOptions> = (props) => <Camphor {...props} small={false} />;
export const IslandCamphor: React.FC<PropOptions> = (props) => <Camphor {...props} small />;
