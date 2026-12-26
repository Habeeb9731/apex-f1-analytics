import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { teamColor, type Driver } from "@/api";
import { cars } from "@/lib/grid-2026";
import { num, t } from "@/lib/i18n";
import "./widgets.css";

/* The dashboard's building blocks: tick meters, dot matrices, hatched bars, gradient insights and soft rows. */

/** Team colours vary from near-white to near-black; this keeps the hue but holds it readable on the current card. */
export const inkOf = (hex: string) => `oklch(from ${hex} clamp(var(--ink-min), l, var(--ink-max)) c h)`;

/** Two series colours that never look alike: teammates and near-identical teams get a neutral second colour. */
export function pairInk(a: string, b: string): [string, string] {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [rgb(a), rgb(b)];
  const alike = Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 110;
  return [inkOf(a), alike ? "var(--foreground)" : inkOf(b)];
}

/** The team's badge. Falls back to nothing for teams without one (older seasons). */
export function TeamLogo({ team, white, className }: { team?: string; white?: boolean; className?: string }) {
  const car = cars.find((c) => c.team === team);
  if (!car) return null;
  const src = `/home/logos/${car.image}`;
  if (white) return <img src={`${src}-white.webp`} alt="" className={cn("logo", className)} />;
  return (
    <>
      <img src={`${src}.webp`} alt="" loading="lazy" className={cn("logo", car.darkLogo && "dark:hidden", className)} />
      {car.darkLogo && <img src={`${src}-white.webp`} alt="" loading="lazy" className={cn("logo hidden dark:block", className)} />}
    </>
  );
}

/** The badge, or a colour bar for teams without one, in a fixed-width slot so rows line up. */
export function TeamMark({ team, drivers }: { team?: string; drivers: Driver[] }) {
  const known = cars.some((c) => c.team === team);
  return (
    <span className="mark">
      {known ? <TeamLogo team={team} /> : <i style={{ background: teamColor(drivers.find((d) => d.team_name === team)) }} />}
    </span>
  );
}

/** Segmented meter. Decorative: always sits next to the number it shows. */
export function Ticks({ value, max = 1, count = 14, color, className }: { value: number; max?: number; count?: number; color?: string; className?: string }) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const on = share > 0 ? Math.max(1, Math.round(share * count)) : 0;
  return <span aria-hidden className={cn("ticks", className)} style={{ "--n": count, "--on": `${(on / count) * 100}%`, ...(color && { "--tick": color }) } as CSSProperties} />;
}

/** A row of ticks, each with its own colour: one per moment in time. */
export function TickStrip({ colors, label, className }: { colors: string[]; label: string; className?: string }) {
  const n = colors.length;
  const stops = colors.map((c, i) => `${c} ${(i / n) * 100}% ${((i + 1) / n) * 100}%`).join(", ");
  return <span role="img" aria-label={label} className={cn("ticks ticks-strip", className)} style={{ "--n": n, backgroundImage: `linear-gradient(90deg, ${stops})` } as CSSProperties} />;
}

/** Coloured card that says the finding in words. */
export function Insight({ title, children, to, action, team, color }: { title: ReactNode; children?: ReactNode; to?: string; action?: string; team?: string; /** Overrides the page's team colour. */ color?: string }) {
  return (
    <article className="insight" style={color ? ({ "--team": color } as CSSProperties) : undefined}>
      {team && <TeamLogo team={team} white className="insight-logo" />}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {to && (
        <Link to={to} className="pill">
          {action}
        </Link>
      )}
    </article>
  );
}

export function Rows({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn("rows", className)}>{children}</ul>;
}

export function Row({ lead, title, note, children }: { lead?: ReactNode; title: ReactNode; note?: ReactNode; children?: ReactNode }) {
  return (
    <li className="row">
      {lead}
      <div className="row-text">
        <strong>{title}</strong>
        {note != null && <span>{note}</span>}
      </div>
      {children}
    </li>
  );
}

