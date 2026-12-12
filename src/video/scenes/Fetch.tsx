import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, progress, tween } from "../lib/motion";
import { fonts, palette } from "../theme";
import { Chapter, Code, Paper } from "../components/ui";
import { normalizationReport, traces } from "../data";
import { FPS, scene } from "../timeline";
import { projectToScreen } from "../../world3d/shots";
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

type XY = { x: number; y: number };
const bezier = (a: XY, c: XY, b: XY, u: number): XY => ({
  x: (1 - u) ** 2 * a.x + 2 * (1 - u) * u * c.x + u * u * b.x,
  y: (1 - u) ** 2 * a.y + 2 * (1 - u) * u * c.y + u * u * b.y,
});

/** A quiet luminous channel between client and server: a light bead carries the request and the response. */
const Connection: React.FC<{ client: XY; server: XY; frame: number; reqT: number; resT: number; fade: number }> = ({ client, server, frame, reqT, resT, fade }) => {
  const span = Math.hypot(server.x - client.x, server.y - client.y);
  // The channel sags gently below the chord, clear of the request card at the top of the frame.
  const ctrl = { x: (client.x + server.x) / 2 + span * 0.08, y: (client.y + server.y) / 2 + span * 0.3 };
  const d = `M ${client.x} ${client.y} Q ${ctrl.x} ${ctrl.y} ${server.x} ${server.y}`;
  const length = Array.from({ length: 24 }, (_, i) => [bezier(client, ctrl, server, i / 24), bezier(client, ctrl, server, (i + 1) / 24)])
    .reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
  const drawIn = progress(frame, 34, 40, ease.inOut);
  const ripple = (start: number) => {
    const u = progress(frame, start, 42, ease.out);
    return u > 0 && u < 1 ? u : null;
  };
  const arrivedServer = ripple(70 + 93 - 6);
  const arrivedClient = ripple(245 + 70 - 6);
  const packet = (u: number, from: XY, to: XY, color: string, label: string) => {
    if (u <= 0 || u >= 1) return null;
    const forward = from === client;
    const p = bezier(client, ctrl, server, forward ? u : 1 - u);
    const visible = Math.min(1, u * 8, (1 - u) * 8);
    const travelled = length * u;
    return (
      <g opacity={visible}>
        <path d={d} stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" filter="url(#channel-glow)"
          strokeDasharray={forward ? `${travelled} ${length}` : `0 ${length - travelled} ${travelled} ${length}`} opacity={0.85} />
        <path d={d} stroke={color} strokeWidth={3.5} fill="none" strokeLinecap="round"
          strokeDasharray={forward ? `${travelled} ${length}` : `0 ${length - travelled} ${travelled} ${length}`} />
        <circle cx={p.x} cy={p.y} r={24} fill={color} opacity={0.55} filter="url(#channel-glow)" />
        <circle cx={p.x} cy={p.y} r={10} fill="#FFFBEF" stroke={color} strokeWidth={2.5} />
        <g transform={`translate(${p.x}, ${p.y - 40})`}>
          <rect x={-label.length * 6.6 - 16} y={-19} width={label.length * 13.2 + 32} height={38} rx={19} fill={color} opacity={0.94} />
          <text x={0} y={7} textAnchor="middle" fontFamily={fonts.mono} fontWeight={700} fontSize={20} fill="#FFFBEF">{label}</text>
        </g>
      </g>
    );
  };
  const ring = (at: XY, u: number | null, color: string) => u === null ? null : (
    <g fill="none" stroke={color}>
      <circle cx={at.x} cy={at.y} r={12 + 64 * u} strokeWidth={7 * (1 - u) + 1.5} opacity={1 - u * u} />
      <circle cx={at.x} cy={at.y} r={12 + 64 * u} stroke="#FFF6E0" strokeWidth={2} opacity={1 - u * u} />
      <circle cx={at.x} cy={at.y} r={12 + 36 * u} strokeWidth={3 * (1 - u) + 1} opacity={0.8 * (1 - u)} />
    </g>
  );
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: fade }}>
      <defs>
        <filter id="channel-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={5} /></filter>
      </defs>
      <path d={d} stroke="rgba(36,40,64,0.28)" strokeWidth={6} fill="none" strokeLinecap="round"
        strokeDasharray={`${length * drawIn} ${length}`} />
      <path d={d} stroke="rgba(255,250,235,0.45)" strokeWidth={9} fill="none" strokeLinecap="round" filter="url(#channel-glow)"
        strokeDasharray={`${length * drawIn} ${length}`} />
      <path d={d} stroke="rgba(255,250,235,0.85)" strokeWidth={3} fill="none" strokeLinecap="round"
        strokeDasharray="3 11" strokeDashoffset={-frame * 0.6} opacity={drawIn} />
      {packet(reqT, client, server, "rgba(70,104,140,0.95)", "GET /films")}
      {packet(resT, server, client, "rgba(70,132,84,0.95)", "200 OK · JSON")}
      {ring(server, arrivedServer, "rgba(70,104,140,0.95)")}
      {ring(client, arrivedClient, "rgba(70,132,84,0.95)")}
    </svg>
  );
};

const WorldLabels: React.FC<{ frame: number; reqT: number; resT: number; unfurl: number }> = ({ frame, reqT, resT, unfurl }) => {
  const t = (scene("fetch").from + frame) / FPS;
  const cottage: [number, number, number] = [COTTAGE.x, terrainHeight(COTTAGE.x, COTTAGE.z) + 9, COTTAGE.z];
  const tower: [number, number, number] = [OBSERVATORY.x, terrainHeight(OBSERVATORY.x, OBSERVATORY.z) + 24, OBSERVATORY.z];
  const labelsIn = progress(frame, 24, 30);
  const client = projectToScreen(cottage, t);
  const server = projectToScreen(tower, t);
  return (
    <>
      {client.visible && server.visible && (
        <Connection client={client} server={server} frame={frame} reqT={reqT} resT={resT} fade={labelsIn * (1 - progress(unfurl, 0.1, 0.5))} />
      )}
      <Pin world={cottage} t={t} text="CLIENT" sub="Ghibli Explorer (browser)" opacity={labelsIn} />
      <Pin world={tower} t={t} text="SERVER" sub="ghibliapi.vercel.app" opacity={labelsIn} />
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
