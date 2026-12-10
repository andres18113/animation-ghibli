import React from "react";
import { Composition } from "remotion";
import { GhibliExplorerFilm } from "./video/Film";
import { DURATION_IN_FRAMES, FPS, HEIGHT, WIDTH } from "./video/timeline";

export const RemotionRoot: React.FC = () => (
  <Composition id="GhibliExplorer" component={GhibliExplorerFilm} durationInFrames={DURATION_IN_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);
