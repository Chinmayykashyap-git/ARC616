import React, { useEffect } from 'react';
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
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ArcLogo } from '../common/ArcLogo';
import { MoreDrawer } from './MoreDrawer';
import { StickyRestTimer } from './StickyRestTimer';

const SECONDARY_TITLES: Record<string, string> = {
  meals: 'Meals',
  vitals: 'Vitals',
  photos: 'Photos',
  measurements: 'Measurements',
  anatomy: 'Anatomy Map',
  armoury: 'Exercise Armoury',
  recovery: 'Recovery & Readiness',
  profile: 'Profile',
  plates: 'Plate Calculator',
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeTab,
    setActiveTab,
    secondaryView,
    setSecondaryView,
    authUser,
    syncStatus,
    syncQueue,
    triggerSync,
    activeWorkout,
    focusMode,
    toast,
  } = useApp();

  const hideChrome = focusMode && Boolean(activeWorkout) && activeTab === 'train' && !secondaryView;
  const isHomeRoot = activeTab === 'home' && !secondaryView;
  const unsyncedCount = authUser ? syncQueue.length : 0;

  const syncPillConfig = (() => {
    if (!authUser) {
      return { icon: <CloudOff className="w-3.5 h-3.5 text-[#838D96]" />, label: 'Local' };
    }
    switch (syncStatus) {
      case 'SYNCING':
        return { icon: <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9CC8BA]" />, label: 'Syncing' };
      case 'SYNCED':
        return { icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#9CC8BA]" />, label: 'Synced' };
      case 'SYNC ERROR':
        return { icon: <AlertTriangle className="w-3.5 h-3.5 text-[#D95F5F]" />, label: 'Retry' };
      case 'ONLINE':
        return { icon: <Cloud className="w-3.5 h-3.5 text-[#9CC8BA]" />, label: 'Online' };
      default:
        return { icon: <CloudOff className="w-3.5 h-3.5 text-[#838D96]" />, label: 'Offline' };
    }
  })();

  const isNavActive = (id: 'home' | 'analytics' | 'train' | 'arc616' | 'more') =>
    !secondaryView && activeTab === id;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, secondaryView]);

  return (
    <div className="min-h-[100dvh] w-full bg-[#0B0D0F] text-white">
      {!hideChrome && !isHomeRoot && (
        <header className="sticky top-0 z-30 bg-[#0B0D0F] border-b border-[#1E2328] pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-2.5">
          <div className="max-w-3xl mx-auto px-4 min-h-[42px] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {secondaryView ? (
                <>
                  <button
                    onClick={() => setSecondaryView(null)}
                    className="w-9 h-9 -ml-1 rounded-full bg-[#1E2328] flex items-center justify-center text-white active:scale-95 transition-transform"
                    aria-label="Back"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                  <div className="text-sm font-semibold text-white truncate">
                    {SECONDARY_TITLES[secondaryView]}
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('home');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-label="ARC 616 Home"
                  className="flex items-center py-1 active:scale-95 transition-transform"
                >
                  <ArcLogo height={18} />
                </button>
              )}
            </div>

            <button
              onClick={() => (authUser ? triggerSync() : setSecondaryView('profile'))}
              data-testid="sync-pill"
              className="min-h-[34px] px-3 py-1 rounded-full bg-[#14181B] border border-[#1E2328] text-xs font-medium text-[#838D96] flex items-center gap-1.5 shrink-0 active:scale-[0.98] transition-transform duration-100 ease-out"
            >
              {syncPillConfig.icon}
              <span>{syncPillConfig.label}</span>
              {unsyncedCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#9CC8BA] text-[#0B0D0F] text-[10px] font-bold leading-none tabular-nums">
                  {unsyncedCount}
                </span>
              )}
            </button>
          </div>
        </header>
      )}

      {/* Natural Document Scrolling Main */}
      <main
        key={`${activeTab}-${secondaryView || 'main'}`}
        className={`w-full max-w-3xl mx-auto px-4 ${
          hideChrome
            ? 'pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(88px+env(safe-area-inset-bottom,0px))]'
            : isHomeRoot
            ? 'pb-[calc(88px+env(safe-area-inset-bottom,0px))]'
            : 'pt-3.5 pb-[calc(88px+env(safe-area-inset-bottom,0px))]'
        } view-transition`}
      >
        {children}
      </main>

      <StickyRestTimer />

      {toast && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-24 z-50 px-4 py-2.5 rounded-full bg-[#1E2328] border border-white/10 text-white text-xs font-medium max-w-[90vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* Quiet Obsidian Bottom Navigation Bar */}
      {!hideChrome && (
        <nav
          aria-label="Primary Navigation"
          className="fixed bottom-0 inset-x-0 z-40 bg-[#0B0D0F]/95 backdrop-blur-md border-t border-[#1E2328] pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+8px)]"
        >
          <div className="max-w-3xl mx-auto grid grid-cols-5 items-center h-[56px] px-2">
            <button
              onClick={() => setActiveTab('home')}
              data-testid="nav-home"
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] active:scale-[0.98] transition-transform duration-100 ease-out ${
                isNavActive('home') ? 'text-[#9CC8BA]' : 'text-[#838D96] hover:text-white'
              }`}
            >
              <Home className="w-5 h-5" strokeWidth={1.75} />
              <span className="text-[10px] font-medium leading-none">Home</span>
            </button>

            <button
              onClick={() => setActiveTab('analytics')}
              data-testid="nav-analytics"
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] active:scale-[0.98] transition-transform duration-100 ease-out ${
                isNavActive('analytics') ? 'text-[#9CC8BA]' : 'text-[#838D96] hover:text-white'
              }`}
            >
              <BarChart3 className="w-5 h-5" strokeWidth={1.75} />
              <span className="text-[10px] font-medium leading-none">Analytics</span>
            </button>

            <div className="flex flex-col items-center justify-center -mt-5">
              <button
                onClick={() => setActiveTab('train')}
                data-testid="nav-train"
                aria-label={activeWorkout ? 'Resume Active Workout' : 'Train'}
                className="relative w-14 h-14 rounded-full bg-[#9CC8BA] border-4 border-[#0B0D0F] flex items-center justify-center active:scale-95 transition-transform duration-150"
              >
                <Zap className="w-6 h-6 text-[#0B0D0F] stroke-[2] fill-none" />
              </button>
              <span
                className={`text-[10px] font-medium mt-0.5 leading-none ${
                  isNavActive('train') ? 'text-[#9CC8BA]' : 'text-[#838D96]'
                }`}
              >
                Train
              </span>
            </div>

            <button
              onClick={() => setActiveTab('arc616')}
              data-testid="nav-arc616"
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] active:scale-[0.98] transition-transform duration-100 ease-out ${
                isNavActive('arc616') ? 'text-[#9CC8BA]' : 'text-[#838D96] hover:text-white'
              }`}
            >
              <Orbit className="w-5 h-5" strokeWidth={1.75} />
              <span className="text-[10px] font-medium leading-none">ARC 616</span>
            </button>

            <button
              onClick={() => setActiveTab('more')}
              data-testid="nav-more"
              className="flex flex-col items-center justify-center gap-1 min-h-[48px] text-[#838D96] hover:text-white active:scale-[0.98] transition-transform duration-100 ease-out"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
              <span className="text-[10px] font-medium leading-none">More</span>
            </button>
          </div>
        </nav>
      )}

      <MoreDrawer />
    </div>
  );
};
