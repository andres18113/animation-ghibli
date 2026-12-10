import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, progress, tween } from "../lib/motion";
import { fonts, palette } from "../theme";
import { Chapter, Code, Paper } from "../components/ui";
import { normalizationReport, traces } from "../data";

const CLIENT = { x: 250, y: 760 };
const SERVER = { x: 1680, y: 560 };

/** Quadratic bezier point. */
const arc = (t: number, a: { x: number; y: number }, b: { x: number; y: number }, lift: number) => {
  const cx = (a.x + b.x) / 2;
  const cy = Math.min(a.y, b.y) - lift;
  const x = (1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t ** 2 * b.x;
  const y = (1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t ** 2 * b.y;
  const dx = 2 * (1 - t) * (cx - a.x) + 2 * t * (b.x - cx);
  const dy = 2 * (1 - t) * (cy - a.y) + 2 * t * (b.y - cy);
  return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
};

const Cottage: React.FC<{ glow: number }> = ({ glow }) => (
  <g transform={`translate(${CLIENT.x} ${CLIENT.y})`}>
    <ellipse cx={0} cy={92} rx={170} ry={22} fill="rgba(30,40,20,0.25)" />
    <rect x={-95} y={-10} width={190} height={100} rx={8} fill="#F3E6CC" stroke="#6B4A3A" strokeWidth={4} />
    <path d="M -120 -5 L 0 -95 L 120 -5 Z" fill="#C65D4A" stroke="#6B4A3A" strokeWidth={4} strokeLinejoin="round" />
    <rect x={40} y={-90} width={22} height={40} fill="#8C6E5A" />
    <rect x={-60} y={20} width={50} height={44} rx={6} fill={`rgba(255,210,122,${0.6 + glow * 0.4})`} stroke="#6B4A3A" strokeWidth={3} />
    <rect x={20} y={28} width={44} height={62} rx={4} fill="#8C6E5A" />
    <text x={0} y={140} textAnchor="middle" fontFamily={fonts.body} fontWeight={800} fontSize={24} fill={palette.paper} style={{ paintOrder: "stroke" }} stroke="rgba(30,30,40,0.55)" strokeWidth={6}>
      CLIENT · Ghibli Explorer
    </text>
  </g>
);

const Tower: React.FC<{ glow: number }> = ({ glow }) => (
  <g transform={`translate(${SERVER.x} ${SERVER.y})`}>
    <circle cx={0} cy={-120} r={60 + glow * 90} fill="#FFD98A" opacity={glow * 0.35} />
    <path d="M -60 260 L -38 -80 L 38 -80 L 60 260 Z" fill="#B9A89A" stroke="#5E4A44" strokeWidth={4} />
    {[0, 1, 2, 3].map((i) => (
      <rect key={i} x={-12} y={-40 + i * 70} width={24} height={34} rx={12} fill={glow > 0.2 ? "#FFD27A" : "#5E4A44"} />
    ))}
    <rect x={-52} y={-100} width={104} height={26} rx={6} fill="#8C6E5A" />
    <path d="M -46 -100 L 0 -170 L 46 -100 Z" fill="#4C6E8A" stroke="#2E3F55" strokeWidth={4} />
    <circle cx={0} cy={-132} r={12} fill={glow > 0.2 ? "#FFF1C2" : "#E8D8B8"} />
    <text x={0} y={310} textAnchor="middle" fontFamily={fonts.body} fontWeight={800} fontSize={24} fill={palette.paper} style={{ paintOrder: "stroke" }} stroke="rgba(30,30,40,0.55)" strokeWidth={6}>
      SERVER · ghibliapi.vercel.app
    </text>
  </g>
);

const Plane: React.FC<{ x: number; y: number; angle: number; label: string; color: string }> = ({ x, y, angle, label, color }) => (
  <g transform={`translate(${x} ${y})`}>
    <g transform={`rotate(${angle})`}>
      <path d="M 36 0 L -26 -20 L -14 0 L -26 20 Z" fill="#FFFDF6" stroke="#6B4A3A" strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M 36 0 L -14 0 L -20 10 Z" fill="#E9DCC2" stroke="#6B4A3A" strokeWidth={2} />
    </g>
    <g transform="translate(0 -52)">
      <rect x={-78} y={-22} width={156} height={40} rx={20} fill={color} />
      <text x={0} y={6} textAnchor="middle" fontFamily={fonts.mono} fontWeight={600} fontSize={20} fill="#fff">
        {label}
      </text>
    </g>
  </g>
);

export const Fetch: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const sceneIn = progress(frame, 0, 30);
  const sceneOut = 1 - progress(frame, durationInFrames - 24, 24, ease.in);

  const reqT = progress(frame, 70, 150, ease.inOut);
  const req = arc(reqT, { x: CLIENT.x + 60, y: CLIENT.y - 120 }, { x: SERVER.x - 40, y: SERVER.y - 140 }, 260);
  const towerGlow = progress(frame, 215, 30) * (1 - 0.3 * progress(frame, 300, 60));
  const resT = progress(frame, 245, 70, ease.inOut);
  const res = arc(resT, { x: SERVER.x - 40, y: SERVER.y - 140 }, { x: 960, y: 520 }, 160);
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
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <Cottage glow={progress(frame, 40, 30)} />
        <Tower glow={towerGlow} />
        {reqT > 0 && reqT < 1 && (
          <>
            <path
              d={`M ${CLIENT.x + 60} ${CLIENT.y - 120} Q ${(CLIENT.x + SERVER.x) / 2} ${Math.min(CLIENT.y, SERVER.y) - 400} ${req.x} ${req.y}`}
              fill="none"
              stroke="rgba(255,250,235,0.7)"
              strokeWidth={3}
              strokeDasharray="10 12"
            />
            <Plane x={req.x} y={req.y} angle={req.angle} label="GET /films" color="#4C6E8A" />
          </>
        )}
        {resT > 0 && unfurl < 0.3 && <Plane x={res.x} y={res.y} angle={res.angle + 180} label="200 OK" color="#4C8A4F" />}
      </svg>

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
          left: 1390,
          top: 170,
          width: 330,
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
        <svg width={120} height={60} style={{ position: "absolute", left: -112, top: 60 }}>
          <path d="M 110 30 C 70 10 40 50 6 34" stroke={palette.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d="M 18 24 L 6 34 L 20 42" stroke={palette.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
        </svg>
        Numbers arrive as <span style={{ color: "#FFC2A8", fontStyle: "normal", fontFamily: fonts.mono, fontSize: 30 }}>"strings"</span>
        <div style={{ fontFamily: fonts.body, fontStyle: "normal", fontSize: 22, marginTop: 8, opacity: 0.9 }}>release_date · running_time · rt_score</div>
      </div>
    </AbsoluteFill>
  );
};
