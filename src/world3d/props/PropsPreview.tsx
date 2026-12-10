import React, { useEffect, useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Color } from "three";
import { Cottage } from "./Cottage";
import { Dock } from "./Dock";
import { FloatingIsland } from "./FloatingIsland";
import { Lantern } from "./Lantern";
import { Observatory } from "./Observatory";
import { PaperPlane } from "./PaperPlane";
import { StoneBridge } from "./StoneBridge";
import { WaterMill } from "./WaterMill";
import { surface, tau } from "./model";

const exhibits = [
  { label: "Floating island", Component: FloatingIsland, scale: 0.147, lift: 0.92, center: 2.7, facing: 0.08 },
  { label: "Observatory", Component: Observatory, scale: 0.32, lift: 0, center: 3.34, facing: -0.23 },
  { label: "Cottage", Component: Cottage, scale: 0.69, lift: 0, center: 3.01, facing: -0.39 },
  { label: "Water mill", Component: WaterMill, scale: 0.58, lift: 0, center: 2.07, facing: -0.35 },
  { label: "Stone bridge", Component: StoneBridge, scale: 0.59, lift: 0, center: 1.48, facing: Math.PI / 2 - 0.12 },
  { label: "Dock", Component: Dock, scale: 0.66, lift: 0, center: 1.14, facing: 0.68 },
  { label: "Lantern", Component: Lantern, scale: 3.12, lift: 0.24, center: 2.40, facing: 0.27 },
  { label: "Paper plane", Component: PaperPlane, scale: 8.3, lift: 1.34, center: 0.83, facing: -0.67 },
] as const;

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
      shadow-camera-top={27} shadow-camera-bottom={-26} shadow-camera-far={79}
      shadow-normalBias={0.022} shadow-bias={-0.00014} />
    <GrassGround />
    {exhibits.map(({ label, Component, scale, lift, center, facing }, i) => {
      const x = (i % 4 - 1.5) * 9.52 - (Component === WaterMill ? 0.48 : 0);
      const screenY = i < 4 ? 4.94 : -5.00;
      const groundZ = ((center + lift) * Math.cos(pitch) - screenY) / Math.sin(pitch);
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
          position: "absolute", width: "25%", textAlign: "center", left: `${(i % 4) * 25}%`,
          top: i < 4 ? "51%" : "90.5%", fontFamily: "Georgia, serif", fontSize: 27, color: "#354437",
          letterSpacing: 0.6,
        }}>{label}</div>
      ))}
    </AbsoluteFill>
  );
};
