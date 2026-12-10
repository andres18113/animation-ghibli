// STUB — replaced by the props workstream.
import React from "react";
import "@react-three/fiber";

export const GreatTree: React.FC<{ time?: number; windowGlow?: number }> = () => (
  <mesh position={[0, 15, 0]}>
    <sphereGeometry args={[18, 16, 12]} />
    <meshStandardMaterial color="#4C8A4F" />
  </mesh>
);
