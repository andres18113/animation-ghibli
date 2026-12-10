import { useEffect, useMemo } from "react";
import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute,
  InstancedMesh, NormalBlending, Object3D, ShaderMaterial, Vector3,
} from "three";
import { rng } from "../video/lib/motion";
import { DOCK, GREAT_TREE, LAKE, dockLights, lakeDistance, lakeRadius, terrainHeight } from "./landmarks";
import { atmosphere, type PaintUniforms } from "./paint";
import { cameraAt } from "./shots";

const pointVertex = /* glsl */ `
  attribute vec2 phase;
  uniform float filmTime, fireflyAmount, lampAmount, pointKind;
  varying float opacity;
  void main() {
    vec3 world = position;
    float time = filmTime * (.57 + phase.y * .78) + phase.x;
    float size = 2.;
    if (pointKind < .5) {
      world.x += 1.8 * sin(time * .43) + .31 * sin(time * 1.85);
      world.y += .59 * sin(time * .69);
      world.z += 1.1 * cos(time * .49);
      opacity = (1. - min(1., fireflyAmount * 1.65)) * (.21 + .28 * sin(time * .54) * sin(time * .54));
      size = 2.3;
    } else if (pointKind < 1.5) {
      world.xz += vec2(sin(time * 1.16), cos(time * .79)) * 1.7;
      world.y += .38 * sin(time * 1.51);
      opacity = fireflyAmount * (.17 + .91 * pow(max(0.,sin(time * 2.16)),3.));
      size = 4.9;
    } else {
      opacity = lampAmount * (.46 + .038 * sin(filmTime * 8.1 + phase.x));
      world += normalize(cameraPosition - world) * .39;
      size = 28.5;
    }
    vec4 view = viewMatrix * vec4(world,1.);
    opacity *= 1. - smoothstep(28.,104.,-view.z);
    gl_PointSize = clamp(size * 24. / max(1.,-view.z), 1., pointKind > 1.5 ? 75. : 8.);
    gl_Position = projectionMatrix * view;
  }
`;

const pointFragment = /* glsl */ `
  uniform float pointKind;
  varying float opacity;
  void main() {
    vec2 uv = gl_PointCoord - .5;
    float r = length(uv * vec2(1.,pointKind < .5 ? 1.32 : 1.));
    float disc = 1. - smoothstep(.036,.47,r);
    float halo = disc * disc;
    float core = pow(halo,5.);
    vec3 color = vec3(.94,.83,.48);
    if (pointKind > .5) color = vec3(.64,1.02,.26) + vec3(.53,.22,.15) * core;
    if (pointKind > 1.5) color = vec3(1.45,.61,.16) + vec3(.32,.32,.12) * core;
    gl_FragColor = vec4(color, opacity * halo);
    #include <colorspace_fragment>
  }
`;

const birdVertex = /* glsl */ `
  uniform float filmTime;
  varying vec3 birdWorld;
  varying float belly;
  void main() {
    vec3 p = position;
    float phase = instanceMatrix[3].z * .84;
    float beat = max(0., sin(filmTime * 2.1 + phase)) * .84 + .16;
    p.y += abs(p.x) * sin(filmTime * 13.2 + phase) * beat * .47;
    belly = clamp(.55 + p.y * .8,0.,1.);
    vec4 w = instanceMatrix * vec4(p,1.);
    birdWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const birdFragment = /* glsl */ `
  varying vec3 birdWorld;
  varying float belly;
  ${atmosphere}
  void main() {
    vec3 color = mix(vec3(.079,.098,.141),vec3(.27,.26,.23),belly);
    gl_FragColor = vec4(atmospheric(color,birdWorld),1.);
    #include <colorspace_fragment>
  }
