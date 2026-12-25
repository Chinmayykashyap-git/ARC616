import React, { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { OnboardingGate } from './components/onboarding/OnboardingGate';
import { SessionCompleteOverlay } from './components/train/SessionCompleteOverlay';
import { InstallAppPrompt } from './components/pwa/InstallAppPrompt';
import { HomePage } from './pages/HomePage';
import { TrainPage } from './pages/TrainPage';
import { Arc616Page } from './pages/Arc616Page';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AnatomyPage } from './pages/AnatomyPage';
import { ArmouryPage } from './pages/ArmouryPage';
import { RecoveryPage } from './pages/RecoveryPage';
import { ProfilePage } from './pages/ProfilePage';
import { PlatesPage } from './pages/PlatesPage';
import { MealsView } from './components/nutrition/MealsView';
import { VitalsPage } from './components/vitals/VitalsPage';
import { PhotoVaultPage } from './components/photos/PhotoVaultPage';
import { MeasurementsSheet } from './components/measurements/MeasurementsSheet';
import { ArcLogo } from './components/common/ArcLogo';
import { supabase } from './services/supabaseClient';
import { restoreAllFromCloud } from './services/syncEngine';
import { syncTodayStepsFromHealthConnect } from './utils/healthSteps';

function getTodayLocalIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

const ViewRouter: React.FC = () => {
  const {
    ready,
    needsOnboarding,
    completeOnboarding,
    handleImportJSON,
    authUser,
    authLoading,
    authBusy,
    guestMode,
    setGuestMode,
    handleSignInWithGoogle,
    handleSignOut,
    activeTab,
    secondaryView,
    profile,
    latestWeightKg,
    upsertDailyCheckIn,
    reloadAll,
    triggerSync,
    showToast,
  } = useApp();

  // Native Android Deep-Link Handler (arc616://login-callback) for Google OAuth return
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let removed = false;
    const listenerPromise = CapApp.addListener('appUrlOpen', async ({ url }) => {
      if (removed || !url || !url.startsWith('arc616://login-callback')) return;

      try {
        await Browser.close();
      } catch {
        // Browser tab may already be closed
      }

      try {
        const parsed = new URL(url);
        const code = parsed.searchParams.get('code');

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            showToast(error.message || 'Sign-in could not be completed');
            return;
          }
        } else {
          const hashStr = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
          const hashParams = new URLSearchParams(hashStr);
          const access_token = hashParams.get('access_token');
          const refresh_token = hashParams.get('refresh_token');
          if (access_token && refresh_token) {
            const { error } = await supabase.auth.setSession({ access_token, refresh_token });
            if (error) {
              showToast(error.message || 'Sign-in could not be completed');
              return;
            }
          }
        }

        await restoreAllFromCloud();
        await reloadAll();
        await triggerSync();
      } catch {
        showToast('Could not complete Google sign-in');
      }
    });

    return () => {
      removed = true;
      listenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [reloadAll, showToast, triggerSync]);

  // Silent Health Connect Step Auto-Sync on Android app launch / resume (ONLY if permission already granted)
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !ready || needsOnboarding) return;

    let removed = false;
    const activeWeight = latestWeightKg > 0 ? latestWeightKg : profile.startingWeightKg;

    const runSilentSync = async () => {
      const res = await syncTodayStepsFromHealthConnect({
        heightCm: profile.heightCm,
        weightKg: activeWeight,
        silentOnly: true,
      });
      if (!removed && res.available && res.granted && res.steps !== null) {
        await upsertDailyCheckIn(getTodayLocalIso(), {
          steps: res.steps,
          stepsSource: 'health_connect',
          stepsUpdatedAt: res.syncedAt || new Date().toISOString(),
        });
      }
    };

    runSilentSync();

    const stateListenerPromise = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive && !removed) {
        runSilentSync();
      }
    });

    return () => {
      removed = true;
      stateListenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [latestWeightKg, needsOnboarding, profile.heightCm, profile.startingWeightKg, ready, upsertDailyCheckIn]);

  // State 1: Local DB or Supabase OAuth resolution splash (dark obsidian shimmer, zero login flash)
  if (!ready || authLoading) {
    return (
      <div className="min-h-[100dvh] w-full arc-grid-bg flex flex-col items-center justify-center p-6 text-center space-y-5 relative">
        <div className="arc-micro-grain" aria-hidden="true" />
        <ArcLogo height={26} />
        <div className="w-44 space-y-2">
          <div className="h-1.5 w-full rounded-full arc-shimmer" />
          <div className="text-[11px] font-medium tracking-wide text-[#838D96]">
            {authLoading ? 'Signing you in…' : 'Preparing vault…'}
          </div>
        </div>
      </div>
    );
  }

  // State 2 & 3: Strict 2-step onboarding gate (Step 1: Sign-In -> Step 2: Profile Tile)
  // Returning users whose profile is restored from Supabase or IndexedDB skip straight to Home.
  if (needsOnboarding) {
    return (
      <OnboardingGate
        authUser={authUser}
        authLoading={authLoading}
        authBusy={authBusy}
        guestMode={guestMode}
        onContinueOffline={() => setGuestMode(true)}
        onGoogleSignIn={handleSignInWithGoogle}
        onSignOut={handleSignOut}
        onCompleteProfile={completeOnboarding}
        onImportBackup={handleImportJSON}
      />
    );
  }

  const renderContent = () => {
    if (secondaryView === 'meals') return <MealsView />;
    if (secondaryView === 'vitals') return <VitalsPage />;
    if (secondaryView === 'photos') return <PhotoVaultPage />;
    if (secondaryView === 'measurements') return <MeasurementsSheet />;
    if (secondaryView === 'anatomy') return <AnatomyPage />;
    if (secondaryView === 'armoury') return <ArmouryPage />;
    if (secondaryView === 'recovery') return <RecoveryPage />;
    if (secondaryView === 'profile') return <ProfilePage />;
    if (secondaryView === 'plates') return <PlatesPage />;

    switch (activeTab) {
      case 'train':
        return <TrainPage />;
      case 'arc616':
        return <Arc616Page />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'home':
      default:
        return <HomePage />;
    }
  };

  return (
    <>
      <AppShell>{renderContent()}</AppShell>
      <SessionCompleteOverlay />
      <InstallAppPrompt />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <ViewRouter />
    </AppProvider>
  );
};

export default App;
