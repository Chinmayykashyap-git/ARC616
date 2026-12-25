import React from 'react';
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
  } = useApp();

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