`;

function pointGeometry(kind: number) {
  const positions: number[] = [];
  const phases: number[] = [];
  const random = rng(971 + kind * 301);
  const put = (x: number, y: number, z: number) => {
    positions.push(x, y, z);
    phases.push(random() * 41, random());
  };
  if (kind === 0) {
    for (const [x, z, radius, count] of [[46, 47, 25, 105], [-38, 25, 24, 39], [5, 30, 14, 31]]) {
      for (let i = 0; i < count; i++) {
        const a = random() * 6.283;
        const r = Math.sqrt(random()) * radius;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        put(px, terrainHeight(px, pz) + 0.4 + random() * 3.6, pz);
      }
    }
  } else if (kind === 1) {
    for (let i = 0; i < 250; i++) {
      let x: number, z: number;
      if (i < 166) {
        const angle = .10 + 3.73 * random();
        const rim = lakeRadius(angle) * (.85 + .19 * random());
        x = LAKE.x + 29 * Math.cos(angle) * rim;
        z = LAKE.z + 19.5 * Math.sin(angle) * rim;
      } else {
        const aroundDock = i < 222;
        const center = aroundDock ? DOCK : GREAT_TREE;
        const a = random() * 6.283;
        const r = (aroundDock ? 9 : 13) * Math.sqrt(random());
        x = center.x + Math.cos(a) * r;
        z = center.z - (aroundDock ? 1.9 : 0) + Math.sin(a) * r * .64;
      }
      if (lakeDistance(x,z) < .79 && i % 4 !== 0) continue;
      put(x,Math.max(-.32,terrainHeight(x,z)) + .36 + 1.52 * random(),z);
    }
  } else {
    dockLights().forEach(([x, y, z]) => put(x, y, z));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("phase", new Float32BufferAttribute(phases, 2));
  return geometry;
}

const flights = [
  { start: 1.15, end: 4.9, depth: 90, height: .22, count: 5, direction: 1 },
  { start: 11.8, end: 16.1, depth: 118, height: .255, count: 6, direction: -1 },
  { start: 29.8, end: 36.3, depth: 73, height: .29, count: 7, direction: 1 },
];

function makeBirds(uniforms: PaintUniforms) {
  const geometry = new BufferGeometry();
  const positions = [0,.019,.32, -.11,0,.02, 0,-.027,-.35, .11,0,.02];
  const triangles = [0,1,2,0,2,3];
  for (const side of [-1, 1]) {
    const a = positions.length / 3;
    positions.push(side * .085,0,.10, side * .48,.085,.22, side * .94,.019,-.14,
      side * .60,-.004,-.12, side * .19,-.025,-.15);
    triangles.push(a,a + 1,a + 4,a + 1,a + 3,a + 4,a + 1,a + 2,a + 3);
  }
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(triangles);
  const material = new ShaderMaterial({ uniforms, vertexShader: birdVertex, fragmentShader: birdFragment, side: DoubleSide });
  const mesh = new InstancedMesh(geometry, material, 7);
  mesh.frustumCulled = false;
  return mesh;
}

function Birds({ time, uniforms }: { time: number; uniforms: PaintUniforms }) {
  const birds = useMemo(() => makeBirds(uniforms), [uniforms]);
  const scratch = useMemo(() => new Object3D(), []);
  const flight = flights.find(({ start, end }) => time >= start && time <= end);
  useEffect(() => () => {
    birds.geometry.dispose();
    birds.material.dispose();
    birds.dispose();
  }, [birds]);
  if (flight) {
    const { start, end, depth, height, count, direction } = flight;
    const pose = cameraAt((start + end) / 2);
    const eye = new Vector3(...pose.position);
    const view = new Vector3(...pose.target).sub(eye).normalize();
    const lateral = new Vector3().crossVectors(view, new Vector3(0, 1, 0)).normalize();
    const up = new Vector3().crossVectors(lateral, view).normalize();
    const width = Math.tan(pose.fov * Math.PI / 360) * (16 / 9) * depth;
    const u = (time - start) / (end - start);
    birds.count = count;
    for (let i = 0; i < count; i++) {
      const offset = i === 0 ? 0 : (i - 1) * 2.77;
      const x = (u * 2.65 - 1.27) * width * direction - offset * direction;
      const y = height * depth + Math.sin(u * Math.PI + i * .25) * 2.3 + (i % 2 ? -1 : 1) * offset * .28;
      scratch.position.copy(eye).addScaledVector(view, depth + i * 2).addScaledVector(lateral, x).addScaledVector(up, y);
      scratch.rotation.set(0, Math.atan2(lateral.x * direction, lateral.z * direction), Math.sin(u * 8 + i) * .14);
      scratch.scale.setScalar(.71 + (i % 3) * .15);
      scratch.updateMatrix();
      birds.setMatrixAt(i, scratch.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
  }
  return <primitive object={birds} visible={Boolean(flight)} />;
}

export function Life({ uniforms, time, aboveClouds }: {
  uniforms: PaintUniforms; time: number; aboveClouds: boolean;
}) {
  const geometry = useMemo(() => [pointGeometry(0), pointGeometry(1), pointGeometry(2)], []);
  const materials = useMemo(() => geometry.map((_, kind) => new ShaderMaterial({
    uniforms: { ...uniforms, pointKind: { value: kind } }, vertexShader: pointVertex, fragmentShader: pointFragment,
    transparent: true, depthWrite: false, blending: kind === 0 ? NormalBlending : AdditiveBlending,
  })), [geometry, uniforms]);
  useEffect(() => () => {
    geometry.forEach((shape) => shape.dispose());
    materials.forEach((material) => material.dispose());
  }, [geometry, materials]);

  return <>
    <Birds uniforms={uniforms} time={time} />
    <group visible={!aboveClouds}>
      {geometry.map((shape, i) => <points key={i} geometry={shape} material={materials[i]} frustumCulled={false} />)}
    </group>
  </>;
}
