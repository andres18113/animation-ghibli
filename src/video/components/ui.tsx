import React from "react";
import { Img, staticFile } from "remotion";
import { fonts, palette } from "../theme";
import { hash, rng } from "../lib/motion";

/** Hand-made paper panel with a deckled shadow. */
export const Paper: React.FC<{ style?: React.CSSProperties; children: React.ReactNode; tone?: "light" | "dark" }> = ({
  style,
  children,
  tone = "light",
}) => (
  <div
    style={{
      position: "absolute",
      background:
        tone === "light"
          ? `linear-gradient(160deg, ${palette.paper} 0%, #F1E6CF 100%)`
          : "linear-gradient(160deg, rgba(34,36,58,0.92) 0%, rgba(24,26,44,0.94) 100%)",
      borderRadius: 22,
      boxShadow: tone === "light" ? "0 24px 60px rgba(40,30,20,0.28), inset 0 0 0 2px rgba(120,90,50,0.12)" : "0 24px 60px rgba(0,0,0,0.4), inset 0 0 0 1px rgba(255,220,160,0.18)",
      color: tone === "light" ? palette.ink : palette.paper,
      fontFamily: fonts.body,
      ...style,
    }}
  >
    {children}
  </div>
);

export const Eyebrow: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({ children, color = palette.string, style }) => (
  <div style={{ fontFamily: fonts.body, fontWeight: 800, letterSpacing: 5, fontSize: 22, textTransform: "uppercase", color, ...style }}>{children}</div>
);

export const Title: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({
  children,
  size = 64,
  color = palette.ink,
  style,
}) => <div style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: size, color, lineHeight: 1.05, ...style }}>{children}</div>;

/** Scene chapter marker (top-left), styled like a hand-lettered signpost. */
export const Chapter: React.FC<{ index: number; title: string; opacity: number; light?: boolean }> = ({ index, title, opacity, light }) => (
  <div style={{ position: "absolute", left: 70, top: 46, opacity, display: "flex", alignItems: "center", gap: 18, padding: "8px 26px 8px 10px", borderRadius: 40, background: light ? "rgba(36,40,64,0.55)" : "rgba(247,240,225,0.8)", backdropFilter: "blur(8px)" }}>
    <div
      style={{
        width: 54,
        height: 54,
        borderRadius: 27,
        border: `2px solid ${light ? palette.paper : palette.ink}`,
        display: "grid",
        placeItems: "center",
        fontFamily: fonts.display,
        fontSize: 26,
        color: light ? palette.paper : palette.ink,
      }}
    >
      {index}
    </div>
    <div style={{ fontFamily: fonts.display, fontSize: 38, fontWeight: 600, color: light ? palette.paper : palette.ink, textShadow: light ? "0 2px 12px rgba(0,0,0,0.35)" : "0 2px 14px rgba(255,255,255,0.5)" }}>
      {title}
    </div>
  </div>
);

/** Magnifier glyph drawn as SVG (the render machine has no emoji font). */
export const SearchIcon: React.FC<{ size?: number; color?: string }> = ({ size = 22, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: "inline-block", verticalAlign: "-3px", marginRight: 8 }}>
    <circle cx={10} cy={10} r={6.5} stroke={color} strokeWidth={2.6} fill="none" />
    <path d="M 15 15 L 21 21" stroke={color} strokeWidth={2.8} strokeLinecap="round" />
  </svg>
);

/**
 * Film artwork (posters/banners referenced by the Ghibli API, cached in public/artwork).
 * Used for this non-commercial educational presentation; set to false to use original procedural vignettes instead.
 */
export const USE_FILM_ARTWORK = true;

/** Banner still (landscape) or poster (portrait) for a film, falling back to the procedural vignette. */
export const FilmArt: React.FC<{ id: string; width: number; height: number; kind?: "banner" | "poster"; position?: string }> = ({ id, width, height, kind = "banner", position = "center" }) =>
  USE_FILM_ARTWORK ? (
    <Img src={staticFile(`artwork/${kind}s/${id}.jpg`)} style={{ width, height, objectFit: "cover", objectPosition: position, display: "block" }} />
  ) : (
    <FilmVignette id={id} width={width} height={height} />
  );

