import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { colorAt, rng } from "../lib/motion";
import { FPS, HEIGHT, WIDTH } from "../timeline";

/**
 * One continuous painted landscape, traversed over a single day.
 * Every scene after the intro lives in this world, so the film reads as a journey rather than slides.
 */

const TILE = WIDTH * 3;

// Time-of-day keyframes in seconds: [top, middle, horizon].
const skyTop: [number, string][] = [[0, "#6FA9DA"], [17, "#5C9FD8"], [30, "#6A9ED6"], [39, "#38457A"], [47, "#2A3263"], [52, "#5E6BAE"], [60, "#7D78B8"]];
const skyMid: [number, string][] = [[0, "#A9D3EE"], [17, "#9CCDEB"], [30, "#B7CFE0"], [39, "#8E6E9C"], [47, "#5D4D84"], [52, "#D98F8A"], [60, "#E9A38A"]];
const skyLow: [number, string][] = [[0, "#F3EEDD"], [17, "#E8F3EF"], [30, "#F6E2BE"], [39, "#F2A57D"], [47, "#C8758A"], [52, "#FFD39A"], [60, "#FFD9A4"]];

interface Layer {
  depth: number;
  base: number;
  amps: [number, number, number];
  color: [number, string][];
  seed: number;
  trees?: boolean;
}

const layers: Layer[] = [
  { depth: 0.08, base: 600, amps: [70, 35, 12], seed: 3, color: [[0, "#9DB8CF"], [30, "#A9B7C6"], [40, "#6A5E86"], [52, "#8A6F96"], [60, "#9A7C9A"]] },
  { depth: 0.2, base: 700, amps: [55, 25, 10], seed: 11, color: [[0, "#7FA88F"], [30, "#8BA683"], [40, "#4C4F70"], [52, "#6E5D7A"], [60, "#7B6577"]] },
  { depth: 0.45, base: 790, amps: [45, 22, 8], seed: 23, trees: true, color: [[0, "#6E9E5C"], [30, "#7A9A4E"], [40, "#33435A"], [52, "#5B5A5E"], [60, "#6A5F55"]] },
  { depth: 0.85, base: 900, amps: [30, 14, 6], seed: 41, trees: true, color: [[0, "#5A8A48"], [30, "#668B3E"], [40, "#243349"], [52, "#47473F"], [60, "#55493A"]] },
];

/** Periodic hill height so layers tile seamlessly. */
const hillY = (layer: Layer, x: number) => {
  const r = rng(layer.seed);
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const k = (n: number) => (2 * Math.PI * n) / TILE;
  return (
    layer.base -
    layer.amps[0] * Math.sin(x * k(2) + ph[0]) -
    layer.amps[1] * Math.sin(x * k(5) + ph[1]) -
    layer.amps[2] * Math.sin(x * k(11) + ph[2])
  );
};

const hillPath = (layer: Layer) => {
  let d = `M 0 ${HEIGHT}`;
  for (let x = 0; x <= TILE; x += 24) d += ` L ${x} ${hillY(layer, x).toFixed(1)}`;
  return `${d} L ${TILE} ${HEIGHT} Z`;
};

const Trees: React.FC<{ layer: Layer; color: string }> = ({ layer, color }) => {
  const trees = useMemo(() => {
    const r = rng(layer.seed * 7 + 1);
    const out: { x: number; s: number; kind: number }[] = [];
    for (let x = 40; x < TILE; x += 90 + r() * 260) out.push({ x, s: 0.6 + r() * 0.8, kind: Math.floor(r() * 3) });
    return out;
  }, [layer]);
  const scale = layer.depth > 0.6 ? 1.6 : 0.9;
  return (
    <g>
      {trees.map((t, i) => {
        const y = hillY(layer, t.x) + 6;
        const s = t.s * scale;
        return (
          <g key={i} transform={`translate(${t.x} ${y}) scale(${s})`}>
            <rect x={-3} y={-34} width={6} height={36} rx={3} fill={color} />
            {t.kind === 0 ? (
              <>
                <circle cx={0} cy={-52} r={24} fill={color} />
                <circle cx={-16} cy={-40} r={16} fill={color} />
                <circle cx={16} cy={-40} r={17} fill={color} />
                <circle cx={-6} cy={-60} r={10} fill="#ffffff" opacity={0.08} />
              </>
            ) : t.kind === 1 ? (
              <path d="M 0 -96 C 18 -70 26 -46 20 -30 L -20 -30 C -26 -46 -18 -70 0 -96 Z" fill={color} />
            ) : (
              <>
                <circle cx={0} cy={-44} r={18} fill={color} />
                <circle cx={10} cy={-58} r={13} fill={color} />
              </>
            )}
          </g>
        );
      })}
    </g>
  );
};

const Cloud: React.FC<{ x: number; y: number; s: number; top: string; bottom: string; id: string }> = ({ x, y, s, top, bottom, id }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.35" stopColor={top} />
        <stop offset="1" stopColor={bottom} />
      </linearGradient>
    </defs>
    <g fill={`url(#${id})`}>
      <circle cx={0} cy={0} r={60} />
      <circle cx={70} cy={-25} r={78} />
      <circle cx={150} cy={5} r={58} />
      <circle cx={-60} cy={20} r={42} />
      <circle cx={205} cy={30} r={36} />
      <rect x={-60} y={20} width={265} height={46} rx={23} />
    </g>
  </g>
);

