import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ease, progress, tween } from "../lib/motion";
import { fonts, palette } from "../theme";

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const word = "Ghibli Explorer";
  const sub = progress(frame, 150, 50);
  const out = 1 - progress(frame, 372, 30, ease.in);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: out }}>
      <div style={{ transform: `translateY(${-300 + tween(frame, 372, 30, 0, -30, ease.in)}px)`, textAlign: "center" }}>
        <div style={{ fontFamily: fonts.body, fontWeight: 800, letterSpacing: 9, fontSize: 24, color: "#6B4A3A", opacity: progress(frame, 70, 40), textTransform: "uppercase" }}>
          A web application proposal
        </div>
        <div style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: 168, color: palette.ink, lineHeight: 1.1, textShadow: "0 6px 40px rgba(255,240,220,0.9)" }}>
          {word.split("").map((ch, i) => {
            const p = progress(frame, 80 + i * 4, 45, ease.back);
            return (
              <span key={i} style={{ display: "inline-block", opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 40}px) rotate(${(1 - p) * (i % 2 ? 6 : -6)}deg)` }}>
                {ch === " " ? " " : ch}
              </span>
            );
          })}
        </div>
        <div style={{ fontFamily: fonts.display, fontStyle: "italic", fontSize: 40, color: palette.inkSoft, opacity: sub, transform: `translateY(${(1 - sub) * 16}px)` }}>
          Studio Ghibli films, explored through algorithms & data structures
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const Journey: React.FC = () => {
  const frame = useCurrentFrame();
  const fadeIn = progress(frame, 0, 45, ease.inOut);
  return (
    <AbsoluteFill>
      <TitleCard />
      <AbsoluteFill style={{ background: "#FCEBD8", opacity: 1 - fadeIn }} />
    </AbsoluteFill>
  );
};
