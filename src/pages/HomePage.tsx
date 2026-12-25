import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Menu,
  Moon,
  Play,
  ShieldAlert,
  Sparkles,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ArcLogo } from '../components/common/ArcLogo';
import { DailyTargetMuscleCard } from '../components/diagrams/DailyTargetMuscleCard';
import { DailyCheckInCard } from '../components/home/DailyCheckInCard';
import { ProofLedger } from '../components/home/ProofLedger';
import { StepCounterCard } from '../components/home/StepCounterCard';
import { DayOneMirrorCard } from '../components/comparisons/DayOneMirrorCard';
import { NightLogSheet } from '../components/checkin/NightLogSheet';
import { ReviewStoryModal, ReviewStoryType } from '../components/review/ReviewStoryModal';
import { calculateMorningReadiness } from '../utils/readinessScore';
import { evaluateDeloadNudge } from '../utils/deloadNudge';
import { isHolidayFestivalActive } from '../utils/holidayFestival';
import {
  HolidayCountdownBanner,
  HolidayHeaderStar,
  HolidayTopGarland,
  SantaHatOverlay,
} from '../components/festival/HolidayHeader';
import { HolidayToolbar } from '../components/festival/HolidayToolbar';
import {
  ACTIVITY_OPTIONS,
  calculateGoalDailyCalorieTarget,
  detectWeightPlateau,
  didMissYesterday,
  fromDisplayWeight,
  getBodyProfile,
  getTargetMusclesForDay,
  toDisplayWeight,
} from '../services/calculations';

