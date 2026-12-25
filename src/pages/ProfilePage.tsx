import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  Footprints,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Smartphone,
  Trash2,
  Upload,
  User,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PhysiqueComparisonView } from '../components/comparisons/PhysiqueComparisonView';
import {
  isNativeCapacitorApp,
  syncTodayHealthConnectSteps,
} from '../utils/healthSteps';
import {
  ACTIVITY_OPTIONS,
  calculateBMR,
  calculateTDEE,
  fromDisplayWeight,
  getAutoAdjustedCalorieTarget,
  getBodyProfile,
  toDisplayWeight,
} from '../services/calculations';
import { formatRelativeSyncTime } from '../services/supabaseClient';
import { deriveInitials } from '../data/seedProfile';
import { ActivityLevel } from '../types';

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 5.04c1.62 0 3.07.56 4.21 1.64l3.15-3.15C17.45 1.72 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.87 6.16-4.87z"
    />
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-2 3.72-4.94 3.72-8.69z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09A6.97 6.97 0 0 1 5.47 12c0-.73.13-1.43.37-2.09L2.18 7.07A10.97 10.97 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.7-2.87c-.99.67-2.26 1.07-3.58 1.07-2.86 0-5.29-2.27-6.16-4.87l-3.66 2.84C3.99 20.53 7.7 23 12 23z"
    />
  </svg>
);

