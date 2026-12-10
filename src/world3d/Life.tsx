import { useEffect, useMemo } from "react";
import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute,
  InstancedMesh, NormalBlending, Object3D, ShaderMaterial, Vector3,
} from "three";
import { rng } from "../video/lib/motion";
import { DOCK, GREAT_TREE, LAKE, WATER_LEVEL, dockLights, lakeRadius, terrainHeight } from "./landmarks";
import { atmosphere, type PaintUniforms } from "./paint";
import { cameraAt } from "./shots";

const pointVertex = /* glsl */ `
  attribute vec3 phase;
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
      world.xz += vec2(sin(time * 1.12),cos(time * .82)) * phase.z;
      world.y += .24 * phase.z * sin(time * 1.51);
      float blink = pow(.5 + .5 * sin(time * 2.06),4.);
      opacity = fireflyAmount * (.34 + .66 * blink);
      size = 6. + 3.4 * phase.y;
    } else {
      opacity = lampAmount * (.46 + .038 * sin(filmTime * 8.1 + phase.x));
      world += normalize(cameraPosition - world) * .39;
      size = 28.5;
    }
    vec4 view = viewMatrix * vec4(world,1.);
    opacity *= 1. - smoothstep(38.,104.,-view.z);
    if (pointKind > .5 && pointKind < 1.5) {
      gl_PointSize = clamp(size * 15. / max(1.,-view.z),6.,18.);
    } else {
      gl_PointSize = clamp(size * 24. / max(1.,-view.z),1.,pointKind > 1.5 ? 75. : 8.);
    }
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
    if (pointKind > .5 && pointKind < 1.5) {
      float hot = 1. - smoothstep(.04,.18,r);
      color = mix(vec3(1.17,.51,.12),vec3(2.75,1.87,.63),hot);
      halo = .37 * halo + .83 * hot;
    }
    if (pointKind > 1.5) color = vec3(1.45,.61,.16) + vec3(.32,.32,.12) * core;
    gl_FragColor = vec4(color,opacity * halo);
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
  const put = (x: number, y: number, z: number, drift = 1) => {
    positions.push(x,y,z);
    phases.push(random() * 41,random(),drift);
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
    // These points stay in world space. The dusk keyframe only guides the placement
    // of the low shore swarm and of the higher swarm visible above the overlay.
    const pose = cameraAt(2800 / 60);
    const eye = new Vector3(...pose.position);
    const forward = new Vector3(...pose.target).sub(eye).normalize();
    const right = new Vector3().crossVectors(forward,new Vector3(0,1,0)).normalize();
    const up = new Vector3().crossVectors(right,forward);
    const tanFov = Math.tan(pose.fov * Math.PI / 360);
    for (const [count,low] of [[112,true],[54,false]] as const) {
      let placed = 0;
      for (let attempt = 0; attempt < count * 12 && placed < count; attempt++) {
        const screenX = low ? -.18 + 1.06 * random() : -.87 + 1.72 * random();
        const screenY = low ? -.91 + .19 * random() : .76 + .19 * random();
        const depth = low ? 3.2 + 4.0 * random() : 6.5 + 10.3 * random();
        const point = eye.clone().addScaledVector(forward,depth)
          .addScaledVector(right,screenX * depth * tanFov * 16 / 9)
          .addScaledVector(up,screenY * depth * tanFov);
        const floor = Math.max(WATER_LEVEL,terrainHeight(point.x,point.z));
        if (point.y < floor + .25 || (low && Math.hypot(point.x - DOCK.x,point.z - DOCK.z) < 2.6)) continue;
        put(point.x,point.y,point.z,low ? .34 : .49);
        placed++;
      }
    }
    for (let i = 0; i < 100; i++) {
      let x: number, z: number;
      if (i < 78) {
        const angle = .18 + 3.38 * random();
        const rim = lakeRadius(angle) * (.70 + .28 * random());
        x = LAKE.x + 29 * Math.cos(angle) * rim;
        z = LAKE.z + 19.5 * Math.sin(angle) * rim;
      } else {
        const a = random() * 6.283, r = 13 * Math.sqrt(random());
        x = GREAT_TREE.x + Math.cos(a) * r;
        z = GREAT_TREE.z + Math.sin(a) * r * .64;
      }
      put(x,Math.max(WATER_LEVEL,terrainHeight(x,z)) + .44 + 1.9 * random(),z,.82);
    }
  } else {
    dockLights().forEach(([x, y, z]) => put(x, y, z));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("phase", new Float32BufferAttribute(phases, 3));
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
      {geometry.map((shape, i) => <points key={i} geometry={shape} material={materials[i]} frustumCulled={false} renderOrder={i === 1 ? 10 : 0} />)}
    </group>
  </>;
}
