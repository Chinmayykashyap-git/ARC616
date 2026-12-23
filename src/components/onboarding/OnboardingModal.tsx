import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Check, Upload, User } from 'lucide-react';
import { buildProfileFromOnboarding, deriveInitials } from '../../data/seedProfile';
import { ActivityLevel, UserProfile } from '../../types';
import {
  ACTIVITY_OPTIONS,
  calculateBMR,
  calculateTDEE,
  fromDisplayWeight,
  getBodyProfile,
} from '../../services/calculations';

interface Props {
  onComplete: (profile: UserProfile) => Promise<void>;
  onImportBackup: (jsonText: string) => Promise<{ ok: boolean; message: string }>;
  onGoogleSignIn?: () => Promise<void>;
  authBusy?: boolean;
}

export const OnboardingModal: React.FC<Props> = ({
  onComplete,
  onImportBackup,
  onGoogleSignIn,
  authBusy = false,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [name, setName] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(undefined);
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg');

  const [currentWeightInput, setCurrentWeightInput] = useState('');
  const [targetWeightInput, setTargetWeightInput] = useState('');
  const [heightCmInput, setHeightCmInput] = useState('');
  const [ageInput, setAgeInput] = useState('');
  const [sex, setSex] = useState<'Male' | 'Female'>('Male');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });

  const [dailyCalories, setDailyCalories] = useState('');
  const [dailyProtein, setDailyProtein] = useState('');
  const [weekdaySteps, setWeekdaySteps] = useState('');
  const [weekendSteps, setWeekendSteps] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const currentWeightKg = useMemo(() => {
    const v = parseFloat(currentWeightInput);
    return v > 0 ? fromDisplayWeight(v, unit) : 0;
  }, [currentWeightInput, unit]);

  const heightCm = useMemo(() => {
    const v = parseFloat(heightCmInput);
    return v > 0 ? v : 0;
  }, [heightCmInput]);

  const age = useMemo(() => {
    const v = parseInt(ageInput, 10);
    return v > 0 ? v : 25;
  }, [ageInput]);

  const liveBMR = useMemo(
    () => (currentWeightKg > 0 && heightCm > 0 ? calculateBMR(currentWeightKg, heightCm, age, sex) : 0),
    [age, currentWeightKg, heightCm, sex]
  );

  const liveTDEE = useMemo(
    () => (liveBMR > 0 ? calculateTDEE(liveBMR, activityLevel) : 0),
    [activityLevel, liveBMR]
  );

  const liveBodyProfile = useMemo(
    () => getBodyProfile(currentWeightKg, heightCm, liveBMR),
    [currentWeightKg, heightCm, liveBMR]
  );

  const parsedCalories = parseInt(dailyCalories, 10) || 0;
  const liveDeficit = liveTDEE > 0 && parsedCalories > 0 ? liveTDEE - parsedCalories : null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await onImportBackup(text);
    if (!res.ok) setError(res.message);
    e.target.value = '';
  };

  const nextStep = () => {
    setError(null);
    if (step === 1) {
      if (!name.trim()) {
        setError('Please enter your name.');
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      const cw = parseFloat(currentWeightInput);
      const tw = parseFloat(targetWeightInput);
      const ht = parseFloat(heightCmInput);
      const ag = parseInt(ageInput, 10);
      if (!(cw > 20) || !(tw > 20) || !(ht > 90) || !(ag >= 13 && ag <= 100) || !targetDate) {
        setError('Enter valid weight, target weight, height, age (13–100), and deadline.');
        return;
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      const cal = parseInt(dailyCalories, 10);
      const prot = parseInt(dailyProtein, 10);
      const wkd = parseInt(weekdaySteps, 10);
      const wke = parseInt(weekendSteps, 10);
      if (!(cal >= 800) || !(prot >= 40) || !(wkd >= 1000) || !(wke >= 1000)) {
        setError('Complete your daily calorie, protein, and step targets.');
        return;
      }
      setStep(4);
    }
  };

  const handleFinish = async () => {
    setSubmitting(true);
    try {
      const profile = buildProfileFromOnboarding({
        athleteName: name.trim(),
        avatarInitials: deriveInitials(name),
        avatarDataUrl,
        defaultUnit: unit,
        age: parseInt(ageInput, 10),
        sex,
        activityLevel,
        startingWeightKg: fromDisplayWeight(parseFloat(currentWeightInput), unit),
        targetWeightKg: fromDisplayWeight(parseFloat(targetWeightInput), unit),
        heightCm: Math.round(parseFloat(heightCmInput)),
        targetDate,
        dailyCalorieTarget: parseInt(dailyCalories, 10),
        proteinTargetMin: parseInt(dailyProtein, 10),
        weekdayStepTarget: parseInt(weekdaySteps, 10),
        weekendStepTarget: parseInt(weekendSteps, 10),
      });
      await onComplete(profile);
    } finally {
      setSubmitting(false);
    }
  };

  const initials = deriveInitials(name);

  return (
    <div className="min-h-dvh w-full bg-obsidian text-titanium-bright flex flex-col justify-between px-4 py-6 pt-safe pb-safe">
      <div className="w-full max-w-md mx-auto space-y-5 my-auto">
        {/* Clean Brand Header (Plain Crisp Text) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-base font-bold tracking-tight text-white">ARC 616</span>
            <span className="text-xs font-medium text-titanium tabular-nums">Step {step} of 4</span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className={`h-1 rounded-full transition-colors ${
                  n <= step ? 'bg-arc-cyan' : 'bg-obsidian-elevated'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Main Matte Card */}
        <div className="arc-panel rounded-2xl p-5 space-y-5 view-transition">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-semibold text-white">Set up your profile</h1>
                <p className="text-sm text-titanium mt-1">
                  Offline-first workout tracking, inbuilt BMR calculation, and daily deficit telemetry.
                </p>
              </div>

              <div className="flex items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="relative w-14 h-14 rounded-full bg-obsidian-elevated border border-white/10 flex items-center justify-center overflow-hidden shrink-0 active:scale-95 transition"
                  aria-label="Upload optional profile photo"
                >
                  {avatarDataUrl ? (
                    <img src={avatarDataUrl} alt="Profile avatar" className="w-full h-full object-cover" />
                  ) : initials ? (
                    <span className="text-base font-semibold text-white">{initials}</span>
                  ) : (
                    <User className="w-6 h-6 text-titanium" />
                  )}
                  <span className="absolute bottom-0 inset-x-0 bg-obsidian/75 py-0.5 flex justify-center">
                    <Camera className="w-3 h-3 text-arc-cyan" />
                  </span>
                </button>
                <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                <div className="text-xs text-titanium">
                  Optional photo. Otherwise your avatar uses initials from your name.
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-titanium">Your Name</span>
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full min-h-[48px] px-3.5 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white placeholder:text-titanium/60 focus:outline-none focus:border-arc-cyan"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-titanium">Preferred Units</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['kg', 'lb'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`min-h-[46px] rounded-xl text-sm font-medium border transition ${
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

              {onGoogleSignIn && (
                <div className="pt-2 border-t border-white/[0.06] space-y-2">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onGoogleSignIn}
                    className="w-full min-h-[44px] rounded-xl bg-[#1E2328] border border-white/[0.08] text-xs font-medium text-white flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-50"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                      <path fill="#EA4335" d="M12 5.04c1.62 0 3.07.56 4.21 1.64l3.15-3.15C17.45 1.72 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.87 6.16-4.87z" />
                      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-2 3.72-4.94 3.72-8.69z" />
                      <path fill="#FBBC05" d="M5.84 14.09A6.97 6.97 0 0 1 5.47 12c0-.73.13-1.43.37-2.09L2.18 7.07A10.97 10.97 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.7-2.87c-.99.67-2.26 1.07-3.58 1.07-2.86 0-5.29-2.27-6.16-4.87l-3.66 2.84C3.99 20.53 7.7 23 12 23z" />
                    </svg>
                    {authBusy ? 'Connecting…' : 'Continue with Google'}
                  </button>
                </div>
              )}

              <div className="pt-1 flex items-center justify-between text-xs text-titanium">
                <span>Restoring a local file?</span>
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-arc-cyan font-medium min-h-[36px] px-2"
                >
                  <Upload className="w-3.5 h-3.5" /> Import JSON
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleRestoreBackup}
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-white">Body Stats & Activity</h2>
                <p className="text-xs text-titanium mt-1">
                  Used to compute your resting BMR (Mifflin-St Jeor), TDEE, and Body Profile.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-xs text-titanium">Current Weight ({unit})</span>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    value={currentWeightInput}
                    onChange={(e) => setCurrentWeightInput(e.target.value)}
                    placeholder={unit === 'kg' ? 'e.g. 82' : 'e.g. 180'}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white tabular-nums focus:outline-none focus:border-arc-cyan"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs text-titanium">Target Weight ({unit})</span>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    value={targetWeightInput}
                    onChange={(e) => setTargetWeightInput(e.target.value)}
                    placeholder={unit === 'kg' ? 'e.g. 74' : 'e.g. 165'}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white tabular-nums focus:outline-none focus:border-arc-cyan"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs text-titanium">Height (cm)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={heightCmInput}
                    onChange={(e) => setHeightCmInput(e.target.value)}
                    placeholder="e.g. 178"
                    className="w-full min-h-[46px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white tabular-nums focus:outline-none focus:border-arc-cyan"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs text-titanium">Age</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={ageInput}
                    onChange={(e) => setAgeInput(e.target.value)}
                    placeholder="e.g. 24"
                    className="w-full min-h-[46px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white tabular-nums focus:outline-none focus:border-arc-cyan"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <span className="text-xs text-titanium">Biological Sex</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['Male', 'Female'] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSex(s)}
                        className={`min-h-[44px] rounded-xl text-xs font-medium border transition ${
                          sex === s
                            ? 'bg-arc-cyan text-ink-dark border-arc-cyan font-semibold'
                            : 'bg-obsidian-elevated border-white/[0.06] text-titanium'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="space-y-1">
                  <span className="text-xs text-titanium">Goal Deadline</span>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full min-h-[44px] px-2.5 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-xs text-white tabular-nums focus:outline-none focus:border-arc-cyan"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs text-titanium">Activity Level</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {ACTIVITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setActivityLevel(opt.id)}
                      className={`p-2.5 rounded-xl text-left border transition ${
                        activityLevel === opt.id
                          ? 'bg-obsidian-elevated border-arc-cyan text-white'
                          : 'bg-obsidian border-white/[0.06] text-titanium'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.shortLabel}</div>
                      <div className="text-[10px] text-titanium leading-tight mt-0.5">{opt.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Inbuilt BMR & TDEE Preview */}
              {liveBMR > 0 && (
                <div className="rounded-xl bg-obsidian-elevated p-3.5 space-y-2 border border-arc-cyan/25">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-titanium">Estimated Resting BMR</span>
                    <span className="font-semibold text-white tabular-nums">{liveBMR.toLocaleString()} kcal</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-titanium">Maintenance TDEE</span>
                    <span className="font-semibold text-arc-cyan tabular-nums">{liveTDEE.toLocaleString()} kcal</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-titanium">Body Profile (BMI {liveBodyProfile.bmi})</span>
                    <span className="font-medium text-white">{liveBodyProfile.shortLabel}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-white">Daily Fuel & Step Targets</h2>
                <p className="text-xs text-titanium mt-1">
                  {liveTDEE > 0
                    ? `Estimated maintenance is ${liveTDEE.toLocaleString()} kcal/day. Choose your daily calorie target below.`
                    : 'Set your daily calorie ceiling, protein goal, and step targets.'}
                </p>
              </div>

              {liveTDEE > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '-500 kcal Cut', val: Math.max(1200, liveTDEE - 500) },
                    { label: 'Maintenance', val: liveTDEE },
                    { label: '+250 kcal Gain', val: liveTDEE + 250 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setDailyCalories(String(preset.val))}
                      className="px-2.5 py-1.5 rounded-full bg-obsidian-elevated border border-white/[0.08] text-[11px] font-medium text-titanium-bright hover:border-arc-cyan"
                    >
                      {preset.label} ({preset.val})
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-xs text-titanium">Daily Calories (kcal)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={dailyCalories}
                    onChange={(e) => setDailyCalories(e.target.value)}
                    placeholder={liveTDEE > 0 ? String(Math.max(1200, liveTDEE - 500)) : 'e.g. 2100'}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white tabular-nums focus:outline-none focus:border-arc-cyan"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs text-titanium">Daily Protein (g)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={dailyProtein}
                    onChange={(e) => setDailyProtein(e.target.value)}
                    placeholder={currentWeightKg > 0 ? String(Math.round(currentWeightKg * 1.8)) : 'e.g. 160'}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white tabular-nums focus:outline-none focus:border-arc-cyan"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs text-titanium">Weekday Steps</span>
                  <input
                    type="number"
                    step="500"
                    inputMode="numeric"
                    value={weekdaySteps}
                    onChange={(e) => setWeekdaySteps(e.target.value)}
                    placeholder="e.g. 7000"
                    className="w-full min-h-[46px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white tabular-nums focus:outline-none focus:border-arc-cyan"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs text-titanium">Weekend Steps</span>
                  <input
                    type="number"
                    step="500"
                    inputMode="numeric"
                    value={weekendSteps}
                    onChange={(e) => setWeekendSteps(e.target.value)}
                    placeholder="e.g. 12000"
                    className="w-full min-h-[46px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white tabular-nums focus:outline-none focus:border-arc-cyan"
                  />
                </label>
              </div>

              {liveDeficit !== null && (
                <div className="rounded-xl bg-obsidian-elevated px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-titanium">
                    {liveDeficit >= 0 ? 'Estimated Daily Deficit' : 'Estimated Daily Surplus'}
                  </span>
                  <span className="font-semibold text-arc-cyan tabular-nums">
                    {liveDeficit >= 0 ? `-${liveDeficit}` : `+${Math.abs(liveDeficit)}`} kcal/day
                  </span>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-white">Ready to begin, {name.trim()}</h2>
                <p className="text-xs text-titanium mt-1">
                  Review your energy targets before launching ARC 616. Everything is editable in Profile.
                </p>
              </div>

              <div className="arc-hero-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-medium opacity-80">
                  <span>{liveDeficit !== null && liveDeficit < 0 ? 'Daily Surplus' : 'Daily Deficit'}</span>
                  <span className="tabular-nums">{liveBodyProfile.shortLabel}</span>
                </div>
                <div className="text-3xl font-bold tabular-nums tracking-tight">
                  {liveDeficit !== null
                    ? `${liveDeficit >= 0 ? '-' : '+'}${Math.abs(liveDeficit).toLocaleString()} kcal`
                    : `${dailyCalories} kcal`}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs border-t border-ink-dark/15 tabular-nums">
                  <span>BMR: {liveBMR.toLocaleString()} kcal</span>
                  <span>TDEE: {liveTDEE.toLocaleString()} kcal</span>
                  <span>
                    {currentWeightInput} → {targetWeightInput} {unit}
                  </span>
                </div>
              </div>

              <p className="text-xs text-titanium leading-relaxed">{liveBodyProfile.note}</p>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-stark-crimson/15 border border-stark-crimson/40 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            {step > 1 && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
                }}
                className="min-w-[48px] min-h-[48px] rounded-xl bg-obsidian-elevated border border-white/[0.08] flex items-center justify-center text-titanium active:scale-95 transition"
                aria-label="Previous step"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={nextStep}
                className="flex-1 min-h-[48px] rounded-xl bg-arc-cyan text-ink-dark font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinish}
                className="flex-1 min-h-[48px] rounded-xl bg-arc-cyan text-ink-dark font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                {submitting ? 'Setting up…' : 'Launch ARC 616'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
