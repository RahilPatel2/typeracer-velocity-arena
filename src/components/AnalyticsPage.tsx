import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Trophy,
  Zap,
  Target,
  Activity,
  Hash,
  FileText,
  Trash2,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import type { AggregateStats, GameRecord, WordLengthOption } from '../types';
import { formatTimeMs } from '../utils/storage';

interface AnalyticsPageProps {
  stats: AggregateStats;
  history: GameRecord[];
  onClearHistory: () => void;
}

type HistoryFilter = 'all' | 'paragraph' | 'single-word' | 'race';

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  stats,
  history,
  onClearHistory,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const chronological = useMemo(() => [...history.slice(0, 30)].reverse(), [history]);

  const filteredHistory = useMemo(() => {
    if (filter === 'all') return history;
    if (filter === 'paragraph') return history.filter((r) => r.mode === 'test');
    if (filter === 'single-word') {
      return history.filter((r) => r.mode === 'single-word' || r.textMode === 'single-word');
    }
    return history.filter(
      (r) =>
        r.mode === 'race' ||
        r.mode === 'single-word-race' ||
        r.mode === 'bots' ||
        r.mode === 'private'
    );
  }, [history, filter]);

  // SVG line chart generator
  const buildLineChart = (values: number[], color: string, maxOverride?: number, unit = '') => {
    if (values.length === 0) {
      return (
        <div className="flex h-40 items-center justify-center text-xs text-zinc-500">
          Complete sessions to populate this chart.
        </div>
      );
    }
    const w = 520;
    const h = 155;
    const padL = 34;
    const padR = 12;
    const padT = 14;
    const padB = 22;
    const cw = w - padL - padR;
    const ch = h - padT - padB;
    const maxV = maxOverride ?? Math.max(40, Math.ceil(Math.max(...values) / 20) * 20);
    const minV = maxOverride === 100 ? Math.max(0, Math.floor(Math.min(...values) / 10) * 10 - 10) : 0;
    const span = Math.max(1, maxV - minV);

    const pts = values.map((v, i) => ({
      x: padL + (values.length === 1 ? cw / 2 : (i / (values.length - 1)) * cw),
      y: padT + ch - ((v - minV) / span) * ch,
      v,
    }));

    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + ch).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + ch).toFixed(1)} Z`;

    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
        <defs>
          <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[minV, Math.round((minV + maxV) / 2), maxV].map((tick) => {
          const y = padT + ch - ((tick - minV) / span) * ch;
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
              <text x={padL - 6} y={y + 4} textAnchor="end" className="fill-zinc-500 text-[10px] font-mono-telemetry">
                {tick}{unit}
              </text>
            </g>
          );
        })}
        <path d={area} fill={`url(#grad-${color.replace('#', '')})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="2.8" fill={color} stroke="#08090c" strokeWidth="1.2">
            <title>{`${p.v}${unit}`}</title>
          </circle>
        ))}
      </svg>
    );
  };

  const maxLengthWpm = Math.max(40, ...stats.byWordLength.map((s) => s.bestWpm));
  const maxWordsBar = Math.max(10, ...chronological.map((r) => r.wordsTyped || 0));

  const formatWlLabel = (l: WordLengthOption) => (l === 'all' ? 'Mixed' : `${l} Letters`);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <BarChart3 className="h-6 w-6 text-[#00e5ff]" />
            Analytics & Telemetry
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Deep performance insights across Paragraph, Single Word, and Racing modes. Stored locally.
          </p>
        </div>

        {history.length > 0 && (
          <button
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" /> Reset Local Stats
          </button>
        )}
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Best WPM', value: stats.bestWpm || '--', icon: Trophy, color: 'text-amber-400' },
          {
            label: 'Average WPM',
            value: stats.avgWpm || '--',
            sub:
              stats.improvementDelta !== 0 ? (
                <span
                  className={`inline-flex items-center gap-0.5 text-[10px] font-mono-telemetry ${
                    stats.improvementDelta > 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {stats.improvementDelta > 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {stats.improvementDelta > 0 ? '+' : ''}
                  {stats.improvementDelta} trend
                </span>
              ) : null,
            icon: Zap,
            color: 'text-[#00e5ff]',
          },
          { label: 'Best Accuracy', value: history.length ? `${stats.bestAccuracy}%` : '--', icon: Target, color: 'text-emerald-400' },
          { label: 'Total Sessions', value: history.length, icon: Activity, color: 'text-violet-400' },
          { label: 'Words Typed', value: stats.totalWordsTyped.toLocaleString(), icon: Hash, color: 'text-white' },
          { label: 'Chars Typed', value: stats.totalCharsTyped.toLocaleString(), icon: FileText, color: 'text-zinc-200' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="panel rounded-2xl p-4">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                <span>{k.label}</span>
                <Icon className={`h-3.5 w-3.5 ${k.color}`} />
              </div>
              <div className={`mt-1.5 font-mono-telemetry text-2xl font-bold ${k.color}`}>{k.value}</div>
              {k.sub && <div className="mt-0.5">{k.sub}</div>}
            </div>
          );
        })}
      </div>

      {/* WPM & Accuracy Over Time */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-white">WPM Over Time</h3>
            <span className="font-mono-telemetry text-[10px] text-zinc-500">
              Last {chronological.length} sessions
            </span>
          </div>
          {buildLineChart(chronological.map((r) => r.wpm), '#00e5ff')}
        </div>

        <div className="panel rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-white">Accuracy Over Time</h3>
            <span className="font-mono-telemetry text-[10px] text-zinc-500">
              Avg: {stats.avgAccuracy || 0}%
            </span>
          </div>
          {buildLineChart(chronological.map((r) => r.accuracy), '#22c55e', 100, '%')}
        </div>
      </div>

      {/* Paragraph vs Single-Word & Performance by Word Length */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Paragraph vs Single Word Comparison */}
        <div className="panel rounded-2xl p-5 lg:col-span-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-white">
            Paragraph vs Single-Word vs Racing
          </h3>

          <div className="space-y-3">
            {[
              {
                label: 'Paragraph Typing',
                best: stats.bestParagraphWpm,
                avg: stats.avgParagraphWpm,
                color: '#f59e0b',
              },
              {
                label: 'Single Word Mode',
                best: stats.bestSingleWordWpm,
                avg: stats.avgSingleWordWpm,
                color: '#00e5ff',
              },
              {
                label: 'Racing Arena',
                best: stats.bestRaceWpm,
                avg: stats.avgRaceWpm,
                color: '#22c55e',
              },
            ].map((row) => {
              const peak = Math.max(40, stats.bestWpm);
              return (
                <div key={row.label} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-200">{row.label}</span>
                    <span className="font-mono-telemetry text-zinc-400">
                      Best <strong className="text-white">{row.best || '--'}</strong> · Avg{' '}
                      <strong className="text-zinc-200">{row.avg || '--'}</strong>
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (row.best / peak) * 100)}%`,
                        backgroundColor: row.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Performance by Word Length */}
        <div className="panel rounded-2xl p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-white">Performance by Word Length</h3>
            <span className="text-[10px] font-mono-telemetry uppercase text-zinc-500">
              Single Word & Word Race
            </span>
          </div>

          <div className="space-y-2.5">
            {stats.byWordLength.map((wl) => (
              <div key={String(wl.length)} className="grid grid-cols-12 items-center gap-3 text-xs">
                <div className="col-span-3 sm:col-span-2 font-mono-telemetry font-semibold text-zinc-300">
                  {formatWlLabel(wl.length)}
                </div>
                <div className="col-span-6 sm:col-span-7">
                  <div className="h-3 w-full overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] to-violet-400 transition-all duration-300"
                      style={{ width: `${wl.bestWpm > 0 ? Math.max(8, (wl.bestWpm / maxLengthWpm) * 100) : 0}%` }}
                    />
                  </div>
                </div>
                <div className="col-span-3 text-right font-mono-telemetry text-[11px]">
                  {wl.sessions > 0 ? (
                    <>
                      <span className="font-bold text-[#00e5ff]">{wl.bestWpm}</span>
                      <span className="text-zinc-500"> / {wl.avgAccuracy}%</span>
                    </>
                  ) : (
                    <span className="text-zinc-600">--</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Words Typed Per Session Bar Chart */}
      <div className="panel rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-white">Words Typed Per Session</h3>
          <span className="font-mono-telemetry text-[10px] text-zinc-500">
            Total: {stats.totalWordsTyped.toLocaleString()} words
          </span>
        </div>
        {chronological.length === 0 ? (
          <div className="flex h-24 items-center justify-center text-xs text-zinc-500">
            No sessions recorded yet.
          </div>
        ) : (
          <div className="flex h-28 items-end gap-1.5 rounded-xl border border-white/[0.05] bg-[#0a0c12] p-3">
            {chronological.map((r) => {
              const pct = Math.max(10, Math.round(((r.wordsTyped || 0) / maxWordsBar) * 100));
              return (
                <div
                  key={r.id}
                  title={`${r.wordsTyped} words · ${r.wpm} WPM (${r.mode})`}
                  className="group relative flex-1 h-full flex items-end"
                >
                  <div
                    className={`w-full rounded-t-sm transition-all ${
                      r.textMode === 'single-word'
                        ? 'bg-violet-400/75 group-hover:bg-violet-300'
                        : r.mode === 'test'
                        ? 'bg-amber-400/75 group-hover:bg-amber-300'
                        : 'bg-[#00e5ff]/75 group-hover:bg-[#00e5ff]'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filterable Session Log */}
      <div className="panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-sm font-bold text-white">
            Session History ({filteredHistory.length})
          </h3>
          <div className="flex flex-wrap gap-1 rounded-xl bg-white/[0.03] p-1">
            {([
              { id: 'all', label: 'All' },
              { id: 'paragraph', label: 'Paragraph' },
              { id: 'single-word', label: 'Single Word' },
              { id: 'race', label: 'Racing' },
            ] as const).map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  filter === f.id
                    ? 'bg-[#00e5ff]/15 text-[#00e5ff]'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-white/[0.08] text-xs text-zinc-500">
            No matching results yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  <th className="pb-2.5">Mode</th>
                  <th className="pb-2.5">Details</th>
                  <th className="pb-2.5">WPM</th>
                  <th className="pb-2.5">Accuracy</th>
                  <th className="pb-2.5">Words</th>
                  <th className="pb-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filteredHistory.slice(0, 40).map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 font-semibold text-zinc-200 capitalize">
                      {r.mode.replace('-', ' ')}
                    </td>
                    <td className="py-2.5 font-mono-telemetry text-zinc-500">
                      {r.wordLength !== undefined
                        ? formatWlLabel(r.wordLength)
                        : r.paragraphLines
                        ? `${r.paragraphLines} lines`
                        : r.difficulty
                        ? r.difficulty
                        : r.textMode}
                    </td>
                    <td className="py-2.5 font-mono-telemetry font-bold text-[#00e5ff]">{r.wpm}</td>
                    <td className="py-2.5 font-mono-telemetry text-emerald-400">{r.accuracy}%</td>
                    <td className="py-2.5 font-mono-telemetry text-zinc-300">{r.wordsTyped}</td>
                    <td className="py-2.5 text-right font-mono-telemetry text-zinc-400">
                      {formatTimeMs(r.durationSec * 1000)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
