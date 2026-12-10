import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ease, progress, rng, tween } from "../lib/motion";
import { fonts, palette } from "../theme";

/** Camera rig: a frame-driven crane shot rising out of the clouds toward the island. */
const CameraRig: React.FC = () => {
  const frame = useCurrentFrame();
  const { camera } = useThree();
  const p = progress(frame, 0, 400, ease.inOut);
  const angle = -0.55 + p * 0.5;
  const radius = 24 - p * 9.5;
  camera.position.set(Math.sin(angle) * radius, -1.2 + p * 3.6, Math.cos(angle) * radius);
  camera.lookAt(0, 4.6 - p * 0.9, 0);
  return null;
};

const toon = (color: string) => new THREE.MeshToonMaterial({ color });

const Island: React.FC = () => {
  const frame = useCurrentFrame();
  const bob = Math.sin(frame / 50) * 0.12;
  const leaves = useMemo(() => {
    const r = rng(9);
    return new Array(14).fill(0).map(() => [(r() - 0.5) * 2.4, 3.6 + r() * 1.6, (r() - 0.5) * 2.4, 0.8 + r() * 0.6] as const);
  }, []);
  const rocks = useMemo(() => {
    const r = rng(4);
    return new Array(7).fill(0).map(() => [(r() - 0.5) * 12, -1 + r() * 4, (r() - 0.5) * 10, 0.2 + r() * 0.45, r() * 6] as const);
  }, []);
  const mats = useMemo(
    () => ({
      rock: toon("#8C6E5A"),
      rockDark: toon("#5E4A44"),
      grass: toon("#7FB069"),
      trunk: toon("#6B4A3A"),
      leaf: toon("#4C8A4F"),
      leafLight: toon("#8DBE6A"),
      wall: toon("#F3E6CC"),
      roof: toon("#C65D4A"),
      window: new THREE.MeshBasicMaterial({ color: "#FFD27A" }),
      water: new THREE.MeshBasicMaterial({ color: "#E4F6FC", transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
      mist: new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.55 }),
    }),
    [],
  );
  return (
    <group position={[0, bob, 0]}>
      <mesh material={mats.rock} position={[0, -0.9, 0]} scale={[1, 0.55, 1]}>
        <dodecahedronGeometry args={[3.7, 1]} />
      </mesh>
      <mesh material={mats.rockDark} position={[0.3, -2.6, 0.2]} scale={[1, 0.9, 1]} rotation={[0.2, 0.6, 0.1]}>
        <dodecahedronGeometry args={[2.3, 0]} />
      </mesh>
      <mesh material={mats.rock} position={[0.5, -4.1, 0.3]} rotation={[Math.PI, 0.4, 0]}>
        <coneGeometry args={[1.3, 2.4, 6]} />
      </mesh>
      <mesh material={mats.rockDark} position={[-1.4, -1.9, 1.2]} rotation={[0.4, 1.2, 0]}>
        <dodecahedronGeometry args={[1.3, 0]} />
      </mesh>
      <mesh material={mats.grass} position={[0, 0.85, 0]}>
        <cylinderGeometry args={[3.75, 3.6, 0.5, 18]} />
      </mesh>
      {/* Great tree */}
      <mesh material={mats.trunk} position={[-0.6, 2.2, -0.4]}>
        <cylinderGeometry args={[0.28, 0.5, 2.8, 8]} />
      </mesh>
      {leaves.map(([x, y, z, s], i) => (
        <mesh key={i} material={i % 3 === 0 ? mats.leafLight : mats.leaf} position={[x - 0.6, y, z - 0.4]}>
          <icosahedronGeometry args={[s, 1]} />
        </mesh>
      ))}
      {/* Cottage with a lit window */}
      <group position={[1.7, 1.45, 1.1]} rotation={[0, -0.5, 0]}>
        <mesh material={mats.wall}>
          <boxGeometry args={[1.2, 0.9, 1]} />
        </mesh>
        <mesh material={mats.roof} position={[0, 0.75, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[0.98, 0.7, 4]} />
        </mesh>
        <mesh material={mats.window} position={[0, 0, 0.51]}>
          <planeGeometry args={[0.32, 0.32]} />
        </mesh>
      </group>
      {/* Waterfall spilling over the edge */}
      <mesh material={mats.water} position={[-2.55, -1.9, 2.35]} rotation={[0, 0.8, 0]}>
        <planeGeometry args={[0.45, 5.2]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={`mist${i}`} material={mats.mist} position={[-2.6 + Math.sin(frame / 30 + i) * 0.2, -4.6 - i * 0.25, 2.4 + i * 0.1]} scale={0.35 + i * 0.12}>
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
      ))}
      {rocks.map(([x, y, z, s, rot], i) => (
        <mesh key={i} material={mats.rock} position={[x, y + Math.sin(frame / 40 + rot) * 0.2, z]} rotation={[rot, rot, 0]}>
          <dodecahedronGeometry args={[s, 0]} />
        </mesh>
      ))}
    </group>
  );
};