export const World: React.FC<{ cameraSpeed?: number }> = ({ cameraSpeed = 70 }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const camX = t * cameraSpeed;
  const dusk = Math.max(0, Math.min(1, (t - 37) / 3)) * (1 - Math.max(0, Math.min(1, (t - 50) / 2.5)));

  const clouds = useMemo(() => {
    const r = rng(77);
    return new Array(7).fill(0).map((_, i) => ({ x: r() * TILE, y: 90 + r() * 300, s: 0.6 + r() * 0.9, speed: 6 + r() * 10, i }));
  }, []);

  const particles = useMemo(() => {
    const r = rng(5);
    return new Array(70).fill(0).map(() => ({ x: r() * WIDTH, y: r() * HEIGHT, vx: 18 + r() * 40, vy: -6 - r() * 14, ph: r() * 6.28, size: 1.5 + r() * 2.5 }));
  }, []);

  // Sun travels from the morning sky towards the horizon at sunset.
  const sunX = 1450 - t * 6;
  const sunY = t < 39 ? 180 + t * 4 : t < 50 ? 520 + (t - 39) * 30 : 560 - (t - 50) * 2;
  const sunColor = colorAt([[0, "#FFF6D6"], [30, "#FFE7A8"], [39, "#FFB27A"], [47, "#E9897A"], [52, "#FFC27A"], [60, "#FFB870"]], t);

  const cloudTop = colorAt([[0, "#FFFFFF"], [30, "#FFF8EC"], [40, "#E8B9C2"], [47, "#8A7AA8"], [52, "#FFD9BE"], [60, "#FFE0C2"]], t);
  const cloudBottom = colorAt([[0, "#D7E3F0"], [30, "#E6D9CF"], [40, "#9B7EA6"], [47, "#5A5486"], [52, "#E7A6A0"], [60, "#E9A897"]], t);

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, ${colorAt(skyTop, t)} 0%, ${colorAt(skyMid, t)} 48%, ${colorAt(skyLow, t)} 78%)`,
        }}
      />
      <svg width={WIDTH} height={HEIGHT} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="sunGlow">
            <stop offset="0" stopColor={sunColor} stopOpacity={0.95} />
            <stop offset="0.18" stopColor={sunColor} stopOpacity={0.6} />
            <stop offset="1" stopColor={sunColor} stopOpacity={0} />
          </radialGradient>
        </defs>
        {/* Stars fade in at dusk */}
        {dusk > 0 &&
          particles.slice(0, 50).map((p, i) => (
            <circle key={`s${i}`} cx={(p.x * 1.7) % WIDTH} cy={(p.y * 0.45) % 460} r={p.size * 0.5} fill="#FFF6E0" opacity={dusk * (0.4 + 0.4 * Math.sin(t * 2 + p.ph))} />
          ))}
        <circle cx={sunX} cy={sunY} r={340} fill="url(#sunGlow)" />
        <circle cx={sunX} cy={sunY} r={46} fill={sunColor} />
        {clouds.map((c) => {
          const x = ((c.x - camX * 0.05 - t * c.speed) % TILE + TILE) % TILE - 400;
          return <Cloud key={c.i} id={`cl${c.i}`} x={x} y={c.y} s={c.s} top={cloudTop} bottom={cloudBottom} />;
        })}
        {layers.map((layer, li) => {
          const off = -((camX * layer.depth) % TILE);
          const color = colorAt(layer.color, t);
          return (
            <g key={li}>
              {[0, 1].map((k) => (
                <g key={k} transform={`translate(${off + k * TILE} 0)`}>
                  <path d={hillPath(layer)} fill={color} />
                  {layer.trees && <Trees layer={layer} color={colorAt(layer.color.map(([s, c]) => [s, c]) as [number, string][], t)} />}
                </g>
              ))}
              {/* Atmospheric haze between layers */}
              <rect x={0} y={0} width={WIDTH} height={HEIGHT} fill={colorAt(skyLow, t)} opacity={0.1 * (1 - layer.depth)} />
            </g>
          );
        })}
        {/* Floating seeds by day, fireflies at dusk */}
        {particles.map((p, i) => {
          const x = ((p.x + t * p.vx + Math.sin(t + p.ph) * 20) % WIDTH + WIDTH) % WIDTH;
          const y = ((p.y + t * p.vy + Math.cos(t * 0.8 + p.ph) * 14) % HEIGHT + HEIGHT) % HEIGHT;
          const glow = 0.5 + 0.5 * Math.sin(t * 3 + p.ph * 3);
          return dusk > 0.05 ? (
            <g key={i} opacity={dusk * glow}>
              <circle cx={x} cy={y} r={p.size * 4} fill="#FFE08A" opacity={0.25} />
              <circle cx={x} cy={y} r={p.size} fill="#FFF3B0" />
            </g>
          ) : (
            <circle key={i} cx={x} cy={y} r={p.size * 0.8} fill="#FFFFFF" opacity={0.55} />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** Paper grain + vignette: the handcrafted finish applied over everything. */
export const Finish: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <svg width={WIDTH} height={HEIGHT} style={{ position: "absolute", inset: 0, mixBlendMode: "multiply", opacity: 0.13 }}>
      <filter id="grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={7} stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#grain)" />
    </svg>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(30,20,40,0.38) 100%)" }} />
  </AbsoluteFill>
);
