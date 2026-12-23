import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  CloudDownload,
  Copy,
  Database,
  Download,
  ExternalLink,
  PlugZap,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  User,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DietComparisonView } from '../components/comparisons/DietComparisonView';
import { PhysiqueComparisonView } from '../components/comparisons/PhysiqueComparisonView';
import {
  ACTIVITY_OPTIONS,
  calculateBMR,
  calculateTDEE,
  fromDisplayWeight,
  getAutoAdjustedCalorieTarget,
  getBodyProfile,
  toDisplayWeight,
} from '../services/calculations';
import {
  formatRelativeSyncTime,
  getSupabaseConfig,
  saveSupabaseConfig,
} from '../services/supabaseClient';
import { deriveInitials } from '../data/seedProfile';
import { generateUUID } from '../db/database';
import { ActivityLevel } from '../types';

export const ProfilePage: React.FC = () => {
  const {
    profile,
    bodyMetrics,
    progressPhotos,
    latestWeightKg,
    updateProfile,
    logBodyMetric,
    addProgressPhoto,
    removeProgressPhoto,
    loadDemoTelemetry,
    resetApp,
    isStandalonePWA,
    setShowInstallPrompt,
    syncStatus,
    lastSyncedAt,
    syncQueue,
    triggerSync,
    handleTestSupabase,
    handleRestoreFromCloud,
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

  const [mealName, setMealName] = useState('');
  const [mealItems, setMealItems] = useState('');
  const [mealCal, setMealCal] = useState('');
  const [mealProt, setMealProt] = useState('');

  const [photoPose, setPhotoPose] = useState<'front' | 'side' | 'back' | 'arms_double_bicep'>('front');
  const [driveUrl, setDriveUrl] = useState('');
  const [photoNotes, setPhotoNotes] = useState('');

  const [confirmReset, setConfirmReset] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const backupFileRef = useRef<HTMLInputElement>(null);

  // Inline Supabase Cloud Sync state
  const initialSupa = useMemo(() => getSupabaseConfig(), []);
  const [sbUrl, setSbUrl] = useState(initialSupa.supabaseUrl);
  const [sbKey, setSbKey] = useState(initialSupa.supabaseAnonKey);
  const [sbProfileId, setSbProfileId] = useState(initialSupa.syncProfileId);
  const [sbBusy, setSbBusy] = useState(false);
  const [sbCopied, setSbCopied] = useState(false);
  const [sbFeedback, setSbFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const persistSupa = () =>
    saveSupabaseConfig({
      supabaseUrl: sbUrl,
      supabaseAnonKey: sbKey,
      syncProfileId: sbProfileId,
    });

  const copySyncId = async () => {
    try {
      await navigator.clipboard.writeText(sbProfileId);
      setSbCopied(true);
      showToast('Sync Profile ID copied');
      setTimeout(() => setSbCopied(false), 1800);
    } catch {
      showToast('Select and copy manually');
    }
  };

  const runTestConn = async () => {
    setSbBusy(true);
    setSbFeedback(null);
    const saved = persistSupa();
    const res = await handleTestSupabase(saved);
    setSbFeedback({ ok: res.ok, text: res.message });
    setSbBusy(false);
  };

  const runSyncNow = async () => {
    setSbBusy(true);
    setSbFeedback(null);
    persistSupa();
    await triggerSync();
    setSbBusy(false);
  };

  const runRestoreCloud = async () => {
    setSbBusy(true);
    setSbFeedback(null);
    persistSupa();
    const res = await handleRestoreFromCloud();
    setSbFeedback({ ok: res.ok, text: res.message });
    setSbBusy(false);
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

  const handleAddMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealName.trim()) return;
    const nextMeal = {
      id: generateUUID(),
      name: mealName.trim(),
      items: mealItems.trim() || 'Custom meal',
      calories: parseInt(mealCal, 10) || 0,
      proteinGrams: parseInt(mealProt, 10) || 0,
      carbsGrams: 0,
      fatGrams: 0,
    };
    await updateProfile({ dietTemplate: [...profile.dietTemplate, nextMeal] });
    setMealName('');
    setMealItems('');
    setMealCal('');
    setMealProt('');
  };

  const removeMeal = async (mealId: string) => {
    await updateProfile({ dietTemplate: profile.dietTemplate.filter((m) => m.id !== mealId) });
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

  const toggleDietSwap = async (swapId: string) => {
    const updated = profile.dietSwaps.map((s) => (s.id === swapId ? { ...s, enabled: !s.enabled } : s));
    await updateProfile({ dietSwaps: updated });
  };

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

      {/* Inline Supabase Cloud Sync Section (#14181B) */}
      <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96] flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-[#9CC8BA]" /> SUPABASE CLOUD SYNC
            </div>
            <div className="text-xs text-[#838D96] mt-1 tabular-nums">
              Status:{' '}
              <span className={syncStatus === 'SYNC ERROR' ? 'text-[#D95F5F]' : 'text-[#9CC8BA]'}>
                {syncStatus === 'SYNCED'
                  ? `Synced (${formatRelativeSyncTime(lastSyncedAt)})`
                  : `${syncStatus}${lastSyncedAt ? ` · ${formatRelativeSyncTime(lastSyncedAt)}` : ''}`}
              </span>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#1E2328] text-[11px] text-[#838D96] tabular-nums">
            {syncQueue.length} queued
          </span>
        </div>

        <div className="space-y-2.5">
          <label className="block space-y-1">
            <span className="text-[11px] text-[#838D96]">Supabase Project URL</span>
            <input
              type="url"
              value={sbUrl}
              onChange={(e) => setSbUrl(e.target.value)}
              placeholder="https://your-project.supabase.co"
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#1E2328] border border-white/[0.06] text-xs text-white focus:outline-none focus:border-[#9CC8BA]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] text-[#838D96]">Publishable / Anon Key</span>
            <input
              type="password"
              value={sbKey}
              onChange={(e) => setSbKey(e.target.value)}
              placeholder="sb_publishable_..."
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#1E2328] border border-white/[0.06] text-xs text-white focus:outline-none focus:border-[#9CC8BA]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] text-[#838D96]">Sync Profile ID</span>
            <div className="flex gap-2">
              <input
                type="text"
                value={sbProfileId}
                onChange={(e) => setSbProfileId(e.target.value)}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#1E2328] border border-white/[0.06] text-xs text-white tabular-nums focus:outline-none focus:border-[#9CC8BA]"
              />
              <button
                type="button"
                onClick={copySyncId}
                className="min-h-[42px] px-3 rounded-xl bg-[#1E2328] text-xs font-medium text-[#9CC8BA] flex items-center gap-1 shrink-0 active:scale-[0.98]"
              >
                {sbCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {sbCopied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-0.5">
          <button
            type="button"
            disabled={sbBusy}
            onClick={runTestConn}
            className="min-h-[42px] rounded-xl bg-[#1E2328] text-white text-xs font-medium flex items-center justify-center gap-1 active:scale-[0.98] disabled:opacity-50"
          >
            <PlugZap className="w-3.5 h-3.5 text-[#9CC8BA]" /> Test
          </button>
          <button
            type="button"
            disabled={sbBusy || syncStatus === 'SYNCING'}
            onClick={runSyncNow}
            className="min-h-[42px] rounded-xl bg-[#1E2328] border border-[#9CC8BA]/30 text-[#9CC8BA] text-xs font-semibold flex items-center justify-center gap-1 active:scale-[0.98] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'SYNCING' ? 'animate-spin' : ''}`} /> Sync Now
          </button>
          <button
            type="button"
            disabled={sbBusy}
            onClick={runRestoreCloud}
            className="min-h-[42px] rounded-xl bg-[#1E2328] text-white text-xs font-medium flex items-center justify-center gap-1 active:scale-[0.98] disabled:opacity-50"
          >
            <CloudDownload className="w-3.5 h-3.5 text-[#9CC8BA]" /> Restore
          </button>
        </div>

        {sbFeedback && (
          <div
            className={`rounded-xl p-2.5 text-xs flex items-center gap-2 border ${
              sbFeedback.ok
                ? 'bg-[#0B0D0F] border-[#9CC8BA]/35 text-[#9CC8BA]'
                : 'bg-[#1B1415] border-[#D95F5F]/40 text-[#D95F5F]'
            }`}
          >
            {sbFeedback.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{sbFeedback.text}</span>
          </div>
        )}

        {/* Fallback: Backup & JSON Export / Import */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#1E2328]">
          <button
            type="button"
            onClick={handleExportJSON}
            className="min-h-[42px] rounded-xl bg-[#1E2328] text-xs font-medium text-white flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <Download className="w-3.5 h-3.5 text-[#9CC8BA]" /> Backup & Export JSON
          </button>
          <button
            type="button"
            onClick={() => backupFileRef.current?.click()}
            className="min-h-[42px] rounded-xl bg-[#1E2328] text-xs font-medium text-white flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <Upload className="w-3.5 h-3.5 text-[#9CC8BA]" /> Import JSON
          </button>
          <input ref={backupFileRef} type="file" accept="application/json" className="hidden" onChange={onBackupImport} />
        </div>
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

      {/* Custom Meal Template Builder */}
      <div className="arc-panel rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Utensils className="w-4 h-4 text-arc-cyan" />
          <h3 className="text-base font-semibold text-white">Custom Meal Template</h3>
        </div>
        <form onSubmit={handleAddMeal} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder="Meal name"
              className="min-h-[42px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-xs text-white"
            />
            <input
              value={mealItems}
              onChange={(e) => setMealItems(e.target.value)}
              placeholder="Foods / notes"
              className="min-h-[42px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-xs text-white"
            />
            <input
              type="number"
              value={mealCal}
              onChange={(e) => setMealCal(e.target.value)}
              placeholder="Calories (kcal)"
              className="min-h-[42px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-xs text-white tabular-nums"
            />
            <input
              type="number"
              value={mealProt}
              onChange={(e) => setMealProt(e.target.value)}
              placeholder="Protein (g)"
              className="min-h-[42px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.06] text-xs text-white tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[42px] rounded-xl bg-obsidian-elevated border border-white/[0.08] text-arc-cyan text-xs font-semibold"
          >
            + Add Meal
          </button>
        </form>

        {profile.dietTemplate.length > 0 && (
          <div className="divide-y divide-white/[0.06]">
            {profile.dietTemplate.map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white">{m.name}</div>
                  <div className="text-xs text-titanium truncate">{m.items}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right text-xs tabular-nums">
                    <div className="text-arc-cyan font-semibold">{m.proteinGrams}g P</div>
                    <div className="text-titanium">{m.calories} kcal</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeMeal(m.id)}
                    className="w-8 h-8 rounded-lg bg-obsidian-elevated flex items-center justify-center text-stark-crimson"
                    aria-label={`Remove ${m.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <DietComparisonView profile={profile} latestWeightKg={latestWeightKg} onToggleSwap={toggleDietSwap} />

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

      {/* Optional Sample Telemetry Seeder */}
      <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-white">Preview Analytics</div>
          <div className="text-xs text-[#838D96]">Optionally populate 2 sample microcycles</div>
        </div>
        <button
          type="button"
          onClick={loadDemoTelemetry}
          className="min-h-[40px] px-3.5 rounded-xl bg-[#1E2328] text-xs font-medium text-[#9CC8BA] flex items-center gap-1.5 shrink-0 active:scale-[0.98]"
        >
          <Sparkles className="w-3.5 h-3.5" /> Seed 2 Cycles
        </button>
      </div>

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
