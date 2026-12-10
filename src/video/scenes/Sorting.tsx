import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, progress } from "../lib/motion";
import { algorithmColors, fonts, palette } from "../theme";
import { Chapter, FilmArt } from "../components/ui";
import { filmById, films, traces } from "../data";
import { playTrace } from "../lib/tracePlayer";
import type { SortKey, SortTrace } from "../../core/types";

// ---------- Part A: one collection, four sort keys (beats follow the narration) ----------
const KEY_BEATS: { key: SortKey | null; at: number; label: string }[] = [
  { key: null, at: 0, label: "API order" },
  { key: "title", at: 92, label: "Title A→Z" },
  { key: "releaseYear", at: 135, label: "Year ↑" },
  { key: "durationMinutes", at: 163, label: "Duration ↑" },
  { key: "rating", at: 201, label: "Rating ↓" },
];
const SHELF_OUT = 262;

const valueFor = (key: SortKey | null, id: string) => {
  const f = filmById.get(id)!;
  if (key === "releaseYear" || key === null) return String(f.releaseYear);
  if (key === "durationMinutes") return `${f.durationMinutes}′`;
  if (key === "rating") return `★${f.rating}`;
  return f.title.replace(/^The /, "").charAt(0);
};

const Shelf: React.FC<{ frame: number }> = ({ frame }) => {
  const apiOrder = films.map((f) => f.id);
  const orderFor = (k: SortKey | null) => (k ? traces.orders[k] : apiOrder);
  const active = KEY_BEATS.filter((b) => frame >= b.at).length - 1;
  const cur = KEY_BEATS[active];
  const prev = KEY_BEATS[Math.max(0, active - 1)];
  const t = active === 0 ? 1 : progress(frame, cur.at, 26, ease.inOut);
  const curOrder = orderFor(cur.key);
  const prevOrder = orderFor(prev.key);
  const W = 70;
  const GAP = 6;
  const left = (1920 - (films.length * (W + GAP) - GAP)) / 2;
  const out = progress(frame, SHELF_OUT - 20, 30, ease.inOut);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: 1 - out, transform: `translateY(${-out * 60}px)` }}>
      {/* Sort key chips */}
      <div style={{ position: "absolute", top: 210, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 18 }}>
        {KEY_BEATS.slice(1).map((b, i) => {
          const on = active === i + 1;
          const seen = frame >= b.at - 4;
          return (
            <div
              key={b.label}
              style={{
                fontFamily: fonts.body,
                fontWeight: 800,
                fontSize: 28,
                padding: "12px 28px",
                borderRadius: 40,
                background: on ? palette.ink : "rgba(247,240,225,0.9)",
                color: on ? palette.lantern : palette.ink,
                opacity: seen ? 1 : 0.45,
                transform: `scale(${on ? 1.08 : 1})`,
                boxShadow: on ? "0 10px 30px rgba(0,0,0,0.3)" : "0 6px 14px rgba(0,0,0,0.12)",
              }}
            >
              {b.label}
            </div>
          );
        })}
      </div>
      {/* Film spines */}
      {films.map((f) => {
        const from = prevOrder.indexOf(f.id);
        const to = curOrder.indexOf(f.id);
        const slot = from + (to - from) * t;
        const lift = Math.sin(Math.PI * t) * (from === to ? 0 : 40);
        return (
          <div
            key={f.id}
            style={{
              position: "absolute",
              left: left + slot * (W + GAP),
              top: 330 - lift,
              width: W,
              height: 520,
              borderRadius: 10,
              overflow: "hidden",
              background: palette.paper,
              boxShadow: "0 12px 26px rgba(30,20,10,0.28)",
            }}
          >
            <FilmArt id={f.id} width={W} height={150} kind="poster" position="center top" />
            <div style={{ writingMode: "vertical-rl", fontFamily: fonts.display, fontWeight: 600, fontSize: 21, color: palette.ink, padding: "12px 0", height: 290, margin: "0 auto", whiteSpace: "nowrap", overflow: "hidden" }}>
              {f.title}
            </div>
            <div style={{ position: "absolute", bottom: 10, left: 0, right: 0, textAlign: "center", fontFamily: fonts.mono, fontWeight: 600, fontSize: 17, color: palette.string }}>
              {valueFor(cur.key, f.id)}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- Part B: the algorithm race (real execution traces) ----------
const RACE_START = 300;
const TICKS_PER_FRAME = 0.62;
/** Bookkeeping events (range / pivot / sorted) take less time than real operations. */
const eventCost = (type: string) => (type === "compare" || type === "swap" || type === "write" ? 1 : 0.35);

const useTimeline = (trace: SortTrace) =>
  useMemo(() => {
    const cum = [0];
    trace.steps.forEach((s) => cum.push(cum[cum.length - 1] + eventCost(s.event.type)));
    return cum;
  }, [trace]);

/** Maps elapsed ticks to a fractional event cursor. */
const cursorAt = (cum: number[], ticks: number) => {
  if (ticks <= 0) return 0;
  const total = cum[cum.length - 1];
  if (ticks >= total) return cum.length - 1;
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= ticks) lo = mid;
    else hi = mid;
  }
  return lo + (ticks - cum[lo]) / (cum[lo + 1] - cum[lo]);
};

const names: Record<string, { title: string; big: string; note: string }> = {
  bubble: { title: "Bubble Sort", big: "O(n²)", note: "adjacent swaps, pass after pass" },
  insertion: { title: "Insertion Sort", big: "O(n²)", note: "slides each film into place" },
  merge: { title: "Merge Sort", big: "O(n log n)", note: "split, then merge sorted halves" },
  quick: { title: "Quick Sort", big: "O(n log n) avg", note: "partition around a pivot" },
};

const minD = Math.min(...films.map((f) => f.durationMinutes));
const maxD = Math.max(...films.map((f) => f.durationMinutes));
const barHeight = (id: string) => 22 + ((filmById.get(id)!.durationMinutes - minD) / (maxD - minD)) * 96;

const stateColor: Record<string, string> = {
  compare: palette.lantern,
  swap: palette.rose,
  write: palette.river,
  pivot: palette.plum,
};

const Lane: React.FC<{ trace: SortTrace; y: number; frame: number; focus: number }> = ({ trace, y, frame, focus }) => {
  const cum = useTimeline(trace);
  const ticks = (frame - RACE_START) * TICKS_PER_FRAME;
  const cursor = cursorAt(cum, ticks);
  const f = playTrace(trace, cursor, ease.inOut);
  const color = algorithmColors[trace.algorithm];
  const meta = names[trace.algorithm];
  const PITCH = 52;
  const BAR = 40;
  const x0 = 430;
  const doneAt = RACE_START + cum[cum.length - 1] / TICKS_PER_FRAME;
  const doneP = progress(frame, doneAt, 24, ease.back);
  const enter = progress(frame, SHELF_OUT - 10 + ["bubble", "insertion", "merge", "quick"].indexOf(trace.algorithm) * 8, 30);
  return (
    <div style={{ position: "absolute", left: 70, top: y, width: 1780, height: 158, opacity: enter, filter: `saturate(${0.3 + 0.7 * focus}) brightness(${0.9 + 0.1 * focus})`, transform: `translateY(${(1 - enter) * 40}px)` }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: 20, background: "rgba(247,240,225,0.96)", boxShadow: focus > 0.9 ? `0 0 0 3px ${color}, 0 14px 30px rgba(0,0,0,0.2)` : "0 10px 24px rgba(0,0,0,0.15)" }} />
      <div style={{ position: "absolute", left: 28, top: 22, width: 330 }}>
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 36, color: palette.ink }}>{meta.title}</div>
        <div style={{ fontFamily: fonts.mono, fontSize: 26, color, fontWeight: 600, marginTop: 2 }}>{meta.big}</div>
        <div style={{ fontFamily: fonts.body, fontSize: 18, fontWeight: 700, color: palette.inkSoft, marginTop: 4 }}>{meta.note}</div>
      </div>
      <svg width={PITCH * 22} height={158} style={{ position: "absolute", left: x0 - 70, top: 0 }}>
        {f.slots.map((s) => {
          const h = barHeight(s.fromId) * (1 - s.morph) + barHeight(s.id) * s.morph;
          const x = (s.slot + s.offsetX) * PITCH + 6;
          const fill = s.state !== "idle" ? stateColor[s.state] : s.sorted ? color : "#CBBFA6";
          const lift = s.state === "swap" ? 10 : s.state === "compare" ? 4 : 0;
          return (
            <g key={s.slot} opacity={s.inRange ? 1 : 0.35}>
              {s.state !== "idle" && <rect x={x - 5} y={140 - h - 5 - lift} width={BAR + 10} height={h + 10} rx={10} fill={fill} opacity={0.35} />}
              <rect x={x} y={140 - h - lift} width={BAR} height={h} rx={8} fill={fill} />
              <circle cx={x + BAR / 2} cy={140 - h - lift - 9} r={s.sorted ? 5 : 0} fill={color} />
            </g>
          );
        })}
      </svg>
      <div style={{ position: "absolute", right: 26, top: 20, width: 230, fontFamily: fonts.body, fontWeight: 700, fontSize: 21, color: palette.inkSoft, lineHeight: 1.45 }}>
        <div>
          comparisons <span style={{ float: "right", fontFamily: fonts.mono, color: palette.ink }}>{f.comparisons}</span>
        </div>
        <div>
          swaps <span style={{ float: "right", fontFamily: fonts.mono, color: palette.ink }}>{f.swaps}</span>
        </div>
        <div>
          writes <span style={{ float: "right", fontFamily: fonts.mono, color: palette.ink }}>{f.writes}</span>
        </div>
        <div style={{ opacity: doneP, transform: `scale(${0.7 + doneP * 0.3})`, transformOrigin: "left", color: palette.meadowDeep, fontWeight: 800 }}>✓ sorted</div>
      </div>
    </div>
  );
};