/** One big number with its context. */
export function Figure({ value, note }: { value: ReactNode; note?: ReactNode }) {
  return (
    <div className="figure">
      <strong>{value}</strong>
      {note && <span>{note}</span>}
    </div>
  );
}

/** Smooth line ending in a glowing marker. */
export function Curve({ values, labels, label }: { values: number[]; labels?: [string, string]; label: string }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const span = Math.max(...values) - lo || 1;
  const at = (v: number, i: number) => [(i / (values.length - 1)) * 100, 94 - ((v - lo) / span) * 82];
  const pts = values.map(at);
  const d = pts.map(([x, y], i) => (i ? `C${(pts[i - 1][0] + x) / 2} ${pts[i - 1][1]} ${(pts[i - 1][0] + x) / 2} ${y} ${x} ${y}` : `M${x} ${y}`)).join("");
  const end = pts[pts.length - 1];
  return (
    <div className="curve" role="img" aria-label={label}>
      <div className="curve-plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d={d} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <i style={{ left: `${end[0]}%`, top: `${end[1]}%` }} />
      </div>
      {labels && (
        <div className="axis-x" aria-hidden>
          <span>{labels[0]}</span>
          <span>{labels[1]}</span>
        </div>
      )}
    </div>
  );
}

export type DotColumn = { key: string | number; tip: ReactNode; dots: { row: number; color?: string; opacity?: number }[] };

/** True once the element has been on screen, so entrance animations wait to be seen. */
function useSeen() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const watcher = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.25 });
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, []);
  return { ref, "data-seen": seen || undefined };
}

/** Grid of dots with some lit. Rows count from the top. */
export function DotMatrix({ columns, rows, yLabels, xLabels, label }: { columns: DotColumn[]; rows: number; yLabels: Record<number, string>; xLabels: string[]; label: string }) {
  const [hover, setHover] = useState<number>();
  const seen = useSeen();
  const n = columns.length;
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setHover(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * n))));
  };
  const active = hover == null ? undefined : columns[hover];
  return (
    <div className="dots" {...seen}>
      <div className="axis-y" aria-hidden data-long={Object.values(yLabels).some((l) => l.length > 5) || undefined}>
        {Object.entries(yLabels).map(([row, text]) => (
          <span key={row} style={{ top: `${((Number(row) + 0.5) / rows) * 100}%` }}>
            {text}
          </span>
        ))}
      </div>
      <div className="dots-plot">
        <svg viewBox={`0 0 ${n * 10} ${rows * 10}`} role="img" aria-label={label} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(undefined)}>
          {hover != null && <rect x={hover * 10} width="10" height={rows * 10} rx="4" fill="var(--grid)" opacity="0.7" />}
          {columns.map((_, x) => Array.from({ length: rows }, (_, y) => <circle key={`${x}-${y}`} cx={x * 10 + 5} cy={y * 10 + 5} r="3.3" fill="var(--grid)" />))}
          {columns.map((c, x) => c.dots.map((d) => <circle key={`${c.key}-${d.row}`} cx={x * 10 + 5} cy={d.row * 10 + 5} r="3.6" fill={d.color ?? "var(--primary)"} opacity={d.opacity ?? 1} data-lit={hover === x ? "hover" : ""} style={{ "--i": x } as CSSProperties} />))}
        </svg>
        {active && (
          <div className="tip" style={{ left: `${((hover! + 0.5) / n) * 100}%`, translate: `${-((hover! + 0.5) / n) * 100}% -100%` }}>
            {active.tip}
          </div>
        )}
      </div>
      <div className="axis-x" aria-hidden>
        {xLabels.map((t, i) => (
          <span key={i}>{t}</span>
        ))}
      </div>
    </div>
  );
}

export type Bar = { key: string; name: string; value: number; label: ReactNode; highlight?: boolean };

