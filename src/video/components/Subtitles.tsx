import React from "react";
import { useCurrentFrame } from "remotion";
import { captions } from "../data";
import { fonts } from "../theme";
import { FPS } from "../timeline";

const cues = captions.scenes.flatMap((s) => s.cues);
const words = captions.scenes.flatMap((s) => s.words);

/**
 * Burned-in English subtitles, driven by ElevenLabs character timestamps (same data as the .srt file).
 * The currently spoken word is warmed with lantern light.
 */
export const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const cue = cues.find((c) => t >= c.start - 0.05 && t <= c.end);
  if (!cue) return null;
  const fadeIn = Math.min(1, (t - (cue.start - 0.05)) / 0.12);
  const fadeOut = Math.min(1, (cue.end - t) / 0.12);
  const opacity = Math.max(0, Math.min(fadeIn, fadeOut));
  const cueWords = words.filter((w) => w.start >= cue.start - 0.001 && w.end <= cue.end + 0.7).slice(0, cue.text.split(" ").length);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 44, display: "flex", justifyContent: "center", opacity }}>
      <div
        style={{
          fontFamily: fonts.body,
          fontWeight: 700,
          fontSize: 38,
          color: "#FFF8EA",
          background: "rgba(28, 26, 40, 0.62)",
          padding: "10px 28px 12px",
          borderRadius: 18,
          backdropFilter: "blur(6px)",
          textShadow: "0 2px 6px rgba(0,0,0,0.35)",
          letterSpacing: 0.3,
        }}
      >
        {cueWords.map((w, i) => (
          <span key={i} style={{ color: t >= w.start && t <= w.end + 0.05 ? "#FFD98A" : undefined }}>
            {w.text}
            {i < cueWords.length - 1 ? " " : ""}
          </span>
        ))}
      </div>
    </div>
  );
};
