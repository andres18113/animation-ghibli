import { useEffect, useMemo } from "react";
import {
  BackSide, BufferAttribute, BufferGeometry, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Object3D, ShaderMaterial,
  SphereGeometry,
} from "three";
import { rng } from "../video/lib/motion";
import { atmosphere, paintNoise, type PaintUniforms } from "./paint";

const skyVertex = /* glsl */ `
  varying vec3 ray;
  void main() {
    ray = position;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
    gl_Position.z = gl_Position.w;
  }
`;

const skyFragment = /* glsl */ `
  varying vec3 ray;
  uniform vec3 skyZenith, skyMid, skyHorizon, hazeColor, sunDir, sunColor;
  uniform float starAmount;
  ${paintNoise}
  void main() {
    vec3 d = normalize(ray);
    float elevation = d.y;
    vec2 az = normalize(d.xz + vec2(.00002, 0));
    float w = paintNoise(vec2(az.x * 9. + elevation * 13., az.y * 8.));
    float streak = paintNoise(vec2(az.x * 5., elevation * 89. + az.y * 9.));
    float strata = (w - .5) * .046 + (streak - .5) * .024;
    float h = elevation + strata;
    vec3 color = mix(skyHorizon, skyMid, smoothstep(-.025, .32, h));
    color = mix(color, skyZenith, smoothstep(.14, .82, h));
    color = mix(color, hazeColor, .85 * (1. - smoothstep(-.12, .065, elevation)));
    float offSun = 1. - max(dot(d, sunDir), 0.);
    float halo = .60 * exp(-offSun * 22.) + .27 * exp(-offSun * 5.5);
    float lightDisc = .92 * exp(-offSun * 1850.) + .28 * exp(-offSun * 235.);
    color += (halo + lightDisc) * sunColor * (1. - starAmount * .86);
    color *= 1. + .033 * (streak - .5) * (1. - smoothstep(.3, .8, elevation));
    if (starAmount > .015 && elevation > .04) {
      vec2 coords = d.xz / (1. + d.y) * 118.;
      vec2 cell = floor(coords);
      vec2 center = vec2(paintHash(cell + 7.), paintHash(cell + 19.)) * .64 + .18;
      float brightness = paintHash(cell + 47.);
      float radius = mix(.026, .075, brightness);
      float pin = (1. - smoothstep(radius*.38, radius + .05, length(fract(coords) - center)));
      color += vec3(.77,.83,1.) * pin * step(.962, brightness) * starAmount * smoothstep(.04,.23,elevation);
    }
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
  }
`;

const cloudVertex = /* glsl */ `
  uniform float filmTime;
  varying vec3 cloudWorld, puffNormal, cloudShape;
  attribute vec3 bankCenter;
  void main() {
    vec3 p = position * (1. + .09 * sin(position.x * 9. + position.y * 4.) * cos(position.z * 7. - position.y * 8.));
    vec4 world = instanceMatrix * vec4(p, 1.);
    float drift = filmTime * (.18 + .13 * sin(bankCenter.z * .031));
    world.x += drift;
    cloudWorld = world.xyz;
    cloudShape = (world.xyz - bankCenter - vec3(drift, 0., 0.)) * vec3(.62, 1.55, 1.);
    mat3 basis = mat3(instanceMatrix);
    vec3 scaleSquared = vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    puffNormal = basis * (position / scaleSquared);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const cloudFragment = /* glsl */ `
  varying vec3 cloudWorld, puffNormal, cloudShape;
  uniform vec3 sunDir, sunColor, skyMid, skyHorizon;
  uniform float starAmount;
  ${paintNoise}
  ${atmosphere}
  void main() {
    vec3 n = normalize(puffNormal);
    vec3 v = normalize(cameraPosition - cloudWorld);
    vec3 bank = normalize(cloudShape + vec3(.001, .004, 0));
    float edge = abs(dot(v, n));
    vec2 p = cloudWorld.xz * .37 + vec2(cloudWorld.y * .24,-cloudWorld.y *.42);
    float rag = paintNoise(p * 1.85);
    if (edge < .12 + rag * .17) discard;
    float wrinkle = paintNoise(p * .47);
    float facing = dot(normalize(mix(n, bank, .42)), sunDir) + (wrinkle - .5) * .26;
    float lit = smoothstep(-.02, .24, facing);
    float middle = smoothstep(-.67, -.33, facing);
    vec3 cool = mix(vec3(.30,.40,.58), skyMid * .55, starAmount * .72);
    vec3 halfTint = mix(vec3(.56,.70,.80), skyHorizon * .58, .17 + starAmount * .34);
    vec3 cream = mix(vec3(1.14,1.10,.97), sunColor * .8 + vec3(.1,.18,.32), .29 + starAmount * .44);
    vec3 color = mix(mix(cool, halfTint, middle), cream, lit);
    color *= .89 + .11 * smoothstep(-.4, .75, dot(n,bank)) + .07 * wrinkle;
    float forwardGlow = pow(max(dot(-v, sunDir), 0.), 5.);
    color += sunColor * (1. - smoothstep(.1,.72,edge)) * (.16 + .53 * forwardGlow) * (1. - starAmount * .67);
    vec3 hazed = atmospheric(color, cloudWorld);
    gl_FragColor = vec4(mix(hazed, color, .33), 1.);
    #include <colorspace_fragment>
  }
