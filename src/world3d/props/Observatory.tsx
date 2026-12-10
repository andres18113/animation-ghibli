import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { BufferAttribute, Color, DoubleSide, DynamicDrawUsage } from "three";
import { rng } from "../../video/lib/motion";
import { darkWood, roof, shutterWindow, steps, walls } from "./house";
import { archOutline, ivy, ModelBuilder, ModelMeshes, palette, solid, surface, tau, useModel, wedge, type Point, type PropOptions } from "./model";

const domeFloor = 15.27;
const domeRadius = 4.16;
const domeRise = 5.25;
const slit = 0.245;
const bodyRadius = (y: number) => 4.32 - y * 0.065 + 0.16 * Math.exp(-y * 0.42);
const towerCenter = (y: number) => 0.28 * (y / domeFloor) ** 1.4;

function cylinderBand(model: ModelBuilder, y: number, radius: number, height: number, color: string) {
  model.round([towerCenter(y), y, 0], [radius, height, radius], color, 26);
}

function archedBay(model: ModelBuilder, angle: number, y: number, radius: number, spring: number, door = false) {
  const front = bodyRadius(y) + 0.2;
  const detailed = angle === 0;
  const archBlocks = detailed ? 10 : 6;
  const position = (x: number, h: number, z: number): Point => [
    towerCenter(y) + x * Math.cos(angle) + (front + z) * Math.sin(angle), y + h,
    (front + z) * Math.cos(angle) - x * Math.sin(angle),
  ];
  const facing: Point = [0, angle, 0];
  model.add(solid(archOutline(radius + 0.11, spring), 0.11, detailed ? 0.02 : 0), "#56495a", position(0, 0, 0), [1, 1, 1], facing);
  model.add(solid(archOutline(radius, spring, 0.065), 0.053), door ? "#587568" : "#b47b48",
    position(0, 0, 0.085), [1, 1, 1], facing, door ? "matte" : "glass");
  model.box(position(0, spring * 0.54, 0.131), [0.083, spring * 1.11 + radius, 0.077], "#685242", facing);
  model.box(position(0, spring * 0.74, 0.131), [radius * 1.99, 0.083, 0.077], "#685242", facing);
  model.box(position(0, 0.01, 0.13), [radius * 2 + 0.55, 0.15, 0.47], "#c6a58a", facing);
  for (let i = 0; i < archBlocks; i++) {
    const depth = i === Math.floor(archBlocks / 2) ? 0.26 : 0.20;
    model.add(solid(wedge(radius + 0.031, radius + depth, i * Math.PI / archBlocks + 0.017,
      (i + 1) * Math.PI / archBlocks - 0.017), 0.18, detailed ? 0.024 : 0), i % 3 ? "#bca08a" : "#ccae8d",
    position(0, spring, 0.095), [1, 1, 1], facing);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      model.stone(position(side * (radius + 0.12), spring * (i + 0.52) / 3, 0.06),
        [0.17, spring * 0.23, 0.17], i % 2 ? "#c6a68b" : "#b69a86", i + y, 0, facing);
    }
  }
}

