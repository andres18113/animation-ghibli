import { useEffect, useLayoutEffect, useMemo } from "react";
import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry,
  InstancedMesh, MeshStandardMaterial, Object3D, ShaderMaterial, Vector3, type Material,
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
type Species = "broadleaf" | "willow" | "spindle" | "hero";
type Plant = [x: number, z: number, size: number, species: Species, seed: number];

const crownColors = ["#486f40", "#557843", "#648743", "#719446", "#779643", "#889d47", "#5c813e"];
const willowColors = ["#476d51", "#5a8455", "#759454", "#799656", "#91a963"];
const spindleColors = ["#386453", "#426c52", "#537950", "#577c55"];
const goldenColors = ["#79833f", "#879144", "#98954b", "#a3a04c", "#abb054"];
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
  const hero = species === "hero";
  const willow = species === "willow";
  const spindle = species === "spindle";
  const colors = willow ? willowColors : spindle ? spindleColors : seed % 7 === 0 ? goldenColors : crownColors;
  const color = (palette: string[]) => palette[Math.floor(random() * palette.length)];
  const ground = groundPoint(x, z, -.07);
  const yaw = random() * Math.PI * 2;
  const at = (dx: number, y: number, dz: number) => ground.clone().add(new Vector3(
    height * (dx * Math.cos(yaw) + dz * Math.sin(yaw)),
    height * y,
    height * (dz * Math.cos(yaw) - dx * Math.sin(yaw)),
  ));
  const trunkWidth = height * (hero ? .081 : willow ? .049 : .039);
  const knee = at(.029, .17, -.019);
  const crotch = at(-.03, .45, -.032);
  const top = at(.04, .77, -.02);
  timber(branches, ground, knee, trunkWidth * 1.45, color(barkColors));
  timber(branches, knee, crotch, trunkWidth * 1.02, color(barkColors));
  timber(branches, crotch, top, trunkWidth * .71, color(barkColors));
  if (hero) {
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + (random() - .5) * .34;
      const distance = 3.5 + random() * 3.3;
      const bx = Math.cos(a);
      const bz = Math.sin(a);
      const root = groundPoint(x + bx * .75, z + bz * .75, .95 + random() * .5);
      const shoulder = groundPoint(x + bx * distance * .5, z + bz * distance * .51, .22);
      const end = groundPoint(x + bx * distance, z + bz * distance, -.18);
      timber(branches, root, shoulder, .35 + random() * .39, color(barkColors));
      timber(branches, shoulder, end, .15 + random() * .17, color(barkColors));
    }
  }
  const forks = hero ? 10 : 4;
  for (let i = 0; i < forks; i++) {
    const angle = i / forks * Math.PI * 2 + (random() - .5) * .43;
    const spread = (spindle ? .15 : .27) * (.79 + .37 * random());
    const y = .65 + random() * .27;
    const dx = Math.cos(angle) * spread;
    const dz = Math.sin(angle) * spread;
    const joint = at(dx * .59, y * .81, dz * .61);
    const tip = at(dx, y, dz);
    timber(branches, i % 3 === 0 ? knee : crotch, joint, trunkWidth * (.63 - i / forks * .22), color(barkColors));
    timber(branches, joint, tip, trunkWidth * .28, color(barkColors));
    const puffs = hero ? 9 : distant ? 2 : spindle ? 3 : 4;
    for (let j = 0; j < puffs; j++) {
      const angle = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * (hero ? .15 : .135);
      const spread = (distant ? .128 : .10) + random() * (hero ? .095 : .074);
      const dy = willow ? random() * .24 - .18 : (random() - .34) * .19;
      const center = at(dx + Math.cos(angle) * r, y + dy, dz + Math.sin(angle) * r);
      if (hero && j % 3 === 1) timber(branches, joint, center, trunkWidth * .16, color(barkColors));
      const rx = height * spread;
      leaves.push(stamp(center, new Vector3(rx, rx * (willow ? 1.14 : spindle ? 1.38 : .53 + random() * .37),
        rx * (.71 + random() * .37)), color(colors), angle, (random() - .5) * .54));
    }
  }
  const capCount = hero ? 17 : distant ? 3 : 5;
  for (let i = 0; i < capCount; i++) {
    const spread = (spindle ? .086 : .17) * (.47 + random() * .53);
    const angle = random() * Math.PI * 2;
    const r = (.08 + .11 * random()) * (spindle ? .55 : 1);
    const rx = height * spread;
    leaves.push(stamp(at(Math.cos(angle) * r, .86 + random() * .20, Math.sin(angle) * r),
      new Vector3(rx, rx * (spindle ? 1.24 : .68), rx * (.64 + .35 * random())), color(colors), angle));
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
  [GREAT_TREE.x, GREAT_TREE.z, 18.5, "hero", 61],
  [28, 8, 9.5, "broadleaf", 12], [43, -18, 12.7, "broadleaf", 36],
  [60, 32, 7.4, "broadleaf", 21], [18, 48, 8.2, "broadleaf", 22],
  [76, 21, 10.6, "willow", 91], [31, -2, 3.1, "spindle", 64],
  [-54, 14, 11.2, "broadleaf", 49], [-56, 36, 9.7, "broadleaf", 45],
  [-37, 39, 6.1, "spindle", 19], [-87, 18, 11.8, "broadleaf", 18],
  [-33, -22, 9.9, "willow", 14], [-72, -13, 6.9, "willow", 82],
  [-91, -34, 12, "willow", 42], [-53, -51, 9.4, "broadleaf", 58],
  [-56, -61, 12.0, "spindle", 71], [-45, -52, 9.1, "willow", 73],
  [-14, 38, 10.5, "broadleaf", 97], [-27, 25, 6.1, "broadleaf", 72],
  [42, -67, 8.2, "spindle", 32], [84, -79, 9.7, "spindle", 31],
  [-98, 67, 10.1, "broadleaf", 41], [48, 72, 8.6, "broadleaf", 50],
];

