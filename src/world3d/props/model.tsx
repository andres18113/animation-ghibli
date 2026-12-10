import React, { useEffect, useMemo } from "react";
import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide,
  Euler, ExtrudeGeometry, Float32BufferAttribute, IcosahedronGeometry, Matrix4,
  Quaternion, Shape, ShapeGeometry, TubeGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rng } from "../../video/lib/motion";

export type PropOptions = { time?: number; windowGlow?: number };
export type Point = [number, number, number];
type Tint = string | Color;
type Finish = "matte" | "twoSided" | "glass" | "brass";
export type Model = Partial<Record<Finish, BufferGeometry>>;
export const tau = 2 * Math.PI;
export const glow = (value: number) => Math.min(1, Math.max(0, value));

export function surface(
  columns: number,
  rows: number,
  point: (u: number, v: number) => Point,
  tint?: (u: number, v: number) => Color,
  reverse = false,
) {
  const positions: number[] = [];
  const colors: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const u = column / columns;
      const v = row / rows;
      positions.push(...point(u, v));
      uv.push(u, v);
      if (tint) tint(u, v).toArray(colors, colors.length);
      if (row === rows || column === columns) continue;
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      if (reverse) indices.push(a, b, a + 1, a + 1, b, b + 1);
      else indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  if (tint) geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function solid(outline: readonly (readonly [number, number])[], depth: number, bevel = 0) {
  const shape = new Shape();
  outline.forEach(([x, y], index) => index ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  if (!depth) return new ShapeGeometry(shape);
  return new ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1,
  }).translate(0, 0, -depth / 2);
}

export class ModelBuilder {
  private readonly pieces = new Map<Finish, BufferGeometry[]>();
  private readonly matrix = new Matrix4();
  private readonly rotation = new Quaternion();

  add(source: BufferGeometry, tint: Tint, at: Point = [0, 0, 0], size: Point = [1, 1, 1],
    angles: Point = [0, 0, 0], finish: Finish = "matte") {
    this.rotation.setFromEuler(new Euler(...angles));
    this.matrix.compose(new Vector3(...at), this.rotation, new Vector3(...size));
    const geometry = source.index ? source.toNonIndexed() : source;
    geometry.applyMatrix4(this.matrix);
    geometry.deleteAttribute("uv");
    if (!geometry.hasAttribute("color")) {
      const color = new Color(tint);
      const colors = new Float32Array(geometry.getAttribute("position").count * 3);
      for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
      geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    }
    const pieces = this.pieces.get(finish) ?? [];
    pieces.push(geometry);
    this.pieces.set(finish, pieces);
    if (geometry !== source) source.dispose();
  }

  box(at: Point, size: Point, tint: Tint, angles?: Point, finish?: Finish) {
    this.add(new BoxGeometry(1, 1, 1), tint, at, size, angles, finish);
  }

  round(at: Point, size: Point, tint: Tint, segments = 10, angles?: Point, finish?: Finish) {
    this.add(new CylinderGeometry(1, 1, 1, segments), tint, at, size, angles, finish);
  }

  stone(at: Point, size: Point, tint: Tint, seed: number, detail = 0, angles?: Point) {
    const geometry = new IcosahedronGeometry(1, detail);
    const positions = geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      const warp = 1 + 0.14 * Math.sin(5 * x + 4 * z + seed) * Math.cos(5 * y - seed);
      positions.setXYZ(i, x * warp, Math.max(-0.83, Math.min(0.87, y * warp)), z * warp);
    }
    geometry.computeVertexNormals();
    this.add(geometry, tint, at, size, angles);
  }

  tube(points: Point[], radius: number, tint: Tint, segments = points.length * 2, sides = 5, finish?: Finish) {
    const line = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    this.add(new TubeGeometry(line, segments, radius, sides, false), tint, undefined, undefined, undefined, finish);
  }

  timber(from: Point, to: Point, width: number, depth: number, tint: Tint, bevel = 0.025) {
    const delta = new Vector3(...to).sub(new Vector3(...from));
    const center = new Vector3(...from).addScaledVector(delta, 0.5);
    const w = width / 2;
    const h = Math.max(0.001, delta.length() / 2 - bevel);
    const geometry = solid([[-w, -h], [w, -h], [w, h], [-w, h]], Math.max(0.01, depth - 2 * bevel), bevel);
    geometry.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize()));
    this.add(geometry, tint, center.toArray());
  }

  finish({ grounded = false } = {}): Model {
    const model: Model = {};
    for (const [finish, pieces] of this.pieces) {
      const geometry = mergeGeometries(pieces);
      pieces.forEach((piece) => piece.dispose());
      if (grounded) {
        const positions = geometry.getAttribute("position");
        for (let i = 0; i < positions.count; i++) {
          if (positions.getY(i) < 0) positions.setY(i, 0);
        }
      }
      model[finish] = geometry;
    }
    return model;
  }
}

