import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, LogOut, Upload } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { ArcLogo } from '../common/ArcLogo';
import { buildProfileFromOnboarding, deriveInitials } from '../../data/seedProfile';
import { ActivityLevel, UserProfile } from '../../types';
import {
  ACTIVITY_OPTIONS,
  calculateGoalDailyCalorieTarget,
  fromDisplayWeight,
} from '../../services/calculations';
import { getRuntimePlatformBadge } from '../../utils/nativePlatform';

interface OnboardingGateProps {
  authUser: User | null;
  authLoading: boolean;
  authBusy: boolean;
  authStatus: string | null;
  authError: string | null;
  guestMode: boolean;
  onContinueOffline: () => void;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCompleteProfile: (profile: UserProfile) => Promise<void>;
  onImportBackup: (jsonText: string) => Promise<{ ok: boolean; message: string }>;
}

const GoogleGIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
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

export const OnboardingGate: React.FC<OnboardingGateProps> = ({
  authUser,
  authLoading,
  authBusy,
  authStatus,
  authError,
  guestMode,
  onContinueOffline,
  onGoogleSignIn,
  onSignOut,
  onCompleteProfile,
  onImportBackup,
}) => {
  const backupInputRef = useRef<HTMLInputElement>(null);
  const runtimeBadge = useMemo(() => getRuntimePlatformBadge(), []);

  const googleSuggestedName = useMemo(() => {
    const meta = authUser?.user_metadata as { full_name?: string; name?: string } | undefined;
    return (meta?.full_name || meta?.name || '').trim();
  }, [authUser]);

  const googleAvatarUrl = useMemo(() => {
    const meta = authUser?.user_metadata as { avatar_url?: string; picture?: string } | undefined;
    return meta?.avatar_url || meta?.picture || undefined;
  }, [authUser]);

  const [name, setName] = useState(googleSuggestedName);
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg');
  const [ageInput, setAgeInput] = useState('');
  const [sex, setSex] = useState<'Male' | 'Female'>('Male');
  const [heightCmInput, setHeightCmInput] = useState('');
  const [currentWeightInput, setCurrentWeightInput] = useState('');
  const [targetWeightInput, setTargetWeightInput] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Auto-populate Name once Google session resolves
  useEffect(() => {
    if (googleSuggestedName && !name.trim()) {
      setName(googleSuggestedName);
    }
  }, [googleSuggestedName, name]);

  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const currentWeightKg = useMemo(() => {
    const v = parseFloat(currentWeightInput);
    return v > 0 ? fromDisplayWeight(v, unit) : 0;
  }, [currentWeightInput, unit]);

  const targetWeightKg = useMemo(() => {
    const v = parseFloat(targetWeightInput);
    return v > 0 ? fromDisplayWeight(v, unit) : currentWeightKg;
  }, [currentWeightKg, targetWeightInput, unit]);

  const heightCm = useMemo(() => {
    const v = parseFloat(heightCmInput);
    return v > 0 ? v : 0;
  }, [heightCmInput]);

  const age = useMemo(() => {
    const v = parseInt(ageInput, 10);
    return v > 0 ? v : 25;
  }, [ageInput]);

  const livePlan = useMemo(
    () =>
      calculateGoalDailyCalorieTarget({
        weightKg: currentWeightKg,
        heightCm,
        age,
        sex,
        activityLevel,
        targetWeightKg,
        targetDate,
        todayIso,
      }),
    [activityLevel, age, currentWeightKg, heightCm, sex, targetDate, targetWeightKg, todayIso]
  );

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await onImportBackup(text);
    if (!res.ok) setError(res.message);
    e.target.value = '';
  };

  // STATE 1: Auth Loading / Post-OAuth Resolution Splash
  if (authLoading) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#0B0D0F] text-white flex flex-col items-center justify-center p-6 text-center space-y-3">
        <ArcLogo height={26} />
        <p className="text-xs text-[#838D96]">Signing you in…</p>
      </div>
    );
  }

  // STATE 2 (STEP 1): Focused Welcome / Sign-In Screen ONLY (No Name / Weight / Age inputs)
  if (!authUser && !guestMode) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#0B0D0F] text-white flex flex-col items-center justify-between px-6 py-10 pt-[calc(env(safe-area-inset-top,0px)+32px)] pb-[calc(env(safe-area-inset-bottom,0px)+28px)]">
        <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm text-center space-y-8 view-transition">
          <div className="space-y-3 flex flex-col items-center">
            <ArcLogo height={28} />
            <p className="text-sm text-[#838D96] max-w-[260px] leading-relaxed">
              Calm biometric tracking for training, meals & weekly vitals.
            </p>
          </div>

          <div className="w-full space-y-3">
            <button
              type="button"
              disabled={authBusy || Boolean(authStatus)}
              onClick={onGoogleSignIn}
              data-testid="welcome-google-signin-btn"
              className="w-full bg-[#F2F4F5] text-[#0B0D0F] font-semibold text-sm rounded-2xl py-3.5 px-6 flex items-center justify-center gap-2.5 active:scale-[0.98] transition-transform duration-150 disabled:opacity-60"
            >
              <GoogleGIcon />
              {authStatus
                ? authStatus
                : authBusy
                ? 'Connecting to Google…'
                : 'Continue with Google'}
            </button>

            {authStatus && !authError && (
              <div
                data-testid="oauth-status-line"
                className="text-xs font-medium text-[#9CC8BA] pt-0.5"
              >
                {authStatus}
              </div>
            )}

            <div className="flex items-center justify-center gap-4 pt-1">
              <button
                type="button"
                onClick={onContinueOffline}
                data-testid="continue-offline-btn"
                className="text-xs text-[#838D96] hover:text-white py-2 px-1 transition"
              >
                Continue offline
              </button>
              <span className="text-[#1E2328]">·</span>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="text-xs text-[#838D96] hover:text-white py-2 px-1 inline-flex items-center gap-1 transition"
              >
                <Upload className="w-3 h-3" /> Import JSON
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleRestoreBackup}
              />
            </div>

            {(authError || error) && (
              <div
                data-testid="oauth-error-banner"
                className="rounded-xl bg-[#1B1415] border border-[#D95F5F]/40 px-3.5 py-2.5 text-xs text-[#D95F5F] break-words"
              >
                {authError || error}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <span
            data-testid="runtime-platform-badge"
            className="px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.06] text-[10px] font-medium tracking-wide text-[#838D96]"
          >
            {runtimeBadge.label}
          </span>
          <p className="text-[10px] tracking-[0.24em] text-[#838D96]/55 uppercase">
            ARC 616 · BUILT IN SILENCE
          </p>
        </div>
      </div>
    );
  }

  // STATE 3 (STEP 2): Signed In (or Offline Guest), Profile Incomplete -> Dedicated Profile Tile
  const handleEnterApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = name.trim();
    const ag = parseInt(ageInput, 10);
    const ht = parseFloat(heightCmInput);
    const cw = parseFloat(currentWeightInput);
    const tw = parseFloat(targetWeightInput);

    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (!(ag >= 13 && ag <= 100) || !(ht > 90) || !(cw > 20)) {
      setError('Enter valid age (13–100), height (cm), and current weight.');
      return;
    }

    const startKg = fromDisplayWeight(cw, unit);
    const goalKg = tw > 20 ? fromDisplayWeight(tw, unit) : startKg;
    const computedPlan = calculateGoalDailyCalorieTarget({
      weightKg: startKg,
      heightCm: Math.round(ht),
      age: ag,
      sex,
      activityLevel,
      targetWeightKg: goalKg,
      targetDate: targetDate || undefined,
      todayIso,
    });

    setSubmitting(true);
    try {
      const builtProfile = buildProfileFromOnboarding({
        athleteName: cleanName,
        avatarInitials: deriveInitials(cleanName),
        avatarDataUrl: googleAvatarUrl,
        defaultUnit: unit,
        age: ag,
        sex,
        activityLevel,
        startingWeightKg: startKg,
        targetWeightKg: goalKg,
        heightCm: Math.round(ht),
        targetDate: targetDate || todayIso,
        dailyCalorieTarget: computedPlan.dailyTarget || 2000,
        proteinTargetMin: Math.max(90, Math.round(goalKg * 1.8)),
        weekdayStepTarget: 7000,
        weekendStepTarget: 10000,
      });
      await onCompleteProfile(builtProfile);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#0B0D0F] text-white flex flex-col justify-center px-4 py-6 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-[calc(env(safe-area-inset-bottom,0px)+24px)]">
      <div className="w-full max-w-md mx-auto space-y-5 view-transition">
        <div className="flex justify-center">
          <ArcLogo height={22} />
        </div>

        <form
          onSubmit={handleEnterApp}
          data-testid="complete-profile-tile"
          className="bg-[#14181B] border border-[#1E2328] rounded-3xl p-6 space-y-5"
        >
          {/* Signed-In Confirmation Pill */}
          <div className="space-y-2.5">
            {authUser && (
              <div
                data-testid="signed-in-email-badge"
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1E2328] text-xs text-[#9CC8BA] max-w-full"
              >
                <span className="w-4 h-4 rounded-full bg-[#9CC8BA]/20 flex items-center justify-center shrink-0">
                  <Check className="w-2.5 h-2.5 text-[#9CC8BA]" strokeWidth={3} />
                </span>
                <span className="truncate">Signed in as {authUser.email}</span>
              </div>
            )}

            <div>
              <h1 className="text-xl font-semibold text-white">Complete your profile</h1>
              <p className="text-xs text-[#838D96] mt-1">
                Sets your goal-aligned daily calorie target and Mifflin-St Jeor BMR. Everything is editable later.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {/* Name (auto-prefilled from Google) */}
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[#838D96]">Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm text-white placeholder:text-[#838D96]/50 focus:outline-none focus:border-[#9CC8BA]/50"
              />
            </label>

            {/* Age & Gender */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#838D96]">Age</span>
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min={13}
                  max={100}
                  value={ageInput}
                  onChange={(e) => setAgeInput(e.target.value)}
                  placeholder="24"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm text-white tabular-nums placeholder:text-[#838D96]/50 focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>

              <div className="space-y-1">
                <span className="text-[11px] font-medium text-[#838D96]">Gender</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['Male', 'Female'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSex(g)}
                      className={`min-h-[44px] rounded-xl text-xs font-medium transition ${
                        sex === g
                          ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/35'
                          : 'bg-[#0B0D0F] text-[#838D96] border border-[#1E2328]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Height & Units */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#838D96]">Height (cm)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min={90}
                  max={250}
                  value={heightCmInput}
                  onChange={(e) => setHeightCmInput(e.target.value)}
                  placeholder="178"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm text-white tabular-nums placeholder:text-[#838D96]/50 focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>

              <div className="space-y-1">
                <span className="text-[11px] font-medium text-[#838D96]">Units</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['kg', 'lb'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`min-h-[44px] rounded-xl text-xs font-medium uppercase transition ${
                        unit === u
                          ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/35'
                          : 'bg-[#0B0D0F] text-[#838D96] border border-[#1E2328]'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Current Weight & Target Weight */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#838D96]">
                  Current Weight ({unit})
                </span>
                <input
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  required
                  value={currentWeightInput}
                  onChange={(e) => setCurrentWeightInput(e.target.value)}
                  placeholder={unit === 'kg' ? '82' : '180'}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm text-white tabular-nums placeholder:text-[#838D96]/50 focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#838D96]">
                  Target Weight ({unit})
                </span>
                <input
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={targetWeightInput}
                  onChange={(e) => setTargetWeightInput(e.target.value)}
                  placeholder={unit === 'kg' ? '74' : '165'}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm text-[#9CC8BA] tabular-nums placeholder:text-[#838D96]/50 focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>
            </div>

            {/* Target Date & Activity Level */}
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[#838D96]">
                Target Date <span className="text-[#838D96]/60">(optional)</span>
              </span>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm text-white tabular-nums focus:outline-none focus:border-[#9CC8BA]/50"
              />
            </label>

            <div className="space-y-1">
              <span className="text-[11px] font-medium text-[#838D96]">Activity Level</span>
              <div className="grid grid-cols-4 gap-1.5">
                {ACTIVITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActivityLevel(opt.id)}
                    className={`min-h-[36px] px-1 rounded-xl text-[11px] font-medium transition ${
                      activityLevel === opt.id
                        ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/35'
                        : 'bg-[#0B0D0F] text-[#838D96] border border-[#1E2328]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Quiet Live Preview */}
            {livePlan.dailyTarget > 0 && (
              <div className="rounded-xl bg-[#0B0D0F] border border-[#1E2328] px-3.5 py-2.5 flex items-center justify-between text-xs tabular-nums">
                <span className="text-[#838D96]">Goal-Aligned Target</span>
                <span className="font-semibold text-[#9CC8BA]">
                  {livePlan.dailyTarget.toLocaleString()} kcal/day
                </span>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl bg-[#1B1415] border border-[#D95F5F]/40 px-3.5 py-2.5 text-xs text-[#D95F5F]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            data-testid="enter-arc616-btn"
            className="w-full bg-[#9CC8BA] text-[#0B0D0F] font-semibold text-sm rounded-2xl py-3.5 active:scale-[0.98] transition-transform duration-150 disabled:opacity-60"
          >
            {submitting ? 'Entering ARC 616…' : 'Enter ARC 616'}
          </button>
        </form>

        {authUser && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={onSignOut}
              className="text-xs text-[#838D96] hover:text-white inline-flex items-center gap-1.5 py-1"
            >
              <LogOut className="w-3.5 h-3.5" /> Switch Google account
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