function buildTower() {
  const model = new ModelBuilder();
  const random = rng(3201);
  const masonry = ["#ab928c", "#b39b93", "#ab9793", "#c1a795", "#a48f8d", "#9b8487", "#baa38e", "#9c937f"];
  const courses = 14;
  model.add(surface(38, 14, (u, v) => {
    const y = v * domeFloor;
    const angle = tau * u;
    const radius = bodyRadius(y) + 0.065 * Math.sin(5 * angle + y * 0.43);
    return [towerCenter(y) + radius * Math.sin(angle), y, radius * Math.cos(angle)];
  }), "#897782");
  for (let row = 0; row < courses; row++) {
    const count = 23 - Math.floor(row / 6);
    for (let i = 0; i < count; i++) {
      const angle = tau * (i + (row % 2 ? 0.53 : 0) + (random() - 0.5) * 0.21) / count;
      const y = (row + 0.52 + (random() - 0.5) * 0.20) * domeFloor / courses;
      const radius = bodyRadius(y) + 0.058 * Math.sin(5 * angle + y * 0.43);
      model.stone([towerCenter(y) + radius * Math.sin(angle), y, radius * Math.cos(angle)],
        [radius * Math.PI / count * (1.07 + random() * 0.21), 0.64 + random() * 0.15, 0.16 + random() * 0.07],
        palette(masonry, random), i + row * 12, 0, [0, angle, (random() - 0.5) * 0.27]);
    }
  }
  for (const y of [0.2, 3.88, 8.32, 13.1, 14.9]) {
    const radius = bodyRadius(y);
    cylinderBand(model, y, radius + 0.235, 0.19, "#c2a18b");
    cylinderBand(model, y + 0.13, radius + 0.15, 0.085, "#a78878");
  }
  archedBay(model, 0, 0.61, 0.69, 1.51, true);
  archedBay(model, 0, 5.1, 0.49, 1.43);
  archedBay(model, 0, 9.22, 0.65, 2.01);
  for (const angle of [-1.44, 1.51, Math.PI]) {
    archedBay(model, angle, 5.13, 0.48, 1.50);
    archedBay(model, angle + 0.09, 9.15, 0.56, 1.78);
  }
  steps(model, [0, 0, 5.62], 1.74, 3, 0.19, 0.37);
  ivy(model, [-2.04, 0.25, 4.06], 5.42, 1.52, 53, 12, (x, y) =>
    Math.sqrt(Math.max(0, bodyRadius(y) ** 2 - (x - towerCenter(y)) ** 2)) + 0.16);

  const balconyRadius = 4.37;
  cylinderBand(model, 13.51, balconyRadius - 0.26, 0.36, "#897886");
  cylinderBand(model, 13.76, balconyRadius + 0.05, 0.21, "#bc9c89");
  cylinderBand(model, 13.90, balconyRadius, 0.14, "#ceaf92");
  for (let i = 0; i < 30; i++) {
    const angle = tau * i / 30;
    const x = Math.sin(angle) * (balconyRadius - 0.08) + towerCenter(13.7);
    const z = Math.cos(angle) * (balconyRadius - 0.08);
    model.round([x, 14.37, z], [0.059, 0.92, 0.059], "#526963", 5);
    model.round([x, 14.71, z], [0.094, 0.19, 0.094], "#6f7e69", 5);
    if (i % 3 === 0) {
      model.timber([x * 0.82, 13.19, z * 0.80], [x * 0.97, 13.59, z * 0.97], 0.22, 0.21, "#99817e");
    }
  }
  for (const y of [14.03, 14.48, 14.84]) {
    const circle: Point[] = Array.from({ length: 25 }, (_, i) => [
      towerCenter(13.7) + (balconyRadius - 0.08) * Math.sin(tau * i / 24), y,
      (balconyRadius - 0.08) * Math.cos(tau * i / 24),
    ]);
    model.tube(circle, y > 14.8 ? 0.078 : 0.039, "#586d64", 42, 4);
  }
  cylinderBand(model, 15.11, domeRadius + 0.10, 0.27, "#a28662");
  cylinderBand(model, 15.28, domeRadius + 0.063, 0.14, "#587870");

  const annex: Point = [4.65, 0, -1.53];
  model.box([annex[0], 0.31, annex[2]], [4.25, 0.62, 3.73], "#a8907d");
  walls(model, 4.19, 3.68, 0.58, 3.06, 4.69, "plaster", annex);
  roof(model, 4.76, 4.30, 2.98, 1.81, ["#6d7778", "#778483", "#858984", "#69777b"], 120, annex, 6, 0.64);
  shutterWindow(model, 5.4, 1.91, 0.35, 0.90, 1.05, "#6a7e6d");
  model.timber([2.62, 0.72, 0.34], [6.68, 0.79, 0.34], 0.21, 0.19, darkWood);
  model.timber([6.59, 0.73, 0.32], [6.57, 3.0, 0.31], 0.19, 0.18, darkWood);
  model.timber([4.18, 0.75, 0.34], [4.41, 2.89, 0.33], 0.17, 0.17, darkWood);
  ivy(model, [6.42, 0.14, 0.61], 2.4, 0.9, 102, 11);
  for (let i = 0; i < 14; i++) {
    const a = -1.53 + i * 0.10;
    model.stone([4.73 * Math.sin(a), 0.16 + random() * 0.13, 4.61 * Math.cos(a)],
      [0.30 + random() * 0.39, 0.25 + random() * 0.20, 0.30 + random() * 0.4],
      palette(["#526c4e", "#6d8052", "#738f54"], random), i, 1);
  }
  return model.finish({ grounded: true });
}

