import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, progress, tween } from "../lib/motion";
import { fonts, palette } from "../theme";
import { Chapter, Code, Paper } from "../components/ui";
import { normalizationReport, traces } from "../data";
import { FPS, scene } from "../timeline";
import { planePositionAt, projectToScreen } from "../../world3d/shots";
import { COTTAGE, OBSERVATORY, terrainHeight } from "../../world3d/landmarks";

/** A label pinned to a 3D landmark via the world camera projection, with a hand-drawn leader line. */
const Pin: React.FC<{ world: [number, number, number]; t: number; text: string; sub?: string; color?: string; opacity: number; dy?: number }> = ({ world, t, text, sub, color = "rgba(36,40,64,0.78)", opacity, dy = -70 }) => {
  const p = projectToScreen(world, t);
  if (!p.visible || opacity <= 0) return null;
  return (
    <>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity }}>
        <path d={`M ${p.x} ${p.y} C ${p.x} ${p.y + dy * 0.4}, ${p.x} ${p.y + dy * 0.6}, ${p.x} ${p.y + dy + 22}`} stroke="rgba(255,250,235,0.9)" strokeWidth={2.5} fill="none" strokeDasharray="5 6" />
        <circle cx={p.x} cy={p.y} r={6} fill="#FFF6E0" stroke="rgba(36,40,64,0.6)" strokeWidth={2} />
      </svg>
      <div style={{ position: "absolute", left: p.x, top: p.y + dy, transform: "translate(-50%, -100%)", opacity, textAlign: "center", whiteSpace: "nowrap", padding: "8px 16px", borderRadius: 14, background: color, color: palette.paper, boxShadow: "0 10px 24px rgba(0,0,0,0.25)" }}>
        <div style={{ fontFamily: fonts.body, fontWeight: 800, fontSize: 22, letterSpacing: 1 }}>{text}</div>
        {sub && <div style={{ fontFamily: fonts.mono, fontSize: 18, opacity: 0.9 }}>{sub}</div>}
      </div>
    </>
  );
};

const WorldLabels: React.FC<{ frame: number; reqT: number; resT: number; unfurl: number }> = ({ frame, reqT, resT, unfurl }) => {
  const t = (scene("fetch").from + frame) / FPS;
  const cottage: [number, number, number] = [COTTAGE.x, terrainHeight(COTTAGE.x, COTTAGE.z) + 9, COTTAGE.z];
  const tower: [number, number, number] = [OBSERVATORY.x, terrainHeight(OBSERVATORY.x, OBSERVATORY.z) + 24, OBSERVATORY.z];
  const plane = planePositionAt(t);
  const labelsIn = progress(frame, 24, 30);
  return (
    <>
      <Pin world={cottage} t={t} text="CLIENT" sub="Ghibli Explorer (browser)" opacity={labelsIn} />
      <Pin world={tower} t={t} text="SERVER" sub="ghibliapi.vercel.app" opacity={labelsIn} />
      {plane && reqT > 0 && reqT < 1 && <Pin world={plane} t={t} text="GET /films" color="rgba(76,110,138,0.92)" opacity={1} dy={-46} />}
      {plane && resT > 0 && unfurl < 0.3 && <Pin world={plane} t={t} text="200 OK · JSON" color="rgba(76,138,79,0.92)" opacity={1} dy={-46} />}
    </>
  );
};

