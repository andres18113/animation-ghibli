import React, { useEffect, useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Color } from "three";
import { Cottage } from "./Cottage";
import { Dock } from "./Dock";
import { FloatingIsland } from "./FloatingIsland";
import { GreatTree } from "./GreatTree";
import { Lantern } from "./Lantern";
import { Observatory } from "./Observatory";
import { PaperPlane } from "./PaperPlane";
import { StoneBridge } from "./StoneBridge";
import { WaterMill } from "./WaterMill";
import { surface, tau } from "./model";

const exhibits = [
  { label: "Great tree", Component: GreatTree, scale: 0.167, lift: 0, aimY: 16.5, facing: -0.19 },
  { label: "Floating island", Component: FloatingIsland, scale: 0.090, lift: 3.52, aimY: 4.95, facing: 0.08 },
  { label: "Observatory", Component: Observatory, scale: 0.239, lift: 0, aimY: 12.6, facing: -0.23 },
  { label: "Cottage", Component: Cottage, scale: 0.50, lift: 0, aimY: 3.79, facing: -0.39 },
  { label: "Water mill", Component: WaterMill, scale: 0.58, lift: 0.22, aimY: 2.65, facing: -1.08 },
  { label: "Stone bridge", Component: StoneBridge, scale: 0.58, lift: 0, aimY: 2.3, facing: Math.PI / 2 - 0.12 },
  { label: "Dock", Component: Dock, scale: 0.62, lift: 0, aimY: 1.43, facing: 0.68 },
  { label: "Lantern", Component: Lantern, scale: 2.54, lift: 0.14, aimY: 0.76, facing: 0.27 },
  { label: "Paper plane", Component: PaperPlane, scale: 7.3, lift: 1.17, aimY: 0.055, facing: -0.67 },
] as const;

const rowHeights = [7.10, 0.26, -6.84];
const labelRows = ["33.5%", "65.0%", "96.1%"];

const pitch = Math.atan2(30, 52);

const GrassGround: React.FC = () => {
  const ground = useMemo(() => {
    const base = new Color("#a7b383");
    const light = new Color("#c3c497");
    return surface(62, 52, (u, v) => [(u - 0.5) * 85, -0.07, (0.5 - v) * 99],
      (u, v) => base.clone().lerp(light, 0.38 + 0.17 * Math.sin(u * 15 + v * 22) +
        0.18 * Math.cos(u * 29 - v * 13) + 0.10 * Math.sin(u * 79 + v * 59)));
  }, []);
  useEffect(() => () => ground.dispose(), [ground]);
  return <mesh geometry={ground} receiveShadow><meshStandardMaterial vertexColors roughness={1} /></mesh>;
};

export const PropsLineup: React.FC<{ time: number; angle: number }> = ({ time, angle }) => (
  <>
    <hemisphereLight color="#e3eeff" groundColor="#a48067" intensity={1.43} />
    <directionalLight position={[-18, 28, 8]} color="#ffe2b5" intensity={2.35} castShadow
      shadow-mapSize={[2048, 2048]} shadow-camera-left={-25} shadow-camera-right={25}
      shadow-camera-top={38} shadow-camera-bottom={-31} shadow-camera-far={79}
      shadow-normalBias={0.022} shadow-bias={-0.00014} />
    <GrassGround />
    {exhibits.map(({ label, Component, scale, lift, aimY, facing }, i) => {
      const x = (i % 3 - 1) * 13.06 - (Component === WaterMill ? 0.65 : 0);
      const screenY = rowHeights[Math.floor(i / 3)];
      const groundZ = ((aimY * scale + lift) * Math.cos(pitch) - screenY) / Math.sin(pitch);
      return (
        <group key={label} position={[x, lift, groundZ]} rotation-y={facing + angle} scale={scale}>
          <Component time={time} windowGlow={0.66 + 0.3 * Math.sin(angle / 2) ** 2} />
        </group>
      );
    })}
  </>
);

export const PropsPreview: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const time = frame / fps;
  const angle = tau * frame / durationInFrames;
  return (
    <AbsoluteFill style={{ backgroundColor: "#bdc4a3" }}>
      <ThreeCanvas width={1920} height={1080} dpr={1} orthographic flat shadows
        camera={{ position: [0, 30, 52], rotation: [-pitch, 0, 0], zoom: 49, near: 1, far: 180 }}>
        <PropsLineup time={time} angle={angle} />
      </ThreeCanvas>
      {exhibits.map(({ label }, i) => (
        <div key={label} style={{
          position: "absolute", width: "33.333%", textAlign: "center", left: `${(i % 3) * 100 / 3}%`,
          top: labelRows[Math.floor(i / 3)], fontFamily: "Georgia, serif", fontSize: 23, color: "#354437",
          letterSpacing: 0.6,
        }}>{label}</div>
      ))}
    </AbsoluteFill>
  );
};
