import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { OnboardingModal } from './components/onboarding/OnboardingModal';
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
import { ArcLogo } from './components/common/ArcLogo';

const ViewRouter: React.FC = () => {
  const {
    ready,
    needsOnboarding,
    completeOnboarding,
    handleImportJSON,
    handleSignInWithGoogle,
    authBusy,
    activeTab,
    secondaryView,
  } = useApp();

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#0B0D0F] flex flex-col items-center justify-center p-6 text-center space-y-2.5">
        <ArcLogo height={24} />
        <div className="text-xs text-[#838D96]">Loading local vault…</div>
      </div>
    );
  }

  if (needsOnboarding) {
    return (
      <OnboardingModal
        onComplete={completeOnboarding}
        onImportBackup={handleImportJSON}
        onGoogleSignIn={handleSignInWithGoogle}
        authBusy={authBusy}
      />
    );
  }

  const renderContent = () => {
    if (secondaryView === 'meals') return <MealsView />;
    if (secondaryView === 'vitals') return <VitalsPage />;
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
