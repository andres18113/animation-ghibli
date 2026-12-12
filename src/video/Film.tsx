import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from "remotion";
import { World3D } from "../world3d/World3D";
import { CloudWipe } from "./components/CloudWipe";
import { Subtitles } from "./components/Subtitles";
import { Journey } from "./scenes/Journey";
import { Fetch } from "./scenes/Fetch";
import { Transform } from "./scenes/Transform";
import { Sorting } from "./scenes/Sorting";
import { Search } from "./scenes/Search";
import { Finale } from "./scenes/Finale";
import { captions } from "./data";
import { DURATION_IN_FRAMES, FPS, scene, scenes } from "./timeline";

const sceneComponents = { journey: Journey, fetch: Fetch, transform: Transform, sorting: Sorting, search: Search, finale: Finale };

/** Speech spans (seconds) used to duck the score under the narration. */
const speech = captions.scenes.map((s) => [s.startSec, s.startSec + s.durationSec] as const);
const duckAt = (t: number) => {
  let d = Infinity;
  for (const [a, b] of speech) d = Math.min(d, t < a ? a - t : t > b ? t - b : 0);
  return interpolate(d, [0, 0.5], [1, 0], { extrapolateRight: "clamp" });
};

const scoreVolume = (frame: number) => {
  const t = frame / FPS;
  const base = 0.5 - 0.32 * duckAt(t);
  const fadeIn = interpolate(t, [0, 1.2], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(t, [58.8, 60], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return base * fadeIn * fadeOut;
};

/** Sound design cues: [file, absolute second, volume]. Each lands on a visual beat. */
const at = (id: Parameters<typeof scene>[0], frameInScene: number) => (scene(id).from + frameInScene) / FPS;
const sfx: [string, number, number][] = [
  ["chime", 1.3, 0.22],
  ["wind-swell", at("fetch", -40) , 0.35],
  ["paper-flight", at("fetch", 72), 0.4],
  ["chime", at("fetch", 245), 0.25],
  ["pop", at("transform", 67), 0.35],
  ["pop", at("transform", 114), 0.35],
  ["chime", at("transform", 215), 0.22],
  ["wind-swell", at("sorting", -30), 0.28],
  ["pop", at("sorting", 92), 0.3],
  ["pop", at("sorting", 135), 0.3],
  ["pop", at("sorting", 163), 0.3],
  ["pop", at("sorting", 201), 0.3],
  ["firefly", at("search", 0), 0.3],
  ["chime", at("search", 466), 0.28],
  ["reveal", at("finale", 0), 0.3],
  ["reveal", at("finale", 362), 0.32],
];

const wipes = [
  { cut: scene("fetch").from, tint: "#FFF8EE", shade: "#EADBD2" },
  { cut: scene("transform").from, tint: "#FBF6EA", shade: "#DCE6E8" },
  { cut: scene("sorting").from, tint: "#FFF3DE", shade: "#F1D9B8" },
  { cut: scene("search").from, tint: "#E9D6E2", shade: "#9C8CB4" },
  { cut: scene("finale").from, tint: "#FFE6CC", shade: "#E7B3A1" },
];

/** `overlayMask` renders only the 2D layers over a key colour, to map where overlays cover the world. */
export const GhibliExplorerFilm: React.FC<{ overlayMask?: boolean }> = ({ overlayMask = false }) => {
  return (
    <AbsoluteFill style={{ background: overlayMask ? "#FF00FF" : "#F3E6CC" }}>
      {/* One persistent painted 3D world, driven by absolute film time, beneath every scene. */}
      {overlayMask ? null : <World3D />}

      {scenes.map((s) => {
        const Comp = sceneComponents[s.id];
        return (
          <Sequence key={s.id} from={s.from} durationInFrames={s.durationInFrames} name={s.id}>
            <Comp />
          </Sequence>
        );
      })}

      {/* Painted cloud banks hide each camera cut between shots. */}
      {wipes.map((w) => (
        <CloudWipe key={w.cut} cutFrame={w.cut} tint={w.tint} shade={w.shade} seed={w.cut} />
      ))}
      <Subtitles />

      {/* Audio */}
      <Audio src={staticFile("audio/score.mp3")} volume={scoreVolume} />
      {captions.scenes.map((s) => (
        <Sequence key={s.id} from={Math.round(s.startSec * FPS)} name={`voice-${s.id}`}>
          <Audio src={staticFile(s.audio)} volume={1} />
        </Sequence>
      ))}
      {sfx.map(([file, sec, volume], i) => (
        <Sequence key={i} from={Math.max(0, Math.round(sec * FPS))} name={`sfx-${file}`}>
          <Audio src={staticFile(`audio/sfx/${file}.mp3`)} volume={volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const FILM_DURATION = DURATION_IN_FRAMES;
