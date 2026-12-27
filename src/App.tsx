import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Navbar } from './components/Navbar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Dashboard } from './components/Dashboard';
import { VelocityRaceArena } from './components/VelocityRaceArena';
import { UniversalRacePage } from './components/UniversalRacePage';
import { SpeedTestPage } from './components/SpeedTestPage';
import { SingleWordTestPage } from './components/SingleWordTestPage';
import { LetterReflexPage } from './components/LetterReflexPage';
import { TypingRacePage } from './components/TypingRacePage';
import { SingleWordRacePage } from './components/SingleWordRacePage';
import { PrivateRoomPage } from './components/PrivateRoomPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { GaragePage } from './components/GaragePage';
import {
  clearHistory,
  computeStats,
  loadHistory,
  loadSettings,
  saveGameRecord,
  saveSettings,
} from './utils/storage';
import { soundEngine } from './utils/sound';
import type {
  GameRecord,
  PageView,
  PlayerSettings,
  RoomGameMode,
  UniversalRaceMode,
} from './types';

const VIEW_TITLES: Record<PageView, string> = {
  home: 'Dashboard',
  'race-arena': 'Race Arena',
  'custom-typing': 'Universal Race',
  test: 'Paragraph Speed Test',
  'single-word': 'Single-Word Test',
  'letter-reflex': 'Letter Reflex',
  race: 'Typing Race',
  'single-word-race': 'Single-Word Race',
  bots: 'Race vs Bots',
  private: 'Private Rooms',
  analytics: 'Analytics',
  garage: 'Garage',
};

function readInitialInviteCode(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room');
  return code ? code.trim().toUpperCase() : null;
}

