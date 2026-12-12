import React from "react";
import { Composition } from "remotion";
import { GhibliExplorerFilm } from "./video/Film";
import { World3D } from "./world3d/World3D";
import { PropsPreview } from "./world3d/props/PropsPreview";
import { DURATION_IN_FRAMES, FPS, HEIGHT, WIDTH } from "./video/timeline";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="GhibliExplorer" component={GhibliExplorerFilm} durationInFrames={DURATION_IN_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
    {/* Development previews for the 3D world (not part of the delivered film). */}
    <Composition id="OverlayMask" component={GhibliExplorerFilm} defaultProps={{ overlayMask: true }} durationInFrames={DURATION_IN_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="WorldPreview" component={World3D} durationInFrames={DURATION_IN_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="PropsPreview" component={PropsPreview} durationInFrames={600} fps={FPS} width={WIDTH} height={HEIGHT} />
  </>
);