`;

const skyMountainsVertex = /* glsl */ `
  varying vec3 ridgeWorld;
  varying vec3 pigment;
  attribute vec3 ridgeColor;
  void main() {
    ridgeWorld = position;
    pigment = ridgeColor;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
  }
`;

const skyMountainsFragment = /* glsl */ `
  varying vec3 ridgeWorld, pigment;
  uniform vec3 sunColor;
  uniform float starAmount;
  ${paintNoise}
  ${atmosphere}
  void main() {
    float brush = paintNoise(ridgeWorld.xz * .16 + vec2(ridgeWorld.y * .31, ridgeWorld.y * .8));
    vec3 color = pigment * (.92 + .13 * brush) * mix(vec3(1.), vec3(.48,.52,.80), starAmount * .72);
    float distanceFade = smoothstep(162., 1040., length(cameraPosition - ridgeWorld));
    float foot = 1. - smoothstep(4., 101., ridgeWorld.y);
    color = mix(color, hazeColor, .20 + .53 * distanceFade + .19 * foot);
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
  }
`;

function mountainGeometry() {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const order = 176;
  const rings = [670, 515, 365];
  const elevations = [174, 126, 79];

  rings.forEach((radius, layer) => {
    const random = rng(922 + layer * 42);
    const phase = random() * Math.PI * 2;
    const baseIndex = positions.length / 3;
    const pigment = [[.34, .47, .64], [.25, .39, .53], [.19, .34, .41]][layer];
    for (let i = 0; i <= order; i++) {
      const angle = i % order / order * Math.PI * 2;
      const h = elevations[layer] * (
        .48 + .22 * Math.sin(angle * 5 + phase) + .13 * Math.cos(angle * 9 - phase)
        + .095 * Math.sin(angle * 17 + phase) + .045 * Math.sin(angle * 31 + phase)
        + .027 * Math.sin(angle * 59 + phase)
      );
      const distortion = 22 * Math.sin(7 * angle + phase) + 9 * Math.sin(19 * angle);
      for (let row = 0; row < 5; row++) {
        const r = radius + distortion + [0, -25, -48, -66, -95][row];
        const height = [h, h * .86, h * .59, h * .27, -15][row];
        positions.push(r * Math.sin(angle + row * 0.006), height, -r * Math.cos(angle + row * 0.006));
        const wash = .82 + row * .07 + .085 * Math.sin(angle * 18 + row * 1.7 + phase);
        colors.push(pigment[0] * wash, pigment[1] * wash, pigment[2] * wash);
      }
      if (i === 0) continue;
      for (let row = 0; row < 4; row++) {
        const n = baseIndex + i * 5 + row;
        indices.push(n, n - 5, n + 1, n + 1, n - 5, n - 4);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("ridgeColor", new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  return geometry;
}

type Bank = [x: number, y: number, z: number, width: number, rise: number, seed: number];

const valleyBanks: Bank[] = [
  [-123, 53, -295, 41, 18, 11], [68, 72, -306, 52, 24, 12],
  [181, 84, -253, 48, 22, 13], [-224, 91, -178, 43, 17, 14],
  [-54, 87, -492, 58, 24, 18], [-296, 76, -429, 66, 23, 16],
  [281, 93, -88, 66, 20, 17], [38, 79, -505, 54, 20, 19],
  [-152, 65, -211, 29, 14, 20], [121, 65, -231, 28, 11, 22],
  [103, 49, 210, 54, 12, 26], [228, 65, 197, 49, 18, 28],
  [43, 44, 280, 55, 12, 32],
];

const seaBanks: Bank[] = [
  [-65, 99, 1, 44, 16, 48], [55, 96, 5, 49, 16, 42],
  [-19, 91, -38, 58, 17, 43], [103, 101, -85, 51, 17, 44],
  [-106, 100, -100, 52, 20, 45], [12, 98, -124, 66, 13, 46],
  [-47, 102, -166, 52, 19, 47], [70, 100, -193, 55, 16, 49],
  [-10, 103, -225, 67, 16, 50], [-154, 105, -222, 76, 22, 51],
  [169, 105, -272, 80, 25, 52], [-76, 104, -307, 72, 17, 53],
  [54, 105, -336, 94, 18, 54], [-198, 105, -370, 93, 17, 55],
  [173, 106, -424, 84, 20, 56], [-41, 106, -457, 142, 23, 57],
];

function cloudMesh(banks: Bank[], uniforms: PaintUniforms, detail: number) {
  const transforms: Object3D[] = [];
  const centers: number[] = [];
  for (const [x, y, z, width, rise, seed] of banks) {
    const random = rng(seed);
    for (let i = 0; i < 13; i++) {
      const u = i < 7 ? i / 6 - .5 : (i - 7) / 5 - .53;
      const crown = i < 7 ? 0 : Math.sin((u + .53) * Math.PI) * .5 + .12;
      const puff = new Object3D();
      const scale = (0.78 + .47 * random()) * (1 - .45 * Math.abs(u));
      puff.position.set(x + u * width * 1.9, y + rise * (crown + random() * .22), z + (random() - .5) * width * .48);
      puff.scale.set((width * .30 + random() * 6) * scale, rise * .65 * scale, width * .34 * scale);
      puff.rotation.y = random() * 1.4;
      puff.updateMatrix();
      transforms.push(puff);
      centers.push(x, y, z);
    }
  }
  const geometry = new IcosahedronGeometry(1, detail);
  geometry.setAttribute("bankCenter", new InstancedBufferAttribute(new Float32Array(centers), 3));
  const material = new ShaderMaterial({ uniforms, vertexShader: cloudVertex, fragmentShader: cloudFragment });
  const mesh = new InstancedMesh(geometry, material, transforms.length);
  transforms.forEach((puff, i) => mesh.setMatrixAt(i, puff.matrix));
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius += 24;
  return mesh;
}


export function Sky({ uniforms, aboveClouds }: { uniforms: PaintUniforms; aboveClouds: boolean }) {
  const dome = useMemo(() => new SphereGeometry(1, 32, 16), []);
  const mountains = useMemo(mountainGeometry, []);
  const domeMaterial = useMemo(() => new ShaderMaterial({
    uniforms, vertexShader: skyVertex, fragmentShader: skyFragment, side: BackSide, depthWrite: false,
  }), [uniforms]);
  const mountainMaterial = useMemo(() => new ShaderMaterial({
    uniforms, vertexShader: skyMountainsVertex, fragmentShader: skyMountainsFragment,
  }), [uniforms]);
  const skyClouds = useMemo(() => valleyBanks.map((bank) => cloudMesh([bank], uniforms, 3)), [uniforms]);
  const cloudSea = useMemo(() => seaBanks.map((bank) => cloudMesh([bank], uniforms, 4)), [uniforms]);
  useEffect(() => () => {
    dome.dispose();
    mountains.dispose();
    domeMaterial.dispose();
    mountainMaterial.dispose();
    for (const bank of [...skyClouds, ...cloudSea]) {
      bank.geometry.dispose();
      bank.material.dispose();
      bank.dispose();
    }
  }, [dome, mountains, domeMaterial, mountainMaterial, skyClouds, cloudSea]);

  return <>
    <mesh geometry={dome} material={domeMaterial} frustumCulled={false} renderOrder={-100} />
    <mesh geometry={mountains} material={mountainMaterial} />
    <group visible={!aboveClouds}>
      {skyClouds.map((bank) => <primitive key={bank.uuid} object={bank} />)}
    </group>
    <group visible={aboveClouds}>
      {cloudSea.map((bank) => <primitive key={bank.uuid} object={bank} />)}
    </group>
  </>;
}
