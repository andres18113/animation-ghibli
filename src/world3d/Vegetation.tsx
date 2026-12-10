import { useEffect, useLayoutEffect, useMemo } from "react";
import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DataTexture, DoubleSide, Group, IcosahedronGeometry, LinearFilter, RedFormat,
  InstancedMesh, MeshStandardMaterial, Object3D, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, type Material,
} from "three";
import { rng } from "../video/lib/motion";
import { footpathDistance, groundPoint } from "./Ground";
import {
  COTTAGE, DOCK, GREAT_TREE, MILL, OBSERVATORY, WATER_LEVEL,
  lakeDistance, riverDistance, riverX, terrainHeight,
} from "./landmarks";
import { atmosphere, paintLighting, type PaintUniforms } from "./paint";
import { cameraAt, SHOT_BOUNDARIES } from "./shots";

type Stamp = { object: Object3D; color: Color };
type Species = "oak" | "cypress" | "thicket" | "fruit";
type Plant = [x: number, z: number, size: number, species: Species, seed: number];
type Contact = [x: number, z: number, width: number, depth: number, strength: number];

const crowns: Record<Species, string[]> = {
  oak: ["#234737", "#39653a", "#4b803e", "#659447", "#84a84c", "#a4bb54"],
  cypress: ["#12392f", "#215742", "#306e4c", "#438653", "#579354", "#76ad63"],
  thicket: ["#204534", "#355d39", "#4d793d", "#669044", "#81a04f", "#a2af59"],
  fruit: ["#3b5635", "#5d7d46", "#78974a", "#a0af56", "#b6c766", "#e5c799"],
};
const barkColors = ["#684737", "#79563e", "#89664a", "#70533f", "#765945"];
const up = new Vector3(0, 1, 0);

function stamp(position: Vector3, scale: Vector3, pigment: string, yaw = 0, roll = 0): Stamp {
  const object = new Object3D();
  object.position.copy(position);
  object.scale.copy(scale);
  object.rotation.set(roll, yaw, .65 * roll, "YXZ");
  object.updateMatrix();
  return { object, color: new Color(pigment) };
}

function batch(geometry: BufferGeometry, material: Material, stamps: Stamp[], padding = 0) {
  const mesh = new InstancedMesh(geometry, material, stamps.length);
  stamps.forEach(({ object, color }, i) => {
    mesh.setMatrixAt(i, object.matrix);
    mesh.setColorAt(i, color);
  });
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius += padding;
  return mesh;
}

function timber(stamps: Stamp[], from: Vector3, to: Vector3, radius: number, pigment: string) {
  const length = from.distanceTo(to);
  const object = new Object3D();
  object.position.copy(from).lerp(to, .5);
  object.quaternion.setFromUnitVectors(up, to.clone().sub(from).normalize());
  object.scale.set(radius, length, radius);
  object.updateMatrix();
  stamps.push({ object, color: new Color(pigment) });
}

