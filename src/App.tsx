import React, { useEffect, useRef } from 'react';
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
import { syncTodayStepsFromHealthConnect } from './utils/healthSteps';
import { isNativeAndroidPlatform } from './utils/nativePlatform';

const HANDLED_OAUTH_KEY = 'arc616_last_oauth_callback_key';

function getTodayLocalIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function isArc616OAuthCallbackUrl(rawUrl: string): boolean {
  const normalized = rawUrl.trim().toLowerCase();
  return (
    normalized.startsWith('arc616://login-callback') ||
    normalized.startsWith('arc616://login-callback/')
  );
}

interface ParsedOAuthParams {
  code: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  error: string | null;
  errorDescription: string | null;
}

/**
 * Robustly extracts OAuth parameters using `new URL()` with a regex fallback
 * for non-standard Android custom-scheme callback strings.
 */
function parseOAuthCallbackUrl(rawUrl: string): ParsedOAuthParams {
  let queryStr = '';
  let hashStr = '';

  try {
    const parsed = new URL(rawUrl);
    queryStr = parsed.search.startsWith('?') ? parsed.search.slice(1) : parsed.search;
    hashStr = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
  } catch {
    const qMatch = rawUrl.match(/\?([^#]+)/);
    const hMatch = rawUrl.match(/#(.+)$/);
    queryStr = qMatch ? qMatch[1] : '';
    hashStr = hMatch ? hMatch[1] : '';
  }

  const queryParams = new URLSearchParams(queryStr);
  const hashParams = new URLSearchParams(hashStr);

  const pickParam = (name: string): string | null => {
    const fromQuery = queryParams.get(name);
    if (fromQuery) return fromQuery;
    const fromHash = hashParams.get(name);
    if (fromHash) return fromHash;
    const regex = new RegExp(`[?&#]${name}=([^&#]+)`);
    const m = rawUrl.match(regex);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
  };

  return {
    code: pickParam('code'),
    accessToken: pickParam('access_token'),
    refreshToken: pickParam('refresh_token'),
    error: pickParam('error'),
    errorDescription: pickParam('error_description'),
  };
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
    authStatus,
    setAuthStatus,
    authError,
    setAuthError,
    applyOAuthSession,
    guestMode,
    setGuestMode,
    handleSignInWithGoogle,
    handleSignOut,
    activeTab,
    secondaryView,
    setSecondaryView,
    profile,
    latestWeightKg,
    upsertDailyCheckIn,
    showToast,
  } = useApp();

  const handledKeysRef = useRef<Set<string>>(new Set());
  const exchangeInFlightRef = useRef(false);

  // Register native Android deep-link handler immediately on mount + check cold-start getLaunchUrl()
  useEffect(() => {
    if (!isNativeAndroidPlatform()) return;

    let removed = false;

    const handleOAuthCallback = async (rawUrl: string | undefined | null) => {
      if (removed || !rawUrl || !isArc616OAuthCallbackUrl(rawUrl)) return;

      const params = parseOAuthCallbackUrl(rawUrl);
      const dedupeKey = params.code || params.accessToken || rawUrl;

      // Strictly deduplicate across both ref and sessionStorage so single-use PKCE codes never exchange twice
      if (handledKeysRef.current.has(dedupeKey)) return;
      try {
        if (sessionStorage.getItem(HANDLED_OAUTH_KEY) === dedupeKey) return;
      } catch {
        // ignore storage errors
      }
      if (exchangeInFlightRef.current) return;

      handledKeysRef.current.add(dedupeKey);
      try {
        sessionStorage.setItem(HANDLED_OAUTH_KEY, dedupeKey);
      } catch {
        // ignore storage errors
      }
      exchangeInFlightRef.current = true;

      console.info('[ARC 616 OAuth] Handling callback URL', {
        hasCode: Boolean(params.code),
        hasAccessToken: Boolean(params.accessToken),
        hasError: Boolean(params.error || params.errorDescription),
      });

      // Surface visible status line immediately upon returning to the app
      setAuthError(null);
      setAuthStatus('Completing sign-in…');

      // Safely close Chrome Custom Tab AFTER capturing URL (non-fatal if already closed)
      try {
        await Browser.close();
      } catch {
        // Browser tab may already be closed
      }

      try {
        if (params.error || params.errorDescription) {
          const msg = params.errorDescription || params.error || 'Google sign-in failed';
          setAuthError(msg);
          setAuthStatus(null);
          showToast(msg);
          return;
        }

        if (params.code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(params.code);
          if (error) {
            setAuthError(error.message);
            setAuthStatus(null);
            showToast(error.message);
            return;
          }
          if (data.session?.user) {
            await applyOAuthSession(data.session.user);
            return;
          }
        } else if (params.accessToken && params.refreshToken) {
          const { data, error } = await supabase.auth.setSession({
            access_token: params.accessToken,
            refresh_token: params.refreshToken,
          });
          if (error) {
            setAuthError(error.message);
            setAuthStatus(null);
            showToast(error.message);
            return;
          }
          if (data.session?.user) {
            await applyOAuthSession(data.session.user);
            return;
          }
        } else {
          // Verify whether Supabase already established a session before surfacing an error
          const { data: existing } = await supabase.auth.getSession();
          if (existing.session?.user) {
            await applyOAuthSession(existing.session.user);
            return;
          }
          const msg = 'OAuth callback did not include a code or access token.';
          setAuthError(msg);
          setAuthStatus(null);
          showToast(msg);
          return;
        }

        // Fallback session check if exchange returned without error or session object
        const { data: postCheck } = await supabase.auth.getSession();
        if (postCheck.session?.user) {
          await applyOAuthSession(postCheck.session.user);
        } else {
          const msg = 'Sign-in completed without an active session. Please try again.';
          setAuthError(msg);
          setAuthStatus(null);
          showToast(msg);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not complete Google sign-in';
        setAuthError(msg);
        setAuthStatus(null);
        showToast(msg);
      } finally {
        exchangeInFlightRef.current = false;
      }
    };

    const handleIncomingAppUrl = async (rawUrl: string | undefined | null) => {
      if (removed || !rawUrl) return;
      const lower = rawUrl.trim().toLowerCase();

      // Home Screen Widget Quick Action: "+" -> jump directly into Meals logger
      if (lower.startsWith('arc616://log-meal')) {
        setSecondaryView('meals');
        return;
      }

      // Home Screen Widget Quick Action: "↻" -> trigger Health Connect steps refresh
      if (lower.startsWith('arc616://refresh-steps')) {
        const activeWeight = latestWeightKg > 0 ? latestWeightKg : profile.startingWeightKg;
        const res = await syncTodayStepsFromHealthConnect({
          heightCm: profile.heightCm,
          weightKg: activeWeight,
          silentOnly: false,
        });
        if (!removed && res.available && res.granted && res.steps !== null) {
          await upsertDailyCheckIn(getTodayLocalIso(), {
            steps: res.steps,
            stepsSource: 'health_connect',
            stepsUpdatedAt: res.syncedAt || new Date().toISOString(),
          });
          showToast(`Widget refreshed · ${res.steps.toLocaleString()} steps`);
        } else if (!removed && res.reason) {
          showToast(res.reason);
        }
        return;
      }

      if (isArc616OAuthCallbackUrl(rawUrl)) {
        await handleOAuthCallback(rawUrl);
      }
    };

    // 1. Warm return listener when app stays resident in memory
    const listenerPromise = CapApp.addListener('appUrlOpen', ({ url }) => {
      handleIncomingAppUrl(url);
    });

    // 2. Cold-start launch URL check if Android killed the WebView while Chrome was open
    CapApp.getLaunchUrl()
      .then((launch) => {
        if (launch?.url) {
          handleIncomingAppUrl(launch.url);
        }
      })
      .catch(() => {
        // Ignore if unsupported
      });

    return () => {
      removed = true;
      listenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [
    applyOAuthSession,
    latestWeightKg,
    profile.heightCm,
    profile.startingWeightKg,
    setAuthError,
    setAuthStatus,
    setSecondaryView,
    showToast,
    upsertDailyCheckIn,
  ]);

  // Silent Health Connect Step Auto-Sync on Android app launch / resume (ONLY if permission already granted)
  useEffect(() => {
    if (!isNativeAndroidPlatform() || !ready || needsOnboarding) return;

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
            {authStatus || (authLoading ? 'Signing you in…' : 'Preparing vault…')}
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
        authStatus={authStatus}
        authError={authError}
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
