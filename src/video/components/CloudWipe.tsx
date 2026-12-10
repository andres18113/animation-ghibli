import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ease, rng } from "../lib/motion";
import { HEIGHT, WIDTH } from "../timeline";

/**
 * A sweep of soft, painted cloud banks that fully covers the frame exactly at `cutFrame`,
 * hiding the camera cut between two shots of the 3D world. Deterministic (seeded).
 */
export const CloudWipe: React.FC<{ cutFrame: number; duration?: number; tint?: string; shade?: string; seed?: number }> = ({
  cutFrame,
  duration = 56,
  tint = "#FFF7EC",
  shade = "#E9D9CF",
  seed = 1,
}) => {
  const frame = useCurrentFrame();
  const puffs = useMemo(() => {
    const r = rng(seed * 97 + 13);
    return new Array(46).fill(0).map(() => ({
      x: r() * 1.25 - 0.1,
      y: r() * 1.1 - 0.05,
      r: 140 + r() * 260,
      lag: r() * 0.18,
      dark: r() < 0.35,
    }));
  }, [seed]);
  const start = cutFrame - duration / 2;
  if (frame < start || frame > start + duration) return null;
  // p: 0 -> 0.5 clouds sweep in from the right and cover; 0.5 -> 1 they continue leftwards and clear.
  const p = (frame - start) / duration;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width={WIDTH} height={HEIGHT}>
        <defs>
          <filter id={`soft${seed}`} x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves={2} seed={seed} />
            <feDisplacementMap in="SourceGraphic" scale="60" />
            <feGaussianBlur stdDeviation="10" />
          </filter>
        </defs>
        <g filter={`url(#soft${seed})`}>
          {puffs.map((c, i) => {
            const q = Math.min(1, Math.max(0, (p - c.lag * 0.5) / (1 - c.lag * 0.5)));
            // Travel: from +1.3 widths (off right) through the frame to -1.3 widths (off left).
            const travel = 1.3 - ease.inOut(q) * 2.6;
            const cx = (c.x + travel) * WIDTH;
            return <circle key={i} cx={cx} cy={c.y * HEIGHT} r={c.r} fill={c.dark ? shade : tint} />;
          })}
          {/* Solid core guarantees full coverage around the cut. */}
          <rect x={(1.15 - ease.inOut(p) * 2.3) * WIDTH - WIDTH * 0.55} y={-100} width={WIDTH * 1.1} height={HEIGHT + 200} fill={tint} />
        </g>
      </svg>
    </AbsoluteFill>
  );
};
