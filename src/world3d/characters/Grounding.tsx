import { useCallback, useEffect, useMemo } from "react";
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshBasicMaterial } from "three";
import { rng } from "../../video/lib/motion";
import { terrainHeight, type Vec3 } from "../landmarks";
import { ModelBuilder, ModelMeshes, palette, tau, useModel } from "../props/model";

type Surface = (x: number, z: number) => number;

// Vertex alpha keeps the contact patch soft without a texture or a second render pass.
export function ContactShadow({ at, width, depth = width, yaw = 0, opacity = .35, surface }: {
  at: Vec3; width: number; depth?: number; yaw?: number; opacity?: number; surface?: Surface;
}) {
  const geometry = useMemo(() => {
    const disc = new BufferGeometry();
    const positions: number[] = [], colors: number[] = [], indices: number[] = [];
    const color = new Color("#252326");
    const segments = 20, rings = 5;
    for (let ring = 0; ring <= rings; ring++) {
      const radius = ring / rings;
      for (let side = 0; side < segments; side++) {
        const angle = tau * side / segments;
        const u = radius * width * Math.cos(angle), v = radius * depth * Math.sin(angle);
        const x = u * Math.cos(yaw) + v * Math.sin(yaw);
        const z = -u * Math.sin(yaw) + v * Math.cos(yaw);
        positions.push(x, (surface ? surface(at[0] + x, at[2] + z) - at[1] : 0) + .026, z);
        colors.push(color.r, color.g, color.b, (1 - radius * radius) ** 2);
        if (ring === 0) continue;
        const outer = ring * segments, inner = outer - segments, next = (side + 1) % segments;
        indices.push(inner + side, outer + side, outer + next, inner + side, outer + next, inner + next);
      }
    }
    disc.setAttribute("position", new Float32BufferAttribute(positions, 3));
    disc.setAttribute("color", new Float32BufferAttribute(colors, 4));
    disc.setIndex(indices);
    return disc;
  }, [at[0], at[1], at[2], width, depth, yaw, surface]);
  const material = useMemo(() => new MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true,
    polygonOffsetFactor: -1,
  }), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh position={at} geometry={geometry} material={material} material-opacity={opacity} />;
}

const grasses = ["#617e3e", "#436338", "#7d944b", "#9eaa58"];

export function GrassTufts({ at, radius, height, seed, surface = terrainHeight }: {
  at: Vec3; radius: number; height: number; seed: number; surface?: Surface;
}) {
  const [x, y, z] = at;
  const build = useCallback(() => {
    const model = new ModelBuilder(), random = rng(seed);
    for (let i = 0; i < 9; i++) {
      const angle = (i + random() * .55) * tau / 9;
      const r = radius * (.65 + .55 * random());
      const dx = r * Math.cos(angle), dz = r * Math.sin(angle);
      const dy = surface(x + dx, z + dz) - y - .025;
      for (let j = 0; j < 5; j++) {
        const blade = tau * random();
        const h = height * (.36 + .64 * random());
        const w = h * (.05 + .09 * random());
        const bx = dx + Math.cos(blade) * h * .2, bz = dz + Math.sin(blade) * h * .2;
        const bow = h * (.2 + .4 * random());
        const face = (cross: number, rise: number, bend: number) => [
          bx + cross * Math.cos(blade) + bend * Math.sin(blade),
          dy + rise,
          bz - cross * Math.sin(blade) + bend * Math.cos(blade),
        ];
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new Float32BufferAttribute([
          ...face(-w, 0, 0), ...face(w, 0, 0),
          ...face(w * .5, h * .56, bow * .4), ...face(-w * .45, h * .56, bow * .4),
          ...face(w * .25, h, bow),
        ], 3));
        geometry.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]);
        geometry.computeVertexNormals();
        model.add(geometry, palette(grasses, random), undefined, undefined, undefined, "twoSided");
      }
    }
    return model.finish();
  }, [x, y, z, radius, height, seed, surface]);
  const model = useModel(build);
  return <group position={at}><ModelMeshes model={model} /></group>;
}
