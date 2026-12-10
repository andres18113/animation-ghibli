import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, progress, tween } from "../lib/motion";
import { fonts, palette } from "../theme";
import { Chapter, Code, FilmCard, Paper } from "../components/ui";
import { films, normalizationReport, traces } from "../data";

// Beats (frames relative to the scene), aligned with the narration word timings.
const BEAT = { validate: 67, normalize: 114, convert: 166, typed: 215, grid: 292 };

const stations = [
  { label: "Validate", hint: "required fields · types · ranges", at: BEAT.validate, icon: "✓" },
  { label: "Normalize", hint: "trim · \"124\" → 124 · camelCase", at: BEAT.normalize, icon: "≈" },
  { label: "Transform", hint: "raw record → Film object", at: BEAT.convert, icon: "✦" },
];

interface Row {
  rawKey: string;
  key: string;
  raw: string;
  value: string;
  numeric: boolean;
  rule: string;
}

export const Transform: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const sceneIn = progress(frame, 0, 24);
  const sceneOut = 1 - progress(frame, durationInFrames - 20, 20, ease.in);

  const raw = traces.rawSample[0];
  const film = films.find((f) => f.id === raw.id) ?? films[0];
  const rows: Row[] = [
    { rawKey: "title", key: "title", raw: `"${raw.title}"`, value: `"${film.title}"`, numeric: false, rule: "non-empty string" },
    { rawKey: "release_date", key: "releaseYear", raw: `"${raw.release_date}"`, value: String(film.releaseYear), numeric: true, rule: "integer 1900–2100" },
    { rawKey: "running_time", key: "durationMinutes", raw: `"${raw.running_time}"`, value: String(film.durationMinutes), numeric: true, rule: "integer 1–600" },
    { rawKey: "rt_score", key: "rating", raw: `"${raw.rt_score}"`, value: String(film.rating), numeric: true, rule: "integer 0–100" },
    { rawKey: "director", key: "director", raw: `"${raw.director}"`, value: `"${film.director}"`, numeric: false, rule: "trimmed string" },
  ];

  const normalized = progress(frame, BEAT.normalize, 40, ease.inOut);
  const typed = progress(frame, BEAT.convert, 30);
  const toGrid = progress(frame, BEAT.grid - 10, 30, ease.inOut);
  const markerX = tween(frame, 40, BEAT.convert - 20, 0, 2, ease.inOut);

  return (
    <AbsoluteFill style={{ opacity: sceneIn * sceneOut }}>
      <Chapter index={2} title="From Data to Films" opacity={progress(frame, 5, 25)} light />

      {/* Pipeline signposts */}
      <div style={{ position: "absolute", left: 360, top: 150, width: 1200, height: 120, opacity: 1 - toGrid }}>
        <svg width={1200} height={120} style={{ position: "absolute", inset: 0 }}>
          <path d="M 120 50 C 320 10 480 90 600 50 S 900 10 1080 50" stroke="rgba(255,248,230,0.8)" strokeWidth={4} strokeDasharray="4 14" strokeLinecap="round" fill="none" />
          <circle cx={120 + markerX * 480} cy={50} r={14} fill={palette.lantern} opacity={progress(frame, 40, 20)} />
          <circle cx={120 + markerX * 480} cy={50} r={30} fill={palette.lantern} opacity={progress(frame, 40, 20) * 0.3} />
        </svg>
        {stations.map((s, i) => {
          const lit = progress(frame, s.at - 6, 20, ease.back);
          return (
            <div key={s.label} style={{ position: "absolute", left: 120 + i * 480 - 150, top: 0, width: 300, textAlign: "center" }}>
              <div
                style={{
                  margin: "0 auto",
                  width: 100,
                  height: 100,
                  borderRadius: 50,
                  background: lit > 0.1 ? palette.paper : "rgba(247,240,225,0.35)",
                  border: `4px solid ${lit > 0.1 ? palette.string : "rgba(255,255,255,0.5)"}`,
                  display: "grid",
                  placeItems: "center",
                  fontSize: 44,
                  color: palette.meadowDeep,
                  transform: `scale(${0.85 + lit * 0.15})`,
                  boxShadow: lit > 0.1 ? `0 0 ${30 * lit}px rgba(255,200,107,0.9)` : "none",
                }}
              >
                {s.icon}
              </div>
              <div style={{ display: "inline-block", marginTop: 10, padding: "6px 18px 8px", borderRadius: 16, background: "rgba(36,40,64,0.66)", boxShadow: "0 8px 20px rgba(0,0,0,0.2)" }}>
                <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 32, color: palette.paper }}>
                  {i + 1}. {s.label}
                </div>
                <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 18, color: palette.paper, opacity: 0.55 + 0.4 * lit, whiteSpace: "nowrap" }}>{s.hint}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Featured record: raw JSON -> validated -> normalized -> Film */}
      <Paper style={{ left: 130, top: 400, width: 860, padding: "26px 34px", opacity: progress(frame, 14, 24) * (1 - toGrid), transform: `translateX(${tween(frame, 14, 30, -40, 0)}px)` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={{ fontFamily: fonts.mono, fontSize: 22, color: palette.inkSoft }}>
            {typed > 0.5 ? (
              <>
                <span style={{ color: "#8C4F9A" }}>const</span> film: <span style={{ color: "#2F7E6B" }}>Film</span> = {"{"}
              </>
            ) : (
              <>records[0] · raw JSON {"{"}</>
            )}
          </div>
          <div style={{ fontFamily: fonts.body, fontWeight: 800, fontSize: 18, letterSpacing: 3, color: palette.string }}>
            {typed > 0.5 ? "TYPED OBJECT" : normalized > 0.5 ? "NORMALIZED" : frame > BEAT.validate ? "VALIDATING" : "RAW"}
          </div>
        </div>
        {rows.map((r, i) => {
          const check = progress(frame, BEAT.validate + i * 7, 14, ease.back);
          const showKey = normalized > 0.5 ? r.key : `"${r.rawKey}"`;
          const showVal = normalized > 0.5 ? r.value : r.raw;
          const valColor = normalized > 0.5 && r.numeric ? "#C9862E" : r.numeric ? "#C0533A" : "#7A8C2E";
          const swapPulse = r.numeric ? Math.sin(progress(frame, BEAT.normalize + i * 5, 30) * Math.PI) : 0;
          return (
            <div key={r.key} style={{ display: "flex", alignItems: "center", fontFamily: fonts.mono, fontSize: 28, lineHeight: 1.75, paddingLeft: 28 }}>
              <span style={{ color: "#2F6F8F", minWidth: 270 }}>{showKey}</span>
              <span>:&nbsp;</span>
              <span style={{ color: valColor, transform: `scale(${1 + swapPulse * 0.15})`, display: "inline-block", whiteSpace: "nowrap", fontWeight: normalized > 0.5 && r.numeric ? 600 : 400 }}>{showVal}</span>
              {typed > 0.5 && <span style={{ color: "#2F7E6B", fontSize: 20, marginLeft: 12, opacity: typed }}>{r.numeric ? "number" : "string"}</span>}
              <span style={{ flex: 1 }} />
              {normalized < 0.5 && <span style={{ fontFamily: fonts.body, fontSize: 18, color: palette.inkSoft, opacity: check * (1 - normalized * 2), marginRight: 12, whiteSpace: "nowrap" }}>{r.rule}</span>}
              <span style={{ color: palette.meadowDeep, fontSize: 28, opacity: check, transform: `scale(${check})`, display: "inline-block" }}>✓</span>
            </div>
          );
        })}
        <div style={{ fontFamily: fonts.mono, fontSize: 22, color: palette.inkSoft }}>{"}"}</div>
      </Paper>

      {/* Film interface + resulting card */}
      <Paper style={{ left: 1060, top: 400, width: 470, padding: "22px 28px", opacity: progress(frame, BEAT.typed - 10, 24) * (1 - toGrid), transform: `translateY(${tween(frame, BEAT.typed - 10, 30, 30, 0)}px)` }}>
        <Code
          size={22}
          lines={[
            [{ text: "interface ", tone: "kw" }, { text: "Film", tone: "type" }, { text: " {" }],
            [{ text: "  id", tone: "key" }, { text: ": " }, { text: "string", tone: "type" }],
            [{ text: "  title", tone: "key" }, { text: ": " }, { text: "string", tone: "type" }],
            [{ text: "  releaseYear", tone: "key" }, { text: ": " }, { text: "number", tone: "type" }],
            [{ text: "  durationMinutes", tone: "key" }, { text: ": " }, { text: "number", tone: "type" }],
            [{ text: "  rating", tone: "key" }, { text: ": " }, { text: "number", tone: "type" }],
            [{ text: "  director", tone: "key" }, { text: ": " }, { text: "string", tone: "type" }],
            [{ text: "}" }],
          ]}
        />
      </Paper>
      <div style={{ position: "absolute", left: 1570, top: 420, opacity: progress(frame, BEAT.typed + 20, 20) * (1 - toGrid), transform: `rotate(${tween(frame, BEAT.typed + 20, 30, 8, 3, ease.back)}deg) scale(${tween(frame, BEAT.typed + 20, 30, 0.7, 1, ease.back)})` }}>
        <FilmCard film={film} width={250} highlight={palette.lantern} />
      </div>

      {/* Normalization report */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 150 + (1 - toGrid) * 1000, display: "flex", justifyContent: "center", gap: 16, opacity: toGrid }}>
        {[
          `${normalizationReport.received} received`,
          `${normalizationReport.accepted} valid Film objects`,
          `${normalizationReport.rejected.length} rejected`,
          `${normalizationReport.conversions} string → number conversions`,
        ].map((chip, i) => (
          <div key={chip} style={{ fontFamily: fonts.body, fontWeight: 800, fontSize: 24, padding: "10px 22px", borderRadius: 30, background: i === 1 ? palette.meadowDeep : "rgba(247,240,225,0.92)", color: i === 1 ? "#fff" : palette.ink, boxShadow: "0 8px 20px rgba(0,0,0,0.18)" }}>
            {chip}
          </div>
        ))}
      </div>

      {/* All 22 films, ready to sort and search */}
      <div style={{ position: "absolute", left: 120, top: 240, width: 1680, display: "flex", flexWrap: "wrap", gap: 14, justifyContent: "center" }}>
        {films.map((f, i) => {
          const p = progress(frame, BEAT.grid + i * 3, 30, ease.back);
          return (
            <div key={f.id} style={{ opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 80}px) rotate(${(1 - p) * ((i % 3) - 1) * 8}deg)` }}>
              <FilmCard film={f} width={188} compact />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
