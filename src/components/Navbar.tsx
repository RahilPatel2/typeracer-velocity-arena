import React from 'react';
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
} from 'lucide-react';
import { ProfileDropdown } from './ProfileDropdown';
import type { AuthSessionInfo, AuthUser } from '../utils/authValidation';
import type { PageView, PlayerSettings } from '../types';

interface NavbarProps {
  activeView: PageView;
  onNavigate: (view: PageView) => void;
  settings: PlayerSettings;
  onUpdateSettings: (partial: Partial<PlayerSettings>) => void;
  user: AuthUser;
  session: AuthSessionInfo | null;
  onUpdateName: (fullName: string) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onOpenPrivacy: () => void;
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

const NavbarComponent: React.FC<NavbarProps> = ({
  activeView,
  onNavigate,
  settings,
  onUpdateSettings,
  user,
  session,
  onUpdateName,
  onLogout,
  onDeleteAccount,
  onOpenPrivacy,
}) => {
  return (
    <header className="safe-top sticky top-0 z-40 border-b border-white/[0.06] bg-[#08090c]/95 md:bg-[#08090c]/88 md:backdrop-blur-xl">
      <div className="mx-auto flex h-12 sm:h-16 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="group flex items-center gap-2 text-left shrink-0"
        >
          <div className="relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg sm:rounded-xl bg-gradient-to-br from-[#00e5ff] to-[#0284c7] shadow-[0_0_16px_rgba(0,229,255,0.25)] transition-transform duration-200 group-hover:scale-105">
            <Gauge className="h-4 w-4 sm:h-5 sm:w-5 text-[#08090c]" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-sm sm:text-base font-bold tracking-tight text-white">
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
          <ProfileDropdown
            user={user}
            session={session}
            accentColor={settings.car.bodyColor}
            onUpdateName={onUpdateName}
            onLogout={onLogout}
            onDeleteAccount={onDeleteAccount}
            onOpenPrivacy={onOpenPrivacy}
          />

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
        className="flex xl:hidden flex-nowrap overflow-x-auto gap-1.5 border-t border-white/[0.05] px-3 py-1.5 no-scrollbar"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = isNavItemActive(id, activeView);
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(id)}
              className={`flex shrink-0 items-center gap-1.5 min-h-[36px] rounded-lg px-3 text-[11px] font-medium whitespace-nowrap transition ${
                active ? 'bg-[#00e5ff]/15 text-[#00e5ff] shadow-[inset_0_0_0_1px_rgba(0,229,255,0.3)]' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              {label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};

export const Navbar = React.memo(NavbarComponent);
