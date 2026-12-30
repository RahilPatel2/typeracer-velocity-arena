import React, { useMemo, useState } from 'react';
import type { WpmSample } from '../types';

interface WpmChartProps {
  samples: WpmSample[];
  height?: number;
}

const WpmChartComponent: React.FC<WpmChartProps> = ({ samples, height = 220 }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 680;
  const padL = 44;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  const { maxY, maxX, wpmPath, areaPath, rawPath, points } = useMemo(() => {
    if (samples.length === 0) {
      return { maxY: 100, maxX: 1, wpmPath: '', areaPath: '', rawPath: '', points: [] };
    }
    const peak = Math.max(
      40,
      ...samples.map((s) => Math.max(s.wpm, s.rawWpm))
    );
    const maxYVal = Math.ceil(peak / 20) * 20;
    const maxXVal = Math.max(samples[samples.length - 1].timeSec, 1);

    const pts = samples.map((s) => {
      const x = padL + (samples.length === 1 ? chartW / 2 : (s.timeSec / maxXVal) * chartW);
      const y = padT + chartH - (s.wpm / maxYVal) * chartH;
      const ry = padT + chartH - (s.rawWpm / maxYVal) * chartH;
      return { ...s, x, y, ry };
    });

    const line = (key: 'y' | 'ry') =>
      pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p[key].toFixed(1)}`)
        .join(' ');

    const wp = line('y');
    const rp = line('ry');
    const area = `${wp} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + chartH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`;

    return { maxY: maxYVal, maxX: maxXVal, wpmPath: wp, areaPath: area, rawPath: rp, points: pts };
  }, [samples, chartW, chartH]);

  if (samples.length === 0) {
    return (
      <div className="h-[180px] flex items-center justify-center text-sm text-zinc-500">
        Complete a session to view your WPM telemetry curve.
      </div>
    );
  }

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(t * maxY));
  const xTickCount = Math.min(6, Math.max(2, samples.length));
  const xTicks = Array.from({ length: xTickCount }, (_, i) =>
    Math.round((i / (xTickCount - 1)) * maxX)
  );

  const active = hoverIdx != null ? points[hoverIdx] : null;

  return (
    <div className="relative w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="wpmAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00e5ff" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#00e5ff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid */}
        {yTicks.map((tick) => {
          const y = padT + chartH - (tick / maxY) * chartH;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray={tick === 0 ? undefined : '4 4'}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-zinc-500 text-[10px] font-mono-telemetry"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* X axis ticks */}
        {xTicks.map((t, idx) => {
          const x = padL + (t / maxX) * chartW;
          return (
            <text
              key={`${t}-${idx}`}
              x={x}
              y={height - 8}
              textAnchor="middle"
              className="fill-zinc-500 text-[10px] font-mono-telemetry"
            >
              {t}s
            </text>
          );
        })}

        {/* Area */}
        <path d={areaPath} fill="url(#wpmAreaGrad)" />

        {/* Raw WPM dashed curve */}
        <path
          d={rawPath}
          fill="none"
          stroke="rgba(148,163,184,0.45)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* Net WPM line */}
        <path
          d={wpmPath}
          fill="none"
          stroke="#00e5ff"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Error markers & hover hit areas */}
        {points.map((p, i) => (
          <g key={i}>
            {p.errors > 0 && (
              <circle
                cx={p.x}
                cy={p.y}
                r={4}
                fill="#ef4444"
                stroke="#08090c"
                strokeWidth="1.5"
              />
            )}
            <rect
              x={p.x - Math.max(8, chartW / Math.max(points.length, 1) / 2)}
              y={padT}
              width={Math.max(16, chartW / Math.max(points.length, 1))}
              height={chartH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
            />
          </g>
        ))}

        {/* Active hover indicator */}
        {active && (
          <g>
            <line
              x1={active.x}
              y1={padT}
              x2={active.x}
              y2={padT + chartH}
              stroke="rgba(0,229,255,0.4)"
              strokeDasharray="3 3"
            />
            <circle cx={active.x} cy={active.y} r={5} fill="#00e5ff" stroke="#08090c" strokeWidth="2" />
            <circle cx={active.x} cy={active.ry} r={3.5} fill="#94a3b8" stroke="#08090c" strokeWidth="1.5" />
          </g>
        )}
      </svg>

      {active && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-lg border border-white/10 bg-[#0d1017]/95 px-3 py-2 text-xs shadow-xl backdrop-blur"
          style={{
            left: `${Math.min(78, Math.max(8, ((active.x - padL) / chartW) * 100))}%`,
          }}
        >
          <div className="font-mono-telemetry text-[11px] text-zinc-400">{active.timeSec}s</div>
          <div className="mt-1 flex items-center gap-3">
            <span className="font-mono-telemetry font-semibold text-[#00e5ff]">{active.wpm} WPM</span>
            <span className="font-mono-telemetry text-zinc-400">{active.rawWpm} raw</span>
            {active.errors > 0 && (
              <span className="font-mono-telemetry text-red-400">{active.errors} err</span>
            )}
          </div>
        </div>
      )}

      <div className="mt-1 flex flex-wrap items-center gap-3 sm:gap-4 text-[11px] text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#00e5ff]" /> Net WPM
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 border-t border-dashed border-zinc-400" /> Raw WPM
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-red-500" /> Errors
        </span>
      </div>
    </div>
  );
};

export const WpmChart = React.memo(WpmChartComponent);
