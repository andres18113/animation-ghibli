import { useFrame, useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { NoToneMapping, Object3D, PCFShadowMap, PerspectiveCamera, SRGBColorSpace, type DirectionalLight, type Group, type Mesh } from "three";
import { Ground } from "./Ground";
import { Life } from "./Life";
import { Lakeshore } from "./Lakeshore";
import { makePaintPost } from "./PaintPost";
import { RearWindows } from "./RearWindows";
import {
  BRIDGE, COTTAGE, COTTAGE_YAW, DOCK, GREAT_TREE, ISLAND, MILL, OBSERVATORY, dockLights, riverX, terrainHeight, type Vec3,
} from "./landmarks";
import { createPaintUniforms, makeCanopyDepth, paintStandardMaterials, setPaintLighting } from "./paint";
import { Cottage } from "./props/Cottage";
import { Dock } from "./props/Dock";
import { FloatingIsland } from "./props/FloatingIsland";
import { GreatTree } from "./props/GreatTree";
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
import { CONTACT_SPAN, makeValleyTrees, MIRROR_RISE_SPAN, Vegetation } from "./Vegetation";

const shadowBounds: readonly { center: Vec3; width: number; height: number }[] = [
  { center: ISLAND, width: 48, height: 35 },
  { center: [-3, 12, -22], width: 110, height: 83 },
  { center: [4, 6, 21], width: 57, height: 43 },
  { center: [29, 6, 24], width: 81, height: 54 },
  { center: [-74, 3, -40], width: 66, height: 44 },
  { center: [-17, 16, 2], width: 96, height: 55 },
];

function Valley({ time }: { time: number }) {
  const uniforms = useMemo(createPaintUniforms, []);
  const sun = useRef<DirectionalLight>(null);
  const greatTree = useRef<Group>(null);
  const shadowTarget = useMemo(() => new Object3D(), []);
  const canopyDepth = useMemo(() => makeCanopyDepth(uniforms), [uniforms]);
  const trees = useMemo(makeValleyTrees, []);
  useEffect(() => () => {
    canopyDepth.dispose();
    trees.contacts.dispose();
    trees.lakeMirror.dispose();
  }, [canopyDepth, trees]);
  useLayoutEffect(() => {
    greatTree.current?.traverse((node) => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  }, []);
  const { gl, scene, camera, size } = useThree();
  const post = useMemo(() => makePaintPost(gl, scene, camera), [gl, scene, camera]);
  useLayoutEffect(() => post.resize(size.width, size.height), [post, size.width, size.height]);
  useLayoutEffect(() => paintStandardMaterials(scene, uniforms, canopyDepth), [scene, uniforms, canopyDepth]);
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
    uniforms.millShot.value = Number(shot === 2);
    if (sun.current) {
      const { center, width, height } = shadowBounds[shot];
      shadowTarget.position.set(...center);
      sun.current.position.copy(shadowTarget.position).addScaledVector(uniforms.sunDir.value, 155);
      sun.current.color.copy(uniforms.sunColor.value);
      const shadowCamera = sun.current.shadow.camera;
      if (shadowCamera.right !== width || shadowCamera.top !== height) {
        shadowCamera.left = -width;
        shadowCamera.right = width;
        shadowCamera.bottom = -height;
        shadowCamera.top = height;
        shadowCamera.near = 32;
        shadowCamera.far = 305;
        shadowCamera.updateProjectionMatrix();
      }
    }
    uniforms.lampPosition.value.set(...lights[1]);
    uniforms.lakeLamps.value.forEach((position, index) => position.set(...lights[index]));
  }, -10);

  useFrame(() => post.render(light.exposure), 1);

  return <>
    <ambientLight color="#d5e0ff" intensity={light.ambient * .72} />
    <primitive object={shadowTarget} />
    <directionalLight ref={sun} target={shadowTarget} intensity={light.sunlight} castShadow={!intro}
      shadow-mapSize={[2048, 2048]} shadow-bias={-.00026} shadow-normalBias={.105} shadow-radius={2.4} />
    <Sky uniforms={uniforms} aboveClouds={intro} />
    <Life uniforms={uniforms} time={time} aboveClouds={intro} />
    <group visible={intro} position={ISLAND} rotation-y={-.35 + Math.sin(time * .10) * .024}>
      <FloatingIsland time={time} windowGlow={glow} />
    </group>
    <group visible={!intro}>
      <Ground uniforms={uniforms} contactMap={trees.contacts} contactSpan={CONTACT_SPAN}
        lakeMirror={trees.lakeMirror} mirrorRiseSpan={MIRROR_RISE_SPAN} />
      <Lakeshore />
      <Vegetation uniforms={uniforms} shot={shot} trees={trees.group} />
      <group ref={greatTree} visible={shot !== 2} position={[GREAT_TREE.x, terrainHeight(GREAT_TREE.x, GREAT_TREE.z), GREAT_TREE.z]}>
        <GreatTree time={time} windowGlow={glow} />
      </group>
      <group position={[COTTAGE.x, terrainHeight(COTTAGE.x, COTTAGE.z), COTTAGE.z]} rotation-y={COTTAGE_YAW}>
        <Cottage time={time} windowGlow={glow} />
        <RearWindows glow={glow} />
      </group>
      <group position={[OBSERVATORY.x, terrainHeight(OBSERVATORY.x, OBSERVATORY.z), OBSERVATORY.z]} rotation-y={-.12}>
        <Observatory time={time} windowGlow={glow} />
      </group>
      <group position={[MILL.x, terrainHeight(MILL.x, MILL.z), MILL.z]} rotation-y={.24}>
        <WaterMill time={time} windowGlow={glow} />
        <RearWindows mill glow={glow} />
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
    <ThreeCanvas width={FILM_WIDTH} height={FILM_HEIGHT} dpr={1} shadows={{ type: PCFShadowMap }}
      camera={{ near: CAMERA_NEAR, far: CAMERA_FAR, fov: 45 }}
      gl={{ antialias: false, alpha: false, toneMapping: NoToneMapping, outputColorSpace: SRGBColorSpace }}
      style={{ pointerEvents: "none" }}>
      <Valley time={frame / fps} />
    </ThreeCanvas>
  </AbsoluteFill>;
}
