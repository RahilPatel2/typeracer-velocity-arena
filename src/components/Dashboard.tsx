import React from 'react';
import { motion } from 'framer-motion';
import {
  Timer,
  Zap,
  Crosshair,
  Flag,
  Bot,
  Plus,
  LogIn,
  Globe,
  Trophy,
  Target,
  Activity,
  ChevronRight,
  Wrench,
  Lock,
  BarChart3,
  Hash,
} from 'lucide-react';
import { CarSvg } from './CarSvg';
import { PublicModesOverview } from './PublicModesOverview';
import { getCarSpec } from '../data/cars';
import type { AggregateStats, GameRecord, PageView, PlayerSettings } from '../types';
import { formatTimeMs } from '../utils/storage';

interface DashboardProps {
  settings: PlayerSettings;
  stats: AggregateStats;
  history: GameRecord[];
  onNavigate: (view: PageView, opts?: { roomTab?: 'create' | 'join'; botRaceMode?: 'paragraph' | 'single-word' }) => void;
  onClearHistory: () => void;
}

interface ModeCardItem {
  key: string;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  badge?: string;
  disabled?: boolean;
  onClick?: () => void;
}

const DashboardComponent: React.FC<DashboardProps> = ({
  settings,
  stats,
  history,
  onNavigate,
}) => {
  const carSpec = getCarSpec(settings.car.modelId);
  const recentRecords = history.slice(0, 6);
  const recentTrend = [...history.slice(0, 12)].reverse();
  const maxTrendWpm = Math.max(60, ...recentTrend.map((r) => r.wpm));

  const sections: Array<{ title: string; desc: string; cards: ModeCardItem[] }> = [
    {
      title: 'Speed & Precision Modes',
      desc: 'Train raw typing velocity, accuracy, and instant reflex word swaps.',
      cards: [
        {
          key: 'test',
          title: 'Typing Speed Test',
          subtitle: 'Paragraph Mode · 2–10 Lines',
          description: 'Timed tests (15s–120s or custom) with selectable paragraph lengths and smooth sliding cursor.',
          icon: Timer,
          accent: '#f59e0b',
          badge: 'Updated',
          onClick: () => onNavigate('test'),
        },
        {
          key: 'single-word',
          title: 'Single Word Typing',
          subtitle: '3–7 Letters or All Lengths',
          description: 'One prominent word at a time. Instant word advance on completion with deep per-word analytics.',
          icon: Zap,
          accent: '#00e5ff',
          badge: 'New Mode',
          onClick: () => onNavigate('single-word'),
        },
        {
          key: 'letter-reflex',
          title: 'Letter Reflex',
          subtitle: '0.5s–5s Per Letter · Reaction Mode',
          description: 'Test your keyboard reaction speed by typing randomly appearing letters before they disappear.',
          icon: Crosshair,
          accent: '#ec4899',
          badge: 'Play Now',
          onClick: () => onNavigate('letter-reflex'),
        },
      ],
    },
    {
      title: 'Competitive Racing Arena',
      desc: 'Every accurate keystroke pushes torque directly to your car.',
      cards: [
        {
          key: 'race',
          title: 'Typing Race',
          subtitle: 'Paragraph Racing · Ghost Pace',
          description: 'Sprint full passages from Position A to B against your Personal Best Ghost car.',
          icon: Flag,
          accent: '#00e5ff',
          onClick: () => onNavigate('race'),
        },
        {
          key: 'single-word-race',
          title: 'Single Word Racing',
          subtitle: 'Solo or AI · Shared Sequence',
          description: 'Blast individual words down the track. Every completed word drives acceleration toward the flag.',
          icon: Zap,
          accent: '#a855f7',
          badge: 'New Race',
          onClick: () => onNavigate('single-word-race'),
        },
        {
          key: 'bots',
          title: 'Play Against Bots',
          subtitle: '1–7 AI Rivals · 5 Difficulties',
          description: 'Customize grid size from Beginner to Expert bots in either Paragraph or Single Word racing.',
          icon: Bot,
          accent: '#22c55e',
          badge: 'Popular',
          onClick: () => onNavigate('bots'),
        },
      ],
    },
    {
      title: 'Multiplayer & Private Rooms',
      desc: 'Race friends head-to-head with synchronized WebSocket lobbies.',
      cards: [
        {
          key: 'create-room',
          title: 'Create Private Room',
          subtitle: 'Paragraph or Single Word Lobby',
          description: 'Generate a room code & invite link, pick word length or lines, and host synchronized races.',
          icon: Plus,
          accent: '#a855f7',
          badge: 'Live Lobby',
          onClick: () => onNavigate('private', { roomTab: 'create' }),
        },
        {
          key: 'join-room',
          title: 'Join Private Room',
          subtitle: 'Enter Room Code',
          description: 'Hop straight into a friend’s waiting grid with a 6-character code and shared word sequence.',
          icon: LogIn,
          accent: '#38bdf8',
          onClick: () => onNavigate('private', { roomTab: 'join' }),
        },
        {
          key: 'online',
          title: 'Online Multiplayer',
          subtitle: 'Ranked Global Matchmaking',
          description: 'Automated global matchmaking lobbies, seasonal circuits, and competitive ELO ladders.',
          icon: Globe,
          accent: '#64748b',
          badge: 'Coming Soon',
          disabled: true,
        },
      ],
    },
  ];

  const statTiles = [
    {
      label: 'Personal Best',
      value: stats.bestWpm > 0 ? stats.bestWpm : '--',
      sub: stats.bestSingleWordWpm > 0 ? `Single Word PB: ${stats.bestSingleWordWpm}` : 'WPM Record',
      icon: Trophy,
      color: 'text-amber-400',
    },
    {
      label: 'Average WPM',
      value: stats.avgWpm > 0 ? stats.avgWpm : '--',
      sub: stats.recentAvgWpm > 0 ? `Last 10 avg: ${stats.recentAvgWpm}` : 'Start racing',
      icon: Zap,
      color: 'text-[#00e5ff]',
    },
    {
      label: 'Best Accuracy',
      value: history.length > 0 ? `${stats.bestAccuracy}%` : '--',
      sub: history.length > 0 ? `Average: ${stats.avgAccuracy}%` : 'Track precision',
      icon: Target,
      color: 'text-emerald-400',
    },
    {
      label: 'Words Typed',
      value: stats.totalWordsTyped.toLocaleString(),
      sub: `${stats.totalRaces} races · ${stats.totalWins} wins`,
      icon: Hash,
      color: 'text-violet-400',
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-8 min-w-0">
      {/* Hero Launch Banner */}
      <section className="panel relative overflow-hidden rounded-2xl sm:rounded-3xl p-4 sm:p-8 lg:p-10">
        <div className="pointer-events-none hidden sm:block absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#00e5ff]/10 blur-3xl" />
        <div className="pointer-events-none hidden sm:block absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-emerald-500/[0.06] blur-3xl" />

        <div className="relative z-10 grid items-center gap-5 sm:gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3 sm:space-y-5 min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00e5ff]/25 bg-[#00e5ff]/10 px-2.5 py-1 text-[10px] sm:text-[11px] font-mono-telemetry uppercase tracking-[0.12em] sm:tracking-[0.16em] text-[#00e5ff] max-w-full truncate">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00e5ff] animate-pulse shrink-0" />
              <span className="truncate">Velocity Arena · Welcome Back, {settings.playerName}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-5xl font-bold tracking-tight text-white leading-tight sm:leading-[1.08]">
              Type Faster. <br />
              <span className="bg-gradient-to-r from-[#00e5ff] via-sky-300 to-emerald-400 bg-clip-text text-transparent">
                Outrun The Field.
              </span>
            </h1>

            <p className="max-w-xl text-xs sm:text-base text-zinc-400 leading-relaxed">
              Ultra-smooth decoupled typing cursor, dedicated Single Word reflexes, multi-lane car
              racing, customizable AI grids, and real-time private rooms.
            </p>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-0.5 sm:pt-1">
              <button
                onClick={() => onNavigate('race-arena')}
                className="inline-flex min-h-[38px] items-center gap-1.5 sm:gap-2 rounded-xl bg-[#00e5ff] px-3.5 sm:px-5 py-2 sm:py-3 text-xs sm:text-sm font-bold text-[#08090c] shadow-[0_0_18px_rgba(0,229,255,0.24)] transition hover:bg-cyan-300 active:scale-[0.98]"
              >
                <Flag className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Race Arena
                <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              <button
                onClick={() => onNavigate('letter-reflex')}
                className="inline-flex min-h-[38px] items-center gap-1.5 sm:gap-2 rounded-xl border border-pink-400/35 bg-pink-500/10 px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-semibold text-pink-200 transition hover:bg-pink-500/20"
              >
                <Crosshair className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-pink-400" />
                Reflex
              </button>
              <button
                onClick={() => onNavigate('bots')}
                className="inline-flex min-h-[38px] items-center gap-1.5 sm:gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-semibold text-zinc-100 transition hover:border-emerald-400/40 hover:text-emerald-300"
              >
                <Bot className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-400" />
                Race Bots
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0">
            <div className="relative overflow-hidden rounded-xl sm:rounded-2xl border border-white/[0.08] bg-[#0a0c12]/90 p-3.5 sm:p-5">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                <span>Active Machine</span>
                <span className="text-[#00e5ff]">{carSpec.category}</span>
              </div>

              <div className="relative my-3 sm:my-5 flex h-20 sm:h-28 items-center justify-center rounded-xl border border-white/[0.05] bg-[radial-gradient(ellipse_at_center,rgba(0,229,255,0.12),transparent_70%)]">
                <div className="road-dash-anim absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 opacity-35" />
                <motion.div
                  animate={{ y: [0, -2.5, 0] }}
                  transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
                >
                  <CarSvg
                    modelId={settings.car.modelId}
                    bodyColor={settings.car.bodyColor}
                    accentColor={settings.car.accentColor}
                    speedRatio={0.65}
                    className="h-16 w-36 sm:h-24 sm:w-52"
                  />
                </motion.div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-display text-base sm:text-lg font-bold text-white">{carSpec.name}</div>
                  <div className="text-[11px] sm:text-xs font-mono-telemetry text-zinc-400">
                    Top speed: {carSpec.topSpeedLabel}
                  </div>
                </div>
                <button
                  onClick={() => onNavigate('garage')}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#00e5ff]/40 hover:text-[#00e5ff]"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  Garage
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stat KPIs */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        {statTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <div key={tile.label} className="panel min-w-0 rounded-xl sm:rounded-2xl p-3 sm:p-5">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  {tile.label}
                </span>
                <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 ${tile.color}`} />
              </div>
              <div className="mt-1.5 sm:mt-2 font-display text-xl sm:text-3xl font-bold font-mono-telemetry text-white">
                {tile.value}
              </div>
              <div className="mt-0.5 sm:mt-1 truncate text-[10px] sm:text-[11px] text-zinc-500">{tile.sub}</div>
            </div>
          );
        })}
      </section>

      {/* Velocity Race Arena Feature Banner */}
      <section className="panel rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 border-[#00e5ff]/20 bg-gradient-to-r from-[#00e5ff]/[0.06] via-[#0e121a] to-violet-500/[0.06]">
        <div className="space-y-1">
          <div className="text-[10px] font-mono-telemetry uppercase tracking-[0.2em] text-[#00e5ff]">
            Universal Racing System
          </div>
          <h2 className="font-display text-xl font-bold text-white">
            VELOCITY RACE ARENA — Race Every Typing Mode
          </h2>
          <p className="text-xs text-zinc-400">
            Paragraph Racing, Single Word Racing, Letter Reflex Racing, and Custom Mixed Grand Prix — all on one unified track with bots & private rooms.
          </p>
        </div>
        <button
          onClick={() => onNavigate('race-arena')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#00e5ff] px-5 py-2.5 text-xs font-bold text-[#08090c] hover:bg-cyan-300 shrink-0"
        >
          <Flag className="h-3.5 w-3.5" />
          Open Race Arena
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </section>

      {/* Organized Game Mode Sections */}
      {sections.map((section) => (
        <section key={section.title} className="space-y-3.5">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">{section.title}</h2>
            <p className="text-xs text-zinc-500">{section.desc}</p>
          </div>
          <div
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {section.cards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.key}
                  disabled={card.disabled}
                  onClick={card.onClick}
                  className={`panel group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 text-left ${
                    card.disabled
                      ? 'cursor-not-allowed opacity-60 border-dashed border-white/10'
                      : 'panel-hover'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08]"
                        style={{ backgroundColor: `${card.accent}18`, color: card.accent }}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      {card.badge && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-mono-telemetry uppercase tracking-wider ${
                            card.disabled
                              ? 'border border-zinc-700 bg-zinc-800/80 text-zinc-400'
                              : 'border border-white/10 bg-white/[0.05] text-zinc-200'
                          }`}
                        >
                          {card.disabled && <Lock className="h-2.5 w-2.5" />}
                          {card.badge}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-4 font-display text-lg font-bold text-white group-hover:text-[#00e5ff] transition-colors">
                      {card.title}
                    </h3>
                    <div className="text-[11px] font-mono-telemetry text-zinc-500">{card.subtitle}</div>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-400">{card.description}</p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-white/[0.05] pt-3 text-xs font-semibold">
                    <span className={card.disabled ? 'text-zinc-500' : 'text-zinc-300 group-hover:text-white'}>
                      {card.disabled ? 'Matchmaking coming soon' : 'Launch mode'}
                    </span>
                    {!card.disabled && (
                      <ChevronRight className="h-4 w-4 text-zinc-500 transition-transform group-hover:translate-x-1 group-hover:text-[#00e5ff]" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {/* Personal Records & Recent Results */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="panel rounded-2xl p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-400" />
              Personal Records
            </h3>
            <button
              onClick={() => onNavigate('analytics')}
              className="text-[11px] font-semibold text-[#00e5ff] hover:underline"
            >
              Full Analytics →
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Paragraph</div>
              <div className="mt-1 font-mono-telemetry text-xl font-bold text-amber-300">
                {stats.bestParagraphWpm || '--'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Single Word</div>
              <div className="mt-1 font-mono-telemetry text-xl font-bold text-[#00e5ff]">
                {stats.bestSingleWordWpm || '--'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Racing</div>
              <div className="mt-1 font-mono-telemetry text-xl font-bold text-emerald-400">
                {stats.bestRaceWpm || '--'}
              </div>
            </div>
          </div>

          {recentTrend.length === 0 ? (
            <div className="flex h-20 items-center justify-center rounded-xl border border-dashed border-white/[0.08] text-xs text-zinc-500">
              Your WPM trend chart appears after your first run.
            </div>
          ) : (
            <div className="flex h-20 items-end gap-1.5 rounded-xl border border-white/[0.05] bg-[#0a0d13] p-2.5">
              {recentTrend.map((r) => {
                const pct = Math.max(12, Math.round((r.wpm / maxTrendWpm) * 100));
                return (
                  <div
                    key={r.id}
                    title={`${r.wpm} WPM · ${r.accuracy}% (${r.mode})`}
                    className="flex-1 h-full flex items-end"
                  >
                    <div
                      className={`w-full rounded-t-sm transition-all ${
                        r.textMode === 'single-word'
                          ? 'bg-violet-400/80'
                          : r.mode === 'test'
                          ? 'bg-amber-400/80'
                          : 'bg-[#00e5ff]/80'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="panel rounded-2xl p-5 lg:col-span-7 flex flex-col">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#00e5ff]" />
              Recent Test Results
            </h3>
            <span className="text-[11px] font-mono-telemetry text-zinc-500">
              {history.length} total saved
            </span>
          </div>

          {recentRecords.length === 0 ? (
            <div className="flex flex-1 min-h-[160px] flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] p-6 text-center">
              <Activity className="h-6 w-6 text-zinc-600" />
              <p className="mt-2 text-sm font-medium text-zinc-300">No telemetry logged yet</p>
              <p className="mt-1 text-xs text-zinc-500">
                Try Single Word Typing or Paragraph Racing to populate your dashboard.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    <th className="pb-2.5">Mode</th>
                    <th className="pb-2.5">WPM</th>
                    <th className="pb-2.5">Accuracy</th>
                    <th className="pb-2.5">Words</th>
                    <th className="pb-2.5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {recentRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 font-medium capitalize text-zinc-200">
                        {rec.mode.replace('-', ' ')}
                        {rec.wordLength !== undefined && (
                          <span className="ml-1.5 text-[10px] font-mono-telemetry text-violet-300">
                            {rec.wordLength === 'all' ? 'All' : `${rec.wordLength}L`}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 font-mono-telemetry font-bold text-[#00e5ff]">{rec.wpm}</td>
                      <td className="py-2.5 font-mono-telemetry text-emerald-400">{rec.accuracy}%</td>
                      <td className="py-2.5 font-mono-telemetry text-zinc-300">{rec.wordsTyped}</td>
                      <td className="py-2.5 text-right font-mono-telemetry text-zinc-400">
                        {formatTimeMs(rec.durationSec * 1000)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <PublicModesOverview />
    </div>
  );
};

export const Dashboard = React.memo(DashboardComponent);
