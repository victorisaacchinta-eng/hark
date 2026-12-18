import { useCallback, useEffect, useState } from "react";

/**
 * Generative "gooey grid" art, adapted from the MIT-licensed
 * generative-editorial-product-page template (instalanding.ai).
 *
 * A grid of cells, each holding one random shape in two palette colours,
 * run through an SVG filter (heavy blur, then an alpha matrix that crushes
 * the ramp back to a hard edge) so neighbouring shapes melt together.
 *
 * Palette re-cut for Hark from a carol night: kite-paper red, the star's
 * gold bulb, sodium lamp amber, night navy, pine, and dried-paper crimson.
 */
const PALETTE = ["#e0363f", "#e0363f", "#8c2a31", "#f4b740", "#f4b740", "#e8892b", "#16213a", "#16213a", "#1f4d3a", "#8c2a31"];
const SHAPES = ["", "s1", "s2", "s3", "s4", "s5"];

const rand = (n: number) => Math.floor(Math.random() * n);
const pick = <T,>(a: T[]) => a[rand(a.length)];

interface Cell {
  c1: string;
  c2: string;
  size: string;
  angle: string;
  radius: string;
  shape: string;
}

function sample(n: number): { bg: string; cells: Cell[] } {
  return {
    bg: pick(PALETTE),
    cells: Array.from({ length: n }, () => ({
      c1: pick(PALETTE),
      c2: pick(PALETTE),
      size: `${(rand(2) + 1) * 100}%`,
      angle: `${rand(4) * 90}deg`,
      radius: `${rand(2) * 100}vw`,
      shape: pick(SHAPES),
    })),
  };
}

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Goo({
  cols = 6,
  rows = 6,
  small = false,
  slow = false,
  everyMs,
  className = "",
}: {
  cols?: number;
  rows?: number;
  small?: boolean;
  slow?: boolean;
  everyMs?: number;
  className?: string;
}) {
  const n = cols * rows;
  const [art, setArt] = useState(() => sample(n));
  const resample = useCallback(() => setArt(sample(n)), [n]);

  useEffect(() => {
    if (!everyMs || reduced()) return;
    const t = setInterval(() => !document.hidden && resample(), everyMs);
    return () => clearInterval(t);
  }, [everyMs, resample]);

  return (
    <div
      className={`goo${slow ? " goo--slow" : ""}${small ? " goo--sm" : ""} ${className}`}
      style={{ ["--cols" as string]: cols, ["--rows" as string]: rows, background: art.bg }}
      onClick={resample}
      aria-hidden
    >
      {art.cells.map((c, i) => (
        <div
          key={i}
          className="cell"
          style={{
            ["--c1" as string]: c.c1,
            ["--c2" as string]: c.c2,
            ["--size" as string]: c.size,
            ["--angle" as string]: c.angle,
            ["--radius" as string]: c.radius,
          }}
        >
          <div className={`inner ${c.shape}`} />
        </div>
      ))}
    </div>
  );
}

/** The SVG filters every composition runs through. Render once, near the root. */
export function GooFilters() {
  return (
    <svg width="0" height="0" aria-hidden style={{ position: "absolute" }}>
      <defs>
        <filter id="goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="12" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
        <filter id="goo-sm">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>
    </svg>
  );
}

/** A UI panel mounted on a goo mat: art behind, a white rim, then the content. */
export function Frame({
  children,
  cols = 8,
  rows = 10,
  tag,
  className = "",
}: {
  children: React.ReactNode;
  cols?: number;
  rows?: number;
  tag?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`frame ${tag ? "frame--tagged" : ""} ${className}`}>
      <div className="frame-goo">
        <Goo cols={cols} rows={rows} />
      </div>
      <div className="frame-body">{children}</div>
      {tag && <span className="frame-tag">{tag}</span>}
    </div>
  );
}
