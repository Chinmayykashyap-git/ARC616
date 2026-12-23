import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Cloud,
  CloudOff,
  Home,
  Loader2,
  Menu,
  Orbit,
  Plus,
  Dumbbell,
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

  const unsyncedCount = syncQueue.length + syncConflicts.length;

  const syncPillConfig = (() => {
    switch (syncStatus) {
      case 'SYNCING':
        return {
          icon: <Loader2 className="w-3.5 h-3.5 animate-spin text-mint-glow" />,
          border: 'border-mint-glow/40 bg-doom-emerald/70 text-mint-glow',
          label: 'SYNCING',
        };
      case 'SYNCED':
        return {
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-arc-cyan" />,
          border: 'border-arc-cyan/35 bg-doom-emerald/55 text-mint-glow',
          label: 'SYNCED',
        };
      case 'SYNC ERROR':
        return {
          icon: <AlertTriangle className="w-3.5 h-3.5 text-stark-crimson" />,
          border: 'border-stark-crimson/60 bg-stark-crimson/15 text-rose-200',
          label: 'SYNC ERROR',
        };
      case 'ONLINE':
        return {
          icon: <Cloud className="w-3.5 h-3.5 text-mint-glow" />,
          border: 'border-mint-glow/20 bg-doom-emerald/50 text-mint-glow',
          label: 'ONLINE',
        };
      default:
        return {
          icon: <CloudOff className="w-3.5 h-3.5 text-asgard-gold" />,
          border: 'border-asgard-gold/35 bg-asgard-gold/10 text-asgard-gold',
          label: 'LOCAL',
        };
    }
  })();

  const isNavActive = (id: 'home' | 'analytics' | 'train' | 'arc616' | 'more') =>
    !secondaryView && activeTab === id;

  return (
    <div className="min-h-screen w-full arc-grid-bg text-titanium-bright flex flex-col">
      {/* Minimal Frosted Top Header (Hidden in Gym Flow Focus Mode) */}
      {!hideChrome && (
        <header className="sticky top-0 z-30 bg-obsidian/80 backdrop-blur-xl border-b border-mint-glow/10 pt-safe">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {secondaryView ? (
              <button
                onClick={() => setSecondaryView(null)}
                className="w-10 h-10 -ml-1 rounded-full bg-doom-emerald/60 border border-mint-glow/15 flex items-center justify-center text-mint-glow active:scale-95 transition"
                aria-label="Back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-mint-glow to-mint-deep text-ink-dark font-display font-bold text-xs flex items-center justify-center shadow-mint-glow shrink-0">
                616
              </div>
            )}
            <div className="min-w-0">
              <div className="font-display font-semibold text-lg text-white leading-tight truncate flex items-center gap-1.5">
                {secondaryView ? SECONDARY_TITLES[secondaryView] : 'ARC 616'}
              </div>
            </div>
          </div>

          {/* Persistent Compact Mobile Sync Pill */}
          <button
            onClick={() => setSyncDrawerOpen(true)}
            data-testid="sync-pill"
            className={`min-h-[36px] px-3 py-1 rounded-full border text-[11px] font-mono font-medium flex items-center gap-1.5 shrink-0 active:scale-95 transition ${syncPillConfig.border}`}
          >
            {syncPillConfig.icon}
            <span className="max-w-[92px] truncate">{syncPillConfig.label}</span>
            {unsyncedCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-asgard-gold text-ink-dark text-[10px] font-bold leading-none">
                {unsyncedCount}
              </span>
            )}
          </button>
        </div>
      </header>
      )}

      {/* Main Content Container */}
      <main
        key={`${activeTab}-${secondaryView || 'main'}`}
        className={`flex-1 w-full max-w-3xl mx-auto px-4 ${hideChrome ? 'pt-safe pb-24' : 'pt-3.5 pb-nav-safe'} overflow-x-hidden view-transition`}
      >
        {children}
      </main>

      {/* Sticky Rest Timer Pill */}
      <StickyRestTimer />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-24 z-50 px-4 py-2.5 rounded-full bg-obsidian-elevated/95 backdrop-blur-md border border-mint-glow/35 text-mint-glow text-xs font-medium shadow-arc-glow max-w-[90vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* Sleek Frosted Bottom Bar (Hidden in Gym Flow Focus Mode) */}
      {!hideChrome && (
        <nav
          aria-label="Primary Navigation"
          className="fixed bottom-0 inset-x-0 z-40 bg-obsidian/88 backdrop-blur-2xl border-t border-mint-glow/12 pb-safe"
        >
        <div className="max-w-3xl mx-auto grid grid-cols-5 items-center h-[68px] px-2">
          {/* Home */}
          <button
            onClick={() => setActiveTab('home')}
            data-testid="nav-home"
            className={`flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-2xl transition active:scale-95 ${
              isNavActive('home') ? 'text-mint-glow' : 'text-titanium hover:text-white'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px] font-medium leading-none">Home</span>
          </button>

          {/* Analytics */}
          <button
            onClick={() => setActiveTab('analytics')}
            data-testid="nav-analytics"
            className={`flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-2xl transition active:scale-95 ${
              isNavActive('analytics') ? 'text-mint-glow' : 'text-titanium hover:text-white'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[10px] font-medium leading-none">Analytics</span>
          </button>

          {/* Elevated Floating Center [+] Train Button */}
          <div className="flex flex-col items-center justify-center -mt-6">
            <button
              onClick={() => setActiveTab('train')}
              data-testid="nav-train"
              aria-label={activeWorkout ? 'Resume Active Workout' : 'Quick Start Train'}
              className={`relative w-14 h-14 rounded-full flex items-center justify-center transition active:scale-95 border-4 border-obsidian ${
                isNavActive('train') || activeWorkout
                  ? 'bg-gradient-to-br from-mint-glow to-mint-deep text-ink-dark shadow-mint-glow'
                  : 'bg-gradient-to-br from-mint-glow/95 to-arc-cyan text-ink-dark shadow-arc-glow'
              }`}
            >
              {activeWorkout ? <Dumbbell className="w-6 h-6" /> : <Plus className="w-6 h-6 stroke-[2.5]" />}
              {activeWorkout && (
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-asgard-gold border-2 border-obsidian animate-pulse" />
              )}
            </button>
            <span
              className={`text-[10px] font-medium mt-0.5 leading-none ${
                isNavActive('train') ? 'text-mint-glow' : 'text-titanium'
              }`}
            >
              Train
            </span>
          </div>

          {/* ARC 616 */}
          <button
            onClick={() => setActiveTab('arc616')}
            data-testid="nav-arc616"
            className={`flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-2xl transition active:scale-95 ${
              isNavActive('arc616') ? 'text-mint-glow' : 'text-titanium hover:text-white'
            }`}
          >
            <Orbit className="w-5 h-5" />
            <span className="text-[10px] font-medium leading-none">ARC 616</span>
          </button>

          {/* More */}
          <button
            onClick={() => setActiveTab('more')}
            data-testid="nav-more"
            className="flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-2xl text-titanium hover:text-white transition active:scale-95"
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-medium leading-none">More</span>
          </button>
        </div>
      </nav>
      )}

      {/* Bottom Sheet Drawers */}
      <SyncDrawer />
      <MoreDrawer />
    </div>
  );
};