const groves = [
  { x: -102, z: -71, rx: 36, rz: 26, count: 29, seed: 194 },
  { x: -114, z: -114, rx: 37, rz: 36, count: 35, seed: 442 },
  { x: -85, z: -72, rx: 27, rz: 14, count: 14, seed: 136 },
  { x: -118, z: -25, rx: 23, rz: 25, count: 15, seed: 818 },
  { x: 88, z: -111, rx: 34, rz: 35, count: 25, seed: 804 },
  { x: 6, z: -137, rx: 53, rz: 24, count: 32, seed: 112 },
  { x: 109, z: 5, rx: 34, rz: 40, count: 22, seed: 876 },
  { x: -86, z: 64, rx: 34, rz: 22, count: 17, seed: 852 },
  { x: -9, z: 87, rx: 25, rz: 17, count: 9, seed: 521 },
];

function nearBuilding(x: number, z: number) {
  return (
    Math.hypot(x - COTTAGE.x, z - COTTAGE.z) < 7
    || Math.hypot(x - OBSERVATORY.x, z - OBSERVATORY.z) < 7
    || Math.hypot(x - MILL.x, z - MILL.z) < 6
    || Math.hypot(x - DOCK.x, z - DOCK.z) < 3
  );
}

function buildTrees() {
  const group = new Group();
  const branchGeometry = new CylinderGeometry(.66, 1, 1, 7);
  const distantBranches = new CylinderGeometry(.64, 1, 1, 5, 1, true);
  const leafGeometry = lumpyGeometry(0, 5.7);
  const nearLeaves = lumpyGeometry(1, 5.7);
  const heroLeaves = lumpyGeometry(2, 2.5);
  const bark = new MeshStandardMaterial({ roughness: 1 });
  const foliage = new MeshStandardMaterial({ roughness: 1 });
  foliage.userData.paintCanopy = true;
  const addTrees = (plants: Plant[], geometry: BufferGeometry) => {
    const branches: Stamp[] = [];
    const leaves: Stamp[] = [];
    for (const plant of plants) tree(plant, branches, leaves, geometry === leafGeometry);
    if (branches.length) group.add(batch(geometry === leafGeometry ? distantBranches : branchGeometry, bark, branches));
    if (leaves.length) group.add(batch(geometry, foliage, leaves, .5));
  };
  addTrees(distinctTrees.slice(0, 1), heroLeaves);
  for (let start = 1; start < distinctTrees.length; start += 5) addTrees(distinctTrees.slice(start, start + 5), nearLeaves);
  for (const { x, z, rx, rz, count, seed } of groves) {
    const random = rng(seed);
    const plants: Plant[] = [];
    for (let i = 0; i < count * 5 && plants.length < count; i++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random());
      const px = x + r * Math.cos(a) * rx;
      const pz = z + r * Math.sin(a) * rz;
      if (terrainHeight(px, pz) < .1 || lakeDistance(px, pz) < 1.07 || riverDistance(px, pz) < 6
        || nearBuilding(px, pz) || footpathDistance(px, pz) < 1.7
        || plants.some(([ax, az]) => Math.hypot(ax - px, az - pz) < 4.4)) continue;
      const species = random() > .52 ? "spindle" : "broadleaf";
      plants.push([px, pz, 4.5 + 7.8 * random(), species, seed + i * 31]);
    }
    addTrees(plants, leafGeometry);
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
      const palette = ["#837c69", "#867e65", "#a09579", "#727067", "#788067"];
      stones.push(stamp(groundPoint(x, z, size * .13), new Vector3(size * 1.45, size * .60, size),
        palette[Math.floor(random() * palette.length)], random() * 6.28, (random() - .5) * .51));
    } else {
      const size = .42 + random() * .82;
      for (let j = 0; j < 3; j++) {
        const a = random() * Math.PI * 2;
        const r = random() * size;
        shrubs.push(stamp(groundPoint(x + Math.cos(a) * r, z + Math.sin(a) * r, size * .39),
          new Vector3(size * 1.19, size * (.69 + random() * .34), size * .94),
          willowColors[Math.floor(random() * willowColors.length)], a, r * .19));
      }
    }
  }
  group.add(batch(leafGeometry, foliage, shrubs, .5), batch(rockGeometry, rockMaterial, stones));
  return group;
}

