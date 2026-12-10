import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { World, Finish } from "./components/World";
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

export const GhibliExplorerFilm: React.FC = () => {
  const frame = useCurrentFrame();
  const journey = scene("journey");
  const journeyOpacity = interpolate(frame, [journey.durationInFrames - 26, journey.durationInFrames + 4], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ background: "#F3E6CC" }}>
      {/* The painted world persists beneath every scene after the intro. */}
      <Sequence from={journey.durationInFrames - 40} name="World">
        <AbsoluteFill style={{ transform: `translate(0, 0)` }}>
          <WorldShifted offset={journey.durationInFrames - 40} />
        </AbsoluteFill>
      </Sequence>

      {scenes.map((s) => {
        const Comp = sceneComponents[s.id];
        const extra = s.id === "journey" ? 6 : 0;
        return (
          <Sequence key={s.id} from={s.from} durationInFrames={s.durationInFrames + extra} name={s.id}>
            <AbsoluteFill style={{ opacity: s.id === "journey" ? journeyOpacity : 1 }}>
              <Comp />
            </AbsoluteFill>
          </Sequence>
        );
      })}

      <Finish />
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

/** World is driven by absolute time so the day progresses continuously across scenes. */
const WorldShifted: React.FC<{ offset: number }> = ({ offset }) => (
  <Sequence from={-offset} layout="none">
    <World />
  </Sequence>
);

export const FILM_DURATION = DURATION_IN_FRAMES;
