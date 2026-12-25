import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import type { User } from '@supabase/supabase-js';
import {
  ActiveWorkoutExercise,
  ActiveWorkoutState,
  BodyMeasurement,
  BodyMetric,
  Exercise,
  LocalProgressPhoto,
  NavTab,
  PersonalRecord,
  ProgressPhoto,
  RecoveryEntry,
  RoutineDay,
  SecondaryView,
  SetType,
  SyncConflict,
  SyncLogEntry,
  SyncQueueItem,
  SyncStatus,
  UserProfile,
  VitalEntry,
  VitalProfile,
  WorkoutSession,
  WorkoutSet,
} from '../types';
import {
  commitCompletedWorkout,
  completeOnboardingProfile,
  deleteBodyMeasurement,
  deleteBodyMetric,
  deleteLocalProgressPhoto,
  deleteProgressPhoto,
  deleteVitalEntry,
  deleteVitalProfile,
  deleteWorkoutSession,
  loadAllLocalData,
  persistActiveWorkout,
  resetAllAppData,
  saveBodyMeasurement,
  saveBodyMetric,
  saveExercise,
  saveLocalProgressPhoto,
  saveProfile,
  saveProgressPhoto,
  saveRecoveryEntry,
  saveRoutineDay,
  saveVitalEntry,
  saveVitalProfile,
  syncProgramTemplateForEmail,
  upsertDailyBodyMetric,
} from '../db/repository';
import { generateUUID, getDB } from '../db/database';
import {
  exportCSVBackup,
  exportJSONBackup,
  getCurrentAuthUser,
  importJSONBackup,
  registerBackgroundSyncIfSupported,
  resolveConflict,
  restoreAllFromCloud,
  runCloudSync,
  signInWithGoogle,
  signOutGoogle,
  verifyConnectivity,
} from '../services/syncEngine';
import { supabase } from '../services/supabaseClient';
import {
  calculateEpley1RM,
  calculateGoalDailyCalorieTarget,
  computeActiveStreak,
} from '../services/calculations';
import { createEmptyUserProfile } from '../data/seedProfile';
import { FEMALE_LIGHT_TONE_DAYS, LIGHT_TONE_PACING_REMINDER } from '../data/femaleWorkouts';
import { isPersonalPplUser } from '../data/personalPplProgram';
import { INSTALL_DISMISSED_KEY, isRunningStandalone } from '../components/pwa/InstallAppPrompt';
import { isNativeAndroidPlatform } from '../utils/nativePlatform';
import { getCachedWidgetSteps, syncHomeWidget } from '../utils/homeWidget';
import {
  checkHealthStepsAvailability,
  syncTodayStepsFromHealthConnect,
} from '../utils/healthSteps';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface RestTimerState {
  running: boolean;
  remainingSeconds: number;
  totalSeconds: number;
  label: string;
  expanded: boolean;
  justFinished: boolean;
  defaultDuration: number;
  muted: boolean;
}

export interface CompletedSummaryData {
  session: WorkoutSession;
  savedSets: WorkoutSet[];
  newPRs: PersonalRecord[];
  nextDayNumber: number;
  nextCycleNumber: number;
}

interface AppContextValue {
  ready: boolean;
  needsOnboarding: boolean;
  profile: UserProfile;
  exercises: Exercise[];
  routines: RoutineDay[];
  workouts: WorkoutSession[];
  sets: WorkoutSet[];
  personalRecords: PersonalRecord[];
  bodyMetrics: BodyMetric[];
  bodyMeasurements: BodyMeasurement[];
  progressPhotos: ProgressPhoto[];
  localProgressPhotos: LocalProgressPhoto[];
  recoveryLog: RecoveryEntry[];
  vitalProfiles: VitalProfile[];
  vitalEntries: VitalEntry[];
  syncLog: SyncLogEntry[];
  syncQueue: SyncQueueItem[];
  syncConflicts: SyncConflict[];
  activeWorkout: ActiveWorkoutState | null;
  completedSummary: CompletedSummaryData | null;
  clearCompletedSummary: () => void;

  // Navigation
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  secondaryView: SecondaryView;
  setSecondaryView: (view: SecondaryView) => void;
  moreOpen: boolean;
  setMoreOpen: (open: boolean) => void;
  focusMode: boolean;
  setFocusMode: (enabled: boolean) => void;

  // Google Auth (Silent Cloud Sync)
  authUser: User | null;
  isPersonalPplActive: boolean;
  authLoading: boolean;
  authBusy: boolean;
  authStatus: string | null;
  setAuthStatus: (msg: string | null) => void;
  authError: string | null;
  setAuthError: (msg: string | null) => void;
  applyOAuthSession: (user: User) => Promise<void>;
  guestMode: boolean;
  setGuestMode: (enabled: boolean) => void;
  handleSignInWithGoogle: () => Promise<void>;
  handleSignOut: () => Promise<void>;

  // PWA Install Prompt
  isStandalonePWA: boolean;
  canNativeInstall: boolean;
  showInstallPrompt: boolean;
  setShowInstallPrompt: (show: boolean) => void;
  triggerNativeInstall: () => Promise<boolean>;

  // Onboarding & Reset
  completeOnboarding: (profile: UserProfile) => Promise<void>;
  resetApp: () => Promise<void>;

  // Sync
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncMessage: string;
  triggerSync: () => Promise<void>;
  handleResolveConflict: (conflict: SyncConflict, choice: 'keep_local' | 'keep_remote') => Promise<void>;
  handleRestoreFromCloud: () => Promise<{ ok: boolean; message: string }>;
  handleExportJSON: () => Promise<void>;
  handleExportCSV: () => Promise<void>;
  handleImportJSON: (text: string) => Promise<{ ok: boolean; message: string }>;

  // Rest Timer
  restTimer: RestTimerState;
  startRestTimer: (seconds: number, label?: string) => void;
  adjustRestTimer: (deltaSeconds: number) => void;
  toggleRestTimerPause: () => void;
  stopRestTimer: () => void;
  setRestTimerExpanded: (expanded: boolean) => void;
  setRestTimerDefaultDuration: (seconds: number) => void;
  toggleRestTimerMute: () => void;

  // Mutations (all local-first IndexedDB + sync_queue)
  updateProfile: (partial: Partial<UserProfile>) => Promise<void>;
  upsertExercise: (ex: Exercise) => Promise<void>;
  updateRoutineDay: (routine: RoutineDay) => Promise<void>;
  startWorkoutForDay: (dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8) => Promise<void>;
  startLightToneWorkout: (dayNumber: 1 | 2 | 3 | 4) => Promise<void>;
  toggleExerciseBodyweightSwap: (exerciseIdx: number) => void;
  updateActiveWorkout: (updater: (prev: ActiveWorkoutState) => ActiveWorkoutState) => void;
  updateSetField: (
    exerciseIdx: number,
    setId: string,
    patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'rpe' | 'rir' | 'setType' | 'completed' | 'isPR' | 'notes'>>
  ) => void;
  addSetToExercise: (exerciseIdx: number) => void;
  removeSetFromExercise: (exerciseIdx: number, setId: string) => void;
  substituteActiveExercise: (exerciseIdx: number, newExerciseId: string) => void;
  discardActiveWorkout: () => Promise<void>;
  finishActiveWorkout: (stepsCompleted?: number) => Promise<void>;
  removeWorkoutFromHistory: (workoutId: string) => Promise<void>;

