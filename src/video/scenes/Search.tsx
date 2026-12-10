import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, progress } from "../lib/motion";
import { fonts, palette } from "../theme";
import { Chapter, Paper, SearchIcon } from "../components/ui";
import { filmById, traces } from "../data";

const LINEAR_QUERY = "castle";
const BINARY_QUERY = "Spirited Away";
const LINEAR_START = 40;
const LINEAR_PER_STEP = 8;
// Binary probes land on the narration: "halves" (356) … "finds Spirited Away" (456-476).
const BINARY_STEP_FRAMES = [318, 368, 418, 466];

const Highlight: React.FC<{ text: string; needle: string; on: boolean }> = ({ text, needle, on }) => {
  const at = text.toLowerCase().indexOf(needle.toLowerCase());
  if (!on || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span style={{ background: "rgba(255,200,107,0.45)", borderRadius: 6, padding: "0 3px", color: "#FFF4D6" }}>{text.slice(at, at + needle.length)}</span>
      {text.slice(at + needle.length)}
    </>
  );
};

const PanelHeader: React.FC<{ title: string; complexity: string; query: string; note: string }> = ({ title, complexity, query, note }) => (
  <div style={{ marginBottom: 18 }}>
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
      <div style={{ fontFamily: fonts.display, fontSize: 40, fontWeight: 600 }}>{title}</div>
      <div style={{ fontFamily: fonts.mono, fontSize: 30, color: palette.lantern }}>{complexity}</div>
    </div>
    <div style={{ display: "flex", gap: 14, alignItems: "center", marginTop: 10 }}>
      <div style={{ fontFamily: fonts.mono, fontSize: 24, background: "rgba(255,248,230,0.12)", border: "1px solid rgba(255,220,160,0.4)", borderRadius: 12, padding: "6px 16px" }}>
        <SearchIcon />“{query}”
      </div>
      <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 20, opacity: 0.8 }}>{note}</div>
    </div>
  </div>
);

