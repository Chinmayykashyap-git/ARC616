import React, { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Cloud,
  CloudOff,
  Dumbbell,
  Home,
  Loader2,
  Menu,
  Orbit,
  Plus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SyncDrawer } from './SyncDrawer';
import { MoreDrawer } from './MoreDrawer';
import { StickyRestTimer } from './StickyRestTimer';

const SECONDARY_TITLES: Record<string, string> = {
  anatomy: 'Anatomy Map',
  armoury: 'Exercise Armoury',
  recovery: 'Recovery & Readiness',
  profile: 'Profile & Settings',
  plates: 'Plate Calculator',
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeTab,
    setActiveTab,
    secondaryView,
    setSecondaryView,
    syncStatus,
    syncQueue,
    syncConflicts,
    setSyncDrawerOpen,
    activeWorkout,
    focusMode,
    toast,
  } = useApp();

  const hideChrome = focusMode && Boolean(activeWorkout) && activeTab === 'train' && !secondaryView;
  const isHomeRoot = activeTab === 'home' && !secondaryView;
  const unsyncedCount = syncQueue.length + syncConflicts.length;

  const syncPillConfig = (() => {
    switch (syncStatus) {
      case 'SYNCING':
        return {
          icon: <Loader2 className="w-3.5 h-3.5 animate-spin text-arc-cyan" />,
          label: 'Syncing',
        };
      case 'SYNCED':
        return {
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-arc-cyan" />,
          label: 'Synced',
        };
      case 'SYNC ERROR':
        return {
          icon: <AlertTriangle className="w-3.5 h-3.5 text-stark-crimson" />,
          label: 'Sync Error',
        };
      case 'ONLINE':
        return {
          icon: <Cloud className="w-3.5 h-3.5 text-arc-cyan" />,
          label: 'Online',
        };
      default:
        return {
          icon: <CloudOff className="w-3.5 h-3.5 text-titanium" />,
          label: 'Local',
        };
    }
  })();

  const isNavActive = (id: 'home' | 'analytics' | 'train' | 'arc616' | 'more') =>
    !secondaryView && activeTab === id;

  // Scroll to top cleanly when switching pages/modules
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, secondaryView]);

  return (
    <div className="min-h-dvh w-full bg-obsidian text-titanium-bright">
      {/* Clean Matte Top Header (Home uses its own fintech avatar/greeting row; subpages use this bar) */}
      {!hideChrome && !isHomeRoot && (
        <header className="sticky top-0 z-30 bg-obsidian border-b border-white/[0.06] pt-safe">
          <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {secondaryView && (
                <button
                  onClick={() => setSecondaryView(null)}
                  className="w-9 h-9 -ml-1 rounded-full bg-obsidian-elevated flex items-center justify-center text-white active:scale-95 transition"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="text-base font-semibold text-white truncate">
                {secondaryView ? SECONDARY_TITLES[secondaryView] : 'ARC 616'}
              </div>
            </div>

            <button
              onClick={() => setSyncDrawerOpen(true)}
              data-testid="sync-pill"
              className="min-h-[34px] px-3 py-1 rounded-full bg-obsidian-light border border-white/[0.06] text-xs font-medium text-titanium-bright flex items-center gap-1.5 shrink-0 active:scale-95 transition"
            >
              {syncPillConfig.icon}
              <span>{syncPillConfig.label}</span>
              {unsyncedCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-arc-cyan text-ink-dark text-[10px] font-bold leading-none tabular-nums">
                  {unsyncedCount}
                </span>
              )}
            </button>
          </div>
        </header>
      )}

      {/* Main Content Container — scrolls naturally via document body */}
      <main
        key={`${activeTab}-${secondaryView || 'main'}`}
        className={`w-full max-w-3xl mx-auto px-4 ${
          hideChrome ? 'pt-safe pb-24' : isHomeRoot ? 'pt-safe pb-28' : 'pt-3.5 pb-28'
        } view-transition`}
      >
        {children}
      </main>

      {/* Sticky Rest Timer Pill */}
      <StickyRestTimer />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-24 z-50 px-4 py-2.5 rounded-full bg-obsidian-elevated border border-white/10 text-white text-xs font-medium shadow-emerald-glow max-w-[90vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* Clean Solid Matte Bottom Navigation Bar (#142021) */}
      {!hideChrome && (
        <nav
          aria-label="Primary Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 bg-doom-deep border-t border-white/[0.06] pb-safe"
        >
          <div className="max-w-3xl mx-auto grid grid-cols-5 items-center h-[64px] px-2">
            <button
              onClick={() => setActiveTab('home')}
              data-testid="nav-home"
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition active:scale-95 ${
                isNavActive('home') ? 'text-arc-cyan' : 'text-[#6B7D7C] hover:text-white'
              }`}
            >
              <Home className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">Home</span>
            </button>

            <button
              onClick={() => setActiveTab('analytics')}
              data-testid="nav-analytics"
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition active:scale-95 ${
                isNavActive('analytics') ? 'text-arc-cyan' : 'text-[#6B7D7C] hover:text-white'
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">Analytics</span>
            </button>

            {/* Subtle Elevated Center Train Button */}
            <div className="flex flex-col items-center justify-center -mt-4">
              <button
                onClick={() => setActiveTab('train')}
                data-testid="nav-train"
                aria-label={activeWorkout ? 'Resume Active Workout' : 'Quick Start Train'}
                className="relative w-12 h-12 rounded-full bg-arc-cyan text-ink-dark flex items-center justify-center transition active:scale-95 border-4 border-doom-deep"
              >
                {activeWorkout ? <Dumbbell className="w-5 h-5" /> : <Plus className="w-5 h-5 stroke-[2.5]" />}
                {activeWorkout && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-white border border-doom-deep" />
                )}
              </button>
              <span
                className={`text-[10px] font-medium mt-0.5 leading-none ${
                  isNavActive('train') ? 'text-arc-cyan' : 'text-[#6B7D7C]'
                }`}
              >
                Train
              </span>
            </div>

            <button
              onClick={() => setActiveTab('arc616')}
              data-testid="nav-arc616"
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition active:scale-95 ${
                isNavActive('arc616') ? 'text-arc-cyan' : 'text-[#6B7D7C] hover:text-white'
              }`}
            >
              <Orbit className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">ARC 616</span>
            </button>

            <button
              onClick={() => setActiveTab('more')}
              data-testid="nav-more"
              className="flex flex-col items-center justify-center gap-1 min-h-[48px] text-[#6B7D7C] hover:text-white transition active:scale-95"
            >
              <Menu className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">More</span>
            </button>
          </div>
        </nav>
      )}

      <SyncDrawer />
      <MoreDrawer />
    </div>
  );
};