  logBodyMetric: (metric: Omit<BodyMetric, 'id' | 'version' | 'updatedAt'> & { id?: string }) => Promise<void>;
  upsertDailyCheckIn: (
    date: string,
    patch: Partial<Omit<BodyMetric, 'id' | 'version' | 'updatedAt' | 'date'>>,
    options?: { silent?: boolean }
  ) => Promise<void>;
  healthStepsPermissionGranted: boolean | null;
  connectHealthSteps: () => Promise<void>;
  removeBodyMetric: (id: string) => Promise<void>;
  logRecovery: (entry: Omit<RecoveryEntry, 'id' | 'version' | 'updatedAt'> & { id?: string }) => Promise<void>;
  addProgressPhoto: (photo: Omit<ProgressPhoto, 'id' | 'version' | 'updatedAt'>) => Promise<void>;
  removeProgressPhoto: (id: string) => Promise<void>;
  addLocalProgressPhoto: (
    photo: Omit<LocalProgressPhoto, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ) => Promise<LocalProgressPhoto>;
  removeLocalProgressPhoto: (id: string) => Promise<void>;
  logBodyMeasurement: (
    measurement: Omit<BodyMeasurement, 'id' | 'version' | 'updatedAt'> & { id?: string }
  ) => Promise<BodyMeasurement>;
  removeBodyMeasurement: (id: string) => Promise<void>;
  upsertVitalProfile: (
    vitalProfile: Omit<VitalProfile, 'id' | 'version' | 'updatedAt' | 'createdAt'> & {
      id?: string;
      createdAt?: string;
    }
  ) => Promise<VitalProfile>;
  removeVitalProfile: (id: string) => Promise<void>;
  addVitalEntry: (entry: Omit<VitalEntry, 'id' | 'version' | 'updatedAt'>) => Promise<VitalEntry>;
  removeVitalEntry: (id: string) => Promise<void>;
  reloadAll: () => Promise<void>;

  toast: string | null;
  showToast: (msg: string) => void;
  latestWeightKg: number;
  latestRecovery: RecoveryEntry | undefined;
  activeStreak: number;
}

const AppContext = createContext<AppContextValue | null>(null);

const REST_DURATION_STORAGE_KEY = 'arc616_rest_default_sec';
const REST_MUTED_STORAGE_KEY = 'arc616_rest_muted';