export const Search: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const sceneIn = progress(frame, 0, 24);
  const sceneOut = 1 - progress(frame, durationInFrames - 22, 22, ease.in);

  // Linear search playback
  const linear = traces.linear;
  const linearCursor = interpolate(frame, [LINEAR_START, LINEAR_START + linear.steps.length * LINEAR_PER_STEP], [0, linear.steps.length], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const checked = Math.floor(linearCursor);
  const linearDone = checked >= linear.steps.length;
  const matchesSoFar = linear.steps.slice(0, checked).filter((s) => s.matched).length;

  // Binary search playback
  const binary = traces.binary;
  const index = traces.titleIndex;
  const stepNow = BINARY_STEP_FRAMES.filter((f) => frame >= f).length - 1; // -1 = not started
  const step = stepNow >= 0 ? binary.steps[Math.min(stepNow, binary.steps.length - 1)] : null;
  const prevStep = stepNow > 0 ? binary.steps[stepNow - 1] : null;
  const stepAge = stepNow >= 0 ? frame - BINARY_STEP_FRAMES[stepNow] : 0;
  const ROW = 25;
  const listTop = 0;
  const lo = step ? step.lo : 0;
  const hi = step ? step.hi : index.length - 1;
  const loPrev = prevStep ? prevStep.lo : 0;
  const hiPrev = prevStep ? prevStep.hi : index.length - 1;
  const bracketT = step ? ease.out(Math.min(1, stepAge / 18)) : 0;
  const bLo = loPrev + (lo - loPrev) * bracketT;
  const bHi = hiPrev + (hi - hiPrev) * bracketT;
  const found = step?.outcome === "match" && stepAge >= 6;

  return (
    <AbsoluteFill style={{ opacity: sceneIn * sceneOut }}>
      <Chapter index={4} title="Searching the Collection" opacity={progress(frame, 5, 25)} light />

      {/* Linear search */}
      <Paper tone="dark" style={{ left: 90, top: 150, width: 820, height: 770, padding: "28px 34px", opacity: progress(frame, 8, 24), transform: `translateY(${(1 - progress(frame, 8, 30)) * 30}px)` }}>
        <PanelHeader title="Linear Search" complexity="O(n)" query={LINEAR_QUERY} note="partial match · any order" />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gridAutoFlow: "column", gridTemplateRows: "repeat(11, 42px)", columnGap: 18 }}>
          {linear.steps.map((s, i) => {
            const title = filmById.get(s.id)?.title ?? s.id;
            const isCurrent = i === checked && !linearDone;
            const wasChecked = i < checked;
            return (
              <div
                key={s.id}
                style={{
                  fontFamily: fonts.body,
                  fontWeight: 700,
                  fontSize: 21,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "0 10px",
                  borderRadius: 10,
                  background: isCurrent ? "rgba(255,200,107,0.25)" : wasChecked && s.matched ? "rgba(127,176,105,0.3)" : "transparent",
                  boxShadow: isCurrent ? "0 0 24px rgba(255,200,107,0.6)" : "none",
                  opacity: wasChecked && !s.matched ? 0.38 : 1,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                }}
              >
                <span style={{ fontFamily: fonts.mono, fontSize: 16, opacity: 0.6, width: 24 }}>{i}</span>
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
                  <Highlight text={title} needle={LINEAR_QUERY} on={wasChecked && s.matched} />
                </span>
                {wasChecked && <span style={{ color: s.matched ? "#A7E08A" : "rgba(255,255,255,0.5)" }}>{s.matched ? "✓" : "✗"}</span>}
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 18, display: "flex", justifyContent: "space-between", fontFamily: fonts.body, fontWeight: 800, fontSize: 24 }}>
          <span>
            comparisons: <span style={{ color: palette.lantern, fontFamily: fonts.mono }}>{Math.min(checked, linear.comparisons)}</span> / {linear.steps.length}
          </span>
          <span>
            matches: <span style={{ color: "#A7E08A", fontFamily: fonts.mono }}>{matchesSoFar}</span>
          </span>
        </div>
      </Paper>

      {/* Binary search */}
      <Paper tone="dark" style={{ left: 990, top: 150, width: 840, height: 770, padding: "28px 34px", opacity: progress(frame, 210, 24), transform: `translateY(${(1 - progress(frame, 210, 30)) * 30}px)` }}>
        <PanelHeader title="Binary Search" complexity="O(log n)" query={BINARY_QUERY} note="exact match · sorted title index" />
        <div style={{ position: "relative", height: index.length * ROW, marginLeft: 70 }}>
          {/* lo..hi bracket */}
          {step && (
            <div
              style={{
                position: "absolute",
                left: -26,
                top: listTop + bLo * ROW,
                height: (bHi - bLo + 1) * ROW,
                width: 10,
                borderRadius: 5,
                background: palette.river,
                boxShadow: `0 0 16px ${palette.river}`,
              }}
            />
          )}
          {step && (
            <>
              <div style={{ position: "absolute", left: -70, top: bLo * ROW - 2, fontFamily: fonts.mono, fontSize: 16, color: palette.river }}>lo</div>
              <div style={{ position: "absolute", left: -70, top: bHi * ROW + 4, fontFamily: fonts.mono, fontSize: 16, color: palette.river }}>hi</div>
            </>
          )}
          {index.map((entry, i) => {
            const inWindow = !step || (i >= lo && i <= hi);
            const isMid = step && i === step.mid;
            const isFound = found && i === binary.foundAt;
            return (
              <div
                key={entry.id}
                style={{
                  position: "absolute",
                  top: i * ROW,
                  left: 0,
                  right: 230,
                  height: ROW - 2,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontFamily: fonts.body,
                  fontWeight: 700,
                  fontSize: 19,
                  padding: "0 10px",
                  borderRadius: 8,
                  background: isFound ? "rgba(127,176,105,0.55)" : isMid ? "rgba(255,200,107,0.3)" : "transparent",
                  boxShadow: isFound ? "0 0 26px rgba(167,224,138,0.8)" : "none",
                  opacity: inWindow ? 1 : 0.22,
                }}
              >
                <span style={{ fontFamily: fonts.mono, fontSize: 14, opacity: 0.6, width: 22 }}>{i}</span>
                {entry.title}
              </div>
            );
          })}
          {/* Probe log */}
          <div style={{ position: "absolute", right: -10, top: 0, width: 230, fontFamily: fonts.mono, fontSize: 18 }}>
            {binary.steps.map((s, i) => {
              const p = i <= stepNow ? progress(frame, BINARY_STEP_FRAMES[i], 14, ease.back) : 0;
              const label = s.outcome === "match" ? "match ✓" : s.outcome === "go-left" ? "← go left" : "go right →";
              return (
                <div key={i} style={{ position: "absolute", top: 40 + i * 64, opacity: p, transform: `translateX(${(1 - p) * 20}px)`, color: s.outcome === "match" ? "#A7E08A" : palette.lantern, whiteSpace: "nowrap" }}>
                  <div style={{ fontSize: 15, opacity: 0.75, color: palette.paper }}>probe {i + 1} · lo={s.lo} hi={s.hi}</div>
                  mid={s.mid} {label}
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ marginTop: 18, display: "flex", justifyContent: "space-between", fontFamily: fonts.body, fontWeight: 800, fontSize: 24 }}>
          <span>
            comparisons: <span style={{ color: palette.lantern, fontFamily: fonts.mono }}>{Math.max(0, Math.min(stepNow + 1, binary.comparisons))}</span>
          </span>
          <span style={{ opacity: 0.85 }}>
            worst case ⌈log₂(n+1)⌉ = <span style={{ fontFamily: fonts.mono }}>{Math.ceil(Math.log2(index.length + 1))}</span>
          </span>
        </div>
      </Paper>
    </AbsoluteFill>
  );
};