export function useModel(build: () => Model) {
  const model = useMemo(build, [build]);
  useEffect(() => () => Object.values(model).forEach((geometry) => geometry.dispose()), [model]);
  return model;
}

export const ModelMeshes: React.FC<{ model: Model; windowGlow?: number }> = ({ model, windowGlow = 0 }) => (
  <>
    {model.matte && <mesh geometry={model.matte} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.94} />
    </mesh>}
    {model.twoSided && <mesh geometry={model.twoSided} castShadow receiveShadow>
      <meshStandardMaterial vertexColors side={DoubleSide} roughness={0.96} />
    </mesh>}
    {model.brass && <mesh geometry={model.brass} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.82} metalness={0.22} />
    </mesh>}
    {model.glass && <mesh geometry={model.glass}>
      <meshStandardMaterial vertexColors roughness={0.88} emissive="#ffb060" emissiveIntensity={1.25 * glow(windowGlow)} />
    </mesh>}
  </>
);

export const palette = (colors: readonly string[], random: () => number) => colors[Math.floor(random() * colors.length)];

export function archOutline(radius: number, spring: number, floor = 0, segments = 14): [number, number][] {
  const outline: [number, number][] = [[-radius, floor], [radius, floor]];
  for (let i = 0; i <= segments; i++) {
    const angle = Math.PI * i / segments;
    outline.push([radius * Math.cos(angle), spring + radius * Math.sin(angle)]);
  }
  return outline;
}

export function wedge(inner: number, outer: number, start: number, end: number): [number, number][] {
  const point = (radius: number, angle: number): [number, number] => [radius * Math.cos(angle), radius * Math.sin(angle)];
  const middle = (start + end) / 2;
  return [point(inner, start), point(outer, start), point(outer, middle), point(outer, end),
    point(inner, end), point(inner, middle)];
}

export function masonry(
  model: ModelBuilder, width: number, depth: number, top: number, rows: number, seed: number,
) {
  const random = rng(seed);
  model.box([0, top / 2, 0], [width - 0.12, top, depth - 0.12], "#685859");
  const colors = ["#bca38a", "#9c8a83", "#a99585", "#887a7f", "#b4a38e", "#9d9a77"];
  for (let face = 0; face < 4; face++) {
    const angle = face * Math.PI / 2;
    const length = face % 2 ? depth : width;
    const edge = (face % 2 ? width : depth) / 2;
    for (let row = 0; row < rows; row++) {
      const count = Math.round(length / 0.72) + row % 2;
      for (let i = 0; i < count; i++) {
        const s = ((i + 0.5) / count - 0.5) * length + (random() - 0.5) * 0.14;
        const y = top * (row + 0.49 + (random() - 0.5) * 0.2) / rows;
        model.stone([s * Math.cos(angle) + edge * Math.sin(angle), y,
          edge * Math.cos(angle) - s * Math.sin(angle)],
        [length / count * (0.56 + random() * 0.14), top / rows * 0.65, 0.16 + random() * 0.055],
        palette(colors, random), seed + i * 3 + row, 0, [0, angle, (random() - 0.5) * 0.28]);
      }
    }
  }
}

export function ivy(model: ModelBuilder, start: Point, height: number, spread: number, seed: number,
  leaves = 17, support?: (x: number, y: number) => number) {
  const random = rng(seed);
  const colors = ["#355646", "#527249", "#62804a", "#7e904e", "#486948"];
  for (let stem = 0; stem < 3; stem++) {
    const phase = 6 * random();
    const reach = height * (0.67 + 0.33 * random());
    const point = (u: number): Point => {
      const x = start[0] + spread * (0.52 * Math.sin(u * 5 + phase) + (stem - 1) * u * 0.28);
      const y = start[1] + u * reach;
      return [x, y, (support?.(x, y) ?? start[2]) + 0.06 * Math.sin(u * 8 + phase)];
    };
    model.tube([point(0), point(0.25), point(0.5), point(0.75), point(1)], 0.035 * spread, "#4c5940", 9, 4);
    for (let i = 0; i < leaves; i++) {
      const u = (i + random()) / leaves;
      const [x, y, z] = point(u);
      const radius = spread * (0.07 + random() * 0.16) * (1 - u * 0.4);
      const side = i % 2 ? 1 : -1;
      model.stone([x + side * radius * 0.65, y, z + 0.045], [radius, radius * 1.27, radius * 0.32],
        palette(colors, random), i, 0, [0.24, 0, side * -0.64]);
    }
  }
}