function loadStoredRestDuration(): number {
  try {
    const raw = localStorage.getItem(REST_DURATION_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : NaN;
    if ([60, 90, 120, 180].includes(parsed)) return parsed;
  } catch {
    // ignore
  }
  return 90;
}

function loadStoredRestMuted(): boolean {
  try {
    return localStorage.getItem(REST_MUTED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function playRestCompleteTone(muted: boolean) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([20, 40, 20]);
    }
    if (muted) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    // Soft warm harmonic chime (C5 + G5 gentle decay, zero harsh beep)
    [523.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.08 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.95);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 1.0);
    });
  } catch {
    // Optional audio
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(createEmptyUserProfile());
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [routines, setRoutines] = useState<RoutineDay[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutSession[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [personalRecords, setPersonalRecords] = useState<PersonalRecord[]>([]);
  const [bodyMetrics, setBodyMetrics] = useState<BodyMetric[]>([]);
  const [bodyMeasurements, setBodyMeasurements] = useState<BodyMeasurement[]>([]);
  const [progressPhotos, setProgressPhotos] = useState<ProgressPhoto[]>([]);
  const [localProgressPhotos, setLocalProgressPhotos] = useState<LocalProgressPhoto[]>([]);
  const [recoveryLog, setRecoveryLog] = useState<RecoveryEntry[]>([]);
  const [vitalProfiles, setVitalProfiles] = useState<VitalProfile[]>([]);
  const [vitalEntries, setVitalEntries] = useState<VitalEntry[]>([]);
  const [syncLog, setSyncLog] = useState<SyncLogEntry[]>([]);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [syncConflicts, setSyncConflicts] = useState<SyncConflict[]>([]);
  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkoutState | null>(null);
  const [completedSummary, setCompletedSummary] = useState<CompletedSummaryData | null>(null);

  const [activeTab, setActiveTabState] = useState<NavTab>('home');
  const [secondaryView, setSecondaryView] = useState<SecondaryView>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const isPersonalPplActive = useMemo(() => isPersonalPplUser(authUser?.email), [authUser?.email]);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [guestMode, setGuestMode] = useState(false);

  const [isStandalonePWA, setIsStandalonePWA] = useState<boolean>(() => isRunningStandalone());
  const [deferredInstallEvent, setDeferredInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const installCheckedRef = useRef(false);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('OFFLINE (LOCAL)');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string>('Initializing local vault…');
  const [toast, setToast] = useState<string | null>(null);
  const [cachedStepsLoaded, setCachedStepsLoaded] = useState<boolean>(() => !isNativeAndroidPlatform());
  const [healthStepsPermissionGranted, setHealthStepsPermissionGranted] = useState<boolean | null>(null);

  const [restTimer, setRestTimer] = useState<RestTimerState>(() => {
    const def = loadStoredRestDuration();
    return {
      running: false,
      remainingSeconds: 0,
      totalSeconds: def,
      label: 'Rest Timer',
      expanded: false,
      justFinished: false,
      defaultDuration: def,
      muted: loadStoredRestMuted(),
    };
  });
  const restTimerRef = useRef(restTimer);
  restTimerRef.current = restTimer;

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const isSyncingRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const reloadAll = useCallback(async () => {
    const data = await loadAllLocalData();
    const hydratedProfile = data.profile || createEmptyUserProfile();
    setProfile(hydratedProfile);
    setNeedsOnboarding(data.needsOnboarding);
    setExercises(data.exercises);
    setRoutines(data.routines);
    setWorkouts(data.workouts);
    setSets(data.sets);
    setPersonalRecords(data.personalRecords);
    setBodyMetrics(data.bodyMetrics);
    setBodyMeasurements(data.bodyMeasurements);
    setProgressPhotos(data.progressPhotos);
    setLocalProgressPhotos(data.localProgressPhotos);
    setRecoveryLog(data.recoveryLog);
    setVitalProfiles(data.vitalProfiles);
    setVitalEntries(data.vitalEntries);
    setSyncLog(data.syncLog);
    setSyncQueue(data.syncQueue);
    setSyncConflicts(data.syncConflicts);
    setActiveWorkout(data.activeWorkout);

    const db = await getDB();
    const meta = await db.get('app_meta', 'lastSyncedAt');
    setLastSyncedAt(meta?.value || null);
    setReady(true);
    return hydratedProfile;
  }, []);

  const triggerSync = useCallback(async () => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    setSyncStatus('SYNCING');
    try {
      const result = await runCloudSync();
      setSyncStatus(result.status);
      setSyncMessage(result.message);
      if (result.pulled > 0) {
        await reloadAll();
      } else {
        const db = await getDB();
        const [queue, conflicts, logs, meta] = await Promise.all([
          db.getAll('sync_queue'),
          db.getAll('sync_conflicts'),
          db.getAll('SYNC_LOG'),
          db.get('app_meta', 'lastSyncedAt'),
        ]);
        setSyncQueue(queue);
        setSyncConflicts(conflicts);
        setSyncLog(logs.sort((a, b) => b.syncedAt.localeCompare(a.syncedAt)).slice(0, 40));
        if (meta?.value) setLastSyncedAt(meta.value);
      }
    } finally {
      isSyncingRef.current = false;
    }
  }, [reloadAll]);

  useEffect(() => {
    let mounted = true;
    let oauthResolved = false;

    const hasOAuthCallbackParams =
      typeof window !== 'undefined' &&
      (window.location.search.includes('code=') ||
        window.location.hash.includes('access_token=') ||
        window.location.hash.includes('refresh_token='));

    const cleanOAuthUrlIfNeeded = () => {
      if (typeof window === 'undefined') return;
      if (
        window.location.search.includes('code=') ||
        window.location.hash.includes('access_token=')
      ) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    };

    // Safety fallback so OAuth splash never hangs indefinitely on broken/expired callbacks
    const oauthTimeout = hasOAuthCallbackParams
      ? setTimeout(() => {
          if (mounted && !oauthResolved) {
            setAuthLoading(false);
          }
        }, 6500)
      : null;

    reloadAll().then(async (localProfile) => {
      if (!mounted) return;
      const user = await getCurrentAuthUser();
      if (!mounted) return;
      setAuthUser(user);

      if (user) {
        oauthResolved = true;
        cleanOAuthUrlIfNeeded();
        // Pull cloud profile before leaving splash so returning users skip Step 2 automatically
        if (!localProfile.onboardingCompleted || !localProfile.athleteName.trim()) {
          await restoreAllFromCloud();
        }
        await syncProgramTemplateForEmail(user.email);
        if (mounted) await reloadAll();
        if (mounted) setAuthLoading(false);

        const ping = await verifyConnectivity();
        if (!mounted) return;
        if (!ping.reachable) {
          setSyncStatus('OFFLINE (LOCAL)');
          setSyncMessage(ping.message);
        } else {
          await triggerSync();
        }
      } else {
        if (!hasOAuthCallbackParams && mounted) {
          setAuthLoading(false);
        }
        const ping = await verifyConnectivity();
        if (!mounted) return;
        setSyncStatus(ping.reachable ? 'ONLINE' : 'OFFLINE (LOCAL)');
        setSyncMessage(ping.message);
      }
    });

    const { data: authSub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setAuthUser(nextUser);

      if (nextUser && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED')) {
        oauthResolved = true;
        cleanOAuthUrlIfNeeded();
        if (event === 'SIGNED_IN') {
          setAuthLoading(true);
          const restored = await restoreAllFromCloud();
          await syncProgramTemplateForEmail(nextUser.email);
          if (mounted) {
            await reloadAll();
            setAuthLoading(false);
            if (restored.ok && restored.count > 0) {
              showToast(`Signed in · restored ${restored.count} records`);
            }
          }
        } else if (mounted) {
          const changed = await syncProgramTemplateForEmail(nextUser.email);
          if (changed && mounted) await reloadAll();
          if (mounted) setAuthLoading(false);
        }
        if (mounted) {
          await triggerSync();
        }
      } else if (event === 'SIGNED_OUT') {
        oauthResolved = true;
        const reverted = await syncProgramTemplateForEmail(null);
        if (reverted && mounted) await reloadAll();
        setAuthLoading(false);
        setSyncStatus(navigator.onLine ? 'ONLINE' : 'OFFLINE (LOCAL)');
        setSyncMessage('Signed out — local storage active');
      } else if (event === 'INITIAL_SESSION' && !nextUser && !hasOAuthCallbackParams) {
        const reverted = await syncProgramTemplateForEmail(null);
        if (reverted && mounted) await reloadAll();
        setAuthLoading(false);
      }
    });

    return () => {
      mounted = false;
      if (oauthTimeout) clearTimeout(oauthTimeout);
      authSub.subscription.unsubscribe();
    };
  }, [reloadAll, showToast, triggerSync]);

  useEffect(() => {
    const onOnline = () => triggerSync();
    const onOffline = () => {
      setSyncStatus('OFFLINE (LOCAL)');
      setSyncMessage('Offline — All logs saved securely to IndexedDB');
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') triggerSync();
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [triggerSync]);

  // Capture beforeinstallprompt & appinstalled for 1-tap Add to Home Screen (Web/PWA only — skipped inside native Android APK)
  useEffect(() => {
    if (isNativeAndroidPlatform()) return;
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsStandalonePWA(true);
      setDeferredInstallEvent(null);
      setShowInstallPrompt(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  // Show smart install prompt once on first Home load if not standalone, not native Android, and not dismissed
  useEffect(() => {
    if (isNativeAndroidPlatform() || !ready || needsOnboarding || isStandalonePWA || installCheckedRef.current) return;
    installCheckedRef.current = true;
    try {
      const dismissed = localStorage.getItem(INSTALL_DISMISSED_KEY);
      if (!dismissed) {
        const timer = setTimeout(() => setShowInstallPrompt(true), 900);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore storage failures
    }
  }, [isStandalonePWA, needsOnboarding, ready]);

  const triggerNativeInstall = useCallback(async () => {
    if (!deferredInstallEvent) return false;
    await deferredInstallEvent.prompt();
    const choice = await deferredInstallEvent.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredInstallEvent(null);
      setIsStandalonePWA(true);
      return true;
    }
    return false;
  }, [deferredInstallEvent]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (syncQueue.length > 0 || syncStatus === 'OFFLINE (LOCAL)') {
        triggerSync();
      }
    }, 45000);
    return () => clearInterval(interval);
  }, [syncQueue.length, syncStatus, triggerSync]);

  useEffect(() => {
    if (!restTimer.running || restTimer.remainingSeconds <= 0) return;
    const id = setInterval(() => {
      setRestTimer((prev) => {
        if (!prev.running) return prev;
        if (prev.remainingSeconds <= 1) {
          playRestCompleteTone(prev.muted);
          return { ...prev, running: false, remainingSeconds: 0, justFinished: true };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restTimer.running, restTimer.remainingSeconds]);

  useEffect(() => {
    if (!restTimer.justFinished) return;
    const t = setTimeout(() => {
      setRestTimer((prev) => (prev.justFinished ? { ...prev, justFinished: false } : prev));
    }, 3500);
    return () => clearTimeout(t);
  }, [restTimer.justFinished]);

  const setActiveTab = useCallback((tab: NavTab) => {
    if (tab === 'more') {
      setMoreOpen(true);
      return;
    }
    setSecondaryView(null);
    setMoreOpen(false);
    setActiveTabState(tab);
  }, []);

  const startRestTimer = useCallback((seconds: number, label = 'Rest Period') => {
    const clamped = Math.max(15, seconds);
    setRestTimer((prev) => ({
      ...prev,
      running: true,
      remainingSeconds: clamped,
      totalSeconds: clamped,
      label,
      expanded: false,
      justFinished: false,
    }));
  }, []);

  const adjustRestTimer = useCallback((deltaSeconds: number) => {
    setRestTimer((prev) => {
      const next = Math.max(0, prev.remainingSeconds + deltaSeconds);
      return {
        ...prev,
        remainingSeconds: next,
        totalSeconds: Math.max(prev.totalSeconds, next),
        running: next > 0 ? prev.running : false,
        justFinished: false,
      };
    });
  }, []);

  const toggleRestTimerPause = useCallback(() => {
    setRestTimer((prev) => ({
      ...prev,
      running: prev.remainingSeconds > 0 ? !prev.running : false,
    }));
  }, []);

  const stopRestTimer = useCallback(() => {
    setRestTimer((prev) => ({
      ...prev,
      running: false,
      remainingSeconds: 0,
      expanded: false,
      justFinished: false,
    }));
  }, []);

  const setRestTimerExpanded = useCallback((expanded: boolean) => {
    setRestTimer((prev) => ({ ...prev, expanded }));
  }, []);

  const setRestTimerDefaultDuration = useCallback((seconds: number) => {
    const valid = [60, 90, 120, 180].includes(seconds) ? seconds : 90;
    try {
      localStorage.setItem(REST_DURATION_STORAGE_KEY, String(valid));
    } catch {
      // ignore
    }
    setRestTimer((prev) => ({
      ...prev,
      defaultDuration: valid,
      remainingSeconds: prev.remainingSeconds > 0 || prev.justFinished ? valid : prev.remainingSeconds,
      totalSeconds: prev.remainingSeconds > 0 || prev.justFinished ? valid : valid,
      running: prev.remainingSeconds > 0 || prev.justFinished ? true : prev.running,
      justFinished: false,
    }));
  }, []);

  const toggleRestTimerMute = useCallback(() => {
    setRestTimer((prev) => {
      const nextMuted = !prev.muted;
      try {
        localStorage.setItem(REST_MUTED_STORAGE_KEY, nextMuted ? '1' : '0');
      } catch {
        // ignore
      }
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const refreshQueueCount = useCallback(async () => {
    const db = await getDB();
    setSyncQueue(await db.getAll('sync_queue'));
    registerBackgroundSyncIfSupported();
  }, []);

  const completeOnboarding = useCallback(
    async (newProfile: UserProfile) => {
      const saved = await completeOnboardingProfile(newProfile);
      await reloadAll();
      setActiveTabState('home');
      setSecondaryView(null);
      showToast(`Welcome to ARC 616, ${saved.athleteName}`);
      triggerSync();
      if (!isNativeAndroidPlatform() && !isRunningStandalone()) {
        try {
          localStorage.removeItem(INSTALL_DISMISSED_KEY);
        } catch {
          // ignore
        }
        setTimeout(() => setShowInstallPrompt(true), 600);
      }
    },
    [reloadAll, showToast, triggerSync]
  );

  const resetApp = useCallback(async () => {
    await resetAllAppData();
    setCompletedSummary(null);
    setActiveWorkout(null);
    setSecondaryView(null);
    setActiveTabState('home');
    setGuestMode(false);
    await reloadAll();
    showToast('App data reset cleanly');
  }, [reloadAll, showToast]);

  const updateProfile = useCallback(
    async (partial: Partial<UserProfile>) => {
      const merged: UserProfile = { ...profileRef.current, ...partial };
      const saved = await saveProfile(merged);
      setProfile(saved);
      await refreshQueueCount();
      showToast('Profile saved locally');
      triggerSync();
    },
    [refreshQueueCount, showToast, triggerSync]
  );

  const upsertExercise = useCallback(
    async (ex: Exercise) => {
      const saved = await saveExercise(ex);
      setExercises((prev) => {
        const idx = prev.findIndex((x) => x.id === saved.id);
        const next = idx >= 0 ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      await refreshQueueCount();
      showToast(`Saved ${saved.name}`);
    },
    [refreshQueueCount, showToast]
  );

  const updateRoutineDay = useCallback(
    async (routine: RoutineDay) => {
      const saved = await saveRoutineDay(routine);
      setRoutines((prev) => prev.map((r) => (r.id === saved.id ? saved : r)).sort((a, b) => a.dayNumber - b.dayNumber));
      await refreshQueueCount();
      showToast(`Updated ARC 616 Day ${saved.dayNumber}`);
    },
    [refreshQueueCount, showToast]
  );

  const startWorkoutForDay = useCallback(
    async (dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8) => {
      const routine = routines.find((r) => r.dayNumber === dayNumber);
      if (!routine) return;

      const workoutId = generateUUID();
      const now = new Date().toISOString();
      const exMap = new Map(exercises.map((e) => [e.id, e]));

      const sortedWorkouts = [...workouts].sort((a, b) =>
        (b.completedAt || b.startedAt).localeCompare(a.completedAt || a.startedAt)
      );

      const activeExercises: ActiveWorkoutExercise[] = routine.exercises.map((cfg) => {
        const ex = exMap.get(cfg.exerciseId);
        const exName = ex?.name || cfg.exerciseId;

        let lastSetsForEx: WorkoutSet[] = [];
        for (const w of sortedWorkouts) {
          const found = sets.filter(
            (s) => s.workoutId === w.id && s.exerciseId === cfg.exerciseId && s.completed && s.setType !== 'warmup'
          );
          if (found.length > 0) {
            lastSetsForEx = found.sort((a, b) => a.setNumber - b.setNumber);
            break;
          }
        }

        const initialSets: WorkoutSet[] = Array.from({ length: cfg.targetSets }, (_, i) => {
          const prevSet = lastSetsForEx[i] || lastSetsForEx[lastSetsForEx.length - 1];
          const weightKg = prevSet ? prevSet.weightKg : 20;
          const reps = prevSet ? prevSet.reps : cfg.repRangeMin;
          return {
            id: generateUUID(),
            version: 0,
            updatedAt: now,
            workoutId,
            exerciseId: cfg.exerciseId,
            exerciseName: exName,
            setNumber: i + 1,
            weightKg,
            reps,
            rpe: cfg.rpeTarget,
            rir: cfg.rirTarget,
            setType: 'working' as SetType,
            completed: false,
            estimated1RM: calculateEpley1RM(weightKg, reps),
            volumeKg: Math.round(weightKg * reps * 10) / 10,
          };
        });

        return {
          configId: cfg.id,
          exerciseId: cfg.exerciseId,
          exerciseName: exName,
          targetSets: cfg.targetSets,
          repRangeMin: cfg.repRangeMin,
          repRangeMax: cfg.repRangeMax,
          restSeconds: cfg.restSeconds,
          rpeTarget: cfg.rpeTarget,
          rirTarget: cfg.rirTarget,
          progressionRule: cfg.progressionRule,
          sets: initialSets,
        };
      });

      const newActive: ActiveWorkoutState = {
        workoutId,
        cycleNumber: profileRef.current.currentCycleNumber,
        dayNumber,
        routineTitle: routine.title,
        startedAt: now,
        exercises: activeExercises,
        notes: '',
        isRecoverySession: routine.exercises.length === 0,
        recoveryChecksDone: [],
      };

      setActiveWorkout(newActive);
      await persistActiveWorkout(newActive);
      setCompletedSummary(null);
      setSecondaryView(null);
      setActiveTabState('train');
      showToast(`ARC 616 Day ${dayNumber} started`);
    },
    [exercises, routines, sets, showToast, workouts]
  );

  const startLightToneWorkout = useCallback(
    async (dayNumber: 1 | 2 | 3 | 4) => {
      const day = FEMALE_LIGHT_TONE_DAYS.find((d) => d.dayNumber === dayNumber);
      if (!day) return;

      const workoutId = generateUUID();
      const now = new Date().toISOString();

      const activeExercises: ActiveWorkoutExercise[] = day.exercises.map((item) => {
        const initialSets: WorkoutSet[] = Array.from({ length: item.targetSets }, (_, i) => ({
          id: generateUUID(),
          version: 0,
          updatedAt: now,
          workoutId,
          exerciseId: item.exerciseId,
          exerciseName: item.name,
          setNumber: i + 1,
          weightKg: item.defaultWeightKg,
          reps: item.repRangeMin,
          rpe: 6.5,
          rir: 3.5,
          setType: 'working' as SetType,
          completed: false,
          estimated1RM: calculateEpley1RM(item.defaultWeightKg, item.repRangeMin),
          volumeKg: Math.round(item.defaultWeightKg * item.repRangeMin * 10) / 10,
        }));

        return {
          configId: item.id,
          exerciseId: item.exerciseId,
          exerciseName: item.name,
          targetSets: item.targetSets,
          repRangeMin: item.repRangeMin,
          repRangeMax: item.repRangeMax,
          restSeconds: item.restSeconds,
          rpeTarget: 6.5,
          rirTarget: 3.5,
          progressionRule: item.cue,
          sets: initialSets,
          isLightMachine: item.isMachine,
          prescription: item.prescription,
          bodyweightFallback: item.bodyweightFallback,
          usingBodyweightFallback: false,
          originalMachineName: item.name,
          originalPrescription: item.prescription,
          originalDefaultWeightKg: item.defaultWeightKg,
        };
      });

      const newActive: ActiveWorkoutState = {
        workoutId,
        cycleNumber: profileRef.current.currentCycleNumber,
        dayNumber,
        routineTitle: day.title,
        startedAt: now,
        exercises: activeExercises,
        notes: '',
        isRecoverySession: false,
        recoveryChecksDone: [],
        programMode: 'light_tone',
        pacingReminder: LIGHT_TONE_PACING_REMINDER,
      };

      setActiveWorkout(newActive);
      await persistActiveWorkout(newActive);
      setCompletedSummary(null);
      setSecondaryView(null);
      setActiveTabState('train');
      showToast(`Light Tone & Burn Day ${dayNumber} started`);
    },
    [showToast]
  );

  const toggleExerciseBodyweightSwap = useCallback(
    (exerciseIdx: number) => {
      let swappedName = '';
      setActiveWorkout((prev) => {
        if (!prev) return prev;
        const nextExercises = prev.exercises.map((ex, idx) => {
          if (idx !== exerciseIdx || !ex.bodyweightFallback) return ex;
          const switchingToBodyweight = !ex.usingBodyweightFallback;
          const nextName = switchingToBodyweight
            ? ex.bodyweightFallback.name
            : ex.originalMachineName || ex.exerciseName;
          const nextPrescription = switchingToBodyweight
            ? ex.bodyweightFallback.prescription
            : ex.originalPrescription || ex.prescription;
          const nextCue = switchingToBodyweight ? ex.bodyweightFallback.cue : ex.progressionRule;
          const nextRepMin = switchingToBodyweight
            ? ex.bodyweightFallback.repRangeMin
            : ex.repRangeMin;
          const nextRepMax = switchingToBodyweight
            ? ex.bodyweightFallback.repRangeMax
            : ex.repRangeMax;
          const fallbackWeight = switchingToBodyweight ? 0 : ex.originalDefaultWeightKg ?? 10;

          swappedName = nextName;
          return {
            ...ex,
            exerciseName: nextName,
            prescription: nextPrescription,
            progressionRule: nextCue,
            repRangeMin: nextRepMin,
            repRangeMax: nextRepMax,
            usingBodyweightFallback: switchingToBodyweight,
            sets: ex.sets.map((s) => {
              const nextWeight = s.completed ? s.weightKg : fallbackWeight;
              const nextReps = s.completed ? s.reps : nextRepMin;
              return {
                ...s,
                exerciseName: nextName,
                weightKg: nextWeight,
                reps: nextReps,
                estimated1RM: calculateEpley1RM(nextWeight, nextReps),
                volumeKg: Math.round(nextWeight * nextReps * 10) / 10,
              };
            }),
          };
        });
        const nextState = { ...prev, exercises: nextExercises };
        persistActiveWorkout(nextState);
        return nextState;
      });
      if (swappedName) {
        showToast(`Swapped to ${swappedName}`);
      }
    },
    [showToast]
  );

  const updateActiveWorkout = useCallback((updater: (prev: ActiveWorkoutState) => ActiveWorkoutState) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      persistActiveWorkout(next);
      return next;
    });
  }, []);

  const updateSetField = useCallback(
    (
      exerciseIdx: number,
      setId: string,
      patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'rpe' | 'rir' | 'setType' | 'completed' | 'isPR' | 'notes'>>
    ) => {
      let autoRestSeconds: number | null = null;
      let autoRestLabel = '';

      setActiveWorkout((prev) => {
        if (!prev) return prev;
        const targetEx = prev.exercises[exerciseIdx];
        if (!targetEx) return prev;

        const nextExercises = prev.exercises.map((ex, idx) => {
          if (idx !== exerciseIdx) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) => {
              if (s.id !== setId) return s;
              const wasCompleted = s.completed;
              const nextWeight = Math.max(0, patch.weightKg !== undefined ? Math.round(patch.weightKg * 10) / 10 : s.weightKg);
              const nextReps = Math.max(0, patch.reps !== undefined ? Math.round(patch.reps) : s.reps);
              const nextRpe = patch.rpe !== undefined ? patch.rpe : s.rpe;
              const nextRir = patch.rir !== undefined ? patch.rir : Math.max(0, Math.round((10 - nextRpe) * 10) / 10);
              const nextCompleted = patch.completed !== undefined ? patch.completed : s.completed;
              if (!wasCompleted && nextCompleted) {
                autoRestSeconds =
                  prev.programMode === 'light_tone'
                    ? ex.restSeconds || 45
                    : restTimerRef.current.defaultDuration || ex.restSeconds || 90;
                autoRestLabel = `${ex.exerciseName} · Set ${s.setNumber}`;
              }
              return {
                ...s,
                ...patch,
                weightKg: nextWeight,
                reps: nextReps,
                rpe: nextRpe,
                rir: nextRir,
                completed: nextCompleted,
                isPR: patch.isPR !== undefined ? patch.isPR : nextCompleted ? s.isPR : false,
                completedAt: nextCompleted ? new Date().toISOString() : undefined,
                estimated1RM: calculateEpley1RM(nextWeight, nextReps),
                volumeKg: Math.round(nextWeight * nextReps * 10) / 10,
                updatedAt: new Date().toISOString(),
              };
            }),
          };
        });

        const nextState = { ...prev, exercises: nextExercises };
        persistActiveWorkout(nextState);
        return nextState;
      });

      if (autoRestSeconds !== null && autoRestSeconds > 0) {
        startRestTimer(autoRestSeconds, autoRestLabel);
      }
    },
    [startRestTimer]
  );

  const addSetToExercise = useCallback(
    (exerciseIdx: number) => {
      updateActiveWorkout((prev) => {
        const nextExercises = prev.exercises.map((ex, idx) => {
          if (idx !== exerciseIdx) return ex;
          const last = ex.sets[ex.sets.length - 1];
          const weightKg = last ? last.weightKg : 20;
          const reps = last ? last.reps : ex.repRangeMin;
          const newSet: WorkoutSet = {
            id: generateUUID(),
            version: 0,
            updatedAt: new Date().toISOString(),
            workoutId: prev.workoutId,
            exerciseId: ex.exerciseId,
            exerciseName: ex.exerciseName,
            setNumber: ex.sets.length + 1,
            weightKg,
            reps,
            rpe: ex.rpeTarget,
            rir: ex.rirTarget,
            setType: 'working',
            completed: false,
            estimated1RM: calculateEpley1RM(weightKg, reps),
            volumeKg: Math.round(weightKg * reps * 10) / 10,
          };
          return { ...ex, sets: [...ex.sets, newSet] };
        });
        return { ...prev, exercises: nextExercises };
      });
    },
    [updateActiveWorkout]
  );

  const removeSetFromExercise = useCallback(
    (exerciseIdx: number, setId: string) => {
      updateActiveWorkout((prev) => {
        const nextExercises = prev.exercises.map((ex, idx) => {
          if (idx !== exerciseIdx) return ex;
          const filtered = ex.sets.filter((s) => s.id !== setId).map((s, i) => ({ ...s, setNumber: i + 1 }));
          return { ...ex, sets: filtered };
        });
        return { ...prev, exercises: nextExercises };
      });
    },
    [updateActiveWorkout]
  );

  const substituteActiveExercise = useCallback(
    (exerciseIdx: number, newExerciseId: string) => {
      const found = exercises.find((e) => e.id === newExerciseId);
      if (!found) return;
      updateActiveWorkout((prev) => {
        const nextExercises = prev.exercises.map((ex, idx) => {
          if (idx !== exerciseIdx) return ex;
          return {
            ...ex,
            exerciseId: found.id,
            exerciseName: found.name,
            sets: ex.sets.map((s) => ({
              ...s,
              exerciseId: found.id,
              exerciseName: found.name,
            })),
          };
        });
        return { ...prev, exercises: nextExercises };
      });
      showToast(`Swapped to ${found.name}`);
    },
    [exercises, showToast, updateActiveWorkout]
  );

  const discardActiveWorkout = useCallback(async () => {
    setActiveWorkout(null);
    setFocusMode(false);
    await persistActiveWorkout(null);
    stopRestTimer();
    showToast('Active session discarded');
  }, [showToast, stopRestTimer]);

  const latestRecovery = useMemo(
    () => (recoveryLog.length > 0 ? recoveryLog[recoveryLog.length - 1] : undefined),
    [recoveryLog]
  );

  const latestWeightKg = useMemo(() => {
    const withWeight = bodyMetrics.filter((m) => m.weightKg > 0);
    if (withWeight.length === 0) return profile.startingWeightKg;
    return withWeight[withWeight.length - 1].weightKg;
  }, [bodyMetrics, profile.startingWeightKg]);

  const activeStreak = useMemo(() => computeActiveStreak(workouts, bodyMetrics), [bodyMetrics, workouts]);

  // Automatically sync live calories, protein, steps, and workout split to the native Android 4x2 widget
  const lastWidgetSigRef = useRef<string>('');
  useEffect(() => {
    if (!ready || needsOnboarding || !isNativeAndroidPlatform() || !cachedStepsLoaded) return;

    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const todayMetric = bodyMetrics.find((m) => m.date === todayIso && !m.deleted);
    const todayMeals = todayMetric?.meals || [];
    const eatenCals =
      todayMeals.length > 0
        ? todayMeals.reduce((sum, m) => sum + (m.calories || 0), 0)
        : todayMetric?.caloriesConsumed || 0;
    const eatenProt =
      todayMeals.length > 0
        ? todayMeals.reduce((sum, m) => sum + (m.protein || 0), 0)
        : todayMetric?.proteinGrams || 0;
    const steps = Math.max(0, Math.round(todayMetric?.steps || 0));

    const activeWeightKg = latestWeightKg > 0 ? latestWeightKg : profile.startingWeightKg;
    const plan = calculateGoalDailyCalorieTarget({
      weightKg: activeWeightKg,
      heightCm: profile.heightCm,
      age: profile.age && profile.age > 0 ? profile.age : 25,
      sex: profile.sex === 'Female' ? 'Female' : 'Male',
      activityLevel: profile.activityLevel || 'moderate',
      targetWeightKg: profile.targetWeightKg,
      targetDate: profile.targetDate,
      todayIso,
      customDailyCalorieGoal: profile.dailyCalorieTarget,
      useCustomOverride: profile.useCustomCalorieTarget,
    });

    const calorieTarget = plan.dailyTarget > 0 ? plan.dailyTarget : profile.dailyCalorieTarget || 2000;
    const caloriesLeft = Math.max(0, calorieTarget - eatenCals);
    const proteinTarget = profile.proteinTargetMin > 0 ? profile.proteinTargetMin : 150;
    const proteinLeft = Math.max(0, proteinTarget - eatenProt);
    const dailyStepGoal =
      profile.dailyStepGoal && profile.dailyStepGoal > 0 ? profile.dailyStepGoal : 10000;

    // Derive compact workout split pill ("Push A • Next", "Pull A • Live", "Rest", etc.)
    const todayRoutine =
      routines.find((r) => r.dayNumber === profile.currentCycleDay) || routines[0];
    const completedToday = workouts.some(
      (w) => !w.deleted && (w.completedAt || w.startedAt).slice(0, 10) === todayIso
    );
    let workoutSplit = 'ARC 616 • Next';
    if (activeWorkout) {
      const matchedRoutine = routines.find((r) => r.dayNumber === activeWorkout.dayNumber);
      const label = (
        matchedRoutine?.shortTitle ||
        activeWorkout.routineTitle ||
        `Day ${activeWorkout.dayNumber}`
      )
        .split(/[—–-]/)[0]
        .trim();
      workoutSplit = `${label.slice(0, 12)} • Live`;
    } else if (todayRoutine) {
      const shortLabel = (todayRoutine.shortTitle || todayRoutine.title || `Day ${todayRoutine.dayNumber}`)
        .split(/[—–-]/)[0]
        .trim();
      const isRestDay =
        todayRoutine.category === 'active_recovery' ||
        todayRoutine.category === 'complete_recovery' ||
        todayRoutine.exercises.length === 0;
      if (isRestDay) {
        workoutSplit = isPersonalPplActive ? 'Rest' : `${shortLabel.slice(0, 12)}`;
      } else {
        workoutSplit = `${shortLabel.slice(0, 12)} • ${completedToday ? 'Done' : 'Next'}`;
      }
    }

    const sig = `${caloriesLeft}|${calorieTarget}|${proteinLeft}|${proteinTarget}|${steps}|${dailyStepGoal}|${workoutSplit}`;
    if (lastWidgetSigRef.current === sig) return;
    lastWidgetSigRef.current = sig;

    syncHomeWidget({
      caloriesLeft,
      calorieTarget,
      proteinLeft,
      proteinTarget,
      steps,
      dailyStepGoal,
      workoutSplit,
      timestamp,
      stepsUpdatedAtIso: todayMetric?.stepsUpdatedAt,
    });
  }, [
    activeWorkout,
    bodyMetrics,
    cachedStepsLoaded,
    isPersonalPplActive,
    latestWeightKg,
    needsOnboarding,
    profile,
    ready,
    routines,
    workouts,
  ]);

  const finishActiveWorkout = useCallback(
    async (stepsCompleted?: number) => {
      if (!activeWorkout) return;
      const result = await commitCompletedWorkout(
        activeWorkout,
        profileRef.current,
        personalRecords,
        latestRecovery?.readinessScore,
        stepsCompleted
      );
      setActiveWorkout(null);
      setFocusMode(false);
      stopRestTimer();
      setCompletedSummary({
        session: result.session,
        savedSets: result.savedSets,
        newPRs: result.newPRs,
        nextDayNumber: result.updatedProfile.currentCycleDay,
        nextCycleNumber: result.updatedProfile.currentCycleNumber,
      });
      await reloadAll();
      registerBackgroundSyncIfSupported();
      triggerSync();
    },
    [activeWorkout, latestRecovery?.readinessScore, personalRecords, reloadAll, stopRestTimer, triggerSync]
  );

  const removeWorkoutFromHistory = useCallback(
    async (workoutId: string) => {
      await deleteWorkoutSession(workoutId);
      await reloadAll();
      showToast('Workout removed');
    },
    [reloadAll, showToast]
  );

  const logBodyMetric = useCallback(
    async (metric: Omit<BodyMetric, 'id' | 'version' | 'updatedAt'> & { id?: string }) => {
      await saveBodyMetric(metric);
      await reloadAll();
      registerBackgroundSyncIfSupported();
      showToast('Daily metrics saved locally');
      triggerSync();
    },
    [reloadAll, showToast, triggerSync]
  );

  const upsertDailyCheckIn = useCallback(
    async (
      date: string,
      patch: Partial<Omit<BodyMetric, 'id' | 'version' | 'updatedAt' | 'date'>>,
      options?: { silent?: boolean }
    ) => {
      await upsertDailyBodyMetric(date, patch);
      await reloadAll();
      registerBackgroundSyncIfSupported();
      if (!options?.silent) {
        showToast(`Check-in saved for ${date}`);
      }
      triggerSync();
    },
    [reloadAll, showToast, triggerSync]
  );

  // Zero-touch automatic Health Connect step sync on Android:
  // 1) Reads cached steps from SharedPreferences immediately on startup (instant match with widget, zero flash)
  // 2) Runs silent Health Connect sync on launch, on every foreground resume, and every 5 minutes while open
  const bodyMetricsRef = useRef(bodyMetrics);
  bodyMetricsRef.current = bodyMetrics;
  const latestWeightRef = useRef(latestWeightKg);
  latestWeightRef.current = latestWeightKg;

  const runSilentForegroundStepSync = useCallback(async () => {
    if (!isNativeAndroidPlatform()) return;
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const p = profileRef.current;
    const activeWeight = latestWeightRef.current > 0 ? latestWeightRef.current : p.startingWeightKg;

    const res = await syncTodayStepsFromHealthConnect({
      heightCm: p.heightCm,
      weightKg: activeWeight,
      silentOnly: true,
    });

    if (res.available) {
      setHealthStepsPermissionGranted(res.granted);
    }

    if (res.available && res.granted && res.steps !== null) {
      const existing = bodyMetricsRef.current.find((m) => m.date === todayIso && !m.deleted);
      const nextIso = res.syncedAt || new Date().toISOString();
      if (!existing || existing.steps !== res.steps || existing.stepsSource !== 'health_connect') {
        await upsertDailyCheckIn(
          todayIso,
          {
            steps: res.steps,
            stepsSource: 'health_connect',
            stepsUpdatedAt: nextIso,
          },
          { silent: true }
        );
      }
    }
  }, [upsertDailyCheckIn]);

  const connectHealthSteps = useCallback(async () => {
    if (!isNativeAndroidPlatform()) return;
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const p = profileRef.current;
    const activeWeight = latestWeightRef.current > 0 ? latestWeightRef.current : p.startingWeightKg;

    const res = await syncTodayStepsFromHealthConnect({
      heightCm: p.heightCm,
      weightKg: activeWeight,
      silentOnly: false,
    });
    if (res.available) {
      setHealthStepsPermissionGranted(res.granted);
    }
    if (res.available && res.granted && res.steps !== null) {
      await upsertDailyCheckIn(
        todayIso,
        {
          steps: res.steps,
          stepsSource: 'health_connect',
          stepsUpdatedAt: res.syncedAt || new Date().toISOString(),
        },
        { silent: true }
      );
      showToast('Auto-sync enabled with Health Connect');
    } else if (res.reason) {
      showToast(res.reason);
    }
  }, [showToast, upsertDailyCheckIn]);

  useEffect(() => {
    if (!isNativeAndroidPlatform() || !ready || needsOnboarding) return;

    let cancelled = false;

    const hydrateAndStartAutoSync = async () => {
      // Step 1: Hydrate cached steps written by StepSyncWorker in SharedPreferences immediately
      try {
        const cached = await getCachedWidgetSteps();
        const now = new Date();
        const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
          now.getDate()
        ).padStart(2, '0')}`;

        if (!cancelled && cached && cached.hasSteps && cached.stepsDate === todayIso) {
          const existing = bodyMetricsRef.current.find((m) => m.date === todayIso && !m.deleted);
          const existingSteps = Math.max(0, Math.round(existing?.steps || 0));
          if (cached.steps > existingSteps || !existing?.stepsUpdatedAt) {
            await upsertDailyBodyMetric(todayIso, {
              steps: Math.max(cached.steps, existingSteps),
              stepsSource: 'health_connect',
              stepsUpdatedAt: cached.updatedAtIso || now.toISOString(),
            });
            if (!cancelled) {
              await reloadAll();
            }
          }
        }
      } catch {
        // Ignore bridge error on older APKs
      } finally {
        if (!cancelled) setCachedStepsLoaded(true);
      }

      if (cancelled) return;

      // Step 2: Check availability & run live Health Connect read on launch
      const avail = await checkHealthStepsAvailability();
      if (!cancelled && avail.available) {
        setHealthStepsPermissionGranted(avail.granted);
      }
      if (!cancelled) {
        await runSilentForegroundStepSync();
      }
    };

    hydrateAndStartAutoSync();

    // Step 3: Automatically sync whenever app returns to foreground
    const stateListenerPromise = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive && !cancelled) {
        runSilentForegroundStepSync();
      }
    });

    // Step 4: Automatically sync every 5 minutes while app remains open in the foreground
    const foregroundInterval = setInterval(() => {
      if (!cancelled && document.visibilityState === 'visible') {
        runSilentForegroundStepSync();
      }
    }, 5 * 60 * 1000);

    return () => {
      cancelled = true;
      clearInterval(foregroundInterval);
      stateListenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [needsOnboarding, ready, reloadAll, runSilentForegroundStepSync]);

  const removeBodyMetric = useCallback(
    async (id: string) => {
      await deleteBodyMetric(id);
      await reloadAll();
      showToast('Metric entry deleted');
    },
    [reloadAll, showToast]
  );

  const logRecovery = useCallback(
    async (entry: Omit<RecoveryEntry, 'id' | 'version' | 'updatedAt'> & { id?: string }) => {
      await saveRecoveryEntry(entry);
      await reloadAll();
      registerBackgroundSyncIfSupported();
      showToast(`Readiness logged: ${entry.readinessScore}%`);
      triggerSync();
    },
    [reloadAll, showToast, triggerSync]
  );

  const addProgressPhoto = useCallback(
    async (photo: Omit<ProgressPhoto, 'id' | 'version' | 'updatedAt'>) => {
      await saveProgressPhoto(photo);
      await reloadAll();
      showToast('Progress photo Drive reference saved');
      triggerSync();
    },
    [reloadAll, showToast, triggerSync]
  );

  const removeProgressPhoto = useCallback(
    async (id: string) => {
      await deleteProgressPhoto(id);
      await reloadAll();
      showToast('Photo reference removed');
    },
    [reloadAll, showToast]
  );

  // Strictly local IndexedDB progress photo vault — NEVER synced to Supabase
  const addLocalProgressPhoto = useCallback(
    async (photo: Omit<LocalProgressPhoto, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) => {
      const saved = await saveLocalProgressPhoto(photo);
      await reloadAll();
      showToast('Photo saved privately on device');
      return saved;
    },
    [reloadAll, showToast]
  );

  const removeLocalProgressPhoto = useCallback(
    async (id: string) => {
      await deleteLocalProgressPhoto(id);
      await reloadAll();
      showToast('Photo deleted from device');
    },
    [reloadAll, showToast]
  );

  const logBodyMeasurement = useCallback(
    async (measurement: Omit<BodyMeasurement, 'id' | 'version' | 'updatedAt'> & { id?: string }) => {
      const saved = await saveBodyMeasurement(measurement);
      await reloadAll();
      registerBackgroundSyncIfSupported();
      showToast('Measurement saved');
      triggerSync();
      return saved;
    },
    [reloadAll, showToast, triggerSync]
  );

  const removeBodyMeasurement = useCallback(
    async (id: string) => {
      await deleteBodyMeasurement(id);
      await reloadAll();
      showToast('Measurement removed');
      triggerSync();
    },
    [reloadAll, showToast, triggerSync]
  );

  const upsertVitalProfile = useCallback(
    async (
      vitalProfile: Omit<VitalProfile, 'id' | 'version' | 'updatedAt' | 'createdAt'> & {
        id?: string;
        createdAt?: string;
      }
    ) => {
      const saved = await saveVitalProfile(vitalProfile);
      await reloadAll();
      registerBackgroundSyncIfSupported();
      triggerSync();
      return saved;
    },
    [reloadAll, triggerSync]
  );

  const removeVitalProfile = useCallback(
    async (id: string) => {
      await deleteVitalProfile(id);
      await reloadAll();
      showToast('Vitals profile removed');
      triggerSync();
    },
    [reloadAll, showToast, triggerSync]
  );

  const addVitalEntry = useCallback(
    async (entry: Omit<VitalEntry, 'id' | 'version' | 'updatedAt'>) => {
      const saved = await saveVitalEntry(entry);
      await reloadAll();
      registerBackgroundSyncIfSupported();
      showToast('Vitals reading saved');
      triggerSync();
      return saved;
    },
    [reloadAll, showToast, triggerSync]
  );

  const removeVitalEntry = useCallback(
    async (id: string) => {
      await deleteVitalEntry(id);
      await reloadAll();
      showToast('Reading removed');
      triggerSync();
    },
    [reloadAll, showToast, triggerSync]
  );

  const handleResolveConflict = useCallback(
    async (conflict: SyncConflict, choice: 'keep_local' | 'keep_remote') => {
      await resolveConflict(conflict, choice);
      await reloadAll();
      showToast(choice === 'keep_local' ? 'Kept local version & queued push' : 'Applied newer server version');
      if (choice === 'keep_local') triggerSync();
    },
    [reloadAll, showToast, triggerSync]
  );

  const applyOAuthSession = useCallback(
    async (user: User) => {
      setAuthUser(user);
      setAuthError(null);
      setAuthStatus('Restoring your profile…');
      try {
        const restored = await restoreAllFromCloud();
        await syncProgramTemplateForEmail(user.email);
        await reloadAll();
        if (restored.ok && restored.count > 0) {
          showToast(`Signed in · restored ${restored.count} records`);
        }
        await triggerSync();
      } finally {
        setAuthStatus(null);
        setAuthLoading(false);
      }
    },
    [reloadAll, showToast, triggerSync]
  );

  const handleSignInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthStatus(null);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        const msg = error.message || 'Could not start Google sign-in';
        setAuthError(msg);
        showToast(msg);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not connect to Google sign-in';
      setAuthError(msg);
      showToast(msg);
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutGoogle();
      setAuthUser(null);
      const reverted = await syncProgramTemplateForEmail(null);
      if (reverted) await reloadAll();
      showToast('Signed out — local data kept safely on device');
    } finally {
      setAuthBusy(false);
    }
  }, [reloadAll, showToast]);

  const handleRestoreFromCloud = useCallback(async () => {
    const res = await restoreAllFromCloud();
    if (res.ok) {
      await syncProgramTemplateForEmail(authUser?.email);
      await reloadAll();
      showToast(res.message);
    }
    return { ok: res.ok, message: res.message };
  }, [authUser?.email, reloadAll, showToast]);

  const handleExportJSON = useCallback(async () => {
    await exportJSONBackup();
    showToast('Exported ARC 616 JSON backup');
  }, [showToast]);

  const handleExportCSV = useCallback(async () => {
    await exportCSVBackup();
    showToast('Exported ARC 616 CSV telemetry');
  }, [showToast]);

  const handleImportJSON = useCallback(
    async (text: string) => {
      const res = await importJSONBackup(text);
      if (res.ok) {
        await reloadAll();
        showToast(res.message);
      }
      return { ok: res.ok, message: res.message };
    },
    [reloadAll, showToast]
  );

  const value: AppContextValue = {
    ready,
    needsOnboarding,
    profile,
    exercises,
    routines,
    workouts,
    sets,
    personalRecords,
    bodyMetrics,
    bodyMeasurements,
    progressPhotos,
    localProgressPhotos,
    recoveryLog,
    vitalProfiles,
    vitalEntries,
    syncLog,
    syncQueue,
    syncConflicts,
    activeWorkout,
    completedSummary,
    clearCompletedSummary: () => setCompletedSummary(null),
    activeTab,
    setActiveTab,
    secondaryView,
    setSecondaryView,
    moreOpen,
    setMoreOpen,
    focusMode,
    setFocusMode,
    authUser,
    isPersonalPplActive,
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
    isStandalonePWA,
    canNativeInstall: Boolean(deferredInstallEvent),
    showInstallPrompt,
    setShowInstallPrompt,
    triggerNativeInstall,
    completeOnboarding,
    resetApp,
    syncStatus,
    lastSyncedAt,
    syncMessage,
    triggerSync: () => triggerSync(),
    handleResolveConflict,
    handleRestoreFromCloud,
    handleExportJSON,
    handleExportCSV,
    handleImportJSON,
    restTimer,
    startRestTimer,
    adjustRestTimer,
    toggleRestTimerPause,
    stopRestTimer,
    setRestTimerExpanded,
    setRestTimerDefaultDuration,
    toggleRestTimerMute,
    updateProfile,
    upsertExercise,
    updateRoutineDay,
    startWorkoutForDay,
    startLightToneWorkout,
    toggleExerciseBodyweightSwap,
    updateActiveWorkout,
    updateSetField,
    addSetToExercise,
    removeSetFromExercise,
    substituteActiveExercise,
    discardActiveWorkout,
    finishActiveWorkout,
    removeWorkoutFromHistory,
    logBodyMetric,
    upsertDailyCheckIn,
    healthStepsPermissionGranted,
    connectHealthSteps,
    removeBodyMetric,
    logRecovery,
    addProgressPhoto,
    removeProgressPhoto,
    addLocalProgressPhoto,
    removeLocalProgressPhoto,
    logBodyMeasurement,
    removeBodyMeasurement,
    upsertVitalProfile,
    removeVitalProfile,
    addVitalEntry,
    removeVitalEntry,
    reloadAll: async () => {
      await reloadAll();
    },
    toast,
    showToast,
    latestWeightKg,
    latestRecovery,
    activeStreak,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