function buildDome() {
  const model = new ModelBuilder();
  const center = towerCenter(domeFloor);
  const gores = 13;
  const capAngle = 1.52;
  const colors = ["#537d75", "#619089", "#5e8580", "#739f8f", "#53847e", "#6a9286", "#628477"];
  const point = (angle: number, phi: number, offset = 0): Point => {
    const r = (domeRadius + offset) * Math.cos(phi) * (1 + 0.022 * Math.sin(phi * 4));
    return [center + r * Math.sin(angle), domeFloor + (domeRise + offset) * Math.sin(phi), r * Math.cos(angle)];
  };
  for (let i = 0; i < gores; i++) {
    const start = slit + i * (tau - 2 * slit) / gores;
    const width = (tau - 2 * slit) / gores;
    const color = new Color(colors[i % colors.length]);
    model.add(surface(4, 14, (u, v) => point(start + width * u, v * capAngle, 0.07 * Math.sin(Math.PI * u)),
      (u, v) => color.clone().multiplyScalar(0.88 + 0.14 * Math.sin(Math.PI * u) + 0.09 * Math.sin(v * 13 + u + i * 2) + 0.12 * v)),
    color);
  }
  for (let i = 0; i <= gores; i++) {
    const angle = slit + i * (tau - 2 * slit) / gores;
    const edge = i === 0 || i === gores;
    const profile: Point[] = Array.from({ length: 13 }, (_, row) => point(angle, capAngle * row / 12, 0.038));
    model.tube(profile, edge ? 0.122 : 0.064, edge ? "#b58a52" : "#927b5f", 12, 5, "brass");
    if (edge) {
      model.tube(profile.map(([x, y, z]) => [x + (i === 0 ? 0.11 : -0.11), y + 0.013, z + 0.045]),
        0.05, "#dbc08a", 15, 5, "brass");
    }
  }
  for (const phi of [0.33, 0.77]) {
    model.tube(Array.from({ length: 21 }, (_, i) => point(slit + i * (tau - 2 * slit) / 20, phi, 0.061)),
      0.038, "#789083", 45, 4);
  }
  const cap = domeFloor + domeRise;
  model.round([center, cap + 0.03, 0], [0.32, 0.14, 0.32], "#ae915e", 10, undefined, "brass");
  model.timber([center, cap, 0], [center, cap + 1.33, 0], 0.088, 0.088, "#6e6252", 0.014);
  model.round([center, cap + 0.82, 0], [0.069, 1.76, 0.069], "#bc9558", 8, [0, 0, 1.52], "brass");
  model.add(solid([[0.43, 0.77], [0.92, 0.77], [0.72, 0.85], [0.44, 1.08], [0.50, 0.87]],
    0.036, 0.012), "#c6a16a", [center, cap, 0], undefined, undefined, "brass");
  model.add(solid([[-0.74, 0.85], [-0.30, 0.98], [-0.37, 0.81], [-0.20, 0.70]],
    0.04, 0.012), "#c6a16a", [center, cap, 0], undefined, undefined, "brass");
  model.stone([center, cap + 1.35, 0], [0.16, 0.16, 0.16], "#bc9558", 2, 1);
  return model.finish();
}

