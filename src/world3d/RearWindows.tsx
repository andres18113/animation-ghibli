import { shutterWindow } from "./props/house";
import { ModelBuilder, ModelMeshes, useModel } from "./props/model";

function cottageWindows() {
  const model = new ModelBuilder();
  shutterWindow(model, -2.02, 2.76, 2.65, .85, 1.14, "#5c796d");
  shutterWindow(model, 1.86, 2.83, 2.65, .87, 1.13, "#5c796d");
  return model.finish();
}

function millWindows() {
  const model = new ModelBuilder();
  shutterWindow(model, -2.09, 2.85, 2.85, .85, 1.07, "#758581");
  shutterWindow(model, 2.03, 2.79, 2.85, .87, 1.11, "#758581");
  return model.finish();
}

export function RearWindows({ mill = false, glow }: { mill?: boolean; glow: number }) {
  const model = useModel(mill ? millWindows : cottageWindows);
  return <group rotation-y={Math.PI}><ModelMeshes model={model} windowGlow={glow} /></group>;
}
