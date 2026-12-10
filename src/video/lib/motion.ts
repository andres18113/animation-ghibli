import gsap from "gsap";
import { interpolate } from "remotion";

/**
 * GSAP easing curves, evaluated deterministically per frame.
 * GSAP never drives the clock here: Remotion's frame is the single source of truth.
 */
export const ease = {
  out: gsap.parseEase("power3.out"),
  inOut: gsap.parseEase("power2.inOut"),
  in: gsap.parseEase("power2.in"),
  expoOut: gsap.parseEase("expo.out"),
  back: gsap.parseEase("back.out(1.6)"),
  sine: gsap.parseEase("sine.inOut"),
  elastic: gsap.parseEase("elastic.out(1, 0.55)"),
};

/** Normalized progress of `frame` within [start, start + duration], eased. */
export const progress = (frame: number, start: number, duration: number, fn: (t: number) => number = ease.out) =>
  fn(interpolate(frame, [start, start + duration], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

/** Maps an eased progress onto a numeric range. */
export const tween = (
  frame: number,
  start: number,
  duration: number,
  from: number,
  to: number,
  fn: (t: number) => number = ease.out,
) => from + (to - from) * progress(frame, start, duration, fn);

/** Deterministic PRNG (mulberry32) used for all procedural decoration. */
export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Stable 32-bit hash of a string (FNV-1a). */
export const hash = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

/** Linear interpolation between two hex colors. */
export const mixColor = (a: string, b: string, t: number) => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (p: number, s: number) => (p >> s) & 255;
  const m = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t);
  return `rgb(${m(16)}, ${m(8)}, ${m(0)})`;
};

/** Piecewise color keyframes: stops = [[t, "#hex"], ...] with t ascending. */
export const colorAt = (stops: [number, string][], t: number) => {
  if (t <= stops[0][0]) return mixColor(stops[0][1], stops[0][1], 0);
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (t <= t1) return mixColor(c0, c1, ease.sine((t - t0) / (t1 - t0)));
  }
  const last = stops[stops.length - 1][1];
  return mixColor(last, last, 0);
};
