import { smooth, terrainHeight, type Vec3 } from "../landmarks";
import { cameraAt } from "../shots";
import { ContactShadow, GrassTufts } from "./Grounding";
import { heights, Kitten, type Coat, type Pose } from "./Kitten";

type Resident = {
  x: number; z: number; coat: Coat; pose: Pose; seed: number; yaw: number; scale: number;
};

export const islandResidents = [
  { x: -12, z: 9, coat: "ginger", pose: "stand-tail-up", seed: 219, yaw: -.35, scale: 4.65 },
  { x: 12, z: 8, coat: "tuxedo", pose: "groom", seed: 246, yaw: -.65, scale: 4.35 },
] as const satisfies readonly Resident[];

export const valleyResidents = [
  { x: -38, z: 27, coat: "calico", pose: "sit", seed: 117, yaw: .32, scale: 1.85 },
  { x: -15, z: 24, coat: "greyTabby", pose: "loaf", seed: 158, yaw: .06, scale: 2.1 },
  { x: 22, z: 35, coat: "brown", pose: "stand-tail-up", seed: 182, yaw: -.6, scale: 1.8 },
  { x: 3, z: 34, coat: "siamese", pose: "groom", seed: 197, yaw: .24, scale: 1.32 },
] as const satisfies readonly Resident[];

export function ResidentKittens({ marks, time, eye = cameraAt(time).position, surface = terrainHeight }: {
  marks: readonly Resident[]; time: number; eye?: Vec3; surface?: (x: number, z: number) => number;
}) {
  return <>{marks.map(mark => {
    const { x, z, scale, yaw, seed } = mark;
    const y = surface(x, z);
    const at: Vec3 = [x, y, z];
    const pitch = Math.atan2(eye[1] - y, Math.hypot(eye[0] - x, eye[2] - z));
    const bearing = Math.atan2(eye[0] - x, eye[2] - z) - yaw;
    const turn = smooth(.25, .85, .5 + .5 * Math.sin(time * .59 + seed));
    const gaze = Math.atan2(Math.sin(bearing), Math.cos(bearing)) * turn * .48;
    const height = heights[mark.pose] * scale / 100;
    return <group key={seed} name={`resident-${seed}`}>
      <ContactShadow at={at} width={height * .72} depth={height * .85} yaw={yaw} surface={surface} />
      <GrassTufts at={at} radius={height * .49} height={height * .55} seed={seed} surface={surface} />
      <group position={[x, y - .04 * height, z]} scale={scale} rotation-y={yaw}>
        <Kitten {...mark} time={time} lookAt={[Math.sin(gaze), .45 * pitch, Math.cos(gaze)]} />
      </group>
    </group>;
  })}</>;
}
