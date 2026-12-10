import React from "react";
import { rng } from "../../video/lib/motion";
import { Lantern, LANTERN_HOOK_HEIGHT } from "./Lantern";
import { ModelBuilder, ModelMeshes, palette, solid, useModel, type Point, type PropOptions } from "./model";

const posts: { base: Point; tip: Point }[] = [
  { base: [-1.61, 0.86, -3.32], tip: [-0.68, 3.22, -3.19] },
  { base: [1.63, 0.86, -0.02], tip: [0.66, 3.36, 0.10] },
  { base: [-2.38, 0.86, 4.33], tip: [-1.43, 3.30, 4.46] },
];
const dockWood = ["#aa805a", "#9e7757", "#b1855c", "#b99267", "#9c7458", "#b0875d"];

function buildDock() {
  const model = new ModelBuilder();
  const random = rng(280);
  for (let i = 0; i < 32; i++) {
    const z = -5.02 + i * 0.324;
    const width = (i < 24 ? 3.32 : 4.82) + 0.13 * Math.sin(i * 9);
    const y = 0.91 + 0.026 * Math.cos(i * 2.1);
    const half = width / 2;
    model.add(solid([[-half, -0.061], [half, -0.075], [half - 0.033, 0.06], [-half + 0.032, 0.071]],
      0.27 + random() * 0.018, 0.015), palette(dockWood, random), [0.037 * Math.cos(i * 12), y, z],
    [1, 1, 1], [0, 0.012 * Math.cos(i * 5), 0.008 * Math.sin(i * 3)]);
    for (const x of [-half + 0.23, half - 0.23]) {
      model.round([x, y + 0.084, z], [0.028, 0.012, 0.028], "#635044", 5);
    }
    if (i % 3 === 2) {
      const x = (random() - 0.5) * width * 0.7;
      const run = 0.37 + random() * 0.72;
      model.tube([[x, y + 0.078, z + 0.028], [x + 0.42 * run, y + 0.079, z + 0.04],
        [x + run, y + 0.078, z + 0.013]], 0.009, "#84664e", 4, 3);
    }
  }
  for (const side of [-1, 1]) {
    model.timber([side * 1.38, 0.73, -5.24], [side * 1.39, 0.71, 5.14], 0.21, 0.22, "#805c48");
    for (const z of [-4.63, -1.83, 1.16, 4.59]) {
      const x = side * (z > 4 ? 2.16 : 1.41);
      model.timber([x + side * 0.08, 0.02, z - 0.042], [x, 1.16, z], 0.24, 0.26, "#76584b");
      model.timber([x, 0.16, z], [x - side * 0.62, 0.72, z + 0.04], 0.13, 0.16, "#916b53");
    }
  }
  for (const z of [-4.61, -1.83, 1.18, 4.59]) {
    const reach = z > 4 ? 2.36 : 1.53;
    model.timber([-reach, 0.62, z], [reach, 0.62, z + 0.023], 0.20, 0.22, "#775648");
  }
  for (const { base, tip } of posts) {
    const side = Math.sign(base[0]);
    const head: Point = [base[0] + 0.13 * side, tip[1] + 0.19, base[2] - 0.066];
    model.timber(base, head, 0.22, 0.23, "#805d49", 0.031);
    model.tube([head, [base[0], head[1] + 0.20, head[2]], [tip[0] + side * 0.23, head[1] + 0.19, tip[2]],
      [tip[0], tip[1] + 0.15, tip[2]]], 0.080, "#9b7152", 13, 6);
    model.timber([base[0], tip[1] - 0.56, base[2]], [tip[0] + side * 0.33, head[1] + 0.078, tip[2]],
      0.084, 0.09, "#977055", 0.014);
    model.tube([[tip[0], tip[1] + 0.183, tip[2]], [tip[0] + 0.035, tip[1] + 0.092, tip[2]],
      [tip[0], tip[1], tip[2]]], 0.026, "#765846", 5, 5);
  }
  for (const i of [0, 1, 2]) {
    const x = 1.49 + 0.10 * i;
    model.timber([x, 0.09 + i * 0.20, 5.58 - i * 0.18], [-x, 0.09 + i * 0.20, 5.58 - i * 0.18],
      0.16, 0.28, "#997353");
  }
  for (const side of [-1, 1]) {
    model.round([side * 2.02, 1.15, 4.90], [0.11, 0.45, 0.11], "#725444", 8);
    model.round([side * 2.02, 1.34, 4.90], [0.152, 0.08, 0.15], "#967355", 8);
  }
  return model.finish({ grounded: true });
}

export const Dock: React.FC<PropOptions> = ({ time = 0, windowGlow = 0 }) => {
  const dock = useModel(buildDock);
  return <group name="Dock">
    <ModelMeshes model={dock} />
    {posts.map(({ tip: [x, y, z] }, i) =>
      <group key={i} position={[x, y - LANTERN_HOOK_HEIGHT * 0.77, z]} scale={0.77} rotation-y={i * 0.41}>
        <Lantern time={time + i * 1.13} windowGlow={windowGlow} />
      </group>)}
  </group>;
};
