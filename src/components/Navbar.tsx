import React, { useState } from 'react';
import {
  Gauge,
  Timer,
  Zap,
  Crosshair,
  Flag,
  Bot,
  Users,
  BarChart3,
  Wrench,
  Volume2,
  VolumeX,
  Check,
  Pencil,
} from 'lucide-react';
import type { PageView, PlayerSettings } from '../types';

interface NavbarProps {
  activeView: PageView;
  onNavigate: (view: PageView) => void;
  settings: PlayerSettings;
  onUpdateSettings: (partial: Partial<PlayerSettings>) => void;
}

const NAV_ITEMS: Array<{ id: PageView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Dashboard', icon: Gauge },
  { id: 'race-arena', label: 'Race Arena', icon: Flag },
  { id: 'test', label: 'Paragraph', icon: Timer },
  { id: 'single-word', label: 'Words', icon: Zap },
  { id: 'letter-reflex', label: 'Reflex', icon: Crosshair },
  { id: 'bots', label: 'Vs Bots', icon: Bot },
  { id: 'private', label: 'Rooms', icon: Users },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'garage', label: 'Garage', icon: Wrench },
];

const isNavItemActive = (itemId: PageView, activeView: PageView): boolean => {
  if (activeView === itemId) return true;
  if (
    itemId === 'race-arena' &&
    (activeView === 'race' || activeView === 'single-word-race' || activeView === 'custom-typing')
  ) {
    return true;
  }
  return false;
};

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onNavigate,
  settings,
  onUpdateSettings,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(settings.playerName);

  const commitName = () => {
    const cleaned = draftName.trim().slice(0, 18) || settings.playerName;
    onUpdateSettings({ playerName: cleaned });
    setDraftName(cleaned);
    setEditingName(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#08090c]/88 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <button
          onClick={() => onNavigate('home')}
          className="group flex items-center gap-2.5 text-left shrink-0"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#00e5ff] to-[#0284c7] shadow-[0_0_20px_rgba(0,229,255,0.28)] transition-transform duration-200 group-hover:scale-105">
            <Gauge className="h-5 w-5 text-[#08090c]" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-base font-bold tracking-tight text-white">
              TYPE<span className="text-[#00e5ff]">RACER</span>
            </div>
            <div className="hidden sm:block text-[9px] font-mono-telemetry uppercase tracking-[0.22em] text-zinc-500">
              Velocity Arena
            </div>
          </div>
        </button>

        {/* Center Nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden xl:flex items-center gap-0.5 rounded-xl border border-white/[0.06] bg-[#0f1218]/90 p-1"
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = isNavItemActive(id, activeView);
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(id)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150 ${
                  active
                    ? 'bg-[#00e5ff]/15 text-[#00e5ff] shadow-[inset_0_0_0_1px_rgba(0,229,255,0.3)]'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {editingName ? (
            <div className="flex items-center gap-1 rounded-lg border border-[#00e5ff]/40 bg-[#10141d] px-2 py-1">
              <input
                type="text"
                value={draftName}
                maxLength={18}
                autoFocus
                aria-label="Driver name"
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitName();
                  if (e.key === 'Escape') {
                    setDraftName(settings.playerName);
                    setEditingName(false);
                  }
                }}
                className="w-28 bg-transparent text-xs font-medium text-white outline-none"
              />
              <button
                onClick={commitName}
                className="rounded p-0.5 text-[#00e5ff] hover:bg-white/10"
                aria-label="Save driver name"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setDraftName(settings.playerName);
                setEditingName(true);
              }}
              className="group flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs transition hover:border-white/20"
              title="Click to rename driver (stored locally)"
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: settings.car.bodyColor }}
              />
              <span className="max-w-[96px] truncate font-medium text-zinc-200 sm:max-w-[130px]">
                {settings.playerName}
              </span>
              <Pencil className="h-3 w-3 text-zinc-500 transition group-hover:text-zinc-300" />
            </button>
          )}

          <button
            onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              settings.soundEnabled
                ? 'border-white/[0.08] bg-white/[0.03] text-zinc-200 hover:border-[#00e5ff]/40 hover:text-[#00e5ff]'
                : 'border-white/[0.06] bg-white/[0.02] text-zinc-600 hover:text-zinc-400'
            }`}
            title={settings.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            aria-label="Toggle sound"
          >
            {settings.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Scrollable tablet/mobile nav */}
      <nav
        aria-label="Mobile navigation"
        className="flex xl:hidden overflow-x-auto gap-1 border-t border-white/[0.05] px-3 py-1.5 no-scrollbar"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = isNavItemActive(id, activeView);
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                active ? 'bg-[#00e5ff]/15 text-[#00e5ff]' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3 w-3" />
              {label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
