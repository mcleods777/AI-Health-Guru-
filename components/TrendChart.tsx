'use client';

import { useMemo, useRef, useState } from 'react';

export interface TrendPoint {
  date: string; // yyyy-mm-dd
  value: number;
}

interface Props {
  name: string;
  unit?: string;
  points: TrendPoint[];
  refLow?: number | null;
  refHigh?: number | null;
}

const W = 640;
const H = 220;
const PAD = { top: 16, right: 16, bottom: 28, left: 48 };

function fmtDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function TrendChart({ name, unit, points, refLow, refHigh }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const sorted = useMemo(
    () => [...points].sort((a, b) => (a.date < b.date ? -1 : 1)),
    [points]
  );

  const { xs, ys, yTicks, yOf } = useMemo(() => {
    const values = sorted.map((p) => p.value);
    const candidates = [...values];
    if (refLow != null) candidates.push(refLow);
    if (refHigh != null) candidates.push(refHigh);
    let min = Math.min(...candidates);
    let max = Math.max(...candidates);
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const span = max - min;
    min -= span * 0.12;
    max += span * 0.12;

    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const n = sorted.length;
    const xOf = (i: number) =>
      PAD.left + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
    const yOf = (v: number) => PAD.top + innerH - ((v - min) / (max - min)) * innerH;

    const tickCount = 4;
    const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => {
      const v = min + ((max - min) * i) / tickCount;
      return { v, y: yOf(v) };
    });

    return {
      xs: sorted.map((_, i) => xOf(i)),
      ys: sorted.map((p) => yOf(p.value)),
      yTicks,
      yOf,
    };
  }, [sorted, refLow, refHigh]);

  if (sorted.length === 0) return null;

  const path = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x},${ys[i]}`).join(' ');

  function onMove(e: React.MouseEvent<SVGSVGElement>) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    let bestDist = Infinity;
    xs.forEach((x, i) => {
      const d = Math.abs(x - px);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    setHover(best);
  }

  const h = hover;
  const bandTop = refHigh != null ? yOf(refHigh) : null;
  const bandBottom = refLow != null ? yOf(refLow) : null;

  return (
    <div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`${name} trend, ${sorted.length} readings`}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
      >
        {/* reference range band */}
        {bandTop != null && bandBottom != null && (
          <rect
            x={PAD.left}
            y={bandTop}
            width={W - PAD.left - PAD.right}
            height={Math.max(bandBottom - bandTop, 0)}
            fill="var(--series-1)"
            opacity={0.08}
          />
        )}
        {[bandTop, bandBottom].map(
          (y, i) =>
            y != null && (
              <line
                key={i}
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y}
                y2={y}
                stroke="var(--baseline)"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
            )
        )}

        {/* gridlines + y labels */}
        {yTicks.map((t, i) => (
          <g key={i}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={t.y}
              y2={t.y}
              stroke="var(--gridline)"
              strokeWidth={1}
            />
            <text
              x={PAD.left - 8}
              y={t.y + 4}
              textAnchor="end"
              fontSize={11}
              fill="var(--text-muted)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {Number(t.v.toFixed(Math.abs(t.v) < 10 ? 1 : 0))}
            </text>
          </g>
        ))}

        {/* x labels: first + last */}
        <text x={xs[0]} y={H - 8} textAnchor="start" fontSize={11} fill="var(--text-muted)">
          {fmtDate(sorted[0].date)}
        </text>
        {sorted.length > 1 && (
          <text
            x={xs[xs.length - 1]}
            y={H - 8}
            textAnchor="end"
            fontSize={11}
            fill="var(--text-muted)"
          >
            {fmtDate(sorted[sorted.length - 1].date)}
          </text>
        )}

        {/* crosshair */}
        {h != null && (
          <line
            x1={xs[h]}
            x2={xs[h]}
            y1={PAD.top}
            y2={H - PAD.bottom}
            stroke="var(--baseline)"
            strokeWidth={1}
          />
        )}

        {/* series */}
        {sorted.length > 1 && (
          <path d={path} fill="none" stroke="var(--series-1)" strokeWidth={2} />
        )}
        {xs.map((x, i) => (
          <circle
            key={i}
            cx={x}
            cy={ys[i]}
            r={h === i ? 5 : 4}
            fill="var(--series-1)"
            stroke="var(--surface-1)"
            strokeWidth={2}
          />
        ))}
      </svg>

      {/* tooltip / readout row */}
      <div className="mt-1 min-h-[1.5rem] text-xs text-ink-2">
        {h != null ? (
          <>
            <span className="font-semibold text-ink">
              {sorted[h].value}
              {unit ? ` ${unit}` : ''}
            </span>{' '}
            on {fmtDate(sorted[h].date)}
            {refLow != null || refHigh != null ? (
              <span className="text-muted">
                {' '}
                · ref{' '}
                {refLow != null && refHigh != null
                  ? `${refLow}–${refHigh}`
                  : refLow != null
                    ? `>${refLow}`
                    : `<${refHigh}`}
              </span>
            ) : null}
          </>
        ) : (
          <span className="text-muted">
            {sorted.length} reading{sorted.length === 1 ? '' : 's'} — hover for details
          </span>
        )}
      </div>
    </div>
  );
}
