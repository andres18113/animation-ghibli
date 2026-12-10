import React from "react";
import { BufferGeometry, Float32BufferAttribute } from "three";
import { ModelBuilder, ModelMeshes, tau, useModel, type Point, type PropOptions } from "./model";

const tip: Point = [0, 0.073, 0.39];
const tail: Point = [0, 0.069, -0.30];

function buildPlane() {
  const model = new ModelBuilder();
  for (const side of [-1, 1]) {
    const corner: Point = [side * 0.30, 0.109, -0.235];
    const trailing: Point = [side * 0.063, 0.086, -0.321];
    const fold: Point = [side * 0.038, 0.098, -0.143];
    const sheet = (a: Point, b: Point, c: Point, tint: string) => {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute([...a, ...b, ...c], 3));
      geometry.computeVertexNormals();
      model.add(geometry, tint, undefined, undefined, undefined, "twoSided");
    };
    sheet(tip, corner, fold, side > 0 ? "#f3e4bc" : "#e8d6aa");
    sheet(fold, corner, trailing, "#e4cea1");
    sheet(fold, trailing, tail, "#eddfb9");
    sheet(tip, fold, tail, "#ddc394");
    sheet(tip, tail, [side * 0.016, 0, -0.25], "#c9ad7c");
    model.tube([tip, fold, trailing], 0.0027, "#cfb58a", 3, 3);
  }
  return model.finish();
}

export const PaperPlane: React.FC<PropOptions> = ({ time = 0 }) => {
  const plane = useModel(buildPlane);
  return <group name="PaperPlane" rotation={[0.027 * Math.sin(time * tau * 1.15),
    0.042 * Math.sin(time * tau * 0.61), 0.078 * Math.sin(time * tau * 1.36)]}>
    <ModelMeshes model={plane} />
  </group>;
};
