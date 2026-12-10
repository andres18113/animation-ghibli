import React from "react";
import { rng } from "../../video/lib/motion";
import { FlowSheet, type WaterPath } from "./FlowSheet";
import { darkWood, roof, shutterWindow, steps, walls } from "./house";
import { archOutline, masonry, ModelBuilder, ModelMeshes, palette, solid, tau, useModel, type Point, type PropOptions } from "./model";

const axle: Point = [6.15, 2.71, 1.77];
const radius = 2.55;
const wheelWood = ["#805341", "#895841", "#916149", "#794c3f", "#9b6b4c"];

// The tail of the trough is directly above the wheel's back rim.
const chuteWater: WaterPath = (u, v, time) => {
  const along = v * 6.38;
  const spill = Math.max(0, (v - 0.86) / 0.14);
  return [
    axle[0] + (u - 0.5) * (0.74 + 0.17 * spill) + 0.035 * Math.sin(v * 8 - time * 2.4) * spill,
    5.94 - along * 0.074 - 0.49 * spill ** 2 + 0.021 * Math.sin(v * 42 - time * 11 + u * 4),
    -5.18 + along,
  ];
};

function buildMill() {
  const model = new ModelBuilder();
  masonry(model, 7.39, 5.65, 0.95, 3, 110);
  walls(model, 7.26, 5.52, 0.92, 4.35, 6.51, "planks");
  roof(model, 8.12, 6.87, 4.19, 2.63, ["#5a6871", "#657581", "#6e7b83", "#647076", "#788188", "#58696a"], 58);
  for (const side of [-1, 1]) {
    const z = side * 2.78;
    model.timber([-3.64, 1.12, z], [3.63, 1.18, z], 0.24, 0.23, darkWood);
    model.timber([-3.65, 4.18, z], [3.65, 4.27, z], 0.24, 0.23, darkWood);
    for (const x of [-3.47, -1.25, 1.2, 3.46]) {
      model.timber([x, 1.0, z], [x - 0.10, 4.31, z - side * 0.055], 0.16, 0.17, darkWood);
    }
    model.timber([-3.44, 1.23, z], [-2.44, 2.38, z], 0.15, 0.16, "#7a4d41");
    model.timber([3.41, 1.26, z], [2.75, 2.05, z], 0.15, 0.16, "#7a4d41");
    model.timber([side * 3.65, 4.15, -2.80], [side * 3.60, 4.30, 2.81], 0.22, 0.20, darkWood);
    model.timber([side * 3.66, 4.23, 0.15], [side * 3.64, 6.44, -0.13], 0.19, 0.21, darkWood);
  }
  shutterWindow(model, -2.31, 2.73, 2.84, 1.02, 1.02, "#72816f");
  shutterWindow(model, 2.12, 2.82, 2.84, 1.0, 1.19, "#758581");
  shutterWindow(model, -0.1, 3.69, 2.82, 0.50, 0.46, "#758581");
  model.add(solid(archOutline(0.81, 1.43), 0.13, 0.049), "#66473b", [-0.07, 0.89, 2.91]);
  model.add(solid(archOutline(0.69, 1.4), 0.068, 0.015), "#8a5a47", [-0.07, 0.92, 2.994]);
  for (const x of [-0.55, -0.29, -0.02, 0.24, 0.49]) {
    model.box([x, 1.69, 3.038], [0.024, 1.5, 0.018], "#6f4a3d");
  }
  model.timber([-0.66, 1.03, 3.06], [0.49, 2.23, 3.06], 0.11, 0.06, "#a56c53", 0.01);
  steps(model, [-0.08, 0, 4.30], 1.8, 4, 0.22, 0.345);
  for (const side of [-1, 1]) {
    const x = -0.08 + side * 0.93;
    model.timber([x, 0.11, 4.33], [x + 0.04, 1.03, 4.30], 0.10, 0.12, "#735146");
    model.timber([x, 0.65, 3.42], [x - 0.03, 1.62, 3.38], 0.11, 0.12, "#735146");
    model.timber([x, 1.01, 4.33], [x, 1.60, 3.38], 0.10, 0.10, "#906b52");
  }
  for (const [i, x, y, z] of [[0, -2.72, 0.47, 3.45], [1, -3.31, 0.43, 3.47], [2, -2.99, 0.38, 3.97], [3, -2.23, 0.36, 3.61]]) {
    model.stone([x, y, z], [0.34, 0.57, 0.32], i % 2 ? "#bda17b" : "#c6a986", i + 17, 1, [0, 0.3 * i, 0.16 - i * 0.11]);
    model.stone([x - 0.03, y + 0.43, z], [0.13, 0.118, 0.105], "#b09671", i + 8);
    model.round([x - 0.035, y + 0.37, z], [0.12, 0.047, 0.11], "#8d6746", 6);
  }
  const tail = 0.63;
  const head = -5.20;
  const trough = (z: number) => 5.88 - 0.074 * (z - head);
  for (const side of [-1, 1]) {
    const x = axle[0] + side * 0.47;
    model.timber([x, trough(head), head], [x - side * 0.015, trough(tail), tail],
      0.27, 0.16, "#97674c");
    model.timber([x, trough(head) + 0.13, head], [x - side * 0.01, trough(tail) + 0.13, tail],
      0.085, 0.17, "#ad7b55", 0.013);
  }
  model.timber([axle[0], trough(head) - 0.12, head], [axle[0], trough(tail) - 0.12, tail],
    0.15, 1.03, "#755043");
  for (const z of [-4.79, -2.27, 0.12]) {
    const top = trough(z) - 0.13;
    for (const side of [-1, 1]) {
      const x = axle[0] + side * 0.51;
      model.timber([x + side * 0.26, 0.05, z + 0.01], [x, top, z], 0.19, 0.20, darkWood);
      model.stone([x + side * 0.25, 0.15, z], [0.24, 0.20, 0.22], "#a18b79", Math.floor(z * 4));
    }
    model.timber([axle[0] - 0.57, top - 1.55, z], [axle[0] + 0.56, top - 0.24, z], 0.13, 0.16, "#8d5e47");
    model.timber([axle[0] - 0.64, top, z], [axle[0] + 0.65, top - 0.03, z], 0.20, 0.22, darkWood);
  }
  model.timber([axle[0] + 0.03, 0.07, 2.61], [axle[0], 2.81, 2.61], 0.22, 0.21, "#765142");
  model.timber([axle[0] + 0.91, 0.12, 2.61], [axle[0], 2.19, 2.61], 0.15, 0.19, "#886047");
  model.stone([axle[0], 0.18, 2.61], [0.38, 0.25, 0.35], "#ad9785", 4, 1);
  return model.finish({ grounded: true });
}