function buildTelescope() {
  const model = new ModelBuilder();
  const axis: Point = [Math.PI / 2, 0, 0];
  for (const [z, depth, radius, color] of [
    [2.53, 3.04, 0.41, "#a58460"],
    [4.17, 0.44, 0.56, "#bd995e"],
    [4.43, 0.13, 0.58, "#d2aa69"],
    [1.1, 0.22, 0.46, "#9b7952"],
    [0.88, 0.37, 0.31, "#68554a"],
    [2.01, 0.11, 0.45, "#c29a5e"],
    [2.97, 0.09, 0.45, "#c29a5e"],
  ] as const) {
    model.round([0, 0, z], [radius, depth, radius], color, 24, axis, "brass");
  }
  model.round([0, 0, 4.499], [0.475, 0.022, 0.475], "#3d5051", 24, axis);
  model.round([0, 0, 4.515], [0.405, 0.016, 0.405], "#405e69", 24, axis);
  model.stone([-0.14, 0.13, 4.525], [0.11, 0.043, 0.019], "#9fb2ab", 52);
  return model.finish();
}

const Pennant: React.FC<{ at: Point; time: number; reverse?: boolean }> = ({ at, time, reverse = false }) => {
  const geometry = useMemo(() => {
    const red = new Color(reverse ? "#a86760" : "#ad5d48");
    const gold = new Color("#e7bc83");
    const cloth = surface(14, 9, (u, v) => [2.05 * u, (0.48 - v) * (1 - 0.76 * u), 0],
      (u, v) => Math.abs(v - 0.51) > 0.38 || (u > 0.17 && u < 0.40 && Math.abs(v - 0.5) < 0.12)
        ? gold.clone() : red.clone().multiplyScalar(0.92 + 0.13 * v));
    const position = cloth.getAttribute("position");
    if (position instanceof BufferAttribute) position.setUsage(DynamicDrawUsage);
    return cloth;
  }, [reverse]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => {
    const positions = geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++) {
      const u = positions.getX(i) / 2.05;
      const y = positions.getY(i);
      positions.setZ(i, u * (0.25 * Math.sin(8 * u - time * 4 + y * 2) + 0.10 * Math.sin(time * 2.2 + u * 13)));
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  }, [geometry, time]);
  return <group position={at} rotation-y={reverse ? Math.PI + 0.48 : -0.44}>
    <mesh position-y={-0.33} castShadow>
      <cylinderGeometry args={[0.05, 0.065, 1.77, 7]} />
      <meshStandardMaterial color="#74634b" roughness={0.94} />
    </mesh>
    <mesh geometry={geometry} castShadow frustumCulled={false}>
      <meshStandardMaterial vertexColors side={DoubleSide} roughness={1} />
    </mesh>
  </group>;
};

export const Observatory: React.FC<PropOptions> = ({ time = 0, windowGlow = 0 }) => {
  const tower = useModel(buildTower);
  const dome = useModel(buildDome);
  const telescope = useModel(buildTelescope);
  return <group name="Observatory">
    <ModelMeshes model={tower} windowGlow={windowGlow} />
    <ModelMeshes model={dome} />
    <group position={[towerCenter(domeFloor), 16.62, 0.16]} rotation-y={0.16 * Math.sin(time * 0.28)}>
      <group rotation-x={-0.305 + 0.035 * Math.sin(time * 0.34)}>
        <ModelMeshes model={telescope} />
      </group>
    </group>
    <Pennant at={[3.33, 15.13, 3.00]} time={time} />
    <Pennant at={[-2.66, 15.15, 3.00]} time={time + 0.86} reverse />
  </group>;
};
