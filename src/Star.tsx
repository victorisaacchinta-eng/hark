import type { CSSProperties } from "react";

/**
 * The paper Christmas star that families in South India hang outside the
 * door in December. In Hark every home on the round is one of these:
 *   unlit   the choir has not reached it yet
 *   lit     the choir is singing there now (a bulb inside the paper)
 *   sung    the choir has been, the red paper stays up
 *   out     not home tonight
 */
export type StarLook = "unlit" | "lit" | "sung" | "out";

function starPoints(cx: number, cy: number, outer: number, inner: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

const OUTER = starPoints(50, 44, 36, 15);
const FRAME = starPoints(50, 44, 22, 9.2);

export function Star({
  look,
  size = 56,
  label,
  style,
  className,
}: {
  look: StarLook;
  size?: number;
  label?: string;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 112"
      width={size}
      height={size * 1.12}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`star star--${look}${className ? ` ${className}` : ""}`}
      style={style}
    >
      {/* paper tails */}
      <path className="star__tail" d="M38 73 C 34 84, 42 92, 36 108" />
      <path className="star__tail" d="M62 73 C 66 84, 58 92, 64 108" />
      <polygon className="star__body" points={OUTER} />
      <polygon className="star__frame" points={FRAME} />
    </svg>
  );
}

/**
 * A garland: stars hung along a wire across the street, each on its own
 * string length, like the lanes on Christmas week.
 */
export function Garland({ looks, height = 150 }: { looks: StarLook[]; height?: number }) {
  const n = looks.length;
  const drops = [18, 44, 26, 52, 30, 40, 22, 48, 34];
  return (
    <div className="garland" style={{ height }} aria-hidden>
      <svg className="garland__wire" viewBox="0 0 1000 60" preserveAspectRatio="none">
        <path d="M0 8 Q 500 60 1000 8" />
      </svg>
      {looks.map((look, i) => {
        const x = (i + 0.5) / n;
        const sag = 4 * x * (1 - x) * 26; // follows the wire's curve
        const drop = drops[i % drops.length];
        return (
          <div
            key={i}
            className="garland__item"
            style={{ left: `${x * 100}%`, top: 6 + sag, ["--drop" as string]: `${drop}px`, ["--i" as string]: i }}
          >
            <span className="garland__string" />
            <Star look={look} size={40} />
          </div>
        );
      })}
    </div>
  );
}