function buildWheel() {
  const model = new ModelBuilder();
  const random = rng(889);
  const ring = (angle: number, r: number, z: number): Point => [r * Math.sin(angle), r * Math.cos(angle), z];
  for (const z of [-0.50, 0.44]) {
    for (let i = 0; i < 20; i++) {
      const start = i * tau / 20;
      const end = (i + 1) * tau / 20;
      const color = palette(wheelWood, random);
      const points = Array.from({ length: 4 }, (_, k) => ring(start + (end - start) * k / 3, radius - 0.16, z));
      const outline: [number, number][] = points.map(([x, y]) => [x * 0.96, y * 0.96]);
      outline.push(...points.map(([x, y]): [number, number] => [x * 1.046, y * 1.046]).reverse());
      model.add(solid(outline, 0.135, 0.022), color, [0, 0, z]);
      const bolt = ring(start + 0.037, radius - 0.15, z + 0.084);
      model.round(bolt, [0.036, 0.031, 0.037], "#514340", 5, [Math.PI / 2, 0, 0]);
    }
    for (let i = 0; i < 10; i++) {
      const angle = i * tau / 10;
      model.timber(ring(angle - 0.064, 0.31, z), ring(angle, radius - 0.18, z), 0.19, 0.16,
        palette(wheelWood, random), 0.025);
    }
  }
  for (let i = 0; i < 20; i++) {
    const angle = (i + 0.40) * tau / 20;
    const at = ring(angle, radius - 0.143, -0.03);
    model.box(at, [0.11, 0.55, 1.2], palette(wheelWood, random), [0, 0, -angle + 0.29]);
    model.box(ring(angle, radius - 0.34, -0.03), [0.12, 0.12, 1.22], "#735040", [0, 0, -angle]);
  }
  for (const [z, width, r, color] of [[0, 1.86, 0.216, "#755043"], [0.48, 0.22, 0.42, "#a17052"],
    [-0.49, 0.2, 0.40, "#96674b"], [0.88, 0.16, 0.26, "#6a5045"]] as const) {
    model.round([0, 0, z], [r, width, r], color, 12, [Math.PI / 2, 0, 0]);
  }
  return model.finish();
}

export const WaterMill: React.FC<PropOptions> = ({ time = 0, windowGlow = 0 }) => {
  const mill = useModel(buildMill);
  const wheel = useModel(buildWheel);
  return <group name="WaterMill">
    <ModelMeshes model={mill} windowGlow={windowGlow} />
    <group position={axle} rotation-z={-0.45 * time}>
      <ModelMeshes model={wheel} />
    </group>
    <FlowSheet path={chuteWater} time={time} speed={4.4} columns={8} rows={25} opacity={1} />
  </group>;
};
