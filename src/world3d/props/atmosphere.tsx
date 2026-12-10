import React, { useEffect, useMemo, useRef } from "react";
import { DataTexture, Group, LinearFilter, PlaneGeometry, Quaternion, RGBAFormat } from "three";
import { type Point } from "./model";

export type Puff = { at: Point; size: [number, number]; opacity: number; roll: number };

function makeCloudMask() {
  const width = 64;
  const rgba = new Uint8Array(width * width * 4);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const u = 2 * (x + 0.5) / width - 1;
      const v = 2 * (y + 0.5) / width - 1;
      const haze = Math.max(0, 1 - (u * u + v * v) ** 0.7);
      const texture = 0.84 + 0.1 * Math.sin(u * 13 + v * 9) + 0.06 * Math.sin(u * 25 - v * 23);
      const i = (y * width + x) * 4;
      rgba.set([255, 255, 255, Math.round(255 * haze ** 1.7 * texture)], i);
    }
  }
  const map = new DataTexture(rgba, width, width, RGBAFormat);
  map.magFilter = LinearFilter;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const Puffs: React.FC<{ puffs: Puff[]; color: string }> = ({ puffs, color }) => {
  const map = useMemo(makeCloudMask, []);
  const plane = useMemo(() => new PlaneGeometry(), []);
  const billboards = useRef<(Group | null)[]>([]);
  const parent = useMemo(() => new Quaternion(), []);
  const facing = useMemo(() => new Quaternion(), []);
  useEffect(() => () => {
    map.dispose();
    plane.dispose();
  }, [map, plane]);
  return <>
    {puffs.map(({ at, size, opacity, roll }, i) => (
      <group key={i} ref={(node) => { billboards.current[i] = node; }} position={at}>
        <mesh geometry={plane} scale={[...size, 1]} rotation-z={roll}
          onBeforeRender={(_renderer, _scene, camera) => {
            // Use the camera chosen for this draw even when the world updates it during its render loop.
            const billboard = billboards.current[i];
            if (!billboard?.parent) return;
            billboard.parent.getWorldQuaternion(parent);
            camera.getWorldQuaternion(facing);
            billboard.quaternion.copy(parent.invert().multiply(facing));
            billboard.updateMatrixWorld(true);
          }}>
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.18} map={map}
            transparent opacity={opacity} depthWrite={false} roughness={1} />
        </mesh>
      </group>
    ))}
  </>;
};

export const cycle = (value: number) => value - Math.floor(value);
