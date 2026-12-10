import { useEffect, useMemo } from "react";
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, InstancedMesh,
  MeshStandardMaterial, Object3D,
} from "three";
import { rng } from "../video/lib/motion";
import { DOCK, LAKE, lakeRadius, terrainHeight, WATER_LEVEL } from "./landmarks";

function reedGeometry() {
  const positions: number[] = [];
  const colors: number[] = [];
  const shade = new Color();
  for (let blade = 0; blade < 6; blade++) {
    const a = blade * 2.39996;
    const length = .67 + .49 * (.5 + .5 * Math.sin(blade * 3.37));
    const reach = .30 + .15 * Math.cos(blade * 1.7);
    const x = Math.cos(a), z = Math.sin(a);
    const at = (u: number, side: number) => [
      x * (u * u * reach + .07) - z * side * .047 * Math.sin(Math.PI * (u * .89 + .11)),
      length * (1.18 * u - .18 * u * u),
      z * (u * u * reach + .07) + x * side * .047 * Math.sin(Math.PI * (u * .89 + .11)),
    ];
    for (let segment = 0; segment < 4; segment++) {
      const lo = segment / 4, hi = (segment + 1) / 4;
      for (const [u, side] of [[lo,-1],[hi,-1],[lo,1],[lo,1],[hi,-1],[hi,1]]) {
        positions.push(...at(u, side));
        shade.setRGB(.10 + u * .18, .22 + u * .21, .079 + u * .045);
        colors.push(shade.r, shade.g, shade.b);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function padGeometry() {
  const positions: number[] = [];
  const colors: number[] = [];
  const segments = 15;
  for (let i = 0; i < segments; i++) {
    const angle = (index: number) => .37 + index / segments * (Math.PI * 2 - .54);
    const point = (j: number) => {
      const a = angle(j), r = 1 + .084 * Math.sin(j * 1.49);
      return [Math.sin(a) * r, .038 + .068 * Math.cos(a * 2 + .66), Math.cos(a) * r];
    };
    positions.push(0,0,0,...point(i),...point(i + 1));
    const ridge = .025 * Math.sin(i * 2);
    colors.push(.095,.185,.074,.15+ridge,.27+ridge,.099,.19+ridge,.32+ridge,.13);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeShore() {
  const random = rng(7121);
  const reeds = new InstancedMesh(reedGeometry(),new MeshStandardMaterial({ vertexColors: true, side: DoubleSide }),160);
  const pads = new InstancedMesh(padGeometry(),new MeshStandardMaterial({ vertexColors: true, side: DoubleSide }),108);
  const blooms = new InstancedMesh(new IcosahedronGeometry(1, 1),new MeshStandardMaterial({
    color: "#dab7ae", emissive: "#5d252f", emissiveIntensity: .16,
  }),52);
  const transform = new Object3D();
  let reedCount = 0, padCount = 0, bloomCount = 0;
  const set = (mesh: InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    transform.position.set(x,y,z);
    transform.scale.set(sx,sy,sz);
    transform.rotation.y = random() * 6.283;
    transform.updateMatrix();
    mesh.setMatrixAt(i,transform.matrix);
  };
  for (let i = 0; i < 32; i++) {
    const a = .24 + 3.63 * random();
    const rim = lakeRadius(a);
    const x = LAKE.x + 29 * Math.cos(a) * rim;
    const z = LAKE.z + 19.5 * Math.sin(a) * rim;
    if (Math.hypot(x - DOCK.x,z - DOCK.z) < 4.5) continue;
    for (let j = 0; j < 5; j++) {
      const rx = x + (random() - .5) * 2.8, rz = z + (random() - .5) * 2;
      const floor = terrainHeight(rx,rz);
      if (floor > WATER_LEVEL + .62 || floor < WATER_LEVEL - .66) continue;
      const height = .42 + .83 * random();
      set(reeds,reedCount++,rx,Math.max(floor - .045,WATER_LEVEL - .21),rz,.59 + .29 * random(),height,.74);
    }
    for (let j = 0; j < 3; j++) {
      const inward = .78 + .15 * random();
      const px = LAKE.x + (x - LAKE.x) * inward + (random() - .5) * 2.1;
      const pz = LAKE.z + (z - LAKE.z) * inward + (random() - .5) * 2.2;
      if (terrainHeight(px,pz) > WATER_LEVEL - .074 || Math.hypot(px - DOCK.x,pz - DOCK.z) < 3) continue;
      const width = .16 + .25 * random();
      set(pads,padCount++,px,WATER_LEVEL + .036,pz,width,.40,width * .93);
      if (j === 0 && bloomCount + 3 <= blooms.count && random() > .43) {
        for (let petal = 0; petal < 3; petal++) {
          const angle = petal * 2.094;
          set(blooms,bloomCount++,px + Math.sin(angle) * .061,WATER_LEVEL + .14,pz + Math.cos(angle) * .061,.067,.072,.067);
        }
      }
    }
  }
  reeds.count = reedCount; pads.count = padCount; blooms.count = bloomCount;
  return [reeds,pads,blooms];
}

export function Lakeshore() {
  const plants = useMemo(makeShore,[]);
  useEffect(() => () => {
    for (const plant of plants) {
      plant.geometry.dispose();
      plant.material.dispose();
      plant.dispose();
    }
  },[plants]);
  return <>{plants.map((plant) => <primitive key={plant.uuid} object={plant} />)}</>;
}