export const Fetch: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const sceneIn = progress(frame, 0, 30);
  const sceneOut = 1 - progress(frame, durationInFrames - 24, 24, ease.in);

  const reqT = progress(frame, 70, 93, ease.inOut);
  const resT = progress(frame, 245, 70, ease.inOut);
  const unfurl = progress(frame, 318, 50, ease.out);
  const stringsCallout = progress(frame, 486, 30, ease.back);

  const sample = traces.rawSample.slice(0, 2);
  const numericKeys = new Set(["release_date", "running_time", "rt_score"]);
  const jsonLines: { text: string; tone?: "key" | "str" | "num" | "plain" | "warn" }[][] = [[{ text: "[" }]];
  sample.forEach((rec, idx) => {
    jsonLines.push([{ text: "  {" }]);
    Object.entries(rec).forEach(([k, v], i, arr) => {
      const value = k === "id" ? `${String(v).slice(0, 13)}…` : String(v);
      jsonLines.push([
        { text: `    "${k}"`, tone: "key" },
        { text: ": " },
        { text: `"${value}"`, tone: numericKeys.has(k) ? "warn" : "str" },
        { text: i < arr.length - 1 ? "," : "" },
      ]);
    });
    jsonLines.push([{ text: idx === 0 ? "  }," : "  }," }]);
  });
  jsonLines.push([{ text: `  … ${normalizationReport.received - sample.length} more films`, tone: "plain" }]);
  jsonLines.push([{ text: "]" }]);
  const reveal = Math.floor(tween(frame, 336, 110, 0, jsonLines.length, ease.inOut));

  return (
    <AbsoluteFill style={{ opacity: sceneIn * sceneOut }}>
      <Chapter index={1} title="Fetching the Data" opacity={progress(frame, 10, 30)} light />
      <WorldLabels frame={frame} reqT={reqT} resT={resT} unfurl={unfurl} />

      {/* HTTP request card */}
      <Paper style={{ left: 620, top: 150, width: 680, padding: "22px 30px", opacity: progress(frame, 30, 30) * (1 - progress(frame, 290, 25)), transform: `translateY(${tween(frame, 30, 30, 20, 0)}px)` }}>
        <div style={{ fontFamily: fonts.body, fontWeight: 800, letterSpacing: 4, fontSize: 18, color: palette.string }}>HTTP REQUEST</div>
        <div style={{ fontFamily: fonts.mono, fontSize: 28, marginTop: 8 }}>
          <span style={{ color: "#4C6E8A", fontWeight: 600 }}>GET</span> https://ghibliapi.vercel.app/films
        </div>
        <div style={{ fontFamily: fonts.mono, fontSize: 20, color: palette.inkSoft, marginTop: 6 }}>Accept: application/json</div>
      </Paper>

      {/* JSON response parchment */}
      <Paper
        style={{
          left: 560,
          top: 150,
          width: 800,
          padding: "26px 36px 30px",
          opacity: unfurl,
          transform: `scale(${0.6 + unfurl * 0.4}) rotate(${(1 - unfurl) * -4}deg)`,
          transformOrigin: "50% 40%",
          clipPath: `inset(0 0 ${(1 - unfurl) * 100}% 0 round 22px)`,
        }}
      >
        <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
          {["200 OK", "application/json", `${normalizationReport.received} records`].map((chip, i) => (
            <div
              key={chip}
              style={{
                fontFamily: fonts.mono,
                fontSize: 20,
                fontWeight: 600,
                padding: "6px 14px",
                borderRadius: 30,
                background: i === 0 ? "#4C8A4F" : "#EADFC6",
                color: i === 0 ? "#fff" : palette.ink,
                opacity: progress(frame, 320 + i * 12, 20),
              }}
            >
              {chip}
            </div>
          ))}
        </div>
        <Code lines={jsonLines} size={23} reveal={reveal} />
      </Paper>

      {/* Callout: numbers are strings */}
      <div
        style={{
          position: "absolute",
          left: 90,
          top: 170,
          width: 400,
          opacity: stringsCallout,
          transform: `scale(${0.8 + stringsCallout * 0.2}) rotate(-2deg)`,
          fontFamily: fonts.display,
          fontSize: 34,
          fontStyle: "italic",
          color: palette.paper,
          padding: "16px 22px",
          borderRadius: 18,
          background: "rgba(36,40,64,0.72)",
          boxShadow: "0 14px 30px rgba(0,0,0,0.25)",
        }}
      >
        <svg width={120} height={60} style={{ position: "absolute", right: -100, top: 40, transform: "scaleX(-1)" }}>
          <path d="M 110 30 C 70 10 40 50 6 34" stroke={palette.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d="M 18 24 L 6 34 L 20 42" stroke={palette.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
        </svg>
        Numbers arrive as <span style={{ color: "#FFC2A8", fontStyle: "normal", fontFamily: fonts.mono, fontSize: 30 }}>"strings"</span>
        <div style={{ fontFamily: fonts.body, fontStyle: "normal", fontSize: 22, marginTop: 8, opacity: 0.9 }}>release_date · running_time · rt_score</div>
      </div>
    </AbsoluteFill>
  );
};