/** Deterministic, original mini-landscape used as the "poster" of each film card (no copyrighted artwork). */
export const FilmVignette: React.FC<{ id: string; width: number; height: number }> = ({ id, width, height }) => {
  const r = rng(hash(id));
  const skies = [
    ["#8EC5E8", "#F3E9D2"],
    ["#F4B183", "#FBE3C4"],
    ["#6B5B95", "#E8A0A0"],
    ["#9FD3C7", "#F7F0E1"],
    ["#3E4A7A", "#C58FA0"],
    ["#A7C584", "#FFF2C9"],
  ];
  const [s0, s1] = skies[Math.floor(r() * skies.length)];
  const hill1 = ["#7FB069", "#5A8A48", "#4C8A4F", "#8AAE6B"][Math.floor(r() * 4)];
  const hill2 = ["#2F5D46", "#3D6B4F", "#44515F", "#5C4A6B"][Math.floor(r() * 4)];
  const sx = 0.2 + r() * 0.6;
  const a = r() * 0.25;
  const b = r() * 0.25;
  const gid = `v${id.slice(0, 8)}`;
  return (
    <svg width={width} height={height} viewBox="0 0 100 60" preserveAspectRatio="none" style={{ display: "block" }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={s0} />
          <stop offset="1" stopColor={s1} />
        </linearGradient>
      </defs>
      <rect width="100" height="60" fill={`url(#${gid})`} />
      <circle cx={sx * 100} cy={18 + a * 20} r={6} fill="#FFF4D0" opacity={0.9} />
      <path d={`M0 ${38 - a * 20} Q 30 ${26 + b * 10} 55 ${36 - b * 8} T 100 ${30 + a * 10} V60 H0Z`} fill={hill1} />
      <path d={`M0 ${50 - b * 10} Q 40 ${40 + a * 6} 70 ${48} T 100 ${44 - b * 6} V60 H0Z`} fill={hill2} />
    </svg>
  );
};

export interface CardFilm {
  id: string;
  title: string;
  releaseYear: number;
  durationMinutes: number;
  rating: number;
}

export const FilmCard: React.FC<{ film: CardFilm; width?: number; highlight?: string; style?: React.CSSProperties; compact?: boolean }> = ({
  film,
  width = 220,
  highlight,
  style,
  compact,
}) => {
  const h = width * 0.6;
  return (
    <div
      style={{
        width,
        background: palette.paper,
        borderRadius: 14,
        overflow: "hidden",
        boxShadow: highlight ? `0 0 0 4px ${highlight}, 0 14px 30px rgba(30,20,10,0.3)` : "0 10px 24px rgba(30,20,10,0.25)",
        fontFamily: fonts.body,
        color: palette.ink,
        ...style,
      }}
    >
      <FilmArt id={film.id} width={width} height={h} />
      <div style={{ padding: compact ? "8px 10px 10px" : "10px 14px 14px" }}>
        <div style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: compact ? width * 0.085 : width * 0.08, lineHeight: 1.1, height: compact ? width * 0.19 : width * 0.18, overflow: "hidden" }}>
          {film.title}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: width * 0.062, color: palette.inkSoft, fontWeight: 700 }}>
          <span>{film.releaseYear}</span>
          <span>{film.durationMinutes} min</span>
          <span style={{ color: palette.string }}>★ {film.rating}</span>
        </div>
      </div>
    </div>
  );
};

/** Lightweight syntax coloring for JSON / TypeScript snippets. */
export const Code: React.FC<{ lines: { text: string; tone?: "key" | "str" | "num" | "kw" | "plain" | "warn" | "type"; indent?: number }[][]; size?: number; reveal?: number }> = ({
  lines,
  size = 24,
  reveal = Infinity,
}) => {
  const tones: Record<string, string> = {
    key: "#2F6F8F",
    str: "#7A8C2E",
    num: "#C9862E",
    kw: "#8C4F9A",
    plain: palette.ink,
    warn: "#C0533A",
    type: "#2F7E6B",
  };
  return (
    <div style={{ fontFamily: fonts.mono, fontSize: size, lineHeight: 1.5, whiteSpace: "pre" }}>
      {lines.map((segs, i) => (
        <div key={i} style={{ opacity: i < reveal ? 1 : 0, transform: `translateY(${i < reveal ? 0 : 8}px)` }}>
          {segs.map((s, j) => (
            <span key={j} style={{ color: tones[s.tone ?? "plain"] }}>
              {s.text}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
};
