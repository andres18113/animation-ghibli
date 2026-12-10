import React from "react";
import { Color } from "three";
import { ModelBuilder, ModelMeshes, surface, tau, useModel, type Point, type PropOptions } from "./model";

export const LANTERN_HOOK_HEIGHT = 1.53;
const shellFloor = 0.28;
const paperHeight = 0.99;
const ribCount = 11;
const lacquer = "#774a43";
const cord = "#5d4a40";

function radius(u: number, v: number) {
  return (0.25 + 0.167 * Math.sin(Math.PI * v) ** 0.81) *
    (1 + 0.019 * Math.cos(ribCount * tau * v) + 0.021 * Math.sin(u * tau * 3 + v * 2));
}

function paperPoint(u: number, v: number, lift = 0): Point {
  const r = radius(u, v) + lift;
  return [r * Math.sin(tau * u) + 0.028 * Math.sin(Math.PI * v),
    shellFloor + paperHeight * v, r * Math.cos(tau * u)];
}

function buildLantern() {
  const model = new ModelBuilder();
  const honey = new Color("#f5c779");
  const cream = new Color("#f4db9d");
  const vermilion = new Color("#b66d4f");
  model.add(surface(24, 33, paperPoint, (u, v) => {
    const rib = 0.5 + 0.5 * Math.cos(ribCount * v * tau);
    const glow = Math.sin(Math.PI * v) ** 0.35;
    return cream.clone().lerp(honey, 0.36 + 0.22 * Math.cos(u * 15 + v * 7))
      .lerp(vermilion, 0.31 * (1 - glow) + 0.24 * rib)
      .multiplyScalar(0.97 + 0.03 * Math.sin(u * 156 + v * 22));
  }), "#f2d38f", undefined, undefined, undefined, "glass");
  for (const y of [shellFloor, shellFloor + paperHeight]) {
    model.round([0, y, 0], [0.273, 0.078, 0.273], lacquer, 24);
    model.round([0, y - 0.039, 0], [0.259, 0.020, 0.259], "#bd8d57", 24, undefined, "brass");
  }
  for (let i = 1; i < ribCount; i++) {
    const v = i / ribCount;
    model.tube(Array.from({ length: 17 }, (_, j) => paperPoint(j / 16, v, 0.003)), 0.008,
      i % 2 ? "#b98256" : "#cca16b", 16, 3);
  }
  // Four small painted sprigs repeat around the silk-paper shell.
  for (const face of [0, 0.25, 0.5, 0.75]) {
    const start = face - 0.022;
    model.tube([paperPoint(start, 0.36, 0.004), paperPoint(face + 0.027, 0.55, 0.004),
      paperPoint(face + 0.019, 0.67, 0.004)], 0.009, "#a5654c", 8, 4);
    for (let i = 0; i < 3; i++) {
      const u = face + (i % 2 ? -0.01 : 0.04);
      const v = 0.44 + 0.074 * i;
      const at = paperPoint(u, v, 0.009);
      model.stone(at, [0.047, 0.085, 0.012], "#ab6a4e", i, 0,
        [0, u * tau, i % 2 ? 0.72 : -0.73]);
    }
  }
  model.tube([[-0.17, 1.29, 0], [-0.093, 1.41, 0], [0, LANTERN_HOOK_HEIGHT, 0],
    [0.091, 1.41, 0], [0.17, 1.29, 0]], 0.016, cord, 12, 5);
  model.tube([[0, 0.277, 0], [0.022, 0.19, 0], [0.012, 0.13, 0.014]], 0.017, cord, 7, 5);
  model.round([0.013, 0.129, 0.011], [0.037, 0.049, 0.036], "#b7794e", 8);
  for (let i = 0; i < 7; i++) {
    const a = tau * i / 7;
    model.tube([[0.013, 0.13, 0.011], [0.013 + 0.031 * Math.sin(a), 0.072, 0.011 + 0.026 * Math.cos(a)],
      [0.018 + 0.047 * Math.sin(a), 0.001 + 0.011 * (i % 2), 0.019 + 0.03 * Math.cos(a)]],
    0.007, i % 2 ? "#a45e47" : "#bd7350", 5, 4);
  }
  return model.finish({ grounded: true });
}

export const Lantern: React.FC<PropOptions> = ({ time = 0, windowGlow = 0 }) => {
  const lantern = useModel(buildLantern);
  const sway = 0.081 * Math.sin(time * 1.7) + 0.019 * Math.sin(time * 3.3);
  return <group name="Lantern" position-y={LANTERN_HOOK_HEIGHT} rotation={[0.052 * Math.sin(time * 1.3), 0, sway]}>
    <group position-y={-LANTERN_HOOK_HEIGHT}>
      <ModelMeshes model={lantern} windowGlow={windowGlow * (0.94 + 0.045 * Math.sin(time * 4.7))} />
    </group>
  </group>;
};