export const HomePage: React.FC = () => {
  const {
    profile,
    routines,
    exercises,
    workouts,
    sets,
    personalRecords,
    bodyMetrics,
    recoveryLog,
    latestWeightKg,
    latestRecovery,
    activeWorkout,
    authUser,
    syncStatus,
    startWorkoutForDay,
    startLightToneWorkout,
    setActiveTab,
    setSecondaryView,
    setMoreOpen,
    updateProfile,
    upsertDailyCheckIn,
  } = useApp();

  const [checkInFocus] = useState<'weight' | 'steps' | 'calories' | null>(null);
  const [showBmrSheet, setShowBmrSheet] = useState(false);
  const [showNightLog, setShowNightLog] = useState(false);
  const [showReadinessBreakdown, setShowReadinessBreakdown] = useState(false);
  const [ringsMounted, setRingsMounted] = useState(false);
  const [activeReviewStory, setActiveReviewStory] = useState<{
    type: ReviewStoryType;
    yearMonthOverride?: string;
  } | null>(null);

  // Trigger smooth 700ms SVG ring & progress bar animation from 0 on mount
  useEffect(() => {
    const raf = requestAnimationFrame(() => setRingsMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const now = new Date();
  const festivalActive = isHolidayFestivalActive(now.getTime());
  const isEveningPromptHour = now.getHours() >= 20;
  const isSunday = now.getDay() === 0;
  const isFirstOfMonth = now.getDate() === 1;
  const todayLocalIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevYearMonth = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(
    2,
    '0'
  )}`;

  const weeklyBannerKey = `arc616_review_dismissed_weekly_${todayLocalIso}`;
  const monthlyBannerKey = `arc616_review_dismissed_monthly_${prevYearMonth}`;

  const [weeklyBannerDismissed, setWeeklyBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(weeklyBannerKey) === '1';
    } catch {
      return false;
    }
  });
  const [monthlyBannerDismissed, setMonthlyBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(monthlyBannerKey) === '1';
    } catch {
      return false;
    }
  });

  const dismissWeeklyBanner = () => {
    setWeeklyBannerDismissed(true);
    try {
      localStorage.setItem(weeklyBannerKey, '1');
    } catch {
      // ignore
    }
  };

  const dismissMonthlyBanner = () => {
    setMonthlyBannerDismissed(true);
    try {
      localStorage.setItem(monthlyBannerKey, '1');
    } catch {
      // ignore
    }
  };

  const unit = profile.defaultUnit || 'kg';
  const fullName = (profile.athleteName || 'Athlete').trim();
  const missedYesterday = useMemo(() => didMissYesterday(workouts, bodyMetrics), [bodyMetrics, workouts]);
  const showSyncedDot =
    syncStatus === 'SYNCED' || (Boolean(authUser) && syncStatus === 'ONLINE') || syncStatus === 'ONLINE';

  const todayRoutine = useMemo(
    () => routines.find((r) => r.dayNumber === profile.currentCycleDay) || routines[0],
    [profile.currentCycleDay, routines]
  );

  const todayTargetMuscles = useMemo(
    () => getTargetMusclesForDay(todayRoutine, exercises),
    [exercises, todayRoutine]
  );

  const nextTrainingRoutine = useMemo(() => {
    if (!todayRoutine || routines.length === 0) return undefined;
    for (let offset = 1; offset <= 8; offset++) {
      const candidateDay = ((todayRoutine.dayNumber - 1 + offset) % 8) + 1;
      const found = routines.find((r) => r.dayNumber === candidateDay && r.exercises.length > 0);
      if (found) return found;
    }
    return undefined;
  }, [routines, todayRoutine]);

  // Goal-Aligned Daily Calorie Target (Mifflin-St Jeor BMR & TDEE + Safety Floor)
  const activeWeightKg = latestWeightKg > 0 ? latestWeightKg : profile.startingWeightKg;
  const userAge = profile.age && profile.age > 0 ? profile.age : 25;
  const userSex = profile.sex === 'Female' ? 'Female' : 'Male';
  const userActivity = profile.activityLevel || 'moderate';
  const activityLabel = ACTIVITY_OPTIONS.find((a) => a.id === userActivity)?.shortLabel || 'Moderate';

  const goalPlan = useMemo(
    () =>
      calculateGoalDailyCalorieTarget({
        weightKg: activeWeightKg,
        heightCm: profile.heightCm,
        age: userAge,
        sex: userSex,
        activityLevel: userActivity,
        targetWeightKg: profile.targetWeightKg,
        targetDate: profile.targetDate,
        todayIso: todayLocalIso,
        customDailyCalorieGoal: profile.dailyCalorieTarget,
        useCustomOverride: profile.useCustomCalorieTarget,
      }),
    [
      activeWeightKg,
      profile.dailyCalorieTarget,
      profile.heightCm,
      profile.targetDate,
      profile.targetWeightKg,
      profile.useCustomCalorieTarget,
      todayLocalIso,
      userActivity,
      userAge,
      userSex,
    ]
  );

  const { bmr, tdee, dailyTarget, safetyFloor, computedDailyTarget, isCustomOverride } = goalPlan;
  const bodyProfile = useMemo(
    () => getBodyProfile(activeWeightKg, profile.heightCm, bmr),
    [activeWeightKg, bmr, profile.heightCm]
  );

  // Zero-Hardware Morning Readiness Score (0-100)
  const morningReadiness = useMemo(
    () =>
      calculateMorningReadiness({
        bodyMetrics,
        workouts,
        recoveryLog,
        profile,
        dailyCalorieTarget: dailyTarget,
        todayIso: todayLocalIso,
      }),
    [bodyMetrics, dailyTarget, profile, recoveryLog, todayLocalIso, workouts]
  );

  // Automatic 5+ Consecutive Strong Weeks Deload Nudge
  const deloadNudge = useMemo(() => evaluateDeloadNudge(workouts), [workouts]);
  const deloadDismissKey = `arc616_deload_nudge_dismissed_${deloadNudge.currentWeekKey}`;
  const [deloadDismissed, setDeloadDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(deloadDismissKey) === '1';
    } catch {
      return false;
    }
  });
  const dismissDeloadNudge = () => {
    setDeloadDismissed(true);
    try {
      localStorage.setItem(deloadDismissKey, '1');
    } catch {
      // ignore
    }
  };

  const restingPct = tdee > 0 ? Math.min(100, Math.round((bmr / tdee) * 100)) : 75;
  const activityPct = Math.max(0, 100 - restingPct);

  const todayIso = todayLocalIso;
  const todayMetric = bodyMetrics.find((m) => m.date === todayIso);
  const todayMeals = todayMetric?.meals || [];
  const todayCalories =
    todayMeals.length > 0
      ? todayMeals.reduce((sum, m) => sum + (m.calories || 0), 0)
      : todayMetric?.caloriesConsumed || 0;
  const todayProtein =
    todayMeals.length > 0
      ? todayMeals.reduce((sum, m) => sum + (m.protein || 0), 0)
      : todayMetric?.proteinGrams || 0;
  const proteinTarget = profile.proteinTargetMin > 0 ? profile.proteinTargetMin : 150;
  const calorieProgressPct =
    dailyTarget > 0 ? Math.min(100, Math.round((todayCalories / dailyTarget) * 100)) : 0;
  const remainingCaloriesToday = Math.max(0, dailyTarget - todayCalories);
  const proteinProgressPct =
    proteinTarget > 0 ? Math.min(100, Math.round((todayProtein / proteinTarget) * 100)) : 0;

  const currentWeightDisplay = activeWeightKg > 0 ? toDisplayWeight(activeWeightKg, unit) : null;
  const targetWeightDisplay =
    profile.targetWeightKg > 0 ? toDisplayWeight(profile.targetWeightKg, unit) : null;
  const remainingDisplay =
    currentWeightDisplay !== null && targetWeightDisplay !== null
      ? Math.max(0, currentWeightDisplay - targetWeightDisplay)
      : null;

  const deadlineMeta = useMemo(() => {
    if (!profile.targetDate) return { formatted: '', daysLeft: null as number | null };
    const targetObj = new Date(`${profile.targetDate}T12:00:00`);
    if (Number.isNaN(targetObj.getTime())) return { formatted: '', daysLeft: null as number | null };
    const todayNoon = new Date(`${todayLocalIso}T12:00:00`);
    const daysLeft = Math.max(1, Math.ceil((targetObj.getTime() - todayNoon.getTime()) / 86400000));
    const formatted = targetObj.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return { formatted, daysLeft };
  }, [profile.targetDate, todayLocalIso]);

  const [quickHeight, setQuickHeight] = useState(String(profile.heightCm || ''));
  const [quickWeight, setQuickWeight] = useState(
    currentWeightDisplay !== null ? String(currentWeightDisplay) : ''
  );
  const [quickTargetWeight, setQuickTargetWeight] = useState(
    targetWeightDisplay !== null ? String(targetWeightDisplay) : ''
  );
  const [quickTargetDate, setQuickTargetDate] = useState(profile.targetDate || '');
  const [quickCustomCal, setQuickCustomCal] = useState(
    profile.useCustomCalorieTarget && profile.dailyCalorieTarget > 0
      ? String(profile.dailyCalorieTarget)
      : ''
  );

  const openBmrSheet = () => {
    setQuickHeight(String(profile.heightCm || ''));
    setQuickWeight(currentWeightDisplay !== null ? String(currentWeightDisplay) : '');
    setQuickTargetWeight(targetWeightDisplay !== null ? String(targetWeightDisplay) : '');
    setQuickTargetDate(profile.targetDate || '');
    setQuickCustomCal(
      profile.useCustomCalorieTarget && profile.dailyCalorieTarget > 0
        ? String(profile.dailyCalorieTarget)
        : ''
    );
    setShowBmrSheet(true);
  };

  const saveQuickBodyEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = parseInt(quickHeight, 10);
    const wDisplay = parseFloat(quickWeight);
    const twDisplay = parseFloat(quickTargetWeight);
    const customCalNum = parseInt(quickCustomCal, 10);

    const profilePatch: Partial<typeof profile> = {};
    if (h > 90 && h !== profile.heightCm) {
      profilePatch.heightCm = h;
    }
    if (twDisplay > 20) {
      const nextTargetKg = fromDisplayWeight(twDisplay, unit);
      if (Math.abs(nextTargetKg - profile.targetWeightKg) > 0.01) {
        profilePatch.targetWeightKg = nextTargetKg;
      }
    }
    if (quickTargetDate && quickTargetDate !== profile.targetDate) {
      profilePatch.targetDate = quickTargetDate;
    }
    if (quickCustomCal.trim() !== '' && customCalNum >= 1000) {
      profilePatch.dailyCalorieTarget = customCalNum;
      profilePatch.useCustomCalorieTarget = true;
    } else if (profile.useCustomCalorieTarget) {
      profilePatch.useCustomCalorieTarget = false;
    }

    if (Object.keys(profilePatch).length > 0) {
      await updateProfile(profilePatch);
    }
    if (wDisplay > 20) {
      await upsertDailyCheckIn(todayIso, { weightKg: fromDisplayWeight(wDisplay, unit) });
    }
    setShowBmrSheet(false);
  };

  const plateau = detectWeightPlateau(bodyMetrics);

  const launchPrimaryWorkout = () => {
    if (profile.sex === 'Female') {
      const lightDay = (((profile.currentCycleDay - 1) % 4) + 1) as 1 | 2 | 3 | 4;
      startLightToneWorkout(lightDay);
    } else if (todayRoutine) {
      startWorkoutForDay(todayRoutine.dayNumber);
    }
  };

  const recentWorkouts = useMemo(() => workouts.slice(0, 4), [workouts]);

  return (
    <div className="space-y-5">
      {/* Holiday Top Pine Garland weaving under the status bar (Dec 25 - Jan 2) */}
      {festivalActive && (
        <div className="pt-[calc(env(safe-area-inset-top,0px))]">
          <HolidayTopGarland />
        </div>
      )}

      {/* Balanced Dead-Center Home Header: Hamburger (Left) | ΛRC 616 (True Center) | Profile Avatar (Right) */}
      <header
        className={`relative flex items-center justify-between -mx-4 px-5 pb-3 ${
          festivalActive ? 'pt-1' : 'pt-[calc(env(safe-area-inset-top,0px)+12px)]'
        }`}
      >
        {/* Left: 3-line menu */}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-label="Open menu"
          data-testid="home-menu-btn"
          className="w-10 h-10 flex items-center justify-start text-[#F2F4F5]/90 arc-press"
        >
          <Menu className="w-6 h-6" strokeWidth={1.5} />
        </button>

        {/* Center: True dead-center ΛRC 616 wordmark + Twinkling Gold Star during Holiday Festival */}
        <button
          type="button"
          onClick={() => {
            setSecondaryView(null);
            setActiveTab('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-label="ARC 616 Home"
          className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center justify-center arc-press"
        >
          {festivalActive && <HolidayHeaderStar />}
          <ArcLogo height={22} />
        </button>

        {/* Right: Profile avatar + subtle sync dot + Santa Hat during Holiday Festival */}
        <button
          type="button"
          onClick={() => setSecondaryView('profile')}
          data-testid="home-profile-avatar"
          aria-label="Profile"
          className="relative w-9 h-9 rounded-full arc-press"
        >
          <div className="w-9 h-9 rounded-full bg-[#14181B] border border-white/[0.06] flex items-center justify-center overflow-hidden">
            {profile.avatarDataUrl ? (
              <img
                src={profile.avatarDataUrl}
                alt={fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-4 h-4 text-[#838D96]" strokeWidth={1.5} />
            )}
          </div>
          {festivalActive && <SantaHatOverlay />}
          {showSyncedDot && (
            <span
              aria-label="Synced"
              className="absolute bottom-0 right-0 w-1.5 h-1.5 rounded-full bg-[#9CC8BA] ring-2 ring-[#0B0D0F]"
            />
          )}
        </button>
      </header>

      {/* Crimson & Gold Holiday Festival 2027 Countdown Ribbon Banner */}
      {festivalActive && <HolidayCountdownBanner />}

      {/* Quiet Momentum Whisper */}
      {missedYesterday && (
        <div className="flex items-center justify-end text-xs text-[#9CC8BA] -mt-2 px-1">
          <span className="font-medium">Never miss twice.</span>
        </div>
      )}

      {/* Safety / Deload Banners */}
      {latestRecovery?.painOrSymptoms && (
        <div className="arc-panel-crimson rounded-[20px] p-3.5 flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-[#D95F5F] shrink-0 mt-0.5" strokeWidth={1.5} />
          <div className="text-xs space-y-1">
            <div className="font-semibold text-[#F2F4F5]">Safety Protocol Active</div>
            <p className="text-[#838D96] leading-relaxed">
              Symptoms logged in Recovery. Stop aggravating movements, keep volume paused, and consult a clinician.
            </p>
          </div>
        </div>
      )}

      {!latestRecovery?.painOrSymptoms && latestRecovery?.deloadRecommended && (
        <div className="arc-card rounded-[20px] p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#838D96]">
            <AlertTriangle className="w-4 h-4 text-[#D95F5F] shrink-0" strokeWidth={1.5} />
            <span>Readiness {latestRecovery.readinessScore}% — volume progression paused.</span>
          </div>
          <button
            onClick={() => setSecondaryView('recovery')}
            className="arc-pill-sage shrink-0 arc-press"
          >
            Audit
          </button>
        </div>
      )}

      {/* Automatic 5+ Strong Weeks Deload Nudge */}
      {deloadNudge.shouldNudge && !deloadDismissed && (
        <div
          data-testid="deload-nudge-banner"
          className="arc-panel-gold rounded-[20px] px-4 py-3 flex items-start justify-between gap-3"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="arc-eyebrow text-[#9CC8BA]">
              DELOAD NUDGE · {deloadNudge.consecutiveStrongWeeks} WEEKS
            </div>
            <p className="text-xs text-[#F2F4F5]/90 leading-relaxed">{deloadNudge.message}</p>
          </div>
          <button
            type="button"
            onClick={dismissDeloadNudge}
            aria-label="Dismiss Deload Nudge"
            className="w-8 h-8 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96] shrink-0 arc-press"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* Active Workout Resume Row */}
      {activeWorkout && (
        <button
          onClick={() => setActiveTab('train')}
          className="w-full min-h-[54px] px-4 py-3 rounded-[20px] arc-panel-gold flex items-center justify-between text-left arc-press"
        >
          <div className="min-w-0">
            <div className="arc-eyebrow text-[#9CC8BA]">Session In Progress</div>
            <div className="text-sm font-semibold text-[#F2F4F5] truncate mt-0.5">
              Day {activeWorkout.dayNumber} · {activeWorkout.routineTitle}
            </div>
          </div>
          <span className="arc-pill-sage shrink-0">Resume</span>
        </button>
      )}

      {/* Primary Hero Card: Goal-Aligned Daily Calorie Target + Hairline Progress Bar */}
      <div
        role="button"
        tabIndex={0}
        onClick={openBmrSheet}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openBmrSheet();
          }
        }}
        data-testid="target-plan-hero-card"
        className={`relative overflow-hidden rounded-[24px] arc-hero-card p-6 space-y-5 cursor-pointer arc-press ${
          festivalActive ? 'holiday-hero-frame' : ''
        }`}
      >
        {/* Woven Pine Needles, Red Berries & Warm Gold Fairy Lights Corner Trim */}
        {festivalActive && (
          <>
            <svg
              viewBox="0 0 360 16"
              preserveAspectRatio="none"
              className="pointer-events-none absolute top-0 inset-x-0 w-full h-3.5 opacity-90"
              aria-hidden="true"
            >
              <path
                d="M0,3 Q45,10 90,3 T180,3 T270,3 T360,3"
                fill="none"
                stroke="#2E7D32"
                strokeWidth="3.5"
                strokeDasharray="5 2.5"
              />
              {[24, 72, 120, 168, 216, 264, 312, 342].map((cx, i) => (
                <circle
                  key={cx}
                  cx={cx}
                  cy={i % 2 === 0 ? 5.5 : 4.2}
                  r={i % 3 === 0 ? 2.4 : 1.9}
                  fill={i % 3 === 0 ? '#D32F2F' : '#FFD700'}
                  className={i % 3 !== 0 ? 'holiday-twinkle' : undefined}
                />
              ))}
            </svg>
          </>
        )}

        <div className="text-center space-y-2.5 pt-0.5 relative z-10">
          <div className="arc-eyebrow">
            {targetWeightDisplay !== null
              ? `DAILY TARGET · TO REACH ${targetWeightDisplay} ${unit.toUpperCase()}`
              : 'DAILY TARGET · GOAL PLAN'}
          </div>
          <div className="flex items-baseline justify-center">
            <span className="text-[44px] font-semibold tracking-[-0.03em] leading-none text-[#F2F4F5] tabular-nums">
              {dailyTarget > 0 ? dailyTarget.toLocaleString() : '—'}
            </span>
            <span className="text-sm font-normal text-[#838D96] ml-1">kcal</span>
            {/* Tiny Golden Santa Sleigh & Reindeer Silhouette */}
            {festivalActive && (
              <svg
                viewBox="0 0 58 22"
                className="w-11 h-4 ml-2 self-center text-[#FFD700] drop-shadow-[0_0_6px_rgba(255,215,0,0.45)] shrink-0"
                fill="currentColor"
                aria-hidden="true"
              >
                {/* Sleigh */}
                <path d="M4,15 L18,15 C20,15 22,13 22,11 L19,11 L18,8 L10,8 L8,13 L4,13 Z" />
                <path d="M2,17.5 C7,19 19,19 24,16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                {/* Reins */}
                <line x1="21" y1="11" x2="36" y2="11" stroke="currentColor" strokeWidth="0.9" opacity="0.85" />
                {/* Reindeer silhouette */}
                <path d="M36,12 L44,11 L47,8 L49,8 L48,11 L51,11 L49,13 L47,17 L45,17 L45,14 L40,14 L38,17 L36,17 L37,13 Z" />
                <path d="M47,8 L48,5 M47,8 L50,5.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
                {/* Guiding star */}
                <circle cx="54" cy="6" r="1.4" fill="#FFF8DC" />
              </svg>
            )}
          </div>

          {/* Hairline Horizontal Eaten vs. Target Progress Bar (+ Glowing Golden Snowflake Thumb in Festival Mode) */}
          {dailyTarget > 0 && (
            <div className="max-w-[260px] mx-auto pt-1 space-y-1.5">
              <div className="relative flex items-center">
                <div className="h-[3.5px] w-full rounded-full bg-[#1E2328] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      festivalActive
                        ? 'bg-gradient-to-r from-[#D32F2F] via-[#F5B041] to-[#FFD700] shadow-[0_0_12px_rgba(255,215,0,0.55)]'
                        : 'bg-[#9CC8BA] shadow-[0_0_12px_rgba(156,200,186,0.4)]'
                    }`}
                    style={{ width: ringsMounted ? `${calorieProgressPct}%` : '0%' }}
                  />
                </div>
                {festivalActive && (
                  <span
                    aria-hidden="true"
                    className="absolute -translate-x-1/2 text-[12px] leading-none text-[#FFD700] drop-shadow-[0_0_8px_rgba(255,215,0,0.9)] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none select-none"
                    style={{
                      left: ringsMounted
                        ? `${Math.min(98, Math.max(4, calorieProgressPct))}%`
                        : '4%',
                    }}
                  >
                    ❄
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#838D96] tabular-nums">
                <span>
                  {todayCalories.toLocaleString()} / {dailyTarget.toLocaleString()} eaten
                </span>
                <span className={festivalActive ? 'text-[#FFD700]' : 'text-[#9CC8BA]'}>
                  {remainingCaloriesToday > 0
                    ? `${remainingCaloriesToday.toLocaleString()} left`
                    : 'Target met'}
                </span>
              </div>
            </div>
          )}

          {tdee > 0 && (
            <div className="text-[11px] text-[#838D96]/75 tabular-nums">
              Maintenance {tdee.toLocaleString()} kcal
            </div>
          )}
        </div>

        {/* Bottom 3-Pill Footer Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-white/[0.05] text-xs">
          <span className="font-medium text-[#F2F4F5] tabular-nums">
            {currentWeightDisplay !== null ? currentWeightDisplay : '—'} →{' '}
            {targetWeightDisplay !== null ? targetWeightDisplay : '—'}
            <span className="text-[#838D96] font-normal ml-1">{unit}</span>
          </span>

          <span className="arc-pill-sage tabular-nums">
            {remainingDisplay !== null
              ? remainingDisplay <= 0
                ? 'Goal reached'
                : `${remainingDisplay.toFixed(1)} ${unit} to go`
              : 'Set target'}
          </span>

          <span className="text-[11px] text-[#838D96] tabular-nums">
            {deadlineMeta.formatted && deadlineMeta.daysLeft !== null
              ? `${deadlineMeta.formatted} · ${deadlineMeta.daysLeft}d left`
              : 'Set deadline'}
          </span>
        </div>
      </div>

      {/* 2-Column Biometric Bento Row: Morning Readiness (Left) + Today's Fuel / Protein (Right) */}
      {(() => {
        const radius = 26;
        const circumference = 2 * Math.PI * radius;
        const readinessOffset = ringsMounted
          ? circumference * (1 - morningReadiness.score / 100)
          : circumference;
        const proteinOffset = ringsMounted
          ? circumference * (1 - proteinProgressPct / 100)
          : circumference;

        const statusBadgeClass =
          morningReadiness.status === 'Optimal'
            ? 'arc-pill-sage'
            : morningReadiness.status === 'Recover'
            ? 'px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide bg-[#D95F5F]/12 text-[#D95F5F] border border-[#D95F5F]/20'
            : 'px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide bg-white/[0.05] text-[#F2F4F5] border border-white/[0.08]';

        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              {/* Left Bento Tile: Readiness Score */}
              <div
                role="button"
                tabIndex={0}
                data-testid="morning-readiness-card"
                onClick={() => setShowReadinessBreakdown((v) => !v)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setShowReadinessBreakdown((v) => !v);
                  }
                }}
                className={`rounded-[20px] arc-card p-4 flex flex-col justify-between gap-3 cursor-pointer arc-press ${
                  festivalActive ? 'border-[#FFD700]/25 shadow-[0_8px_28px_-12px_rgba(245,176,65,0.28)]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="arc-eyebrow">READINESS</span>
                  {festivalActive ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide bg-gradient-to-r from-[#D32F2F]/85 to-[#8E1B1B]/85 text-[#FFD700] border border-[#FFD700]/45 whitespace-nowrap">
                      Festive Vitality
                    </span>
                  ) : (
                    <span className={statusBadgeClass}>{morningReadiness.status}</span>
                  )}
                </div>

                <div className="flex items-center justify-center py-1">
                  <div className="relative w-[68px] h-[68px] flex items-center justify-center">
                    <svg className="w-[68px] h-[68px] -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                      {festivalActive && (
                        <defs>
                          <linearGradient id="readinessFestiveGold" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#FFD700" />
                            <stop offset="100%" stopColor="#F5B041" />
                          </linearGradient>
                          <filter id="readinessGoldGlow" x="-30%" y="-30%" width="160%" height="160%">
                            <feGaussianBlur stdDeviation="1.8" result="blur" />
                            <feMerge>
                              <feMergeNode in="blur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>
                      )}
                      <circle
                        cx="32"
                        cy="32"
                        r={radius}
                        fill="none"
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="3.2"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r={radius}
                        fill="none"
                        stroke={
                          festivalActive
                            ? 'url(#readinessFestiveGold)'
                            : morningReadiness.status === 'Recover'
                            ? '#D95F5F'
                            : '#9CC8BA'
                        }
                        filter={festivalActive ? 'url(#readinessGoldGlow)' : undefined}
                        strokeWidth={festivalActive ? '3.8' : '3.2'}
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={readinessOffset}
                        className="arc-ring-stroke"
                      />
                      {festivalActive && (
                        <>
                          <circle cx="56" cy="18" r="1.5" fill="#FFD700" className="holiday-twinkle" />
                          <circle cx="12" cy="50" r="1.3" fill="#FFF8DC" className="holiday-twinkle" />
                          <circle cx="52" cy="52" r="1.4" fill="#F5B041" className="holiday-twinkle" />
                        </>
                      )}
                    </svg>
                    <span className="absolute text-xl font-semibold tracking-[-0.03em] text-[#F2F4F5] tabular-nums">
                      {morningReadiness.score}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-[#838D96] leading-snug line-clamp-2">
                  {morningReadiness.actionLine.replace(/^Readiness \d+\s*·\s*/, '')}
                </p>
              </div>

              {/* Right Bento Tile: Today's Fuel & Protein */}
              <button
                type="button"
                onClick={() => setSecondaryView('meals')}
                data-testid="home-fuel-bento-card"
                className="rounded-[20px] arc-card p-4 flex flex-col justify-between gap-3 text-left arc-press"
              >
                <div className="flex items-center justify-between gap-1.5 w-full">
                  <span className="arc-eyebrow">PROTEIN</span>
                  <span className="arc-pill-sage tabular-nums">{proteinProgressPct}%</span>
                </div>

                <div className="flex items-center justify-center py-1 w-full">
                  <div className="relative w-[68px] h-[68px] flex items-center justify-center">
                    <svg className="w-[68px] h-[68px] -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                      <circle
                        cx="32"
                        cy="32"
                        r={radius}
                        fill="none"
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="3.2"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r={radius}
                        fill="none"
                        stroke="#9CC8BA"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={proteinOffset}
                        className="arc-ring-stroke"
                      />
                    </svg>
                    <div className="absolute flex items-baseline">
                      <span className="text-lg font-semibold tracking-[-0.03em] text-[#F2F4F5] tabular-nums">
                        {todayProtein}
                      </span>
                      <span className="text-[10px] font-normal text-[#838D96] ml-0.5">g</span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-[#838D96] leading-snug tabular-nums">
                  {todayProtein < proteinTarget
                    ? `${proteinTarget - todayProtein}g left · ${todayMeals.length} ${
                        todayMeals.length === 1 ? 'meal' : 'meals'
                      }`
                    : `Goal hit · ${todayCalories.toLocaleString()} kcal`}
                </p>
              </button>
            </div>

            {showReadinessBreakdown && (
              <div className="rounded-[20px] arc-card p-3.5 grid grid-cols-3 gap-2 tabular-nums view-transition">
                <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] p-2.5 text-center">
                  <div className="arc-eyebrow">Sleep 35%</div>
                  <div className="text-sm font-semibold text-[#F2F4F5] mt-0.5">
                    {morningReadiness.breakdown.sleep}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] p-2.5 text-center">
                  <div className="arc-eyebrow">Strain 35%</div>
                  <div className="text-sm font-semibold text-[#F2F4F5] mt-0.5">
                    {morningReadiness.breakdown.strain}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] p-2.5 text-center">
                  <div className="arc-eyebrow">Fuel 30%</div>
                  <div className="text-sm font-semibold text-[#9CC8BA] mt-0.5">
                    {morningReadiness.breakdown.fuel}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Dedicated Step Counter & 10K Goal Ring Card */}
      <StepCounterCard />

      {/* Compact Single-Line Quick Action Pill Strip: Log Meal · Night Log · Vitals · Train */}
      <div className="grid grid-cols-4 gap-2">
        {[
          {
            label: 'Log Meal',
            icon: <Utensils className="w-3.5 h-3.5 text-[#9CC8BA] shrink-0" strokeWidth={1.5} />,
            onClick: () => setSecondaryView('meals'),
            testId: 'quick-log-meal',
          },
          {
            label: 'Night Log',
            icon: <Moon className="w-3.5 h-3.5 text-[#9CC8BA] shrink-0" strokeWidth={1.5} />,
            onClick: () => setShowNightLog(true),
            testId: 'open-night-log-cta',
          },
          {
            label: 'Vitals',
            icon: <Droplets className="w-3.5 h-3.5 text-[#9CC8BA] shrink-0" strokeWidth={1.5} />,
            onClick: () => setSecondaryView('vitals'),
            testId: 'quick-vitals',
          },
          {
            label: 'Train',
            icon: <Play className="w-3.5 h-3.5 text-[#9CC8BA] shrink-0" strokeWidth={1.5} />,
            onClick: launchPrimaryWorkout,
            testId: 'start-workout-cta',
          },
        ].map((action) => (
          <button
            key={action.label}
            type="button"
            data-testid={action.testId}
            onClick={action.onClick}
            className="min-h-[42px] px-2 rounded-full arc-card flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#F2F4F5] whitespace-nowrap arc-press"
          >
            {action.icon}
            <span className="truncate">{action.label}</span>
          </button>
        ))}
      </div>

      {/* Subtle Post-8 PM Night Log Prompt (if today's night log isn't saved yet) */}
      {isEveningPromptHour && !todayMetric?.nightLoggedAt && (
        <button
          type="button"
          onClick={() => setShowNightLog(true)}
          className="w-full rounded-[20px] arc-card px-4 py-3.5 flex items-center justify-between gap-3 text-left arc-press"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center shrink-0">
              <Moon className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F2F4F5]">Log tonight</div>
              <div className="text-xs text-[#838D96] truncate">
                Steps, macros & sleep window for today’s verdict
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#838D96] shrink-0" strokeWidth={1.5} />
        </button>
      )}

      {/* Today's Saved Verdict Compact Strip */}
      {todayMetric?.verdict && (
        <button
          type="button"
          onClick={() => setShowNightLog(true)}
          className="w-full rounded-[20px] arc-card px-4 py-3 flex items-center justify-between gap-3 text-left arc-press"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="arc-eyebrow">TODAY’S VERDICT</span>
              <span className="arc-pill-sage">{todayMetric.verdict.label}</span>
            </div>
            <p className="text-xs text-[#838D96] truncate mt-1">{todayMetric.verdict.summary}</p>
          </div>
          <div className="text-right shrink-0 tabular-nums">
            <div className="text-base font-semibold text-[#F2F4F5]">{todayMetric.verdict.score}</div>
            <div className="text-[10px] text-[#838D96]">/100</div>
          </div>
        </button>
      )}

      {/* Scheduled Sunday Weekly Review Banner */}
      {isSunday && !weeklyBannerDismissed && (
        <div className="rounded-[20px] arc-panel-gold px-4 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveReviewStory({ type: 'weekly' })}
            className="flex items-center gap-3 min-w-0 text-left flex-1 arc-press"
          >
            <span className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F2F4F5]">Your Weekly Review is ready</div>
              <div className="text-xs text-[#838D96]">Tap to view your 6-slide Sunday recap</div>
            </div>
          </button>
          <button
            type="button"
            onClick={dismissWeeklyBanner}
            aria-label="Dismiss Weekly Review banner"
            className="w-8 h-8 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96] shrink-0 arc-press"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* Scheduled 1st-of-Month Monthly Review Banner */}
      {isFirstOfMonth && !monthlyBannerDismissed && (
        <div className="rounded-[20px] arc-panel-gold px-4 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              setActiveReviewStory({ type: 'monthly', yearMonthOverride: prevYearMonth })
            }
            className="flex items-center gap-3 min-w-0 text-left flex-1 arc-press"
          >
            <span className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F2F4F5]">Your Monthly Review is ready</div>
              <div className="text-xs text-[#838D96]">Tap to view your 7-slide monthly recap</div>
            </div>
          </button>
          <button
            type="button"
            onClick={dismissMonthlyBanner}
            aria-label="Dismiss Monthly Review banner"
            className="w-8 h-8 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96] shrink-0 arc-press"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* Plateau Prompt */}
      {plateau.isPlateau && (
        <div className="rounded-[20px] arc-card p-3.5 flex items-center justify-between gap-2.5">
          <div className="text-xs text-[#838D96]">
            <strong className="text-[#F2F4F5]">14-day plateau:</strong> Delta {toDisplayWeight(plateau.delta14d, unit)} {unit}. Add +1,500 daily steps?
          </div>
          <button
            onClick={() => updateProfile({ plateauStepBonus: (profile.plateauStepBonus || 0) + 1500 })}
            className="min-h-[34px] px-3 arc-pill-sage shrink-0 arc-press"
          >
            +1.5k
          </button>
        </div>
      )}

      {/* Today's Target Muscles Card (Desaturated Sage #9CC8BA Silhouettes) */}
      <DailyTargetMuscleCard
        targetSummary={todayTargetMuscles}
        nextTrainingRoutine={nextTrainingRoutine}
        exercises={exercises}
        workouts={workouts}
        sets={sets}
        latestRecovery={latestRecovery}
      />

      {/* Daily Check-In (Manual Weight, Steps & Calories) */}
      <DailyCheckInCard focusField={checkInFocus} />

      {/* Recent Activity Card Rows */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <span className="arc-eyebrow">RECENT ACTIVITY</span>
          <button
            onClick={() => setActiveTab('analytics')}
            className="text-xs text-[#838D96] hover:text-[#F2F4F5] flex items-center gap-0.5"
          >
            View All <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>

        {recentWorkouts.length === 0 ? (
          <div className="rounded-[20px] arc-card p-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center mx-auto">
              <Dumbbell className="w-4 h-4 text-[#838D96]" strokeWidth={1.5} />
            </div>
            <p className="text-xs text-[#838D96]">
              No sessions completed yet. Start Day {profile.currentCycleDay} when you’re ready.
            </p>
            <button
              type="button"
              onClick={launchPrimaryWorkout}
              className="min-h-[36px] px-4 rounded-full bg-[#9CC8BA]/12 text-[#9CC8BA] border border-[#9CC8BA]/20 text-xs font-medium arc-press"
            >
              Start Day {profile.currentCycleDay}
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {recentWorkouts.map((w) => (
              <div
                key={w.id}
                className="rounded-[20px] arc-card p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center shrink-0">
                    {w.isRecoverySession ? (
                      <Flame className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />
                    ) : (
                      <Dumbbell className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#F2F4F5] truncate">
                        Day {w.dayNumber} · {w.routineTitle}
                      </span>
                    </div>
                    <div className="text-xs text-[#838D96] tabular-nums mt-0.5 truncate">
                      {w.isRecoverySession
                        ? `${(w.stepsCompleted || 0).toLocaleString()} steps · ${w.durationMinutes}m`
                        : `${w.exerciseCount} exercises • ${w.totalHardSets} working sets • ${Math.round(
                            toDisplayWeight(w.totalVolumeKg, unit)
                          ).toLocaleString()} ${unit}`}
                    </div>
                  </div>
                </div>
                <span className="arc-pill-sage shrink-0">Completed</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 12-Week Proof Ledger */}
      <ProofLedger
        workouts={workouts}
        bodyMetrics={bodyMetrics}
        recoveryLog={recoveryLog}
        unit={unit}
        dailyStepGoal={profile.dailyStepGoal || 10000}
      />

      {/* Day 1 vs Today Mirror */}
      <DayOneMirrorCard
        profile={profile}
        workouts={workouts}
        bodyMetrics={bodyMetrics}
        personalRecords={personalRecords}
      />

      {/* Interactive Holiday Festival Toolbar (Let It Snow + Tap Cheer) — Zero footer branding text */}
      {festivalActive && <HolidayToolbar />}

      {/* BMR & Metabolic Breakdown Bottom Sheet */}
      {showBmrSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm backdrop-fade flex items-end justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="BMR and Metabolic Breakdown"
          onClick={() => setShowBmrSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] arc-glass-sheet sheet-slide-up p-5 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="arc-eyebrow">MIFFLIN-ST JEOR</div>
                <h3 className="text-lg font-semibold text-[#F2F4F5] mt-0.5">Goal Plan & Daily Target</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBmrSheet(false)}
                className="w-9 h-9 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center text-[#838D96] arc-press"
                aria-label="Close Target Plan Breakdown"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 tabular-nums">
              <div className="rounded-xl bg-[#1E2328] p-3">
                <div className="text-[11px] text-[#838D96]">Daily Target</div>
                <div className="text-base font-semibold text-[#9CC8BA] mt-0.5">
                  {dailyTarget > 0 ? dailyTarget.toLocaleString() : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#1E2328] p-3">
                <div className="text-[11px] text-[#838D96]">Maintenance</div>
                <div className="text-base font-semibold text-white mt-0.5">
                  {tdee > 0 ? tdee.toLocaleString() : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#1E2328] p-3">
                <div className="text-[11px] text-[#838D96]">BMR ({activityLabel})</div>
                <div className="text-base font-semibold text-white mt-0.5">
                  {bmr > 0 ? bmr.toLocaleString() : '—'}
                </div>
              </div>
            </div>

            <p className="text-xs text-[#838D96] leading-relaxed">
              {isCustomOverride
                ? `Using your custom daily target (${dailyTarget.toLocaleString()} kcal). Goal-aligned pace is ~${computedDailyTarget.toLocaleString()} kcal/day (safety floor: ${safetyFloor.toLocaleString()} kcal).`
                : `Calculated from TDEE minus your deadline pace, protected by a ${safetyFloor.toLocaleString()} kcal safety floor.`}
            </p>

            {/* Resting vs Activity Split Bar */}
            <div className="space-y-1.5">
              <div className="h-2 rounded-full bg-[#1E2328] overflow-hidden flex">
                <div className="h-full bg-[#9CC8BA]" style={{ width: `${restingPct}%` }} />
                <div className="h-full bg-[#3A464C]" style={{ width: `${activityPct}%` }} />
              </div>
              <div className="flex justify-between text-[11px] text-[#838D96] tabular-nums">
                <span>Resting {restingPct}%</span>
                <span>Activity {activityPct}%</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#0B0D0F] border border-[#1E2328] p-3.5 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{bodyProfile.label}</span>
                <span className="text-[#9CC8BA] font-medium tabular-nums">BMI {bodyProfile.bmi || '—'}</span>
              </div>
              <p className="text-xs text-[#838D96] leading-relaxed">{bodyProfile.note}</p>
            </div>

            <form onSubmit={saveQuickBodyEdit} className="space-y-2.5 pt-2 border-t border-[#1E2328]">
              <div className="text-[11px] font-medium text-[#838D96]">Quick-Edit Target Plan & Stats</div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-[#838D96]">Current ({unit})</span>
                  <input
                    type="number"
                    step="0.1"
                    value={quickWeight}
                    onChange={(e) => setQuickWeight(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#1E2328] border border-white/[0.06] text-sm text-white tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[#838D96]">Target ({unit})</span>
                  <input
                    type="number"
                    step="0.1"
                    value={quickTargetWeight}
                    onChange={(e) => setQuickTargetWeight(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#1E2328] border border-white/[0.06] text-sm text-[#9CC8BA] tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[#838D96]">Height (cm)</span>
                  <input
                    type="number"
                    value={quickHeight}
                    onChange={(e) => setQuickHeight(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#1E2328] border border-white/[0.06] text-sm text-white tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[#838D96]">Target Date</span>
                  <input
                    type="date"
                    value={quickTargetDate}
                    onChange={(e) => setQuickTargetDate(e.target.value)}
                    className="w-full min-h-[44px] px-2.5 rounded-xl bg-[#1E2328] border border-white/[0.06] text-xs text-white tabular-nums"
                  />
                </label>
                <label className="col-span-2 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#838D96]">Custom Daily Target Override (optional)</span>
                    {quickCustomCal && (
                      <button
                        type="button"
                        onClick={() => setQuickCustomCal('')}
                        className="text-[10px] text-[#9CC8BA]"
                      >
                        Use Auto ({computedDailyTarget.toLocaleString()})
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={quickCustomCal}
                    onChange={(e) => setQuickCustomCal(e.target.value)}
                    placeholder={`Auto: ${computedDailyTarget > 0 ? computedDailyTarget.toLocaleString() : '—'} kcal`}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#1E2328] border border-white/[0.06] text-sm text-white tabular-nums placeholder:text-[#838D96]/60"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#1E2328] border border-[#9CC8BA]/30 text-[#9CC8BA] font-semibold text-sm active:scale-[0.98] transition-transform duration-100 ease-out"
              >
                Update Plan & Recalculate
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Daily Night Log Bottom Sheet */}
      <NightLogSheet open={showNightLog} onClose={() => setShowNightLog(false)} />

      {/* Interactive Weekly / Monthly Review Story Modal */}
      <ReviewStoryModal
        open={activeReviewStory !== null}
        type={activeReviewStory?.type || 'weekly'}
        yearMonthOverride={activeReviewStory?.yearMonthOverride}
        onClose={() => setActiveReviewStory(null)}
      />
    </div>
  );
};