function tree([x, z, height, species, seed]: Plant, branches: Stamp[], leaves: Stamp[], distant: boolean) {
  const random = rng(seed);
  const colors = crowns[species];
  const ground = groundPoint(x, z, -.105);
  const cypress = species === "cypress";
  const shrub = species === "thicket";
  const fruit = species === "fruit";
  const yaw = random() * Math.PI * 2;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const at = (dx: number, y: number, dz: number) => ground.clone().add(new Vector3(
    height * (dx * cos + dz * sin), height * y, height * (dz * cos - dx * sin),
  ));
  const trunk = height * (cypress ? .052 : fruit ? .073 : .091);
  const knee = at(.025, .12, -.021);
  const shoulder = at(-.031, .30, .018);
  const fork = at(.032, .51, -.027);
  timber(branches, ground, knee, trunk * 1.32, barkColors[0]);
  timber(branches, knee, shoulder, trunk, barkColors[2]);
  timber(branches, shoulder, fork, trunk * .76, barkColors[1]);

  const puff = (dx: number, y: number, dz: number, width: number, tall: number, tone: number) => {
    const index = Math.min(colors.length - 1, Math.max(0, tone - Number(distant) + Number(random() > .72)));
    const radius = height * width;
    leaves.push(stamp(at(dx, y, dz), new Vector3(radius, radius * tall, radius * (.73 + .35 * random())),
      colors[index], random() * 6.28, (random() - .5) * .74));
  };

  if (cypress) {
    timber(branches, fork, at(.02, .91, 0), trunk * .54, barkColors[0]);
    const levels = distant ? 4 : 5;
    for (let layer = 0; layer < levels; layer++) {
      const u = layer / (levels - 1);
      const spread = .185 - .105 * u;
      const y = .33 + .60 * u;
      puff(.03 * Math.sin(layer), y, 0, spread * 1.03, 1.44, 1);
      const count = distant ? 3 : 5;
      for (let i = 0; i < count; i++) {
        const a = i / count * 6.283 + layer * 1.9;
        puff(Math.cos(a) * spread * .70, y + .068 * random(), Math.sin(a) * spread * .70,
          spread * (.60 + .25 * random()), 1.1 + .55 * random(), 2 + i % 3);
      }
    }
    return;
  }

  const spread = shrub ? .39 : fruit ? .31 : .36;
  const crown = shrub ? .49 : fruit ? .61 : .66;
  puff(0, crown - .13, 0, spread * .88, .60, 0);
  puff(.032, crown + .034, .012, spread * .77, .86, 2);
  const forks = distant ? 5 : 7;
  for (let i = 0; i < forks; i++) {
    const a = i / forks * 6.283 + random() * .54;
    const dx = Math.cos(a) * spread * (.67 + random() * .32);
    const dz = Math.sin(a) * spread * (.67 + random() * .32);
    const y = crown - .13 + random() * .18;
    const joint = at(dx * .47, y * .76, dz * .45);
    timber(branches, i % 2 ? shoulder : knee, joint, trunk * .52, barkColors[i % 4]);
    if (!distant) timber(branches, joint, at(dx, y + .05, dz), trunk * .28, barkColors[0]);
    puff(dx, y, dz, spread * (.47 + random() * .20), .69 + random() * .26, 1 + i % 3);
    puff(dx * .78, y + .12, dz * .78, spread * (.38 + random() * .19), .83, 3);
    for (let j = 0; j < (distant ? 1 : 3); j++) {
      const shoot = a + j * 2.12;
      const splay = spread * (.26 + .32 * random());
      puff(dx + Math.cos(shoot) * splay, y + (j === 1 ? -.07 : .10 + random() * .10),
        dz + Math.sin(shoot) * splay, spread * (.20 + .19 * random()), .75 + .24 * random(), j === 1 ? 2 : 4);
    }
  }
  for (let i = 0; i < (distant ? 3 : 8); i++) {
    const a = i * 2.39996;
    const r = spread * (.22 + random() * .52);
    puff(Math.cos(a) * r, crown + .17 + .07 * random(), Math.sin(a) * r, spread * (.30 + .14 * random()), .86, 4);
  }
}

function lumpyGeometry(detail: number, seed: number) {
  const geometry = new IcosahedronGeometry(1, detail);
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const lump = 1 + .125 * Math.sin(x * 7.9 + y * 4.6 + seed) * Math.cos(z * 8.1 - y * 6.1)
      + .044 * Math.sin(y * 18.7 + z * 4.4 - seed);
    positions.setXYZ(i, x * lump, y * lump, z * lump);
    normals.setXYZ(i, x, y, z);
  }
  return geometry;
}

const distinctTrees: Plant[] = [
  [28, 7, 8.3, "oak", 12], [43, -18, 10.0, "oak", 36],
  [69, 24, 8.2, "oak", 91], [18, 48, 7.1, "oak", 22],
  [-54, 14, 10.0, "oak", 49], [-51, 25, 4.3, "fruit", 45],
  [-46, 32, 3.5, "fruit", 6], [-48, 38, 4.2, "fruit", 23],
  [-91, -31, 7.8, "oak", 42], [-48, -48, 5.5, "thicket", 73],
  [-14, 38, 8.0, "oak", 97], [-27, 25, 4.4, "fruit", 72],
  [42, -72, 8.2, "cypress", 32], [86, -78, 8.7, "cypress", 31],
  [52, 72, 6.2, "oak", 50],
];

const groves = [
  { x: -102, z: -73, rx: 29, rz: 22, count: 32, seed: 194 },
  { x: -112, z: -112, rx: 35, rz: 32, count: 35, seed: 442 },
  { x: -73, z: -66, rx: 24, rz: 12, count: 31, seed: 136 },
  { x: -112, z: -37, rx: 21, rz: 24, count: 25, seed: 818 },
  { x: 88, z: -115, rx: 35, rz: 29, count: 30, seed: 804 },
  { x: 6, z: -140, rx: 49, rz: 24, count: 33, seed: 112 },
  { x: 116, z: 7, rx: 28, rz: 33, count: 22, seed: 876 },
  { x: -90, z: 63, rx: 33, rz: 23, count: 21, seed: 852 },
  { x: -13, z: 89, rx: 23, rz: 13, count: 13, seed: 521 },
];