const CloudSea: React.FC = () => {
  const frame = useCurrentFrame();
  const puffs = useMemo(() => {
    const r = rng(21);
    const out: [number, number, number, number][] = [];
    for (let i = 0; i < 160; i++) {
      const a = r() * Math.PI * 2;
      const d = 7 + r() * 34;
      out.push([Math.cos(a) * d, -5.5 + r() * 1.6, Math.sin(a) * d, 1.4 + r() * 2.6]);
    }
    // Foreground puffs the camera rises through.
    for (let i = 0; i < 18; i++) out.push([(r() - 0.5) * 18, -2.5 + r() * 2.5, 14 + r() * 8, 1.2 + r() * 1.6]);
    return out;
  }, []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#FFFFFF", emissive: "#F7E4DA", emissiveIntensity: 0.75 }), []);
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 2), []);
  return (
    <group rotation={[0, frame / 2400, 0]}>
      {puffs.map(([x, y, z, s], i) => (
        <mesh key={i} geometry={geo} material={mat} position={[x, y, z]} scale={[s * 1.3, s * 0.85, s * 1.1]} />
      ))}
    </group>
  );
};

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const word = "Ghibli Explorer";
  const sub = progress(frame, 150, 50);
  const out = 1 - progress(frame, 372, 30, ease.in);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: out }}>
      <div style={{ transform: `translateY(${-300 + tween(frame, 372, 30, 0, -30, ease.in)}px)`, textAlign: "center" }}>
        <div style={{ fontFamily: fonts.body, fontWeight: 800, letterSpacing: 9, fontSize: 24, color: "#6B4A3A", opacity: progress(frame, 70, 40), textTransform: "uppercase" }}>
          A web application proposal
        </div>
        <div style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: 168, color: palette.ink, lineHeight: 1.1, textShadow: "0 6px 40px rgba(255,240,220,0.9)" }}>
          {word.split("").map((ch, i) => {
            const p = progress(frame, 80 + i * 4, 45, ease.back);
            return (
              <span key={i} style={{ display: "inline-block", opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 40}px) rotate(${(1 - p) * (i % 2 ? 6 : -6)}deg)` }}>
                {ch === " " ? " " : ch}
              </span>
            );
          })}
        </div>
        <div style={{ fontFamily: fonts.display, fontStyle: "italic", fontSize: 40, color: palette.inkSoft, opacity: sub, transform: `translateY(${(1 - sub) * 16}px)` }}>
          Studio Ghibli films, explored through algorithms & data structures
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const Journey: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const fadeIn = progress(frame, 0, 45, ease.inOut);
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #7DB4E0 0%, #CFE3EE 42%, #FCE3C6 70%, #F8C9A8 100%)" }}>
      <ThreeCanvas width={width} height={height} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }} camera={{ fov: 40, near: 0.1, far: 200 }}>
        <fog attach="fog" args={["#FBEDE4", 30, 70]} />
        <hemisphereLight args={["#FFF4E0", "#8FA6C8", 1.1]} />
        <directionalLight position={[-8, 10, 6]} intensity={2.2} color="#FFE2B8" />
        <CameraRig />
        <Island />
        <CloudSea />
      </ThreeCanvas>
      <TitleCard />
      <AbsoluteFill style={{ background: "#FCEBD8", opacity: 1 - fadeIn }} />
    </AbsoluteFill>
  );
};