const grassVertex = /* glsl */ `
  attribute vec3 pigment;
  uniform float filmTime;
  varying vec3 plantWorld;
  varying vec3 plantColor;
  varying float heightOnStem;
  void main() {
    vec4 world = instanceMatrix * vec4(position,1.);
    vec3 root = instanceMatrix[3].xyz;
    float gust = sin(filmTime * 2.6 - root.x * .37 - root.z * .17);
    float swell = sin(filmTime * 1.08 - root.x * .14 + root.z * .07);
    float bend = (.14 + gust * .102 + swell * .08) * position.y * position.y;
    world.xz += vec2(bend, .43 * bend);
    plantWorld = world.xyz;
    plantColor = pigment * instanceColor;
    heightOnStem = position.y;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const grassFragment = /* glsl */ `
  varying vec3 plantWorld;
  varying vec3 plantColor;
  varying float heightOnStem;
  ${paintLighting}
  ${atmosphere}
  void main() {
    float light = .50 + .5 * smoothstep(.19,.94,heightOnStem);
    vec3 color = celLight(plantColor, light);
    gl_FragColor = vec4(atmospheric(color,plantWorld),1.);
    #include <colorspace_fragment>
  }
`;

function grassGeometry(flower: boolean, bladeCount = 3) {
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
    const length = flower ? .69 : [.87, .65, 1.0, .75][blade];
    const width = flower ? .035 : [.091,.073,.073,.066][blade];
    for (let row = 0; row < 3; row++) {
      const u = row / 3;
      const lean = blade === 2 ? .27 : .42;
      const center = .06 * blade + u * u * lean;
      const half = (1 - u * .69) * width;
      const y = u * length;
      const pigment = .59 + u * .56;
      vertex(rx * center - rz * half,y,rz * center + rx * half,pigment * .8,pigment,pigment * .81);
      vertex(rx * (center + half * .32),y,rz * (center + half * .32),pigment,pigment * 1.12,pigment);
      vertex(rx * center + rz * half,y,rz * center - rx * half,pigment * .91,pigment,pigment * .79);
      if (row) {
        const a = base + (row - 1) * 3;
        indices.push(a,a + 1,a + 3,a + 1,a + 4,a + 3,a + 1,a + 2,a + 4,a + 2,a + 5,a + 4);
      }
    }
    vertex(rx * .40,length,rz * .40,1.32,1.22,.86);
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
  { x: 44, z: 50, rx: 28, rz: 29, count: 2230, seed: 819, size: 1.16 },
  { x: 56, z: 62, rx: 15, rz: 14, count: 1100, seed: 662, size: 1.31 },
  { x: 53, z: 18, rx: 26, rz: 20, count: 700, seed: 631, size: .98 },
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
  const material = new ShaderMaterial({ uniforms, vertexShader: grassVertex, fragmentShader: grassFragment, side: DoubleSide });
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
      const h = size * (.39 + .54 * random());
      const w = h * (.73 + .40 * random());
      tile.grass.push(stamp(new Vector3(px,py - .042,pz), new Vector3(w,h,w), color, angle, (random() - .5) * .27));
      const blossom = Math.sin(px * .54 + pz * .25) * Math.sin(pz * .48 + px * .09);
      if (random() < (blossom * .5 + .5) * .23) {
        const tint = blossomColors[Math.floor(random() * blossomColors.length)];
        tile.flowers.push(stamp(new Vector3(px,py,pz), new Vector3(h,h * 1.15,h), tint, random() * 6.28));
      }
    }
  }
  const meadowTiles = [...tiles.values()].map((tile) => {
    const blades = batch(grass, material, tile.grass, .45);
    const flowers = tile.flowers.length ? batch(flower, material, tile.flowers, .45) : null;
    group.add(blades);
    if (flowers) group.add(flowers);
    return { blades, flowers };
  });
  return { group, meadowTiles, grass, sparse, flower };
}

export function Vegetation({ uniforms, shot }: { uniforms: PaintUniforms; shot: number }) {
  const trees = useMemo(buildTrees, []);
  const meadow = useMemo(() => buildGrass(uniforms), [uniforms]);
  useLayoutEffect(() => {
    const midpoint = (SHOT_BOUNDARIES[shot] + SHOT_BOUNDARIES[shot + 1]) / 2;
    const [x, , z] = cameraAt(midpoint).position;
    for (const { blades, flowers } of meadow.meadowTiles) {
      const { x: tileX, z: tileZ } = blades.boundingSphere!.center;
      const distance = Math.hypot(x - tileX, z - tileZ);
      blades.visible = distance < 67;
      blades.geometry = distance < 24 ? meadow.grass : meadow.sparse;
      if (flowers) flowers.visible = distance < 45;
    }
  }, [meadow, shot]);
  useEffect(() => () => {
    const geometries = new Set([meadow.grass, meadow.sparse, meadow.flower]);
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
