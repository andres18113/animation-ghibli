import { useFrame, useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { NoToneMapping, PerspectiveCamera, SRGBColorSpace, type DirectionalLight } from "three";
import { Ground } from "./Ground";
import { Life } from "./Life";
import { makePaintPost } from "./PaintPost";
import {
  BRIDGE, COTTAGE, COTTAGE_YAW, DOCK, ISLAND, MILL, OBSERVATORY, dockLights, riverX, terrainHeight,
} from "./landmarks";
import { createPaintUniforms, paintStandardMaterials, setPaintLighting } from "./paint";
import { Cottage } from "./props/Cottage";
import { Dock } from "./props/Dock";
import { FloatingIsland } from "./props/FloatingIsland";
import { Lantern } from "./props/Lantern";
import { Observatory } from "./props/Observatory";
import { PaperPlane } from "./props/PaperPlane";
import { StoneBridge } from "./props/StoneBridge";
import { WaterMill } from "./props/WaterMill";
import {
  CAMERA_FAR, CAMERA_NEAR, FILM_HEIGHT, FILM_WIDTH, RETURN, cameraAt, lightingAt,
  planeFlyingAt, planePositionAt, shotIndexAt,
} from "./shots";
import { Sky } from "./Sky";
import { Vegetation } from "./Vegetation";

function Valley({ time }: { time: number }) {
  const uniforms = useMemo(createPaintUniforms, []);
  const sun = useRef<DirectionalLight>(null);
  const { gl, scene, camera, size } = useThree();
  const post = useMemo(() => makePaintPost(gl, scene, camera), [gl, scene, camera]);
  useLayoutEffect(() => post.resize(size.width, size.height), [post, size.width, size.height]);
  useEffect(() => () => post.dispose(), [post]);
  const light = lightingAt(time);
  const pose = cameraAt(time);
  const shot = shotIndexAt(time);
  const glow = light.windowGlow;
  const intro = shot === 0;
  const plane = planePositionAt(time);
  const before = planePositionAt(time - .006);
  const after = planePositionAt(time + .006);
  const planeDx = after[0] - before[0];
  const planeDy = after[1] - before[1];
  const planeDz = after[2] - before[2];
  const planeYaw = Math.atan2(planeDx, planeDz);
  const planePitch = -Math.atan2(planeDy, Math.hypot(planeDx, planeDz));
  const bridgeYaw = Math.atan((riverX(BRIDGE.z + 1) - riverX(BRIDGE.z - 1)) / 2);
  const dockY = terrainHeight(DOCK.x, DOCK.z);
  const lights = useMemo(dockLights, []);
  const [lampX, lampY, lampZ] = lights[3];

  useFrame(() => {
    const perspective = camera as PerspectiveCamera;
    perspective.position.set(...pose.position);
    perspective.lookAt(...pose.target);
    perspective.fov = pose.fov;
    perspective.aspect = FILM_WIDTH / FILM_HEIGHT;
    perspective.updateProjectionMatrix();
    perspective.updateMatrixWorld();
    setPaintLighting(uniforms, light, time);
    sun.current?.color.copy(uniforms.sunColor.value);
    uniforms.lampPosition.value.set(...lights[1]);
  }, -10);

  useFrame(() => {
    paintStandardMaterials(scene, uniforms);
    post.render(light.exposure);
  }, 1);

  return <>
    <ambientLight color="#d5e0ff" intensity={light.ambient * .72} />
    <directionalLight ref={sun} position={[light.sunDir[0] * 80, light.sunDir[1] * 80, light.sunDir[2] * 80]} intensity={light.sunlight} />
    <Sky uniforms={uniforms} aboveClouds={intro} />
    <Life uniforms={uniforms} time={time} aboveClouds={intro} />
    <group visible={intro} position={ISLAND} rotation-y={-.35 + Math.sin(time * .10) * .024}>
      <FloatingIsland time={time} windowGlow={glow} />
    </group>
    <group visible={!intro}>
      <Ground uniforms={uniforms} />
      <Vegetation uniforms={uniforms} shot={shot} />
      <group position={[COTTAGE.x, terrainHeight(COTTAGE.x, COTTAGE.z), COTTAGE.z]} rotation-y={COTTAGE_YAW}>
        <Cottage time={time} windowGlow={glow} />
      </group>
      <group position={[OBSERVATORY.x, terrainHeight(OBSERVATORY.x, OBSERVATORY.z), OBSERVATORY.z]} rotation-y={-.12}>
        <Observatory time={time} windowGlow={glow} />
      </group>
      <group position={[MILL.x, terrainHeight(MILL.x, MILL.z), MILL.z]} rotation-y={.24}>
        <WaterMill time={time} windowGlow={glow} />
      </group>
      <group position={[BRIDGE.x, terrainHeight(BRIDGE.x, BRIDGE.z), BRIDGE.z]} rotation-y={bridgeYaw}>
        <StoneBridge time={time} windowGlow={glow} />
      </group>
      <group position={[DOCK.x, dockY, DOCK.z]} rotation-y={Math.PI}>
        <Dock time={time} windowGlow={glow} />
      </group>
      <group position={[lampX, lampY - .76, lampZ]}>
        <Lantern time={time} windowGlow={glow} />
      </group>
      <group visible={planeFlyingAt(time)} position={plane} rotation={[planePitch, planeYaw, .15 * Math.sin(time * 6), "YXZ"]} scale={time >= RETURN[0] ? .66 : 1.25}>
        <PaperPlane time={time} windowGlow={0} />
      </group>
    </group>
  </>;
}

export function World3D() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return <AbsoluteFill>
    <ThreeCanvas width={FILM_WIDTH} height={FILM_HEIGHT} dpr={1}
      camera={{ near: CAMERA_NEAR, far: CAMERA_FAR, fov: 45 }}
      gl={{ antialias: false, alpha: false, toneMapping: NoToneMapping, outputColorSpace: SRGBColorSpace }}
      style={{ pointerEvents: "none" }}>
      <Valley time={frame / fps} />
    </ThreeCanvas>
  </AbsoluteFill>;
}