export const Sorting: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const sceneIn = progress(frame, 0, 24);
  const sceneOut = 1 - progress(frame, durationInFrames - 22, 22, ease.in);
  // Narration focus: quadratic pair (~473-650), then divide-and-conquer pair (~657-860).
  const quadFocus = progress(frame, 465, 20) * (1 - progress(frame, 650, 20));
  const dncFocus = progress(frame, 650, 20) * (1 - progress(frame, 880, 30));
  const focusFor = (alg: string) => {
    const isQuad = alg === "bubble" || alg === "insertion";
    return 1 - (isQuad ? dncFocus : quadFocus);
  };
  const race = traces.sortRace;
  return (
    <AbsoluteFill style={{ opacity: sceneIn * sceneOut }}>
      <Chapter index={3} title="Sorting Algorithms" opacity={progress(frame, 5, 25)} light />
      {frame < SHELF_OUT + 20 && <Shelf frame={frame} />}
      {frame >= SHELF_OUT - 20 && (
        <>
          <div
            style={{
              position: "absolute",
              top: 52,
              right: 70,
              fontFamily: fonts.body,
              fontWeight: 800,
              fontSize: 22,
              color: palette.paper,
              textAlign: "right",
              padding: "8px 18px",
              borderRadius: 16,
              background: "rgba(36,40,64,0.55)",
              opacity: progress(frame, SHELF_OUT, 30),
            }}
          >
            Same {films.length} films · key: duration ↑ · bar height = running time
            <div style={{ fontWeight: 600, fontSize: 18, opacity: 0.9 }}>playback: one tick per comparison, swap or write</div>
          </div>
          {race.map((trace, i) => (
            <Lane key={trace.algorithm} trace={trace} y={215 + i * 172} frame={frame} focus={focusFor(trace.algorithm)} />
          ))}
        </>
      )}
    </AbsoluteFill>
  );
};