function nearBuilding(x: number, z: number) {
  return (
    Math.hypot(x - COTTAGE.x, z - COTTAGE.z) < 7
    || Math.hypot(x - OBSERVATORY.x, z - OBSERVATORY.z) < 7
    || Math.hypot(x - MILL.x, z - MILL.z) < 6
    || Math.hypot(x - DOCK.x, z - DOCK.z) < 4
    || Math.hypot(x - GREAT_TREE.x, z - GREAT_TREE.z) < 13
  );
}

// Dabs are accumulated once in world XZ and sampled by the terrain, including on slopes.
export const CONTACT_SPAN = 320;
function contactTexture(contacts: Contact[]) {
  const size = 512;
  const pixels = new Uint8Array(size * size);
  const pixel = (value: number) => (value / CONTACT_SPAN + .5) * size;
  for (const [x, z, width, depth, strength] of contacts) {
    const cx = pixel(x), cz = pixel(z);
    const rx = width * size / CONTACT_SPAN, rz = depth * size / CONTACT_SPAN;
    for (let row = Math.max(0, Math.floor(cz - rz)); row < Math.min(size, Math.ceil(cz + rz)); row++) {
      for (let col = Math.max(0, Math.floor(cx - rx)); col < Math.min(size, Math.ceil(cx + rx)); col++) {
        const r2 = ((col + .5 - cx) / rx) ** 2 + ((row + .5 - cz) / rz) ** 2;
        const alpha = strength * Math.max(0, 1 - r2) ** 2;
        const index = row * size + col;
        pixels[index] = Math.round(pixels[index] + (255 - pixels[index]) * alpha);
      }
    }
  }
  const map = new DataTexture(pixels, size, size, RedFormat);
  map.minFilter = LinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function makeValleyTrees() {
  const group = new Group();
  const branchGeometry = new CylinderGeometry(.66, 1, 1, 7);
  const distantBranches = new CylinderGeometry(.64, 1, 1, 5, 1, true);
  const leafGeometry = lumpyGeometry(0, 5.7);
  const nearLeaves = lumpyGeometry(1, 5.7);
  const bark = new MeshStandardMaterial({ roughness: 1 });
  const foliage = new MeshStandardMaterial({ roughness: 1 });
  foliage.userData.paintCanopy = true;
  const contacts: Contact[] = [
    [COTTAGE.x, COTTAGE.z, 7.5, 5.5, .63], [MILL.x, MILL.z, 6.9, 5, .70],
    [OBSERVATORY.x, OBSERVATORY.z, 8, 7, .58], [GREAT_TREE.x, GREAT_TREE.z, 15, 12, .70],
    [-6, -8, 7.5, 4, .47],
  ];
  const addTrees = (plants: Plant[], geometry: BufferGeometry) => {
    const branches: Stamp[] = [];
    const leaves: Stamp[] = [];
    for (const plant of plants) {
      tree(plant, branches, leaves, geometry === leafGeometry);
      const [x, z, height, species] = plant;
      const spread = height * (species === "cypress" ? .39 : .66);
      contacts.push([x, z, spread, spread * .89, .49], [x, z, height * .2, height * .2, .58]);
    }
    const branchMesh = batch(geometry === leafGeometry ? distantBranches : branchGeometry, bark, branches);
    const canopy = batch(geometry, foliage, leaves, .65);
    branchMesh.castShadow = true;
    branchMesh.receiveShadow = true;
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    group.add(branchMesh, canopy);
  };
  for (let start = 0; start < distinctTrees.length; start += 3) addTrees(distinctTrees.slice(start, start + 3), nearLeaves);
  for (const { x, z, rx, rz, count, seed } of groves) {
    const random = rng(seed);
    const plants: Plant[] = [];
    const centers = Array.from({ length: 5 }, () => [x + (random() - .5) * rx * 1.35, z + (random() - .5) * rz * 1.35]);
    for (let i = 0; i < count * 7 && plants.length < count; i++) {
      const a = random() * 6.283;
      const r = Math.sqrt(random());
      const [cx, cz] = centers[i % centers.length];
      const px = cx + r * Math.cos(a) * rx * .43;
      const pz = cz + r * Math.sin(a) * rz * .54;
      if (terrainHeight(px, pz) < .05 || lakeDistance(px, pz) < 1.035 || riverDistance(px, pz) < 5.2
        || nearBuilding(px, pz) || footpathDistance(px, pz) < 1.9
        || plants.some(([ax, az]) => Math.hypot(ax - px, az - pz) < 2.85)) continue;
      const choice = random();
      const species = choice > .56 ? "cypress" : choice > .20 ? "oak" : "thicket";
      const height = species === "cypress" ? 7 + 6 * random() : species === "oak" ? 5.2 + 4.7 * random() : 2.8 + 3.2 * random();
      plants.push([px, pz, height, species, seed + i * 31]);
    }
    const cells = new Map<string, Plant[]>();
    for (const plant of plants) {
      const key = Math.floor(plant[0] / 23) + ":" + Math.floor(plant[1] / 23);
      const cell = cells.get(key) ?? [];
      cell.push(plant);
      cells.set(key, cell);
    }
    for (const cell of cells.values()) addTrees(cell, leafGeometry);
  }

  const shrubs: Stamp[] = [];
  const stones: Stamp[] = [];
  const rockMaterial = new MeshStandardMaterial({ roughness: 1 });
  const rockGeometry = lumpyGeometry(1, 6.3);
  const random = rng(9891);
  for (let i = 0; i < 186; i++) {
    const z = -126 + random() * 215;
    const x = i % 3 === 0 ? -108 + random() * 198 : riverX(z) + (random() > .5 ? -1 : 1) * (5.8 + random() * 11.4);
    if (terrainHeight(x, z) < -.12 || footpathDistance(x, z) < 1.35 || nearBuilding(x, z)) continue;
    if (i % 3 === 0) {
      const size = .36 + (random() ** 2) * 1.04;
      contacts.push([x, z, size * 2, size * 1.65, .62]);
      const palette = ["#837c69", "#867e65", "#a09579", "#727067", "#788067"];
      stones.push(stamp(groundPoint(x, z, size * .13), new Vector3(size * 1.45, size * .60, size),
        palette[Math.floor(random() * palette.length)], random() * 6.28, (random() - .5) * .51));
    } else {
      const size = .42 + random() * .82;
      contacts.push([x, z, size * 2.35, size * 1.75, .56]);
      for (let j = 0; j < 3; j++) {
        const a = random() * Math.PI * 2;
        const r = random() * size;
        shrubs.push(stamp(groundPoint(x + Math.cos(a) * r, z + Math.sin(a) * r, size * .39),
          new Vector3(size * 1.19, size * (.69 + random() * .34), size * .94),
          crowns.thicket[Math.floor(random() * 5)], a, r * .19));
      }
    }
  }
  for (let i = 0; i < 165; i++) {
    const x = -59 + random() * 136;
    const z = -27 + random() * 84;
    const distance = footpathDistance(x, z);
    if (distance < 1.7 || distance > 4 || terrainHeight(x, z) < .21 || nearBuilding(x, z)
        || Math.sin(x * .44 + z * .52) < -.20) continue;
    const size = .65 + random() * .65;
    contacts.push([x, z, size * 2.4, size * 1.75, .54]);
    for (let j = 0; j < 4; j++) {
      shrubs.push(stamp(groundPoint(x + (j - 1.5) * size * .61, z + .35 * Math.sin(j), size * .38),
        new Vector3(size, size * .72, size * .81), crowns.thicket[j], random() * 6.28));
    }
  }
  group.add(batch(leafGeometry, foliage, shrubs, .65), batch(rockGeometry, rockMaterial, stones));
  return { group, contacts: contactTexture(contacts) };
}

const grassVertex = /* glsl */ `
  #include <common>
  #include <shadowmap_pars_vertex>
  attribute vec3 pigment;
  uniform float filmTime;
  varying vec3 plantWorld;
  varying vec3 plantColor;
  varying float heightOnStem;
  void main() {
    vec4 world = instanceMatrix * vec4(position,1.);
    vec3 root = instanceMatrix[3].xyz;
    float front = sin(filmTime * 2.1 - root.x * .39 - root.z * .19);
    float swell = sin(filmTime * 1.03 - root.x * .11 + root.z * .08);
    float gust = smoothstep(-.68,.89,front + swell * .48);
    float bend = (.10 + gust * .38 + swell * .078) * position.y * position.y;
    world.xz += vec2(bend, .43 * bend);
    plantWorld = world.xyz;
    plantColor = pigment * instanceColor * (1. + .12 * gust * position.y);
    heightOnStem = position.y;
    vec4 worldPosition = world;
    vec4 mvPosition = viewMatrix * worldPosition;
    gl_Position = projectionMatrix * mvPosition;
    #include <shadowmap_vertex>
  }
`;

const grassFragment = /* glsl */ `
  #include <common>
  #include <packing>
  uniform bool receiveShadow;
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  varying vec3 plantWorld;
  varying vec3 plantColor;
  varying float heightOnStem;
  ${paintLighting}
  ${atmosphere}
  void main() {
    float light = .50 + .5 * smoothstep(.19,.94,heightOnStem);
    vec3 color = celSurface(plantColor,light,getShadowMask());
    gl_FragColor = vec4(atmospheric(color,plantWorld),1.);
    #include <colorspace_fragment>
  }
`;

function grassGeometry(flower: boolean, bladeCount = 4) {
  const p: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const vertex = (x: number, y: number, z: number, r: number, g: number, b: number) => {
    p.push(x, y, z);
    colors.push(r, g, b);
  };
  const blades = flower ? 1 : bladeCount;
  for (let blade = 0; blade < blades; blade++) {
    const angle = blade * 2.39;
    const base = p.length / 3;
    const rx = Math.cos(angle);
    const rz = Math.sin(angle);
    const length = flower ? .68 : [.74, .61, 1.0, .54][blade];
    const width = flower ? .041 : [.165,.133,.123,.139][blade];
    for (let row = 0; row < 3; row++) {
      const u = row / 3;
      const lean = blade === 2 ? .26 : .46;
      const center = .06 * blade + u * u * lean;
      const half = (0.73 + .34 * Math.sin(Math.PI * u) - .45 * u * u) * width;
      const y = (1 - (1 - u) ** 1.40) * length;
      const pigment = .49 + u * .67;
      vertex(rx * center - rz * half,y,rz * center + rx * half,pigment * .8,pigment,pigment * .81);
      vertex(rx * (center + half * .32),y,rz * (center + half * .32),pigment,pigment * 1.12,pigment);
      vertex(rx * center + rz * half,y,rz * center - rx * half,pigment * .91,pigment,pigment * .79);
      if (row) {
        const a = base + (row - 1) * 3;
        indices.push(a,a + 1,a + 3,a + 1,a + 4,a + 3,a + 1,a + 2,a + 4,a + 2,a + 5,a + 4);
      }
    }
    const tip = flower ? .39 : (blade === 2 ? .43 : .69);
    vertex(rx * tip,length * (flower || blade === 2 ? 1 : .94),rz * tip,1.34,1.26,.87);
    indices.push(base + 6,base + 7,base + 9,base + 7,base + 8,base + 9);
  }
  if (flower) {
    const first = p.length / 3;
    const x = .39;
    const y = .69;
    const z = 0;
    for (let petal = 0; petal < 5; petal++) {
      const angle = petal / 5 * Math.PI * 2;
      const ax = Math.cos(angle);
      const az = Math.sin(angle);
      const a = first + petal * 4;
      vertex(x, y, z, 1.6, .87, .26);
      vertex(x + ax * .12 - az * .062, y + .04, z + az * .12 + ax * .062, 1.26, 1.16, 1.03);
      vertex(x + ax * .184, y + .078, z + az * .184, 1.5, 1.36, 1.23);
      vertex(x + ax * .12 + az * .062, y + .04, z + az * .12 - ax * .062, 1.30, 1.22, 1.15);
      indices.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  geometry.setAttribute("pigment", new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  return geometry;
}

const grassPatches = [
  { x: 44, z: 50, rx: 28, rz: 29, count: 3250, seed: 819, size: 1.16 },
  { x: 56, z: 62, rx: 15, rz: 14, count: 1660, seed: 662, size: 1.31 },
  { x: 53, z: 18, rx: 26, rz: 20, count: 890, seed: 631, size: .98 },
  { x: 19, z: 40, rx: 19, rz: 23, count: 730, seed: 409, size: .81 },
  { x: -69, z: -14, rx: 17, rz: 14, count: 460, seed: 260, size: .73 },
  { x: -47, z: 31, rx: 19, rz: 15, count: 460, seed: 580, size: .69 },
  { x: -15, z: -44, rx: 17, rz: 14, count: 630, seed: 447, size: .82 },
  { x: 5, z: -32, rx: 21, rz: 14, count: 240, seed: 296, size: .67 },
];

function buildGrass(uniforms: PaintUniforms) {
  const group = new Group();
  const grass = grassGeometry(false);
  const flower = grassGeometry(true);
  const sparse = grassGeometry(false, 1);
  const middle = grassGeometry(false, 2);
  const material = new ShaderMaterial({
    uniforms: { ...UniformsUtils.clone(UniformsLib.lights), ...uniforms },
    vertexShader: grassVertex, fragmentShader: grassFragment, side: DoubleSide, lights: true,
  });
  const grassColors = ["#91a94e", "#719444", "#688b46", "#a9ab57", "#7c9c47", "#608742", "#a1b862"];
  const blossomColors = ["#e6c65e", "#f0ddb4", "#e6d8b0", "#c984a2", "#b38dca", "#dabb83"];
  const tiles = new Map<string, { grass: Stamp[]; flowers: Stamp[] }>();
  for (const { x, z, rx, rz, count, seed, size } of grassPatches) {
    const random = rng(seed);
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const r = Math.sqrt(random());
      if (random() < r ** 3 * .53) continue;
      const px = x + Math.cos(angle) * r * rx;
      const pz = z + Math.sin(angle) * r * rz;
      const py = terrainHeight(px, pz);
      if (py < WATER_LEVEL + .26 || footpathDistance(px, pz) < .96 || nearBuilding(px,pz)) continue;
      const key = `${Math.floor(px / 11)}:${Math.floor(pz / 11)}`;
      const tile = tiles.get(key) ?? { grass: [], flowers: [] };
      tiles.set(key, tile);
      const color = grassColors[Math.floor(random() * grassColors.length)];
      const patchHeight = .78 + .28 * Math.sin(px * .36 + pz * .24) * Math.sin(pz * .43);
      const h = size * (.36 + .59 * random()) * patchHeight;
      const w = (.39 + h * .73) * (.83 + .48 * random());
      tile.grass.push(stamp(new Vector3(px,py - .042,pz), new Vector3(w,h,w), color, angle, (random() - .5) * .27));
      const blossom = Math.sin(px * .44 + pz * .28) * Math.sin(pz * .49 + px * .12);
      if (blossom > .34 && random() < .24) {
        const hue = .5 + .5 * Math.sin(px * .26 - pz * .21);
        const tint = blossomColors[Math.min(blossomColors.length - 1, Math.floor(hue * blossomColors.length))];
        for (let j = 0; j < 1 + Math.floor(blossom * 3); j++) {
          const fx = px + (random() - .5) * .82, fz = pz + (random() - .5) * .82;
          const size = .47 + .38 * random();
          tile.flowers.push(stamp(groundPoint(fx,fz),new Vector3(size,size * 1.12,size),tint,random() * 6.28));
        }
      }
    }
  }
  const meadowTiles = [...tiles.values()].map((tile) => {
    const blades = batch(grass, material, tile.grass, .45);
    const flowers = tile.flowers.length ? batch(flower, material, tile.flowers, .45) : null;
    blades.receiveShadow = true;
    group.add(blades);
    if (flowers) {
      flowers.receiveShadow = true;
      group.add(flowers);
    }
    return { blades, flowers };
  });
  return { group, meadowTiles, grass, middle, sparse, flower };
}

export function Vegetation({ uniforms, shot, trees }: {
  uniforms: PaintUniforms; shot: number; trees: Group;
}) {
  const meadow = useMemo(() => buildGrass(uniforms), [uniforms]);
  useLayoutEffect(() => {
    const midpoint = (SHOT_BOUNDARIES[shot] + SHOT_BOUNDARIES[shot + 1]) / 2;
    const [x, , z] = cameraAt(midpoint).position;
    for (const { blades, flowers } of meadow.meadowTiles) {
      const { x: tileX, z: tileZ } = blades.boundingSphere!.center;
      const distance = Math.hypot(x - tileX, z - tileZ);
      blades.visible = distance < 67;
      blades.geometry = distance < 21 ? meadow.grass : (shot === 3 && distance < 38) ? meadow.middle : meadow.sparse;
      if (flowers) flowers.visible = distance < 45;
    }
  }, [meadow, shot]);
  useEffect(() => () => {
    const geometries = new Set([meadow.grass, meadow.middle, meadow.sparse, meadow.flower]);
    const materials = new Set<Material>();
    for (const group of [trees, meadow.group]) {
      group.traverse((object) => {
        if (!(object instanceof InstancedMesh)) return;
        geometries.add(object.geometry);
        materials.add(object.material as Material);
        object.dispose();
      });
    }
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
  }, [meadow, trees]);

  return <>
    <primitive object={trees} />
    <primitive object={meadow.group} />
  </>;
}