export const App: React.FC = () => {
  const initialInviteCode = useMemo(() => readInitialInviteCode(), []);
  const [activeView, setActiveView] = useState<PageView>(
    initialInviteCode ? 'private' : 'home'
  );
  const [privateRoomTab, setPrivateRoomTab] = useState<'create' | 'join'>(
    initialInviteCode ? 'join' : 'create'
  );
  const [privateRoomMode, setPrivateRoomMode] = useState<RoomGameMode>('paragraph');
  const [universalRaceMode, setUniversalRaceMode] = useState<UniversalRaceMode>('paragraph');
  const [universalViewType, setUniversalViewType] = useState<'practice' | 'race'>('race');
  const [swRaceWithBots, setSwRaceWithBots] = useState(false);

  const [settings, setSettings] = useState<PlayerSettings>(() => loadSettings());
  const [history, setHistory] = useState<GameRecord[]>(() => loadHistory());

  useEffect(() => {
    soundEngine.configure(settings.soundEnabled, settings.typingSoundEnabled);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    const label = VIEW_TITLES[activeView] || 'Velocity Arena';
    document.title = `${label} · TypeRacer`;
  }, [activeView]);

  const handleUpdateSettings = useCallback((partial: Partial<PlayerSettings>) => {
    setSettings((prev) => ({
      ...prev,
      ...partial,
      car: partial.car ? { ...prev.car, ...partial.car } : prev.car,
    }));
  }, []);

  const handleSaveRecord = useCallback((record: GameRecord) => {
    const updated = saveGameRecord(record);
    setHistory(updated);
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory(clearHistory());
  }, []);

  const stats = useMemo(() => computeStats(history), [history]);

  const navigate = useCallback((view: PageView, opts?: { roomTab?: 'create' | 'join' }) => {
    if (opts?.roomTab) {
      setPrivateRoomTab(opts.roomTab);
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const launchUniversalRace = useCallback((mode: UniversalRaceMode, viewType: 'practice' | 'race' = 'race') => {
    setUniversalRaceMode(mode);
    setUniversalViewType(viewType);
    setActiveView('custom-typing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openPrivateRoomWithMode = useCallback((mode: RoomGameMode) => {
    setPrivateRoomMode(mode);
    setPrivateRoomTab('create');
    setActiveView('private');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="carbon-bg min-h-screen flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#00e5ff] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#08090c]"
      >
        Skip to main content
      </a>
      <Navbar
        activeView={activeView}
        onNavigate={(v) => navigate(v)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
      />

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <ErrorBoundary resetKey={activeView} onReturnHome={() => navigate('home')}>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeView === 'home' && (
              <Dashboard
                settings={settings}
                stats={stats}
                history={history}
                onNavigate={navigate}
                onClearHistory={handleClearHistory}
              />
            )}

            {activeView === 'race-arena' && (
              <VelocityRaceArena
                onSelectRaceMode={(mode) => launchUniversalRace(mode, 'race')}
                onSelectPracticeMode={(mode) => {
                  if (mode === 'paragraph') navigate('test');
                  else if (mode === 'single-word') navigate('single-word');
                  else if (mode === 'letter-reflex') navigate('letter-reflex');
                  else launchUniversalRace('custom', 'practice');
                }}
                onOpenPrivateRoom={(mode) => openPrivateRoomWithMode(mode)}
              />
            )}

            {activeView === 'custom-typing' && (
              <UniversalRacePage
                key={`${universalRaceMode}-${universalViewType}`}
                initialMode={universalRaceMode}
                initialViewType={universalViewType}
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
                onSaveRecord={handleSaveRecord}
                onNavigateArena={() => navigate('race-arena')}
                onDashboard={() => navigate('home')}
              />
            )}

            {activeView === 'test' && (
              <SpeedTestPage
                bestWpm={stats.bestParagraphWpm || stats.bestWpm}
                onSaveRecord={handleSaveRecord}
                onDashboard={() => navigate('home')}
                onSwitchToRace={() => launchUniversalRace('paragraph', 'race')}
              />
            )}

            {activeView === 'single-word' && (
              <SingleWordTestPage
                bestSingleWordWpm={stats.bestSingleWordWpm}
                onSaveRecord={handleSaveRecord}
                onDashboard={() => navigate('home')}
                onSwitchToRace={() => launchUniversalRace('single-word', 'race')}
              />
            )}

            {activeView === 'letter-reflex' && (
              <LetterReflexPage
                playerName={settings.playerName}
                onSaveRecord={handleSaveRecord}
                onDashboard={() => navigate('home')}
                onSwitchToRace={() => launchUniversalRace('letter-reflex', 'race')}
              />
            )}

            {activeView === 'race' && (
              <TypingRacePage
                mode="race"
                settings={settings}
                bestRaceWpm={stats.bestRaceWpm}
                onSaveRecord={handleSaveRecord}
                onDashboard={() => navigate('home')}
              />
            )}

            {activeView === 'single-word-race' && (
              <SingleWordRacePage
                key={swRaceWithBots ? 'sw-bots' : 'sw-solo'}
                settings={settings}
                bestSingleWordWpm={stats.bestSingleWordWpm}
                defaultWithBots={swRaceWithBots}
                onSaveRecord={handleSaveRecord}
                onDashboard={() => navigate('home')}
              />
            )}

            {activeView === 'bots' && (
              <TypingRacePage
                mode="bots"
                settings={settings}
                bestRaceWpm={stats.bestRaceWpm}
                onSaveRecord={handleSaveRecord}
                onDashboard={() => navigate('home')}
                onSwitchToSingleWordBots={() => {
                  setSwRaceWithBots(true);
                  navigate('single-word-race');
                }}
              />
            )}

            {activeView === 'private' && (
              <PrivateRoomPage
                settings={settings}
                initialRoomCode={initialInviteCode}
                initialTab={privateRoomTab}
                initialGameMode={privateRoomMode}
                onSaveRecord={handleSaveRecord}
                onDashboard={() => navigate('home')}
              />
            )}

            {activeView === 'analytics' && (
              <AnalyticsPage
                stats={stats}
                history={history}
                onClearHistory={handleClearHistory}
              />
            )}

            {activeView === 'garage' && (
              <GaragePage
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
              />
            )}
          </motion.div>
        </AnimatePresence>
        </ErrorBoundary>
      </main>

      <footer className="mt-12 border-t border-white/[0.05] py-5 text-center text-[11px] font-mono-telemetry text-zinc-600">
        TYPERACER · VELOCITY ARENA · UNIVERSAL RACING SYSTEM · ZERO LOGIN REQUIRED
      </footer>
    </div>
  );
};

export default App;
