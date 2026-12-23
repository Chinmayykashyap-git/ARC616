import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Play,
  Scale,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ArcReactorGauge } from '../components/diagrams/ArcReactorGauge';
import { MicrocycleRing } from '../components/diagrams/MicrocycleRing';
import { DailyTargetMuscleCard } from '../components/diagrams/DailyTargetMuscleCard';
import { DailyCheckInCard } from '../components/home/DailyCheckInCard';
import { ProofLedger } from '../components/home/ProofLedger';
import { DayOneMirrorCard } from '../components/comparisons/DayOneMirrorCard';
import {
  detectWeightPlateau,
  didMissYesterday,
  getActiveStepTarget,
  getAutoAdjustedCalorieTarget,
  getCutProgressStats,
  getTargetMusclesForDay,
  getTimeAwareGreeting,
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
    activeStreak,
    startWorkoutForDay,
    setActiveTab,
    setSecondaryView,
    updateProfile,
  } = useApp();

  const [checkInFocus, setCheckInFocus] = useState<'weight' | 'steps' | 'calories' | null>(null);

  const unit = profile.defaultUnit || 'kg';
  const firstName = (profile.athleteName || 'Athlete').trim().split(/\s+/)[0];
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

  const completedDaysInCycle = useMemo(() => {
    const set = new Set<number>();
    workouts
      .filter((w) => w.cycleNumber === profile.currentCycleNumber)
      .forEach((w) => set.add(w.dayNumber));
    return set;
  }, [profile.currentCycleNumber, workouts]);

  const cutStats = getCutProgressStats(profile, latestWeightKg);
  const calorieCeiling = getAutoAdjustedCalorieTarget(profile, latestWeightKg);
  const stepInfo = getActiveStepTarget(profile);
  const plateau = detectWeightPlateau(bodyMetrics);

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayMetric = bodyMetrics.find((m) => m.date === todayIso);
  const proteinToday = todayMetric?.proteinGrams ?? (latestRecovery?.date === todayIso ? latestRecovery.proteinGrams : 0);
  const caloriesToday = todayMetric?.caloriesConsumed ?? (latestRecovery?.date === todayIso ? latestRecovery.caloriesKcal : 0);

  const scrollToCheckIn = (field: 'weight' | 'steps' | 'calories') => {
    setCheckInFocus(field);
    const el = document.getElementById('daily-checkin-card');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  // Unified Recent Activity Feed (Workouts + Body Metric Check-Ins)
  const activityFeed = useMemo(() => {
    const items: {
      id: string;
      kind: 'workout' | 'metric';
      title: string;
      timestamp: string;
      dateLabel: string;
      deltaLabel: string;
      accent: 'emerald' | 'gold' | 'muted';
    }[] = [];

    workouts.slice(0, 5).forEach((w) => {
      const ts = w.completedAt || w.startedAt;
      items.push({
        id: `w-${w.id}`,
        kind: 'workout',
        title: `Day ${w.dayNumber} • ${w.routineTitle}`,
        timestamp: ts,
        dateLabel: new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        deltaLabel: w.isRecoverySession
          ? `${(w.stepsCompleted || 0).toLocaleString()} steps`
          : `${Math.round(toDisplayWeight(w.totalVolumeKg, unit)).toLocaleString()} ${unit}`,
        accent: w.prCount > 0 ? 'gold' : 'emerald',
      });
    });

    const sortedMetrics = [...bodyMetrics].sort((a, b) => a.date.localeCompare(b.date));
    sortedMetrics.slice(-5).forEach((m, idx, arr) => {
      const prev = idx > 0 ? arr[idx - 1] : null;
      const delta = prev && m.weightKg > 0 && prev.weightKg > 0 ? m.weightKg - prev.weightKg : null;
      items.push({
        id: `m-${m.id}`,
        kind: 'metric',
        title: m.weightKg > 0 ? `Morning Weigh-In (${toDisplayWeight(m.weightKg, unit)} ${unit})` : 'Daily Step & Fuel Log',
        timestamp: m.updatedAt || `${m.date}T08:00:00.000Z`,
        dateLabel: m.date,
        deltaLabel:
          delta !== null
            ? `${delta > 0 ? '+' : ''}${toDisplayWeight(delta, unit)} ${unit}`
            : m.steps
            ? `${m.steps.toLocaleString()} stp`
            : 'Logged',
        accent: delta !== null && delta <= 0 ? 'emerald' : 'muted',
      });
    });

    return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 6);
  }, [bodyMetrics, unit, workouts]);

  return (
    <div className="space-y-5">
      {/* Time-Aware Editorial Greeting Header */}
      <div className="flex items-start justify-between gap-3 pt-0.5">
        <div className="min-w-0 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-asgard-gold">
            Cycle {profile.currentCycleNumber} • Day {profile.currentCycleDay} of 8
          </div>
          <h1 className="font-display font-semibold text-[28px] text-white leading-tight">
            {greeting.headline}
          </h1>
          <p className="text-xs text-titanium">{greeting.whisper}</p>
          {missedYesterday && (
            <div className="inline-flex items-center gap-1.5 pt-0.5 text-[11px] font-mono text-asgard-gold">
              <span className="w-1.5 h-1.5 rounded-full bg-asgard-gold" />
              Never miss twice.
            </div>
          )}
        </div>
        <button
          onClick={() => setSecondaryView('profile')}
          aria-label="Open Profile"
          className="w-12 h-12 rounded-full bg-doom-emerald/80 border border-mint-glow/25 flex items-center justify-center overflow-hidden shrink-0 active:scale-95 transition mt-1"
        >
          {profile.avatarDataUrl ? (
            <img src={profile.avatarDataUrl} alt={profile.athleteName} className="w-full h-full object-cover" />
          ) : (
            <span className="font-display font-semibold text-base text-mint-glow">
              {profile.avatarInitials || firstName.slice(0, 2).toUpperCase()}
            </span>
          )}
        </button>
      </div>

      {/* Safety Protocol Banner if Pain / Dizziness / Symptoms Reported */}
      {latestRecovery?.painOrSymptoms && (
        <div className="arc-panel-crimson rounded-2xl p-3.5 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div className="font-semibold text-rose-200">Safety Protocol Active</div>
            <p className="text-titanium-bright leading-relaxed">
              Symptoms were logged in Recovery. Stop any aggravating movements, keep volume locked, and consult a medical professional before resuming heavy training.
            </p>
          </div>
        </div>
      )}

      {!latestRecovery?.painOrSymptoms && latestRecovery?.deloadRecommended && (
        <div className="arc-panel-gold rounded-2xl p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-asgard-gold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Readiness {latestRecovery.readinessScore}% — volume progression paused.</span>
          </div>
          <button
            onClick={() => setSecondaryView('recovery')}
            className="px-2.5 py-1 rounded-full bg-obsidian/70 border border-asgard-gold/40 text-[11px] font-mono text-asgard-gold shrink-0"
          >
            Audit
          </button>
        </div>
      )}

      {/* Active Workout Resume Pill */}
      {activeWorkout && (
        <button
          onClick={() => setActiveTab('train')}
          className="w-full min-h-[58px] px-4 py-3 rounded-2xl arc-panel-gold flex items-center justify-between text-left active:scale-[0.98] transition"
        >
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-widest text-asgard-gold">
              Active Session In Progress
            </div>
            <div className="font-display font-semibold text-lg text-white truncate">
              Day {activeWorkout.dayNumber}: {activeWorkout.routineTitle}
            </div>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-asgard-gold text-ink-dark font-semibold text-xs shrink-0">
            Resume
          </span>
        </button>
      )}

      {/* Luminous Mint-Emerald Hero Highlight Card */}
      <div className="arc-hero-card rounded-[28px] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.16em] opacity-75">
              {cutStats.isGainGoal ? 'Lean Gain Trajectory' : 'Physique Trajectory'}
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-mono font-bold text-4xl tracking-tight tabular-nums">
                {latestWeightKg > 0 ? toDisplayWeight(latestWeightKg, unit) : '—'}
              </span>
              <span className="font-mono text-sm font-semibold opacity-75">
                {unit} → {profile.targetWeightKg > 0 ? toDisplayWeight(profile.targetWeightKg, unit) : '—'} {unit}
              </span>
            </div>
          </div>
          <div className="px-3 py-1 rounded-full bg-ink-dark/12 font-mono text-xs font-bold">
            {cutStats.pctComplete}%
          </div>
        </div>

        {/* Thin Editorial Progress Bar */}
        <div className="space-y-1.5">
          <div className="h-2 rounded-full bg-ink-dark/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-ink-dark transition-all duration-700"
              style={{ width: `${Math.max(4, cutStats.pctComplete)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono opacity-80">
            <span>{cutStats.weeksRemaining} wks remaining</span>
            <span>
              {activeStreak > 0 ? `${activeStreak}d streak` : `Pace ${toDisplayWeight(cutStats.requiredWeeklyRate, unit)} ${unit}/wk`}
            </span>
          </div>
        </div>

        {/* Integrated Today's ARC 616 Session + Primary Start CTA */}
        {todayRoutine && (
          <div className="pt-3 border-t border-ink-dark/15 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-wider opacity-70">
                Today • {todayRoutine.code}
              </div>
              <div className="font-display font-semibold text-lg leading-tight truncate">
                {todayRoutine.title}
              </div>
            </div>
            <button
              onClick={() => startWorkoutForDay(todayRoutine.dayNumber)}
              data-testid="start-workout-cta"
              className="min-h-[48px] px-4 rounded-full bg-ink-dark text-mint-glow font-semibold text-xs flex items-center gap-1.5 shrink-0 shadow-emerald-glow active:scale-95 transition"
            >
              <Play className="w-3.5 h-3.5 fill-mint-glow" />
              {todayRoutine.exercises.length > 0 ? 'Start' : 'Log Day'}
            </button>
          </div>
        )}
      </div>

      {/* 4 Circular Quick-Action Buttons */}
      <div className="grid grid-cols-4 gap-2 pt-0.5">
        {[
          {
            label: 'Start',
            icon: <Play className="w-5 h-5 fill-mint-glow text-mint-glow" />,
            onClick: () => todayRoutine && startWorkoutForDay(todayRoutine.dayNumber),
          },
          {
            label: 'Log Weight',
            icon: <Scale className="w-5 h-5 text-mint-glow" />,
            onClick: () => scrollToCheckIn('weight'),
          },
          {
            label: 'Steps',
            icon: <Footprints className="w-5 h-5 text-asgard-gold" />,
            onClick: () => scrollToCheckIn('steps'),
          },
          {
            label: 'Check-In',
            icon: <HeartPulse className="w-5 h-5 text-arc-cyan" />,
            onClick: () => setSecondaryView('recovery'),
          },
        ].map((action) => (
          <button
            key={action.label}
            onClick={action.onClick}
            className="flex flex-col items-center gap-1.5 active:scale-95 transition"
          >
            <span className="w-14 h-14 rounded-full arc-panel flex items-center justify-center">
              {action.icon}
            </span>
            <span className="text-[11px] font-medium text-titanium-bright">{action.label}</span>
          </button>
        ))}
      </div>

      {/* Today's Target Muscles / Recovery Status & Next Session */}
      <DailyTargetMuscleCard
        targetSummary={todayTargetMuscles}
        nextTrainingRoutine={nextTrainingRoutine}
        exercises={exercises}
        workouts={workouts}
        sets={sets}
        latestRecovery={latestRecovery}
      />

      {/* 14-Day Plateau Auto-Ramp Suggestion */}
      {plateau.isPlateau && (
        <div className="arc-panel-gold rounded-2xl p-3.5 flex items-center justify-between gap-2.5">
          <div className="text-xs">
            <span className="font-mono font-semibold text-asgard-gold">14-Day Plateau:</span>{' '}
            <span className="text-titanium-bright">
              Delta {toDisplayWeight(plateau.delta14d, unit)} {unit}. Ramp daily steps by +1,500?
            </span>
          </div>
          <button
            onClick={() => updateProfile({ plateauStepBonus: (profile.plateauStepBonus || 0) + 1500 })}
            className="min-h-[40px] px-3 rounded-full bg-asgard-gold text-ink-dark font-mono font-bold text-xs shrink-0"
          >
            +1.5k
          </button>
        </div>
      )}

      {/* Daily Manual Weight, Steps & Calorie Check-In Card */}
      <DailyCheckInCard focusField={checkInFocus} />

      {/* Goals Radial Progress Rings */}
      <ArcReactorGauge
        currentWeightKg={latestWeightKg}
        startingWeightKg={profile.startingWeightKg}
        targetWeightKg={profile.targetWeightKg}
        pctComplete={cutStats.pctComplete}
        weeksRemaining={cutStats.weeksRemaining}
        requiredWeeklyRate={cutStats.requiredWeeklyRate}
        proteinToday={proteinToday}
        proteinTarget={profile.proteinTargetMin}
        caloriesToday={caloriesToday}
        calorieTarget={calorieCeiling}
        unit={unit}
      />

      {/* Compact Telemetry Summary Pills */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          onClick={() => setSecondaryView('recovery')}
          className="arc-panel rounded-2xl p-3 text-left active:scale-95 transition"
        >
          <HeartPulse className="w-4 h-4 text-arc-cyan" />
          <div className="font-mono font-bold text-base text-white mt-1.5">
            {latestRecovery ? `${latestRecovery.readinessScore}%` : '—'}
          </div>
          <div className="text-[10px] text-titanium">Readiness</div>
        </button>

        <button
          onClick={() => scrollToCheckIn('steps')}
          className="arc-panel rounded-2xl p-3 text-left active:scale-95 transition"
        >
          <Footprints className="w-4 h-4 text-asgard-gold" />
          <div className="font-mono font-bold text-base text-white mt-1.5">
            {stepInfo.target > 0 ? `${(stepInfo.target / 1000).toFixed(1)}k` : '—'}
          </div>
          <div className="text-[10px] text-titanium truncate">{stepInfo.modeLabel}</div>
        </button>

        <button
          onClick={() => setActiveTab('analytics')}
          className="arc-panel rounded-2xl p-3 text-left active:scale-95 transition"
        >
          <Trophy className="w-4 h-4 text-asgard-gold" />
          <div className="font-mono font-bold text-base text-asgard-gold mt-1.5">
            {personalRecords.length}
          </div>
          <div className="text-[10px] text-titanium">PRs Earned</div>
        </button>
      </div>

      {/* 8-Day Microcycle Radial Ring Preview */}
      <div className="arc-panel rounded-[26px] p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold">
              8-Day Loop
            </div>
            <h3 className="font-display font-semibold text-xl text-white">ARC 616 Microcycle</h3>
          </div>
          <button
            onClick={() => setActiveTab('arc616')}
            className="text-xs font-medium text-mint-glow flex items-center gap-0.5 min-h-[36px] px-2"
          >
            Inspect <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <MicrocycleRing
          routines={routines}
          currentCycleNumber={profile.currentCycleNumber}
          activeDayNumber={profile.currentCycleDay}
          selectedDayNumber={profile.currentCycleDay}
          completedDaysInCycle={completedDaysInCycle}
          onSelectDay={() => setActiveTab('arc616')}
          compact
        />
      </div>

      {/* 12-Week Proof Ledger Contribution Grid */}
      <ProofLedger
        workouts={workouts}
        bodyMetrics={bodyMetrics}
        recoveryLog={recoveryLog}
        unit={unit}
      />

      {/* Day 1 vs. Today Split-Mirror Card */}
      <DayOneMirrorCard
        profile={profile}
        workouts={workouts}
        bodyMetrics={bodyMetrics}
        personalRecords={personalRecords}
      />

      {/* Recent Activity Feed (Icon + Title + Timestamp + Right-Aligned Delta) */}
      <div className="arc-panel rounded-[26px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-semibold text-xl text-white flex items-center gap-2">
            Recent Activity
          </h3>
          <button
            onClick={() => setActiveTab('analytics')}
            className="text-xs text-asgard-gold font-medium"
          >
            View All
          </button>
        </div>

        {activityFeed.length === 0 ? (
          <div className="rounded-2xl bg-obsidian/60 border border-dashed border-mint-glow/15 p-5 text-center space-y-1.5">
            <Sparkles className="w-5 h-5 text-asgard-gold mx-auto" />
            <div className="text-sm font-medium text-white">Your slate is clean</div>
            <p className="text-xs text-titanium">
              Log your first ARC 616 session or daily check-in above to populate your live feed.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-mint-glow/10">
            {activityFeed.map((item) => (
              <div key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border ${
                      item.kind === 'workout'
                        ? 'bg-arc-cyan/12 border-arc-cyan/30 text-mint-glow'
                        : 'bg-asgard-gold/12 border-asgard-gold/30 text-asgard-gold'
                    }`}
                  >
                    {item.kind === 'workout' ? <Dumbbell className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{item.title}</div>
                    <div className="text-[11px] font-mono text-titanium">{item.dateLabel}</div>
                  </div>
                </div>
                <div
                  className={`font-mono text-xs font-semibold shrink-0 ${
                    item.accent === 'gold'
                      ? 'text-asgard-gold'
                      : item.accent === 'emerald'
                      ? 'text-arc-cyan'
                      : 'text-titanium-bright'
                  }`}
                >
                  {item.deltaLabel}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Minimal Quiet Momentum Footer Anchor */}
      <footer className="pt-8 pb-4 text-center">
        <p className="font-mono text-[10px] tracking-[0.26em] text-titanium/55 uppercase">
          ARC 616 · BUILT IN SILENCE
        </p>
      </footer>
    </div>
  );
};
