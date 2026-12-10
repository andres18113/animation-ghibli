// STUB — workstream B replaces this file. Contract: see docs/WORLD_SPEC.md ("props").
import React from "react";

export const FloatingIsland: React.FC<{ time?: number; windowGlow?: number }> = () => (
  <mesh position={[0, 1, 0]}>
    <boxGeometry args={[2, 2, 2]} />
    <meshStandardMaterial color="#c9b8a0" />
  </mesh>
);
