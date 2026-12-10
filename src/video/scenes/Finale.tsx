import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, progress, tween } from "../lib/motion";
import { algorithmColors, fonts, palette } from "../theme";
import { FilmCard, SearchIcon } from "../components/ui";
import { benchmark, filmById, traces } from "../data";

// Beats aligned to narration: interface 59, Sorting Lab 110, complexity 189, timings 241, operations 298, title 376.
const BEAT = { ui: 40, lab: 108, complexity: 186, timings: 238, ops: 295, title: 362 };
const LAB_N = 2000;
const COLS = "108px 92px 92px 96px 100px 104px";

const rows = [
  { alg: "bubble", name: "Bubble", best: "n", avg: "n²", worst: "n²", stable: true },
  { alg: "insertion", name: "Insertion", best: "n", avg: "n²", worst: "n²", stable: true },
  { alg: "merge", name: "Merge", best: "n log n", avg: "n log n", worst: "n log n", stable: true },
  { alg: "quick", name: "Quick", best: "n log n", avg: "n log n", worst: "n²", stable: false },
];

const fmtMs = (micros: number) => (micros >= 10000 ? `${(micros / 1000).toFixed(1)} ms` : `${(micros / 1000).toFixed(2)} ms`);
const fmtInt = (n: number) => n.toLocaleString("en-US");

const Chip: React.FC<{ on?: boolean; children: React.ReactNode }> = ({ on, children }) => (
  <div style={{ fontFamily: fonts.body, fontWeight: 800, fontSize: 15, padding: "6px 12px", whiteSpace: "nowrap", borderRadius: 20, background: on ? palette.ink : "#EADFC6", color: on ? palette.lantern : palette.inkSoft }}>{children}</div>
);

const Glow: React.FC<{ on: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ on, children, style }) => (
  <div style={{ borderRadius: 10, background: `rgba(255,200,107,${0.32 * on})`, boxShadow: `0 0 ${18 * on}px rgba(255,200,107,${0.7 * on})`, ...style }}>{children}</div>
);

