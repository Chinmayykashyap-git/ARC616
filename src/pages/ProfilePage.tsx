import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Cloud,
  ExternalLink,
  Plus,
  RotateCcw,
  Save,
  Scale,
  Smartphone,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DietComparisonView } from '../components/comparisons/DietComparisonView';
import { PhysiqueComparisonView } from '../components/comparisons/PhysiqueComparisonView';
import {
  fromDisplayWeight,
  getAutoAdjustedCalorieTarget,
  toDisplayWeight,
} from '../services/calculations';
import { deriveInitials } from '../data/seedProfile';
import { generateUUID } from '../db/database';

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
    setSyncDrawerOpen,
    loadDemoTelemetry,
    resetApp,
    isStandalonePWA,
    setShowInstallPrompt,
  } = useApp();

  const [unit, setUnit] = useState<'kg' | 'lb'>(profile.defaultUnit || 'kg');
  const [athleteName, setAthleteName] = useState(profile.athleteName);
  const [avatarInitials, setAvatarInitials] = useState(profile.avatarInitials || deriveInitials(profile.athleteName));
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(profile.avatarDataUrl);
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

  // Body Tape Logger
  const [mDate, setMDate] = useState(new Date().toISOString().slice(0, 10));
  const [mWeight, setMWeight] = useState(
    toDisplayWeight(latestWeightKg || profile.startingWeightKg, profile.defaultUnit || 'kg')
  );
  const [mWaist, setMWaist] = useState('');
  const [mChest, setMChest] = useState('');
  const [mArms, setMArms] = useState('');
  const [mThighs, setMThighs] = useState('');
  const [mCalves, setMCalves] = useState('');

  // Custom Meal Builder
  const [mealName, setMealName] = useState('');
  const [mealItems, setMealItems] = useState('');
  const [mealCal, setMealCal] = useState('');
  const [mealProt, setMealProt] = useState('');

  // Progress photo metadata (Google Drive refs only)
  const [photoPose, setPhotoPose] = useState<'front' | 'side' | 'back' | 'arms_double_bicep'>('front');
  const [driveUrl, setDriveUrl] = useState('');
  const [photoNotes, setPhotoNotes] = useState('');

  // Reset confirmation modal
  const [confirmReset, setConfirmReset] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const adjustedCal = getAutoAdjustedCalorieTarget(
    {
      ...profile,
      dailyCalorieTarget,
      autoAdjustCalories,
      startingWeightKg: fromDisplayWeight(startingWeightDisplay, unit),
    },
    latestWeightKg || fromDisplayWeight(startingWeightDisplay, unit)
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
    await updateProfile({
      athleteName: athleteName.trim() || 'Athlete',
      avatarInitials: (avatarInitials.trim() || deriveInitials(athleteName)).slice(0, 2).toUpperCase(),
      avatarDataUrl,
      defaultUnit: unit,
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

  return (
    <div className="space-y-4">
      {/* Edit Profile Card */}
      <form onSubmit={saveProfileForm} className="arc-panel rounded-[26px] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold">EDIT PROFILE</div>
            <h2 className="font-display font-semibold text-2xl text-white">Identity & Targets</h2>
          </div>
          <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-doom-emerald/70 border border-mint-glow/25 text-mint-glow">
            {adjustedCal} kcal/day
          </span>
        </div>

        {/* Avatar & Unit Row */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className="relative w-14 h-14 rounded-full bg-doom-emerald border border-mint-glow/30 flex items-center justify-center overflow-hidden shrink-0"
            aria-label="Change avatar photo"
          >
            {avatarDataUrl ? (
              <img src={avatarDataUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="font-display font-semibold text-lg text-mint-glow">{avatarInitials}</span>
            )}
            <span className="absolute bottom-0 inset-x-0 bg-obsidian/70 py-0.5 flex justify-center">
              <Camera className="w-3 h-3 text-mint-glow" />
            </span>
          </button>
          <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />

          <div className="flex-1 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => switchUnit('kg')}
              className={`min-h-[42px] rounded-xl font-mono text-xs font-semibold border ${
                unit === 'kg'
                  ? 'bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark border-mint-glow'
                  : 'bg-obsidian/70 border-armour-green text-titanium'
              }`}
            >
              Kilograms (kg)
            </button>
            <button
              type="button"
              onClick={() => switchUnit('lb')}
              className={`min-h-[42px] rounded-xl font-mono text-xs font-semibold border ${
                unit === 'lb'
                  ? 'bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark border-mint-glow'
                  : 'bg-obsidian/70 border-armour-green text-titanium'
              }`}
            >
              Pounds (lb)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">NAME</span>
            <input
              value={athleteName}
              onChange={(e) => setAthleteName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">INITIALS</span>
            <input
              maxLength={2}
              value={avatarInitials}
              onChange={(e) => setAvatarInitials(e.target.value.toUpperCase())}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-white uppercase"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">START WEIGHT ({unit})</span>
            <input
              type="number"
              step="0.1"
              value={startingWeightDisplay}
              onChange={(e) => setStartingWeightDisplay(parseFloat(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">TARGET WEIGHT ({unit})</span>
            <input
              type="number"
              step="0.1"
              value={targetWeightDisplay}
              onChange={(e) => setTargetWeightDisplay(parseFloat(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-mint-glow"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">HEIGHT (CM)</span>
            <input
              type="number"
              value={heightCm}
              onChange={(e) => setHeightCm(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">TARGET DATE</span>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">DAILY CALORIES</span>
            <input
              type="number"
              step="50"
              value={dailyCalorieTarget}
              onChange={(e) => setDailyCalorieTarget(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">DAILY PROTEIN (g)</span>
            <input
              type="number"
              step="5"
              value={proteinTargetMin}
              onChange={(e) => setProteinTargetMin(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-asgard-gold"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">WEEKDAY STEPS</span>
            <input
              type="number"
              step="500"
              value={weekdayStepTarget}
              onChange={(e) => setWeekdayStepTarget(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">WEEKEND STEPS</span>
            <input
              type="number"
              step="500"
              value={weekendStepTarget}
              onChange={(e) => setWeekendStepTarget(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-white"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => setAutoAdjustCalories((v) => !v)}
          className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-mono flex items-center justify-between ${
            autoAdjustCalories
              ? 'bg-doom-emerald/60 border-mint-glow/40 text-mint-glow'
              : 'bg-obsidian/70 border-armour-green text-titanium'
          }`}
        >
          <span>Auto-Adjust Calorie Ceiling as Weight Drops</span>
          <strong>{autoAdjustCalories ? 'ON' : 'OFF'}</strong>
        </button>

        <button
          type="submit"
          className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark font-semibold text-sm flex items-center justify-center gap-2 shadow-mint-glow"
        >
          <Save className="w-4 h-4" /> Save Profile Changes
        </button>
      </form>

      {/* Body Tape Measurements Logger */}
      <form onSubmit={handleLogMetric} className="arc-panel rounded-[26px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-semibold text-xl text-white flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-mint-glow" /> Body Measurements
          </h3>
          <input
            type="date"
            value={mDate}
            onChange={(e) => setMDate(e.target.value)}
            className="min-h-[38px] px-2.5 rounded-xl bg-obsidian/80 border border-armour-green text-xs font-mono text-white"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
          <label className="space-y-1">
            <span className="text-[10px] text-mint-glow">WEIGHT ({unit}) *</span>
            <input
              type="number"
              step="0.1"
              required
              value={mWeight}
              onChange={(e) => setMWeight(parseFloat(e.target.value) || 0)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian/80 border border-mint-glow/40 text-white text-center font-bold"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-titanium">WAIST (CM)</span>
            <input
              type="number"
              step="0.1"
              value={mWaist}
              onChange={(e) => setMWaist(e.target.value)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian/80 border border-armour-green text-white text-center"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-titanium">ARMS (CM)</span>
            <input
              type="number"
              step="0.1"
              value={mArms}
              onChange={(e) => setMArms(e.target.value)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian/80 border border-armour-green text-white text-center"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-titanium">CHEST (CM)</span>
            <input
              type="number"
              step="0.1"
              value={mChest}
              onChange={(e) => setMChest(e.target.value)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian/80 border border-armour-green text-white text-center"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-titanium">THIGHS (CM)</span>
            <input
              type="number"
              step="0.1"
              value={mThighs}
              onChange={(e) => setMThighs(e.target.value)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian/80 border border-armour-green text-white text-center"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-titanium">CALVES (CM)</span>
            <input
              type="number"
              step="0.1"
              value={mCalves}
              onChange={(e) => setMCalves(e.target.value)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian/80 border border-armour-green text-white text-center"
            />
          </label>
        </div>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-2xl bg-doom-emerald/75 border border-mint-glow/40 text-mint-glow font-semibold text-sm flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Save Measurements
        </button>
      </form>

      <PhysiqueComparisonView metrics={bodyMetrics} />

      {/* Custom Meal Plan Builder */}
      <div className="arc-panel rounded-[26px] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Utensils className="w-4 h-4 text-asgard-gold" />
          <h3 className="font-display font-semibold text-xl text-white">Custom Meal Template</h3>
        </div>
        <form onSubmit={handleAddMeal} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder="Meal name (e.g. Breakfast)"
              className="min-h-[42px] px-3 rounded-xl bg-obsidian/80 border border-armour-green text-xs text-white"
            />
            <input
              value={mealItems}
              onChange={(e) => setMealItems(e.target.value)}
              placeholder="Foods / notes"
              className="min-h-[42px] px-3 rounded-xl bg-obsidian/80 border border-armour-green text-xs text-white"
            />
            <input
              type="number"
              value={mealCal}
              onChange={(e) => setMealCal(e.target.value)}
              placeholder="Calories (kcal)"
              className="min-h-[42px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-xs text-white"
            />
            <input
              type="number"
              value={mealProt}
              onChange={(e) => setMealProt(e.target.value)}
              placeholder="Protein (g)"
              className="min-h-[42px] px-3 rounded-xl bg-obsidian/80 border border-armour-green font-mono text-xs text-asgard-gold"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-obsidian/80 border border-mint-glow/30 text-mint-glow text-xs font-semibold"
          >
            + Add Meal to Template
          </button>
        </form>

        {profile.dietTemplate.length > 0 && (
          <div className="space-y-1.5">
            {profile.dietTemplate.map((m) => (
              <div
                key={m.id}
                className="rounded-xl bg-obsidian/70 border border-mint-glow/12 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">{m.name}</div>
                  <div className="text-[11px] text-titanium truncate">{m.items}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right font-mono text-[11px]">
                    <div className="text-asgard-gold font-bold">{m.proteinGrams}g P</div>
                    <div className="text-titanium">{m.calories} kcal</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeMeal(m.id)}
                    className="w-8 h-8 rounded-lg bg-obsidian border border-stark-crimson/40 flex items-center justify-center text-rose-300"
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

      {/* Progress Photos (Private Google Drive Metadata References Only) */}
      <form onSubmit={handleAddPhoto} className="arc-panel rounded-[26px] p-4 space-y-2.5">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-mint-glow flex items-center gap-1">
            <Camera className="w-3.5 h-3.5" /> Progress Photos (Google Drive Refs)
          </div>
          <p className="text-[11px] text-titanium mt-0.5">
            Stores only Google Drive file links & metadata in <code>PROGRESS_PHOTOS</code> — never raw images inside sheet cells.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <select
            value={photoPose}
            onChange={(e) => setPhotoPose(e.target.value as 'front' | 'side' | 'back' | 'arms_double_bicep')}
            className="min-h-[44px] px-2 rounded-xl bg-obsidian/80 border border-armour-green text-xs text-white"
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
            className="col-span-2 min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green text-xs font-mono text-white"
          />
        </div>
        <div className="flex gap-2">
          <input
            value={photoNotes}
            onChange={(e) => setPhotoNotes(e.target.value)}
            placeholder="Lighting / morning weight note"
            className="flex-1 min-h-[44px] px-3 rounded-xl bg-obsidian/80 border border-armour-green text-xs text-white"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-asgard-gold text-ink-dark font-semibold text-xs"
          >
            Save Ref
          </button>
        </div>
        {progressPhotos.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {progressPhotos.map((p) => (
              <div
                key={p.id}
                className="rounded-xl bg-obsidian/70 border border-mint-glow/12 px-3 py-2 flex items-center justify-between text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono text-white">
                    {p.date} • {p.pose}
                  </div>
                  <div className="text-[10px] text-titanium truncate">{p.notes || p.driveFileId}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={p.driveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-9 h-9 rounded-lg bg-doom-emerald/50 border border-mint-glow/30 flex items-center justify-center text-mint-glow"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => removeProgressPhoto(p.id)}
                    className="w-9 h-9 rounded-lg bg-obsidian border border-stark-crimson/40 flex items-center justify-center text-rose-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </form>

      {/* Google Sheets Cloud Sync & Optional Sample Data */}
      <div className="arc-panel rounded-[26px] p-4 space-y-2.5">
        <div className="font-display font-semibold text-xl text-asgard-gold flex items-center gap-1.5">
          <Cloud className="w-5 h-5 text-mint-glow" /> Google Sheets Cloud Sync
        </div>
        <ol className="text-xs text-titanium-bright space-y-1.5 list-decimal list-inside leading-relaxed">
          <li>Create a Google Sheet and open <strong>Extensions → Apps Script</strong>.</li>
          <li>Paste <code>google-apps-script/Code.gs</code> and run <code>initializeArc616Spreadsheet()</code> once.</li>
          <li>Deploy as a <strong>Web App</strong> and paste the URL into the Sync Vault Drawer.</li>
        </ol>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSyncDrawerOpen(true)}
            className="min-h-[48px] rounded-2xl bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark font-semibold text-xs"
          >
            Open Sync Vault
          </button>
          <button
            type="button"
            onClick={loadDemoTelemetry}
            className="min-h-[48px] rounded-2xl bg-obsidian/80 border border-asgard-gold/45 text-asgard-gold font-semibold text-xs flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" /> Seed 2 Cycles
          </button>
        </div>
      </div>

      {/* Re-Trigger Add to Home Screen Install Prompt (hidden if already standalone) */}
      {!isStandalonePWA && (
        <div className="arc-panel rounded-[26px] p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-mint-glow/12 border border-mint-glow/30 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-mint-glow" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">Install ARC 616 App</div>
              <div className="text-[11px] text-titanium truncate">Add to your Home Screen for offline gym launch</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowInstallPrompt(true)}
            className="min-h-[42px] px-3.5 rounded-full bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark font-semibold text-xs shrink-0"
          >
            Install
          </button>
        </div>
      )}

      {/* Danger Zone: Reset App Data */}
      <div className="arc-panel-crimson rounded-[26px] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-rose-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> Reset App Data
            </div>
            <p className="text-xs text-titanium mt-0.5">
              Clears local IndexedDB records and returns to blank First-Launch Onboarding.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            data-testid="reset-app-btn"
            className="min-h-[44px] px-3.5 rounded-xl bg-stark-crimson/25 border border-stark-crimson text-rose-200 text-xs font-semibold flex items-center gap-1.5 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {confirmReset && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm arc-panel-crimson rounded-3xl p-5 space-y-4">
            <h3 className="font-display font-semibold text-2xl text-rose-200">Reset All Local Data?</h3>
            <p className="text-xs text-titanium-bright leading-relaxed">
              This erases your local profile, workouts, check-ins, and queued edits on this device and restarts blank onboarding. Export a JSON backup first if needed.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[48px] rounded-xl bg-obsidian border border-armour-green text-xs font-semibold text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmReset(false);
                  await resetApp();
                }}
                className="min-h-[48px] rounded-xl bg-stark-crimson text-white text-xs font-semibold"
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
