import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Cloud,
  CloudOff,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Play,
  Scale,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DailyTargetMuscleCard } from '../components/diagrams/DailyTargetMuscleCard';
import { DailyCheckInCard } from '../components/home/DailyCheckInCard';
import { ProofLedger } from '../components/home/ProofLedger';
import { DayOneMirrorCard } from '../components/comparisons/DayOneMirrorCard';
import {
  ACTIVITY_OPTIONS,
  calculateBMR,
  calculateTDEE,
  detectWeightPlateau,
  didMissYesterday,
  fromDisplayWeight,
  getAutoAdjustedCalorieTarget,
  getBodyProfile,
  getTargetMusclesForDay,
  getTimeAwareGreeting,
  toDisplayWeight,
} from '../services/calculations';
import { deriveInitials } from '../data/seedProfile';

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
    syncStatus,
    syncQueue,
    syncConflicts,
    setSyncDrawerOpen,
    startWorkoutForDay,
    setActiveTab,
    setSecondaryView,
    updateProfile,
    upsertDailyCheckIn,
  } = useApp();

  const [checkInFocus, setCheckInFocus] = useState<'weight' | 'steps' | 'calories' | null>(null);
  const [showBmrSheet, setShowBmrSheet] = useState(false);

  const unit = profile.defaultUnit || 'kg';
  const fullName = (profile.athleteName || 'Athlete').trim();
  const firstName = fullName.split(/\s+/)[0];
  const initials = deriveInitials(fullName);
  const greeting = useMemo(() => getTimeAwareGreeting(firstName), [firstName]);
  const missedYesterday = useMemo(() => didMissYesterday(workouts, bodyMetrics), [bodyMetrics, workouts]);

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

  // Inbuilt Mifflin-St Jeor BMR, TDEE, Body Profile & Live Daily Deficit
  const activeWeightKg = latestWeightKg > 0 ? latestWeightKg : profile.startingWeightKg;
  const userAge = profile.age && profile.age > 0 ? profile.age : 25;
  const userSex = profile.sex === 'Female' ? 'Female' : 'Male';
  const userActivity = profile.activityLevel || 'moderate';
  const activityLabel = ACTIVITY_OPTIONS.find((a) => a.id === userActivity)?.shortLabel || 'Moderate';

  const bmr = useMemo(
    () => calculateBMR(activeWeightKg, profile.heightCm, userAge, userSex),
    [activeWeightKg, profile.heightCm, userAge, userSex]
  );
  const tdee = useMemo(() => calculateTDEE(bmr, userActivity), [bmr, userActivity]);
  const bodyProfile = useMemo(
    () => getBodyProfile(activeWeightKg, profile.heightCm, bmr),
    [activeWeightKg, bmr, profile.heightCm]
  );

  const calorieCeiling = getAutoAdjustedCalorieTarget(profile, activeWeightKg);
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayMetric = bodyMetrics.find((m) => m.date === todayIso);
  const loggedCaloriesToday =
    todayMetric?.caloriesConsumed && todayMetric.caloriesConsumed > 0
      ? todayMetric.caloriesConsumed
      : latestRecovery?.date === todayIso && latestRecovery.caloriesKcal > 0
      ? latestRecovery.caloriesKcal
      : null;

  const activeCaloriesForDeficit = loggedCaloriesToday ?? calorieCeiling;
  // Deficit signed: negative means calorie deficit (-550 kcal), positive means surplus (+200 kcal)
  const netBalanceKcal = tdee > 0 && activeCaloriesForDeficit > 0 ? activeCaloriesForDeficit - tdee : null;
  const isSurplus = netBalanceKcal !== null && netBalanceKcal > 0;
  const heroLabel = isSurplus ? 'Daily Surplus' : 'Daily Deficit';
  const heroValue =
    netBalanceKcal !== null
      ? `${netBalanceKcal > 0 ? '+' : ''}${netBalanceKcal.toLocaleString()} kcal`
      : `${calorieCeiling.toLocaleString()} kcal`;

  // Quick-edit state inside BMR & Body Breakdown Sheet
  const [quickHeight, setQuickHeight] = useState(String(profile.heightCm || ''));
  const [quickWeight, setQuickWeight] = useState(
    activeWeightKg > 0 ? String(toDisplayWeight(activeWeightKg, unit)) : ''
  );

  const openBmrSheet = () => {
    setQuickHeight(String(profile.heightCm || ''));
    setQuickWeight(activeWeightKg > 0 ? String(toDisplayWeight(activeWeightKg, unit)) : '');
    setShowBmrSheet(true);
  };

  const saveQuickBodyEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = parseInt(quickHeight, 10);
    const wDisplay = parseFloat(quickWeight);
    if (h > 90 && h !== profile.heightCm) {
      await updateProfile({ heightCm: h });
    }
    if (wDisplay > 20) {
      await upsertDailyCheckIn(todayIso, { weightKg: fromDisplayWeight(wDisplay, unit) });
    }
    setShowBmrSheet(false);
  };

  const plateau = detectWeightPlateau(bodyMetrics);
  const unsyncedCount = syncQueue.length + syncConflicts.length;

  const scrollToCheckIn = (field: 'weight' | 'steps' | 'calories') => {
    setCheckInFocus(field);
    const el = document.getElementById('daily-checkin-card');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // Fintech-style Recent Activity Feed
  const activityFeed = useMemo(() => {
    const items: {
      id: string;
      kind: 'workout' | 'metric';
      title: string;
      timestamp: string;
      dateLabel: string;
      deltaLabel: string;
      positive: boolean;
    }[] = [];

    workouts.slice(0, 5).forEach((w) => {
      const ts = w.completedAt || w.startedAt;
      items.push({
        id: `w-${w.id}`,
        kind: 'workout',
        title: `Day ${w.dayNumber} · ${w.routineTitle}`,
        timestamp: ts,
        dateLabel: new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        deltaLabel: w.isRecoverySession
          ? `${(w.stepsCompleted || 0).toLocaleString()} steps`
          : `${w.totalHardSets} sets`,
        positive: true,
      });
    });

    const sortedMetrics = [...bodyMetrics].sort((a, b) => a.date.localeCompare(b.date));
    sortedMetrics.slice(-5).forEach((m, idx, arr) => {
      const prev = idx > 0 ? arr[idx - 1] : null;
      const delta = prev && m.weightKg > 0 && prev.weightKg > 0 ? m.weightKg - prev.weightKg : null;
      items.push({
        id: `m-${m.id}`,
        kind: 'metric',
        title: m.weightKg > 0 ? `Weigh-In (${toDisplayWeight(m.weightKg, unit)} ${unit})` : 'Daily Check-In',
        timestamp: m.updatedAt || `${m.date}T08:00:00.000Z`,
        dateLabel: m.date,
        deltaLabel:
          delta !== null
            ? `${delta > 0 ? '+' : ''}${toDisplayWeight(delta, unit)} ${unit}`
            : m.steps
            ? `${m.steps.toLocaleString()} stp`
            : 'Logged',
        positive: delta !== null ? delta <= 0 : true,
      });
    });

    return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 6);
  }, [bodyMetrics, unit, workouts]);

  return (
    <div className="space-y-5">
      {/* Top Row: User Avatar + 2-Line Greeting (Left) & Circular Sync Button (Right) */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={() => setSecondaryView('profile')}
          className="flex items-center gap-3 min-w-0 text-left active:opacity-80 transition"
        >
          <div className="w-11 h-11 rounded-full bg-obsidian-elevated border border-white/[0.08] flex items-center justify-center overflow-hidden shrink-0">
            {profile.avatarDataUrl ? (
              <img src={profile.avatarDataUrl} alt={fullName} className="w-full h-full object-cover" />
            ) : initials ? (
              <span className="text-sm font-semibold text-white">{initials}</span>
            ) : (
              <User className="w-5 h-5 text-titanium" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs text-titanium leading-tight">{greeting.headline}</div>
            <div className="text-base font-semibold text-titanium-bright truncate leading-snug">
              {fullName}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSyncDrawerOpen(true)}
          data-testid="sync-pill"
          aria-label={`Sync status: ${syncStatus}`}
          className="relative w-11 h-11 rounded-full bg-obsidian-light border border-white/[0.06] flex items-center justify-center text-titanium-bright shrink-0 active:scale-95 transition"
        >
          {syncStatus === 'OFFLINE (LOCAL)' ? (
            <CloudOff className="w-4 h-4 text-titanium" />
          ) : (
            <Cloud className="w-4 h-4 text-arc-cyan" />
          )}
          {unsyncedCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-arc-cyan text-ink-dark text-[10px] font-bold flex items-center justify-center tabular-nums">
              {unsyncedCount}
            </span>
          )}
        </button>
      </div>

      {/* Subtle Time-Aware Whisper / Never Miss Twice */}
      {(missedYesterday || greeting.whisper) && (
        <div className="flex items-center justify-between gap-2 text-xs text-titanium -mt-2">
          <span className="truncate">{greeting.whisper}</span>
          {missedYesterday && (
            <span className="text-arc-cyan font-medium shrink-0">Never miss twice.</span>
          )}
        </div>
      )}

      {/* Safety / Recovery Banners */}
      {latestRecovery?.painOrSymptoms && (
        <div className="arc-panel-crimson rounded-2xl p-3.5 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-stark-crimson shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div className="font-semibold text-white">Safety Protocol Active</div>
            <p className="text-titanium leading-relaxed">
              Symptoms were logged in Recovery. Stop aggravating movements, keep volume paused, and consult a medical professional.
            </p>
          </div>
        </div>
      )}

      {!latestRecovery?.painOrSymptoms && latestRecovery?.deloadRecommended && (
        <div className="arc-panel rounded-2xl p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-titanium-bright">
            <AlertTriangle className="w-4 h-4 text-stark-crimson shrink-0" />
            <span>Readiness {latestRecovery.readinessScore}% — volume progression paused.</span>
          </div>
          <button
            onClick={() => setSecondaryView('recovery')}
            className="px-3 py-1 rounded-full bg-obsidian-elevated text-xs font-medium text-arc-cyan shrink-0"
          >
            Audit
          </button>
        </div>
      )}

      {/* Active Workout Resume Banner */}
      {activeWorkout && (
        <button
          onClick={() => setActiveTab('train')}
          className="w-full min-h-[56px] px-4 py-3 rounded-2xl arc-panel-gold flex items-center justify-between text-left active:scale-[0.99] transition"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-arc-cyan">Session in progress</div>
            <div className="text-sm font-semibold text-white truncate">
              Day {activeWorkout.dayNumber} · {activeWorkout.routineTitle}
            </div>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-arc-cyan text-ink-dark font-semibold text-xs shrink-0">
            Resume
          </span>
        </button>
      )}

      {/* Mint Hero Card: Daily Deficit LARGE, BMR small, Body Profile + Weight Chip (Tap for Breakdown) */}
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
        data-testid="deficit-hero-card"
        className="arc-hero-card rounded-2xl p-5 space-y-4 cursor-pointer active:opacity-95 transition"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-ink-dark/75 flex items-center gap-1.5">
              <span>{heroLabel}</span>
              <span className="text-[11px] opacity-70">
                · {loggedCaloriesToday ? 'Logged' : 'Target'}
              </span>
            </div>
            <div className="text-[36px] font-bold leading-tight tracking-tight text-ink-dark tabular-nums mt-1">
              {heroValue}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-ink-dark/10 text-[11px] font-semibold text-ink-dark shrink-0">
            {bodyProfile.shortLabel}
          </span>
        </div>

        {/* Bottom Compact Row: Small BMR + Current -> Target Weight Chip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-ink-dark/12 text-xs text-ink-dark">
          <div className="flex items-center gap-2 tabular-nums">
            <span className="font-semibold">
              BMR: {bmr > 0 ? `${bmr.toLocaleString()} kcal` : 'Set stats'}
            </span>
            {tdee > 0 && (
              <span className="opacity-70">· TDEE {tdee.toLocaleString()}</span>
            )}
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-ink-dark/10 font-semibold tabular-nums">
            {activeWeightKg > 0 ? toDisplayWeight(activeWeightKg, unit) : '—'} →{' '}
            {profile.targetWeightKg > 0 ? toDisplayWeight(profile.targetWeightKg, unit) : '—'} {unit}
          </span>
        </div>
      </div>

      {/* Quick Actions Section (4 Circular Buttons) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-titanium-bright">Quick Actions</h2>
          {todayRoutine && (
            <button
              type="button"
              onClick={() => startWorkoutForDay(todayRoutine.dayNumber)}
              data-testid="start-workout-cta"
              className="text-xs font-medium text-arc-cyan flex items-center gap-0.5"
            >
              {todayRoutine.code}: {todayRoutine.shortTitle} <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {[
            {
              label: 'Start',
              icon: <Play className="w-5 h-5 fill-arc-cyan text-arc-cyan" />,
              onClick: () => todayRoutine && startWorkoutForDay(todayRoutine.dayNumber),
            },
            {
              label: 'Weight',
              icon: <Scale className="w-5 h-5 text-titanium-bright" />,
              onClick: () => scrollToCheckIn('weight'),
            },
            {
              label: 'Steps',
              icon: <Footprints className="w-5 h-5 text-titanium-bright" />,
              onClick: () => scrollToCheckIn('steps'),
            },
            {
              label: 'Check-In',
              icon: <HeartPulse className="w-5 h-5 text-titanium-bright" />,
              onClick: () => setSecondaryView('recovery'),
            },
          ].map((action) => (
            <button
              key={action.label}
              onClick={action.onClick}
              className="flex flex-col items-center gap-1.5 active:scale-95 transition"
            >
              <span className="w-14 h-14 rounded-full bg-obsidian-elevated flex items-center justify-center">
                {action.icon}
              </span>
              <span className="text-xs font-medium text-titanium">{action.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 14-Day Plateau Notice */}
      {plateau.isPlateau && (
        <div className="arc-panel rounded-2xl p-3.5 flex items-center justify-between gap-2.5">
          <div className="text-xs text-titanium-bright">
            <strong className="text-white">14-day plateau:</strong> Delta {toDisplayWeight(plateau.delta14d, unit)} {unit}. Add +1,500 daily steps?
          </div>
          <button
            onClick={() => updateProfile({ plateauStepBonus: (profile.plateauStepBonus || 0) + 1500 })}
            className="min-h-[38px] px-3 rounded-full bg-arc-cyan text-ink-dark font-semibold text-xs shrink-0"
          >
            +1.5k
          </button>
        </div>
      )}

      {/* Today's Target Muscles (Solid Matte Card) */}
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

      {/* 12-Week Proof Ledger */}
      <ProofLedger
        workouts={workouts}
        bodyMetrics={bodyMetrics}
        recoveryLog={recoveryLog}
        unit={unit}
      />

      {/* Day 1 vs Today Mirror */}
      <DayOneMirrorCard
        profile={profile}
        workouts={workouts}
        bodyMetrics={bodyMetrics}
        personalRecords={personalRecords}
      />

      {/* Recent Activity Section (Fintech List Style) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-titanium-bright">Recent Activity</h2>
          <button
            onClick={() => setActiveTab('analytics')}
            className="text-xs font-medium text-titanium hover:text-white flex items-center gap-0.5"
          >
            View All <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="arc-panel rounded-2xl px-4 py-1">
          {activityFeed.length === 0 ? (
            <div className="py-6 text-center space-y-1">
              <div className="text-sm font-medium text-white">No activity logged yet</div>
              <p className="text-xs text-titanium">
                Start Day {profile.currentCycleDay} or save a daily check-in to build your log.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {activityFeed.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-obsidian-elevated flex items-center justify-center shrink-0 text-arc-cyan">
                      {item.kind === 'workout' ? <Dumbbell className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-titanium-bright truncate">{item.title}</div>
                      <div className="text-xs text-titanium tabular-nums">{item.dateLabel}</div>
                    </div>
                  </div>
                  <div
                    className={`text-xs font-semibold tabular-nums shrink-0 ${
                      item.positive ? 'text-arc-cyan' : 'text-titanium-bright'
                    }`}
                  >
                    {item.deltaLabel}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Minimal Quiet Footer */}
      <footer className="pt-6 pb-4 text-center">
        <p className="text-[11px] tracking-[0.2em] text-titanium/60 uppercase">
          ARC 616 · BUILT IN SILENCE
        </p>
      </footer>

      {/* BMR & Body Breakdown Bottom Sheet */}
      {showBmrSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="BMR and Body Profile Breakdown"
          onClick={() => setShowBmrSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-obsidian-light border-t sm:border border-white/[0.08] p-5 pb-safe space-y-4 view-transition"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-titanium">Mifflin-St Jeor Breakdown</div>
                <h3 className="text-lg font-semibold text-white">BMR, Deficit & Body Profile</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBmrSheet(false)}
                className="w-10 h-10 rounded-full bg-obsidian-elevated flex items-center justify-center text-titanium"
                aria-label="Close BMR Breakdown"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 tabular-nums">
              <div className="rounded-xl bg-obsidian-elevated p-3">
                <div className="text-[11px] text-titanium">Resting BMR</div>
                <div className="text-base font-bold text-white mt-0.5">
                  {bmr > 0 ? bmr.toLocaleString() : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-obsidian-elevated p-3">
                <div className="text-[11px] text-titanium">TDEE ({activityLabel})</div>
                <div className="text-base font-bold text-arc-cyan mt-0.5">
                  {tdee > 0 ? tdee.toLocaleString() : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-obsidian-elevated p-3">
                <div className="text-[11px] text-titanium">{heroLabel}</div>
                <div className="text-base font-bold text-white mt-0.5">
                  {netBalanceKcal !== null ? `${netBalanceKcal > 0 ? '+' : ''}${netBalanceKcal}` : '—'}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-obsidian p-3.5 space-y-1 border border-white/[0.06]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{bodyProfile.label}</span>
                <span className="text-arc-cyan font-semibold tabular-nums">BMI {bodyProfile.bmi || '—'}</span>
              </div>
              <p className="text-xs text-titanium leading-relaxed">{bodyProfile.note}</p>
            </div>

            <div className="flex items-center justify-between text-xs text-titanium px-1 tabular-nums">
              <span>Target calories: {calorieCeiling.toLocaleString()} kcal</span>
              <span>
                Logged today: {loggedCaloriesToday ? `${loggedCaloriesToday.toLocaleString()} kcal` : 'Not logged'}
              </span>
            </div>

            {/* Inline Quick-Edit Height & Weight */}
            <form onSubmit={saveQuickBodyEdit} className="space-y-2.5 pt-2 border-t border-white/[0.06]">
              <div className="text-xs font-medium text-titanium">Quick-Update Body Stats</div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-titanium">Weight ({unit})</span>
                  <input
                    type="number"
                    step="0.1"
                    value={quickWeight}
                    onChange={(e) => setQuickWeight(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-titanium">Height (cm)</span>
                  <input
                    type="number"
                    value={quickHeight}
                    onChange={(e) => setQuickHeight(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white tabular-nums"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-arc-cyan text-ink-dark font-semibold text-sm"
              >
                Update & Recalculate
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