const SortingLab: React.FC<{ frame: number }> = ({ frame }) => {
  const results = rows.map((r) => benchmark.results.find((b) => b.algorithm === r.alg && b.n === LAB_N)!);
  const maxLog = Math.log10(Math.max(...results.map((r) => r.medianMicros)));
  const minLog = Math.log10(Math.min(...results.map((r) => r.medianMicros))) - 0.6;
  const cx = progress(frame, BEAT.complexity, 16) * (1 - progress(frame, BEAT.timings, 16));
  const tx = progress(frame, BEAT.timings, 16) * (1 - progress(frame, BEAT.ops, 16));
  const ox = progress(frame, BEAT.ops, 16) * (1 - progress(frame, BEAT.title - 20, 20));
  const env = benchmark.environment;
  const cpu = String(env.cpuModel).replace(/\(R\)|\(TM\)|Intel |Core /g, "").replace(/\s+/g, " ").trim();
  return (
    <div style={{ padding: "18px 22px", fontFamily: fonts.body, color: palette.ink }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 32 }}>Sorting Lab</div>
        <div style={{ fontFamily: fonts.mono, fontSize: 16, color: palette.inkSoft }}>n = {fmtInt(LAB_N)} films · key: duration</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: COLS, columnGap: 8, marginTop: 14, fontSize: 14, fontWeight: 800, letterSpacing: 1.2, color: palette.string, textTransform: "uppercase" }}>
        <div>Algorithm</div>
        <Glow on={cx} style={{ padding: "2px 6px", gridColumn: "2 / span 3", display: "grid", gridTemplateColumns: "1fr 1fr 1fr" }}>
          <span>Best</span>
          <span>Average</span>
          <span>Worst</span>
        </Glow>
        <Glow on={tx} style={{ padding: "2px 6px" }}>Median time</Glow>
        <Glow on={ox} style={{ padding: "2px 6px" }}>Comparisons</Glow>
      </div>
      {rows.map((r, i) => {
        const b = results[i];
        const w = ((Math.log10(b.medianMicros) - minLog) / (maxLog - minLog)) * progress(frame, BEAT.timings + i * 6, 30, ease.out);
        return (
          <div key={r.alg} style={{ display: "grid", gridTemplateColumns: COLS, columnGap: 8, alignItems: "center", marginTop: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 21, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 12, height: 12, borderRadius: 6, background: algorithmColors[r.alg] }} />
              {r.name}
            </div>
            <Glow on={cx} style={{ gridColumn: "2 / span 3", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", fontFamily: fonts.mono, fontSize: 14, padding: "4px 6px", whiteSpace: "nowrap" }}>
              <span>O({r.best})</span>
              <span>O({r.avg})</span>
              <span style={{ color: r.worst === "n²" ? "#C0533A" : palette.ink }}>O({r.worst})</span>
            </Glow>
            <Glow on={tx} style={{ fontFamily: fonts.mono, fontSize: 18, fontWeight: 600, padding: "4px 6px", textAlign: "right" }}>
              {fmtMs(b.medianMicros)}
            </Glow>
            <Glow on={ox} style={{ fontFamily: fonts.mono, fontSize: 18, padding: "4px 6px", textAlign: "right" }}>
              {fmtInt(b.comparisons)}
            </Glow>
            <div style={{ gridColumn: "1 / span 6", height: 10, marginTop: 6, borderRadius: 5, background: "rgba(120,90,50,0.12)" }}>
              <div style={{ width: `${Math.max(0, w) * 100}%`, height: "100%", borderRadius: 5, background: algorithmColors[r.alg] }} />
            </div>
          </div>
        );
      })}
      <div style={{ marginTop: 14, fontSize: 13, fontWeight: 700, color: palette.inkSoft, lineHeight: 1.4 }}>
        Measured: median of ≥{Math.min(...results.map((r) => r.runs))} runs · Node {env.nodeVersion} · {cpu} · bars on log scale
      </div>
      <div style={{ marginTop: 22, paddingTop: 16, borderTop: "2px dashed #E2D5BA", opacity: progress(frame, BEAT.ops + 10, 24) }}>
        <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 24 }}>Search cost · n = {traces.titleIndex.length}</div>
        {[
          { name: "Linear · partial “castle”", value: traces.linear.comparisons, color: palette.river },
          { name: "Binary · exact “Spirited Away”", value: traces.binary.comparisons, color: palette.meadowDeep },
        ].map((row) => (
          <div key={row.name} style={{ display: "grid", gridTemplateColumns: "250px 1fr 170px", columnGap: 12, alignItems: "center", marginTop: 12, fontWeight: 800, fontSize: 17 }}>
            <span>{row.name}</span>
            <div style={{ height: 12, borderRadius: 6, background: "rgba(120,90,50,0.12)" }}>
              <div style={{ width: `${(row.value / traces.linear.comparisons) * 100 * progress(frame, BEAT.ops + 16, 30)}%`, height: "100%", borderRadius: 6, background: row.color }} />
            </div>
            <span style={{ fontFamily: fonts.mono, textAlign: "right", whiteSpace: "nowrap" }}>{row.value} comparisons</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const Finale: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const rise = progress(frame, 0, 60, ease.expoOut);
  const recede = progress(frame, BEAT.title, 50, ease.inOut);
  const typed = "castle".slice(0, Math.floor(tween(frame, BEAT.ui, 40, 0, 6, ease.inOut)));
  const order = traces.orders.durationMinutes.slice(0, 12);
  const labFocus = progress(frame, BEAT.lab, 24, ease.back);
  const endFade = progress(frame, durationInFrames - 30, 30, ease.in);

  return (
    <AbsoluteFill>
      {/* App window */}
      <div
        style={{
          position: "absolute",
          left: 160,
          top: 92,
          width: 1600,
          height: 856,
          borderRadius: 26,
          overflow: "hidden",
          background: palette.paper,
          boxShadow: "0 40px 100px rgba(60,30,20,0.45)",
          opacity: rise * (1 - recede * 0.75),
          transform: `translateY(${(1 - rise) * 260 + recede * 40}px) scale(${0.94 + rise * 0.06 - recede * 0.08})`,
          filter: `blur(${recede * 6}px)`,
        }}
      >
        {/* Browser chrome */}
        <div style={{ height: 46, background: "#EADFC6", display: "flex", alignItems: "center", gap: 10, padding: "0 20px" }}>
          {["#E58F8F", "#FFC86B", "#7FB069"].map((c) => (
            <div key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />
          ))}
          <div style={{ marginLeft: 20, fontFamily: fonts.body, fontWeight: 700, fontSize: 17, color: palette.inkSoft }}>Ghibli Explorer — interface concept</div>
        </div>
        <div style={{ display: "flex", height: 810 }}>
          {/* Explorer */}
          <div style={{ width: 910, flexShrink: 0, padding: "22px 28px", boxSizing: "border-box" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <svg width={44} height={44} viewBox="0 0 44 44">
                <circle cx={22} cy={22} r={21} fill={palette.meadowDeep} />
                <path d="M 12 30 C 14 16 26 10 34 12 C 32 22 24 32 12 30 Z" fill={palette.paper} />
              </svg>
              <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 38, color: palette.ink }}>Ghibli Explorer</div>
              <div style={{ flex: 1 }} />
              <div style={{ width: 360, fontFamily: fonts.mono, fontSize: 20, padding: "10px 18px", borderRadius: 24, background: "#fff", boxShadow: "inset 0 0 0 2px #E2D5BA", color: palette.ink }}>
                <SearchIcon />{typed}
                <span style={{ opacity: Math.floor(frame / 20) % 2 ? 1 : 0 }}>|</span>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 18 }}>
              <span style={{ fontWeight: 800, fontSize: 16, color: palette.inkSoft, fontFamily: fonts.body, marginRight: 4 }}>SORT</span>
              <Chip>Title</Chip>
              <Chip>Year</Chip>
              <Chip on>Duration ↑</Chip>
              <Chip>Rating</Chip>
              <span style={{ width: 18 }} />
              <span style={{ fontWeight: 800, fontSize: 16, color: palette.inkSoft, fontFamily: fonts.body, marginRight: 4 }}>ALGORITHM</span>
              <Chip>Bubble</Chip>
              <Chip>Insertion</Chip>
              <Chip on>Merge</Chip>
              <Chip>Quick</Chip>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 20 }}>
              {order.map((id, i) => {
                const p = progress(frame, 30 + i * 3, 30, ease.back);
                const f = filmById.get(id)!;
                const match = typed.length >= 3 && f.title.toLowerCase().includes(typed);
                return (
                  <div key={id} style={{ opacity: p, transform: `translateY(${(1 - p) * 30}px)` }}>
                    <FilmCard film={f} width={196} highlight={match ? palette.lantern : undefined} compact />
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 16, fontFamily: fonts.body, fontWeight: 700, fontSize: 19, color: palette.inkSoft, opacity: progress(frame, 80, 30) }}>
              Showing {traces.orders.durationMinutes.length} films · sorted by duration with Merge Sort ·{" "}
              <span style={{ fontFamily: fonts.mono, color: palette.ink }}>{traces.sortRace.find((t) => t.algorithm === "merge")!.totals.comparisons}</span> comparisons
            </div>
          </div>
          {/* Sorting Lab panel */}
          <div
            style={{
              width: 690,
              flexShrink: 0,
              background: "linear-gradient(180deg, #FBF5E8 0%, #F3E8D0 100%)",
              borderLeft: "2px solid #E2D5BA",
              transform: `scale(${1 + labFocus * 0.02})`,
              boxShadow: labFocus > 0.1 ? `inset 0 0 0 3px rgba(255,200,107,${labFocus * 0.8})` : "none",
            }}
          >
            <SortingLab frame={frame} />
          </div>
        </div>
      </div>

      {/* Closing title */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: progress(frame, BEAT.title + 10, 40) }}>
        <div style={{ textAlign: "center", transform: `translateY(${tween(frame, BEAT.title + 10, 60, 30, -40)}px)` }}>
          <div style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: 150, color: palette.paper, textShadow: "0 8px 50px rgba(120,50,30,0.55)" }}>Ghibli Explorer</div>
          <div style={{ fontFamily: fonts.display, fontStyle: "italic", fontSize: 50, color: "#FFF1DA", marginTop: 6, opacity: progress(frame, BEAT.title + 80, 40), textShadow: "0 4px 24px rgba(120,50,30,0.6)" }}>
            where algorithms meet wonder
          </div>
          <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 20, color: "#FFF1DA", marginTop: 36, opacity: 0.85 * progress(frame, BEAT.title + 120, 40), letterSpacing: 1 }}>
            Data: ghibliapi.vercel.app · Voice & score: ElevenLabs · Built with Remotion, Three.js & GSAP
          </div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "#2A1E1A", opacity: endFade }} />
    </AbsoluteFill>
  );
};
