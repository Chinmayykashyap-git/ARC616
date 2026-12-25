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
import { HolidaySnow } from '../festival/HolidaySnow';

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
      return { icon: <CloudOff className="w-3.5 h-3.5 text-[#838D96]" strokeWidth={1.5} />, label: 'Local' };
    }
    switch (syncStatus) {
      case 'SYNCING':
        return { icon: <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9CC8BA]" strokeWidth={1.5} />, label: 'Syncing' };
      case 'SYNCED':
        return { icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.5} />, label: 'Synced' };
      case 'SYNC ERROR':
        return { icon: <AlertTriangle className="w-3.5 h-3.5 text-[#D95F5F]" strokeWidth={1.5} />, label: 'Retry' };
      case 'ONLINE':
        return { icon: <Cloud className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.5} />, label: 'Online' };
      default:
        return { icon: <CloudOff className="w-3.5 h-3.5 text-[#838D96]" strokeWidth={1.5} />, label: 'Offline' };
    }
  })();

  const isNavActive = (id: 'home' | 'analytics' | 'train' | 'arc616' | 'more') =>
    !secondaryView && activeTab === id;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, secondaryView]);

  return (
    <div className="min-h-[100dvh] w-full arc-grid-bg text-[#F2F4F5] relative">
      {/* Ultra-faint anodized aluminum micro-grain */}
      <div className="arc-micro-grain" aria-hidden="true" />
      {/* Interactive Holiday Snow & Sparkle Canvas (active Dec 25 - Jan 2) */}
      <HolidaySnow />

      {!hideChrome && !isHomeRoot && (
        <header className="sticky top-0 z-30 bg-[#0B0D0F]/82 backdrop-blur-xl border-b border-white/[0.06] pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-2.5">
          <div className="max-w-3xl mx-auto px-4 min-h-[42px] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {secondaryView ? (
                <>
                  <button
                    onClick={() => setSecondaryView(null)}
                    className="w-9 h-9 -ml-1 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center text-[#F2F4F5] arc-press"
                    aria-label="Back"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                  <div className="text-sm font-semibold text-[#F2F4F5] truncate">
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
                  className="flex items-center py-1 arc-press"
                >
                  <ArcLogo height={18} />
                </button>
              )}
            </div>

            <button
              onClick={() => (authUser ? triggerSync() : setSecondaryView('profile'))}
              data-testid="sync-pill"
              className="min-h-[34px] px-3 py-1 rounded-full bg-[#14181B] border border-white/[0.06] text-xs font-medium text-[#838D96] flex items-center gap-1.5 shrink-0 arc-press"
            >
              {syncPillConfig.icon}
              <span>{syncPillConfig.label}</span>
              {unsyncedCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#9CC8BA]/15 text-[#9CC8BA] border border-[#9CC8BA]/25 text-[10px] font-semibold leading-none tabular-nums">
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
        className={`relative z-10 w-full max-w-3xl mx-auto px-4 ${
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
          className="fixed left-1/2 -translate-x-1/2 bottom-24 z-50 px-4 py-2.5 rounded-full bg-[#14181B]/95 backdrop-blur-xl border border-white/[0.08] shadow-[0_8px_28px_-8px_rgba(0,0,0,0.75)] text-[#F2F4F5] text-xs font-medium max-w-[90vw] text-center view-transition"
        >
          {toast}
        </div>
      )}

      {/* Studio Glass Bottom Navigation Bar */}
      {!hideChrome && (
        <nav
          aria-label="Primary Navigation"
          className="fixed bottom-0 inset-x-0 z-40 arc-glass-nav pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+8px)]"
        >
          <div className="max-w-3xl mx-auto grid grid-cols-5 items-center h-[58px] px-2">
            <button
              onClick={() => setActiveTab('home')}
              data-testid="nav-home"
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] arc-press ${
                isNavActive('home') ? 'text-[#F2F4F5]' : 'text-[#68717A] hover:text-[#F2F4F5]'
              }`}
            >
              <Home className="w-5 h-5" strokeWidth={isNavActive('home') ? 2 : 1.5} />
              <span className="text-[10px] font-medium leading-none">Home</span>
              <span
                className={`w-[3px] h-[3px] rounded-full transition-opacity duration-200 ${
                  isNavActive('home') ? 'bg-[#9CC8BA] opacity-100' : 'opacity-0'
                }`}
              />
            </button>

            <button
              onClick={() => setActiveTab('analytics')}
              data-testid="nav-analytics"
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] arc-press ${
                isNavActive('analytics') ? 'text-[#F2F4F5]' : 'text-[#68717A] hover:text-[#F2F4F5]'
              }`}
            >
              <BarChart3 className="w-5 h-5" strokeWidth={isNavActive('analytics') ? 2 : 1.5} />
              <span className="text-[10px] font-medium leading-none">Analytics</span>
              <span
                className={`w-[3px] h-[3px] rounded-full transition-opacity duration-200 ${
                  isNavActive('analytics') ? 'bg-[#9CC8BA] opacity-100' : 'opacity-0'
                }`}
              />
            </button>

            <div className="flex flex-col items-center justify-center -mt-5">
              <button
                onClick={() => setActiveTab('train')}
                data-testid="nav-train"
                aria-label={activeWorkout ? 'Resume Active Workout' : 'Train'}
                className="relative w-14 h-14 rounded-full bg-[#9CC8BA] ring-4 ring-[#0B0D0F] shadow-[0_0_24px_-4px_rgba(156,200,186,0.35)] flex items-center justify-center active:scale-95 transition-transform duration-150"
              >
                <Zap className="w-6 h-6 text-[#0B0D0F] fill-none" strokeWidth={2} />
              </button>
              <span
                className={`text-[10px] font-medium mt-1 leading-none ${
                  isNavActive('train') ? 'text-[#F2F4F5]' : 'text-[#68717A]'
                }`}
              >
                Train
              </span>
            </div>

            <button
              onClick={() => setActiveTab('arc616')}
              data-testid="nav-arc616"
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] arc-press ${
                isNavActive('arc616') ? 'text-[#F2F4F5]' : 'text-[#68717A] hover:text-[#F2F4F5]'
              }`}
            >
              <Orbit className="w-5 h-5" strokeWidth={isNavActive('arc616') ? 2 : 1.5} />
              <span className="text-[10px] font-medium leading-none">ARC 616</span>
              <span
                className={`w-[3px] h-[3px] rounded-full transition-opacity duration-200 ${
                  isNavActive('arc616') ? 'bg-[#9CC8BA] opacity-100' : 'opacity-0'
                }`}
              />
            </button>

            <button
              onClick={() => setActiveTab('more')}
              data-testid="nav-more"
              className="flex flex-col items-center justify-center gap-1 min-h-[48px] text-[#68717A] hover:text-[#F2F4F5] arc-press"
            >
              <Menu className="w-5 h-5" strokeWidth={1.5} />
              <span className="text-[10px] font-medium leading-none">More</span>
              <span className="w-[3px] h-[3px] rounded-full opacity-0" />
            </button>
          </div>
        </nav>
      )}

      <MoreDrawer />
    </div>
  );
};