/** Rounded columns from zero, one of them hatched and labelled. */
export function Bars({ bars, format, label }: { bars: Bar[]; format: (v: number) => string; label: string }) {
  const [hover, setHover] = useState<string>();
  const seen = useSeen();
  const top = Math.max(...bars.map((b) => b.value), 0);
  const raw = top / 4 || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const ticks = Array.from({ length: Math.ceil(top / step) + 1 }, (_, i) => i * step);
  const max = ticks[ticks.length - 1] || 1;
  const shown = hover ?? bars.find((b) => b.highlight)?.key;
  return (
    <div className="bars" {...seen} role="group" aria-label={label}>
      <div className="axis-y" aria-hidden>
        {ticks.map((t) => (
          <span key={t} style={{ top: `${100 - (t / max) * 100}%` }}>
            {num(Number(t.toFixed(2)))}
          </span>
        ))}
      </div>
      <div className="bars-plot" onPointerLeave={() => setHover(undefined)}>
        {bars.map((b, i) => (
          <div key={b.key} className="bar" style={{ "--i": i } as CSSProperties} tabIndex={0} role="img" aria-label={`${b.name}: ${format(b.value)}`} data-on={b.highlight} onPointerEnter={() => setHover(b.key)} onFocus={() => setHover(b.key)} onBlur={() => setHover(undefined)}>
            <i style={{ height: `${(b.value / max) * 100}%` }}>{shown === b.key && <span className="tip">{`${b.name} ${format(b.value)}`}</span>}</i>
          </div>
        ))}
      </div>
      <div className="bars-labels" aria-hidden>
        {bars.map((b) => (
          <span key={b.key}>{b.label}</span>
        ))}
      </div>
    </div>
  );
}

export type VersusRow = { label: string; a?: number | null; b?: number | null; format: (v: number) => string; lower?: boolean; /** Show the two sizes as meters; otherwise the gap between them. */ meter?: boolean; gap?: (v: number) => string };

/** Two drivers either side of each measure, the better one in bold. */
export function Versus({ a, b, colors, rows }: { a: string; b: string; colors: [string, string]; rows: VersusRow[] }) {
  const better = (x?: number | null, y?: number | null, lower?: boolean) => x != null && y != null && x !== y && x < y === !!lower;
  return (
    <div className="versus">
      <div className="versus-head">
        <strong>
          <i style={{ background: colors[0] }} />
          {a}
        </strong>
        <strong>
          {b}
          <i style={{ background: colors[1] }} />
        </strong>
      </div>
      <dl className="rows">
        {rows.map((r) => {
          const max = Math.max(r.a ?? 0, r.b ?? 0);
          return (
            <div key={r.label} className="row">
              <dd data-better={better(r.a, r.b, r.lower)}>{r.a == null ? "—" : r.format(r.a)}</dd>
              <dt>
                {r.label}
                {r.meter ? (
                  <span className="versus-meters">
                    <Ticks value={r.a ?? 0} max={max} count={8} color={colors[0]} className="ticks-flip" />
                    <Ticks value={r.b ?? 0} max={max} count={8} color={colors[1]} />
                  </span>
                ) : (
                  r.gap && r.a != null && r.b != null && <span>{r.a === r.b ? t("Level") : t("{name} by {gap}", { name: r.a < r.b === !!r.lower ? a : b, gap: r.gap(Math.abs(r.a - r.b)) })}</span>
                )}
              </dt>
              <dd data-better={better(r.b, r.a, r.lower)}>{r.b == null ? "—" : r.format(r.b)}</dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

/** Recharts dot renderer: marks only the last point of a line. */
export const endDot = (last: number, color: string) => (p: any) =>
  p.index === last && p.cy != null ? (
    <g key="end">
      <circle cx={p.cx} cy={p.cy} r={9} fill={color} opacity={0.18} />
      <circle cx={p.cx} cy={p.cy} r={4.5} fill={color} />
    </g>
  ) : (
    <g key={p.index} />
  );
