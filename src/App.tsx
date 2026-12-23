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

const ViewRouter: React.FC = () => {
  const { ready, needsOnboarding, completeOnboarding, handleImportJSON, activeTab, secondaryView } = useApp();

  if (!ready) {
    return (
      <div className="min-h-screen arc-grid-bg flex flex-col items-center justify-center p-6 text-center space-y-3">
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-mint-glow to-mint-deep text-ink-dark flex items-center justify-center shadow-mint-glow arc-pulse">
          <span className="font-display font-bold text-xl">616</span>
        </div>
        <div className="font-display font-semibold text-2xl text-white">ARC 616</div>
        <div className="text-xs font-mono text-titanium">Loading offline vault…</div>
      </div>
    );
  }

  if (needsOnboarding) {
    return <OnboardingModal onComplete={completeOnboarding} onImportBackup={handleImportJSON} />;
  }

  const renderContent = () => {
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
