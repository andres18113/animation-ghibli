import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { BufferAttribute, Color, DoubleSide, DynamicDrawUsage } from "three";
import { surface, type Point } from "./model";

export type WaterPath = (u: number, v: number, time: number) => Point;

export const FlowSheet: React.FC<{
  path: WaterPath;
  time: number;
  opacity?: number;
  speed?: number;
  colors?: [string, string];
  rows?: number;
  columns?: number;
}> = ({ path, time, opacity = 0.9, speed = 2, colors = ["#539f9e", "#e9efda"], rows = 36, columns = 12 }) => {
  const [waterTint, foamTint] = colors;
  const [deep, foam] = useMemo(() => [new Color(waterTint), new Color(foamTint)], [waterTint, foamTint]);
  const geometry = useMemo(() => {
    const sheet = surface(columns, rows, (u, v) => path(u, v, 0), () => new Color());
    for (const name of ["position", "color", "normal"]) {
      const attribute = sheet.getAttribute(name);
      if (attribute instanceof BufferAttribute) attribute.setUsage(DynamicDrawUsage);
    }
    return sheet;
  }, [path, columns, rows]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => {
    const positions = geometry.getAttribute("position");
    const color = geometry.getAttribute("color");
    const uv = geometry.getAttribute("uv");
    const tint = new Color();
    for (let i = 0; i < positions.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      positions.setXYZ(i, ...path(u, v, time));
      const phase = 21 * Math.sqrt(v) - time * speed;
      const filament = (0.5 + 0.5 * Math.sin(27 * u + 0.8 * Math.cos(phase))) ** 1.8;
      const streak = Math.max(0, Math.sin(phase + u * 4.4) * Math.cos(50 * u + phase * 0.35));
      const white = Math.min(1, 0.27 * filament + 0.45 * streak + 0.44 * v + 0.15 * (1 - Math.sin(Math.PI * u)));
      tint.copy(deep).lerp(foam, white);
      color.setXYZ(i, tint.r, tint.g, tint.b);
    }
    positions.needsUpdate = true;
    color.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }, [geometry, path, deep, foam, speed, time]);
  return <mesh geometry={geometry}>
    <meshStandardMaterial side={DoubleSide} vertexColors color="#f6ffed" roughness={0.82} emissive="#8ec5be"
      emissiveIntensity={0.15} opacity={opacity} transparent={opacity < 1} depthWrite={opacity === 1} />
  </mesh>;
};