export const ProfilePage: React.FC = () => {
  const {
    profile,
    bodyMetrics,
    progressPhotos,
    latestWeightKg,
    updateProfile,
    logBodyMetric,
    upsertDailyCheckIn,
    addProgressPhoto,
    removeProgressPhoto,
    resetApp,
    isStandalonePWA,
    setShowInstallPrompt,
    setSecondaryView,
    authUser,
    authBusy,
    handleSignInWithGoogle,
    handleSignOut,
    syncStatus,
    lastSyncedAt,
    handleExportJSON,
    handleImportJSON,
    showToast,
  } = useApp();

  const [unit, setUnit] = useState<'kg' | 'lb'>(profile.defaultUnit || 'kg');
  const [athleteName, setAthleteName] = useState(profile.athleteName);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(profile.avatarDataUrl);
  const [age, setAge] = useState(profile.age || 25);
  const [sex, setSex] = useState<'Male' | 'Female'>(profile.sex === 'Female' ? 'Female' : 'Male');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel || 'moderate');
  const [heightCm, setHeightCm] = useState(profile.heightCm);
  const [startingWeightDisplay, setStartingWeightDisplay] = useState(
    toDisplayWeight(profile.startingWeightKg, profile.defaultUnit || 'kg')
  );
  const [targetWeightDisplay, setTargetWeightDisplay] = useState(
    toDisplayWeight(profile.targetWeightKg, profile.defaultUnit || 'kg')
  );
  const [targetDate, setTargetDate] = useState(profile.targetDate);
  const [dailyCalorieTarget, setDailyCalorieTarget] = useState(profile.dailyCalorieTarget);
  const [proteinTargetMin, setProteinTargetMin] = useState(profile.proteinTargetMin);
  const [autoAdjustCalories, setAutoAdjustCalories] = useState(profile.autoAdjustCalories);
  const [dailyStepGoal, setDailyStepGoal] = useState(profile.dailyStepGoal || 10000);
  const [weekdayStepTarget, setWeekdayStepTarget] = useState(profile.weekdayStepTarget);
  const [weekendStepTarget, setWeekendStepTarget] = useState(profile.weekendStepTarget);

  const [mDate, setMDate] = useState(new Date().toISOString().slice(0, 10));
  const [mWeight, setMWeight] = useState(
    toDisplayWeight(latestWeightKg || profile.startingWeightKg, profile.defaultUnit || 'kg')
  );
  const [mWaist, setMWaist] = useState('');
  const [mChest, setMChest] = useState('');
  const [mArms, setMArms] = useState('');
  const [mThighs, setMThighs] = useState('');
  const [mCalves, setMCalves] = useState('');

  const [photoPose, setPhotoPose] = useState<'front' | 'side' | 'back' | 'arms_double_bicep'>('front');
  const [driveUrl, setDriveUrl] = useState('');
  const [photoNotes, setPhotoNotes] = useState('');

  const [confirmReset, setConfirmReset] = useState(false);
  const [syncingSteps, setSyncingSteps] = useState(false);
  const [stepsSyncedCount, setStepsSyncedCount] = useState<number | null>(null);
  const isNativeApp = isNativeCapacitorApp();
  const photoInputRef = useRef<HTMLInputElement>(null);
  const backupFileRef = useRef<HTMLInputElement>(null);

  const handleSyncHealthSteps = async () => {
    if (!isNativeApp || syncingSteps) return;
    setSyncingSteps(true);
    try {
      const res = await syncTodayHealthConnectSteps({
        heightCm: profile.heightCm,
        weightKg: liveWeightKg,
      });
      if (res.available && res.steps !== null) {
        await upsertDailyCheckIn(todayIso, {
          steps: res.steps,
          stepsSource: 'health_connect',
          stepsUpdatedAt: res.syncedAt || new Date().toISOString(),
        });
        setStepsSyncedCount(res.steps);
        showToast(`Synced ${res.steps.toLocaleString()} steps from Health Connect`);
      } else {
        showToast(res.reason || 'Health Connect step sync unavailable');
      }
    } finally {
      setSyncingSteps(false);
    }
  };

  const onBackupImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await handleImportJSON(text);
    showToast(res.message);
    e.target.value = '';
  };

  const liveWeightKg = latestWeightKg > 0 ? latestWeightKg : fromDisplayWeight(startingWeightDisplay, unit);
  const liveBMR = useMemo(() => calculateBMR(liveWeightKg, heightCm, age, sex), [age, heightCm, liveWeightKg, sex]);
  const liveTDEE = useMemo(() => calculateTDEE(liveBMR, activityLevel), [activityLevel, liveBMR]);
  const bodyProfile = useMemo(() => getBodyProfile(liveWeightKg, heightCm, liveBMR), [heightCm, liveBMR, liveWeightKg]);
  const adjustedCal = getAutoAdjustedCalorieTarget(
    {
      ...profile,
      dailyCalorieTarget,
      autoAdjustCalories,
      startingWeightKg: fromDisplayWeight(startingWeightDisplay, unit),
    },
    liveWeightKg
  );

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        ctx.drawImage(
          img,
          (img.width - minSide) / 2,
          (img.height - minSide) / 2,
          minSide,
          minSide,
          0,
          0,
          128,
          128
        );
        setAvatarDataUrl(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const switchUnit = (nextUnit: 'kg' | 'lb') => {
    if (nextUnit === unit) return;
    const startKg = fromDisplayWeight(startingWeightDisplay, unit);
    const targetKg = fromDisplayWeight(targetWeightDisplay, unit);
    const mKg = fromDisplayWeight(mWeight, unit);
    setUnit(nextUnit);
    setStartingWeightDisplay(toDisplayWeight(startKg, nextUnit));
    setTargetWeightDisplay(toDisplayWeight(targetKg, nextUnit));
    setMWeight(toDisplayWeight(mKg, nextUnit));
  };

  const saveProfileForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = athleteName.trim() || 'Athlete';
    await updateProfile({
      athleteName: cleanName,
      avatarInitials: deriveInitials(cleanName),
      avatarDataUrl,
      defaultUnit: unit,
      age,
      sex,
      activityLevel,
      heightCm,
      startingWeightKg: fromDisplayWeight(startingWeightDisplay, unit),
      targetWeightKg: fromDisplayWeight(targetWeightDisplay, unit),
      targetDate,
      dailyCalorieTarget,
      proteinTargetMin,
      proteinTargetMax: Math.round(proteinTargetMin * 1.1),
      autoAdjustCalories,
      dailyStepGoal: Math.max(1000, dailyStepGoal || 10000),
      weekdayStepTarget,
      weekendStepTarget,
    });
  };

  const handleLogMetric = async (e: React.FormEvent) => {
    e.preventDefault();
    await logBodyMetric({
      date: mDate,
      weightKg: fromDisplayWeight(mWeight, unit),
      waistCm: mWaist ? parseFloat(mWaist) : undefined,
      chestCm: mChest ? parseFloat(mChest) : undefined,
      armsCm: mArms ? parseFloat(mArms) : undefined,
      thighsCm: mThighs ? parseFloat(mThighs) : undefined,
      calvesCm: mCalves ? parseFloat(mCalves) : undefined,
    });
    setMWaist('');
    setMChest('');
    setMArms('');
    setMThighs('');
    setMCalves('');
  };

  const handleAddPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driveUrl.trim()) return;
    const match = driveUrl.match(/\/d\/([a-zA-Z0-9_-]+)/) || driveUrl.match(/id=([a-zA-Z0-9_-]+)/);
    const driveFileId = match ? match[1] : driveUrl.trim().slice(0, 32);
    await addProgressPhoto({
      date: new Date().toISOString().slice(0, 10),
      pose: photoPose,
      weightKg: latestWeightKg,
      driveFileId,
      driveUrl: driveUrl.trim(),
      notes: photoNotes.trim() || undefined,
    });
    setDriveUrl('');
    setPhotoNotes('');
  };

  const todayIso = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  })();
  const todayMetric = bodyMetrics.find((m) => m.date === todayIso && !m.deleted);
  const todayMeals = todayMetric?.meals || [];
  const todayMealKcal =
    todayMeals.length > 0
      ? todayMeals.reduce((s, m) => s + (m.calories || 0), 0)
      : todayMetric?.caloriesConsumed || 0;
  const todayMealProtein =
    todayMeals.length > 0
      ? todayMeals.reduce((s, m) => s + (m.protein || 0), 0)
      : todayMetric?.proteinGrams || 0;

  const initials = deriveInitials(athleteName);

  return (
    <div className="space-y-4">
      {/* Biometric Profile Card (#14181B) */}
      <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">BIOMETRIC PROFILE</div>
            <div className="text-base font-semibold text-white mt-0.5">
              Body Profile: <span className="text-[#9CC8BA]">{bodyProfile.label}</span>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#1E2328] text-xs font-medium text-[#9CC8BA] tabular-nums shrink-0">
            BMI {bodyProfile.bmi || '—'}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2 tabular-nums">
          <div className="rounded-xl bg-[#1E2328] px-2.5 py-2">
            <div className="text-[10px] text-[#838D96]">Height</div>
            <div className="text-xs font-semibold text-white mt-0.5">{heightCm ? `${heightCm} cm` : '—'}</div>
          </div>
          <div className="rounded-xl bg-[#1E2328] px-2.5 py-2">
            <div className="text-[10px] text-[#838D96]">Age</div>
            <div className="text-xs font-semibold text-white mt-0.5">{age || '—'}</div>
          </div>
          <div className="rounded-xl bg-[#1E2328] px-2.5 py-2">
            <div className="text-[10px] text-[#838D96]">Sex</div>
            <div className="text-xs font-semibold text-white mt-0.5">{sex}</div>
          </div>
          <div className="rounded-xl bg-[#1E2328] px-2.5 py-2">
            <div className="text-[10px] text-[#838D96]">Activity</div>
            <div className="text-xs font-semibold text-white mt-0.5 truncate">
              {ACTIVITY_OPTIONS.find((a) => a.id === activityLevel)?.shortLabel || 'Moderate'}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#1E2328] text-xs text-[#838D96] tabular-nums">
          <span>BMR {liveBMR > 0 ? `${liveBMR.toLocaleString()} kcal` : '—'}</span>
          <span>TDEE {liveTDEE > 0 ? `${liveTDEE.toLocaleString()} kcal` : '—'}</span>
          <span className="text-[#9CC8BA]">Target {adjustedCal} kcal</span>
        </div>
      </div>

      {/* Clean Google Account & Invisible Sync Card (#14181B) */}
      <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">ACCOUNT</div>
            <div className="text-base font-semibold text-white mt-0.5">
              {authUser ? authUser.email || 'Google Account Connected' : 'Sign in to sync across devices'}
            </div>
          </div>
          {authUser && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1E2328] text-[11px] font-medium text-[#9CC8BA] shrink-0">
              <CheckCircle2 className="w-3 h-3" />
              {syncStatus === 'SYNCING'
                ? 'Syncing'
                : syncStatus === 'OFFLINE (LOCAL)'
                ? 'Offline'
                : lastSyncedAt
                ? `Synced (${formatRelativeSyncTime(lastSyncedAt)})`
                : 'Synced'}
            </span>
          )}
        </div>

        {authUser ? (
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.05]">
            <p className="text-xs text-[#838D96]">
              Automatic background backup is active for your workouts, check-ins, and reviews.
            </p>
            <button
              type="button"
              disabled={authBusy}
              onClick={handleSignOut}
              className="min-h-[38px] px-3 rounded-xl bg-[#1E2328] text-xs font-medium text-[#838D96] hover:text-white flex items-center gap-1.5 shrink-0 active:scale-[0.98] disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign out
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-[#838D96] leading-relaxed">
              Your logs stay offline-first on this device. Sign in with Google once to back up and restore silently across phones.
            </p>
            <button
              type="button"
              disabled={authBusy}
              onClick={handleSignInWithGoogle}
              data-testid="google-signin-btn"
              className="w-full min-h-[46px] rounded-xl bg-[#1E2328] border border-white/[0.08] text-sm font-medium text-white flex items-center justify-center gap-2.5 active:scale-[0.98] transition-transform duration-100 ease-out disabled:opacity-50"
            >
              <GoogleMark />
              {authBusy ? 'Connecting…' : 'Sign in with Google'}
            </button>
          </div>
        )}

        {/* Local File Backup (Offline JSON Export / Import) */}
        <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-white/[0.05]">
          <button
            type="button"
            onClick={handleExportJSON}
            className="min-h-[40px] rounded-xl bg-[#1E2328] text-xs font-medium text-white flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <Download className="w-3.5 h-3.5 text-[#9CC8BA]" /> Export JSON
          </button>
          <button
            type="button"
            onClick={() => backupFileRef.current?.click()}
            className="min-h-[40px] rounded-xl bg-[#1E2328] text-xs font-medium text-white flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <Upload className="w-3.5 h-3.5 text-[#9CC8BA]" /> Import JSON
          </button>
          <input ref={backupFileRef} type="file" accept="application/json" className="hidden" onChange={onBackupImport} />
        </div>
      </div>

      {/* Health Connect Automatic Step Sync (Native Android with clean web fallback) */}
      <div
        data-testid="health-connect-steps-card"
        className="rounded-[20px] arc-card p-4 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center shrink-0">
            <Footprints className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#F2F4F5]">Health Connect Steps</div>
            <div className="text-xs text-[#838D96] truncate tabular-nums">
              {isNativeApp
                ? stepsSyncedCount !== null
                  ? `${stepsSyncedCount.toLocaleString()} steps synced today`
                  : 'Sync today’s step count automatically from Android'
                : 'Manual mode on web — log steps in Daily Check-In'}
            </div>
          </div>
        </div>

        {isNativeApp ? (
          <button
            type="button"
            disabled={syncingSteps}
            onClick={handleSyncHealthSteps}
            data-testid="sync-health-steps-btn"
            className="min-h-[36px] px-3.5 rounded-full bg-[#9CC8BA]/12 text-[#9CC8BA] border border-[#9CC8BA]/20 text-xs font-medium inline-flex items-center gap-1.5 shrink-0 arc-press disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingSteps ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            {syncingSteps ? 'Syncing…' : stepsSyncedCount !== null ? 'Steps synced' : 'Sync Steps'}
          </button>
        ) : (
          <span className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.06] text-[10px] font-medium text-[#838D96] shrink-0">
            Manual mode on web
          </span>
        )}
      </div>

      {/* Edit Profile Form */}
      <form onSubmit={saveProfileForm} className="arc-panel rounded-2xl p-4 space-y-3.5">
        <h2 className="text-base font-semibold text-white">Edit Profile & Targets</h2>

        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className="relative w-14 h-14 rounded-full bg-obsidian-elevated border border-white/10 flex items-center justify-center overflow-hidden shrink-0"
            aria-label="Change avatar photo"
          >
            {avatarDataUrl ? (
              <img src={avatarDataUrl} alt="" className="w-full h-full object-cover" />
            ) : initials ? (
              <span className="text-base font-semibold text-white">{initials}</span>
            ) : (
              <User className="w-6 h-6 text-titanium" />
            )}
            <span className="absolute bottom-0 inset-x-0 bg-obsidian/75 py-0.5 flex justify-center">
              <Camera className="w-3 h-3 text-arc-cyan" />
            </span>
          </button>
          <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />

          <div className="flex-1 grid grid-cols-2 gap-2">
            {(['kg', 'lb'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => switchUnit(u)}
                className={`min-h-[42px] rounded-xl text-xs font-medium border ${
                  unit === u
                    ? 'bg-arc-cyan text-ink-dark border-arc-cyan font-semibold'
                    : 'bg-obsidian-elevated border-white/[0.06] text-titanium'
                }`}
              >
                {u === 'kg' ? 'Kilograms (kg)' : 'Pounds (lb)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <label className="col-span-2 space-y-1">
            <span className="text-titanium">Name</span>
            <input
              value={athleteName}
              onChange={(e) => setAthleteName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white focus:outline-none focus:border-arc-cyan"
            />
          </label>
          <label className="space-y-1">
            <span className="text-titanium">Age</span>
            <input
              type="number"
              min={13}
              max={100}
              value={age}
              onChange={(e) => setAge(Number(e.target.value) || 25)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-titanium">Biological Sex</span>
            <select
              value={sex}
              onChange={(e) => setSex(e.target.value as 'Male' | 'Female')}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </label>
          <label className="col-span-2 space-y-1">
            <span className="text-titanium">Activity Level</span>
            <select
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white"
            >
              {ACTIVITY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} — {opt.description}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-titanium">Start Weight ({unit})</span>
            <input
              type="number"
              step="0.1"
              value={startingWeightDisplay}
              onChange={(e) => setStartingWeightDisplay(parseFloat(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-titanium">Target Weight ({unit})</span>
            <input
              type="number"
              step="0.1"
              value={targetWeightDisplay}
              onChange={(e) => setTargetWeightDisplay(parseFloat(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-arc-cyan tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-titanium">Height (cm)</span>
            <input
              type="number"
              value={heightCm}
              onChange={(e) => setHeightCm(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-titanium">Target Date</span>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-titanium">Daily Calories</span>
            <input
              type="number"
              step="50"
              value={dailyCalorieTarget}
              onChange={(e) => setDailyCalorieTarget(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-titanium">Daily Protein (g)</span>
            <input
              type="number"
              step="5"
              value={proteinTargetMin}
              onChange={(e) => setProteinTargetMin(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white tabular-nums"
            />
          </label>
          <label className="col-span-2 space-y-1">
            <span className="text-titanium">Daily Step Goal (Ring & Analytics Target)</span>
            <input
              type="number"
              step="500"
              min={1000}
              value={dailyStepGoal}
              onChange={(e) => setDailyStepGoal(Number(e.target.value) || 10000)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-[#9CC8BA] font-semibold tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-titanium">Weekday Steps</span>
            <input
              type="number"
              step="500"
              value={weekdayStepTarget}
              onChange={(e) => setWeekdayStepTarget(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-titanium">Weekend Steps</span>
            <input
              type="number"
              step="500"
              value={weekendStepTarget}
              onChange={(e) => setWeekendStepTarget(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-sm text-white tabular-nums"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => setAutoAdjustCalories((v) => !v)}
          className={`w-full min-h-[44px] px-3.5 rounded-xl border text-xs flex items-center justify-between ${
            autoAdjustCalories
              ? 'bg-obsidian-elevated border-arc-cyan/40 text-arc-cyan'
              : 'bg-obsidian-elevated border-white/[0.06] text-titanium'
          }`}
        >
          <span>Auto-adjust calorie ceiling as weight drops</span>
          <strong className="font-semibold">{autoAdjustCalories ? 'On' : 'Off'}</strong>
        </button>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl bg-arc-cyan text-ink-dark font-semibold text-sm flex items-center justify-center gap-2"
        >
          <Save className="w-4 h-4" /> Save Profile
        </button>
      </form>

      {/* Body Tape Measurements */}
      <form onSubmit={handleLogMetric} className="arc-panel rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-arc-cyan" /> Body Measurements
          </h3>
          <input
            type="date"
            value={mDate}
            onChange={(e) => setMDate(e.target.value)}
            className="min-h-[36px] px-2.5 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-xs text-white tabular-nums"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
          <label className="space-y-1">
            <span className="text-[11px] text-arc-cyan">Weight ({unit}) *</span>
            <input
              type="number"
              step="0.1"
              required
              value={mWeight}
              onChange={(e) => setMWeight(parseFloat(e.target.value) || 0)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian-elevated border border-arc-cyan/35 text-white text-center font-semibold"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-titanium">Waist (cm)</span>
            <input
              type="number"
              step="0.1"
              value={mWaist}
              onChange={(e) => setMWaist(e.target.value)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-white text-center"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-titanium">Arms (cm)</span>
            <input
              type="number"
              step="0.1"
              value={mArms}
              onChange={(e) => setMArms(e.target.value)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-white text-center"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-titanium">Chest (cm)</span>
            <input
              type="number"
              step="0.1"
              value={mChest}
              onChange={(e) => setMChest(e.target.value)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-white text-center"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-titanium">Thighs (cm)</span>
            <input
              type="number"
              step="0.1"
              value={mThighs}
              onChange={(e) => setMThighs(e.target.value)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-white text-center"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-titanium">Calves (cm)</span>
            <input
              type="number"
              step="0.1"
              value={mCalves}
              onChange={(e) => setMCalves(e.target.value)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-white text-center"
            />
          </label>
        </div>

        <button
          type="submit"
          className="w-full min-h-[46px] rounded-xl bg-obsidian-elevated border border-arc-cyan/35 text-arc-cyan font-semibold text-sm flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Save Measurements
        </button>
      </form>

      <PhysiqueComparisonView metrics={bodyMetrics} />

      {/* Direct Link to Full Meals Logger (Replaces old Custom Meal Template) */}
      <button
        type="button"
        onClick={() => setSecondaryView('meals')}
        className="w-full rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-transform duration-100 ease-out"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#1E2328] flex items-center justify-center shrink-0">
            <Utensils className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white">Meals</div>
            <div className="text-xs text-[#838D96] tabular-nums truncate">
              {todayMeals.length > 0
                ? `${todayMeals.length} ${todayMeals.length === 1 ? 'meal' : 'meals'} · ${todayMealKcal} kcal · ${todayMealProtein}g P today`
                : 'Log meals, calories & macros with Indian presets'}
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#838D96] shrink-0" strokeWidth={1.75} />
      </button>

      {/* Progress Photos (Drive Refs) */}
      <form onSubmit={handleAddPhoto} className="arc-panel rounded-2xl p-4 space-y-2.5">
        <div>
          <h3 className="text-base font-semibold text-white flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-arc-cyan" /> Progress Photos (Drive Refs)
          </h3>
          <p className="text-xs text-titanium mt-0.5">
            Stores only private Google Drive links & metadata in <code>PROGRESS_PHOTOS</code>.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <select
            value={photoPose}
            onChange={(e) => setPhotoPose(e.target.value as 'front' | 'side' | 'back' | 'arms_double_bicep')}
            className="min-h-[44px] px-2 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-xs text-white"
          >
            <option value="front">Front</option>
            <option value="side">Side</option>
            <option value="back">Back</option>
            <option value="arms_double_bicep">Double Bi</option>
          </select>
          <input
            type="url"
            value={driveUrl}
            onChange={(e) => setDriveUrl(e.target.value)}
            placeholder="https://drive.google.com/file/d/..."
            className="col-span-2 min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-xs text-white"
          />
        </div>
        <div className="flex gap-2">
          <input
            value={photoNotes}
            onChange={(e) => setPhotoNotes(e.target.value)}
            placeholder="Notes"
            className="flex-1 min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-xs text-white"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-arc-cyan text-ink-dark font-semibold text-xs"
          >
            Save
          </button>
        </div>
        {progressPhotos.length > 0 && (
          <div className="divide-y divide-white/[0.06] pt-1">
            {progressPhotos.map((p) => (
              <div key={p.id} className="py-2 flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <div className="text-white tabular-nums">
                    {p.date} · {p.pose}
                  </div>
                  <div className="text-titanium truncate">{p.notes || p.driveFileId}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={p.driveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-9 h-9 rounded-lg bg-obsidian-elevated flex items-center justify-center text-arc-cyan"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => removeProgressPhoto(p.id)}
                    className="w-9 h-9 rounded-lg bg-obsidian-elevated flex items-center justify-center text-stark-crimson"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </form>

      {/* Install App Re-Trigger */}
      {!isStandalonePWA && (
        <div className="arc-panel rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-obsidian-elevated flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-arc-cyan" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">Install ARC 616</div>
              <div className="text-xs text-titanium truncate">Add to Home Screen for standalone offline launch</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowInstallPrompt(true)}
            className="min-h-[40px] px-3.5 rounded-full bg-arc-cyan text-ink-dark font-semibold text-xs shrink-0"
          >
            Install
          </button>
        </div>
      )}

      {/* Reset App Data */}
      <div className="arc-panel-crimson rounded-2xl p-4 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-white flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-stark-crimson" /> Reset App Data
          </div>
          <p className="text-xs text-titanium mt-0.5">
            Clears local IndexedDB records and restarts blank onboarding.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          data-testid="reset-app-btn"
          className="min-h-[42px] px-3.5 rounded-xl bg-stark-crimson/20 border border-stark-crimson/50 text-rose-200 text-xs font-semibold flex items-center gap-1.5 shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>

      {confirmReset && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm arc-panel rounded-2xl p-5 space-y-4">
            <h3 className="text-lg font-semibold text-white">Reset all local data?</h3>
            <p className="text-xs text-titanium leading-relaxed">
              This erases your local profile, workouts, and check-ins on this device and restarts onboarding.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[46px] rounded-xl bg-obsidian-elevated text-xs font-semibold text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmReset(false);
                  await resetApp();
                }}
                className="min-h-[46px] rounded-xl bg-stark-crimson text-white text-xs font-semibold"
              >
                Erase & Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
