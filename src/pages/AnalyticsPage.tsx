import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronRight, Ruler, Sparkles, Utensils } from 'lucide-react';
import {
  Bar,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { ReviewStoryModal, ReviewStoryType } from '../components/review/ReviewStoryModal';
import { Strength1RMChart } from '../components/charts/Strength1RMChart';
import { CycleVolumeChart } from '../components/charts/CycleVolumeChart';
import { MuscleRadarChart } from '../components/charts/MuscleRadarChart';
import { RecoveryTrendChart } from '../components/charts/RecoveryTrendChart';
import { MacroStepChart } from '../components/charts/MacroStepChart';
import { CycleComparisonView } from '../components/comparisons/CycleComparisonView';
import { PhysiqueComparisonView } from '../components/comparisons/PhysiqueComparisonView';
import { ArmBalanceComparison } from '../components/comparisons/ArmBalanceComparison';
import { DayOneMirrorCard } from '../components/comparisons/DayOneMirrorCard';
import { ProofLedger } from '../components/home/ProofLedger';
import { computeWaistToHeightRatio } from '../components/measurements/MeasurementsSheet';
import {
  calculateBMR,
  calculateTDEE,
  computeCycleStats,
  getAutoAdjustedCalorieTarget,
  toDisplayWeight,
} from '../services/calculations';

type TimeWindow = '7d' | '30d' | 'cycle' | '12w';
type AnalyticsFilter = 'all' | 'biometrics' | 'strength' | 'cycles' | 'recovery';

export const AnalyticsPage: React.FC = () => {
  const {
    profile,
    routines,
    exercises,
    workouts,
    sets,
    personalRecords,
    bodyMetrics,
    bodyMeasurements,
    recoveryLog,
    latestWeightKg,
    setSecondaryView,
  } = useApp();

  const [timeWindow, setTimeWindow] = useState<TimeWindow>('7d');
  const [filter, setFilter] = useState<AnalyticsFilter>('all');
  const [reviewStoryType, setReviewStoryType] = useState<ReviewStoryType | null>(null);
  const unit = profile.defaultUnit || 'kg';

  const nowMs = Date.now();
  const windowDays =
    timeWindow === '7d' ? 7 : timeWindow === '30d' ? 30 : timeWindow === 'cycle' ? 8 : 84;

  const filteredMetrics = useMemo(() => {
    const cutoff = nowMs - windowDays * 86400000;
    const within = bodyMetrics.filter((m) => new Date(m.date).getTime() >= cutoff);
    return within.length > 0 ? within : bodyMetrics.slice(-windowDays);
  }, [bodyMetrics, nowMs, windowDays]);

  const filteredRecovery = useMemo(() => {
    const cutoff = nowMs - windowDays * 86400000;
    const within = recoveryLog.filter((r) => new Date(r.date).getTime() >= cutoff);
    return within.length > 0 ? within : recoveryLog.slice(-windowDays);
  }, [nowMs, recoveryLog, windowDays]);

  // BMR & Metabolism telemetry
  const activeWeightKg = latestWeightKg > 0 ? latestWeightKg : profile.startingWeightKg;
  const userAge = profile.age && profile.age > 0 ? profile.age : 25;
  const userSex = profile.sex === 'Female' ? 'Female' : 'Male';
  const userActivity = profile.activityLevel || 'moderate';
  const bmr = useMemo(
    () => calculateBMR(activeWeightKg, profile.heightCm, userAge, userSex),
    [activeWeightKg, profile.heightCm, userAge, userSex]
  );
  const tdee = useMemo(() => calculateTDEE(bmr, userActivity), [bmr, userActivity]);
  const restingPct = tdee > 0 ? Math.min(100, Math.round((bmr / tdee) * 100)) : 75;
  const activityPct = Math.max(0, 100 - restingPct);
  const calorieCeiling = getAutoAdjustedCalorieTarget(profile, activeWeightKg);

  // Combined Weight + Daily Deficit Bar Chart Data
  const weightDeficitData = useMemo(() => {
    const sorted = [...filteredMetrics]
      .filter((m) => !m.deleted)
      .sort((a, b) => a.date.localeCompare(b.date));

    return sorted.map((m) => {
      const cal = m.caloriesConsumed && m.caloriesConsumed > 0 ? m.caloriesConsumed : calorieCeiling;
      const deficitMagnitude = tdee > 0 && cal > 0 ? Math.max(0, tdee - cal) : 0;
      const signedDeficit = tdee > 0 && cal > 0 ? cal - tdee : 0;
      return {
        label: m.date.slice(5),
        weight: m.weightKg > 0 ? toDisplayWeight(m.weightKg, unit) : undefined,
        deficitBar: deficitMagnitude,
        signedDeficit,
      };
    });
  }, [calorieCeiling, filteredMetrics, tdee, unit]);

  const avgSignedDeficit = useMemo(() => {
    if (weightDeficitData.length > 0) {
      const valid = weightDeficitData.filter((d) => d.signedDeficit !== 0);
      if (valid.length > 0) {
        return Math.round(valid.reduce((s, x) => s + x.signedDeficit, 0) / valid.length);
      }
    }
    return tdee > 0 && calorieCeiling > 0 ? calorieCeiling - tdee : 0;
  }, [calorieCeiling, tdee, weightDeficitData]);

  const firstW = weightDeficitData.find((d) => d.weight !== undefined)?.weight;
  const lastW = [...weightDeficitData].reverse().find((d) => d.weight !== undefined)?.weight;

  // Muscle Volume Balance (Logged Latest Cycle vs Planned Cycle Target)
  const volumeBalanceRows = useMemo(() => {
    const exMap = new Map(exercises.map((e) => [e.id, e]));
    const planned: Record<string, number> = {
      Chest: 0,
      Back: 0,
      Quads: 0,
      Hamstrings: 0,
      Delts: 0,
      Arms: 0,
      Core: 0,
    };

    for (const r of routines) {
      for (const cfg of r.exercises) {
        const ex = exMap.get(cfg.exerciseId);
        if (!ex) continue;
        const p = ex.primaryMuscles;
        if (p.includes('chest')) planned.Chest += cfg.targetSets;
        if (p.includes('back')) planned.Back += cfg.targetSets;
        if (p.includes('quads')) planned.Quads += cfg.targetSets;
        if (p.includes('hamstrings') || p.includes('glutes')) planned.Hamstrings += cfg.targetSets;
        if (p.includes('front_delts') || p.includes('lateral_delts') || p.includes('rear_delts')) planned.Delts += cfg.targetSets;
        if (p.includes('biceps') || p.includes('triceps') || p.includes('brachialis') || p.includes('forearms')) planned.Arms += cfg.targetSets;
        if (p.includes('abs') || p.includes('obliques')) planned.Core += cfg.targetSets;
      }
    }

    const latestCycle = Math.max(1, ...workouts.filter((w) => !w.deleted).map((w) => w.cycleNumber));
    const loggedStats = computeCycleStats(latestCycle, workouts, sets, exercises);

    return Object.keys(planned).map((group) => {
      const target = Math.max(1, planned[group]);
      const done = loggedStats.muscleSets[group] || 0;
      const pct = Math.min(100, Math.round((done / target) * 100));
      return { group, done, target, pct };
    });
  }, [exercises, routines, sets, workouts]);

  const chips: { id: AnalyticsFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'biometrics', label: 'Biometrics' },
    { id: 'strength', label: 'Strength 1RM' },
    { id: 'cycles', label: 'Cycles' },
    { id: 'recovery', label: 'Recovery' },
  ];

  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }, []);
  const todayMetric = bodyMetrics.find((m) => m.date === todayIso && !m.deleted);
  const todayMeals = todayMetric?.meals || [];
  const todayMealCalories =
    todayMeals.length > 0
      ? todayMeals.reduce((s, m) => s + (m.calories || 0), 0)
      : todayMetric?.caloriesConsumed || 0;
  const todayMealProtein =
    todayMeals.length > 0
      ? todayMeals.reduce((s, m) => s + (m.protein || 0), 0)
      : todayMetric?.proteinGrams || 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] tracking-[0.2em] uppercase text-[#838D96]">BIOMETRICS & TELEMETRY</div>
          <h1 className="text-xl font-semibold text-white mt-0.5">Analytics</h1>
        </div>
      </div>

      {/* On-Demand IG-Story Weekly & Monthly Reviews */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setReviewStoryType('weekly')}
          data-testid="open-weekly-review-btn"
          className="min-h-[46px] px-3.5 rounded-2xl bg-[#14181B] border border-[#1E2328] flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-transform duration-100 ease-out"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">Weekly Review</div>
            <div className="text-[10px] text-[#838D96]">6-slide recap</div>
          </div>
          <Sparkles className="w-4 h-4 text-[#9CC8BA] shrink-0" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={() => setReviewStoryType('monthly')}
          data-testid="open-monthly-review-btn"
          className="min-h-[46px] px-3.5 rounded-2xl bg-[#14181B] border border-[#1E2328] flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-transform duration-100 ease-out"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">Monthly Review</div>
            <div className="text-[10px] text-[#838D96]">7-slide recap</div>
          </div>
          <CalendarDays className="w-4 h-4 text-[#9CC8BA] shrink-0" strokeWidth={1.75} />
        </button>
      </div>

      {/* Clean #1E2328 Segmented Pill Switcher: 7D • 30D • Cycle • 12W */}
      <div
        role="tablist"
        aria-label="Analytics Timeframe"
        className="grid grid-cols-4 p-1 rounded-full bg-[#1E2328]"
      >
        {(
          [
            { id: '7d', label: '7D' },
            { id: '30d', label: '30D' },
            { id: 'cycle', label: 'Cycle' },
            { id: '12w', label: '12W' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={timeWindow === tab.id}
            onClick={() => setTimeWindow(tab.id)}
            className={`min-h-[36px] rounded-full text-xs font-medium transition ${
              timeWindow === tab.id
                ? 'bg-[#14181B] text-[#9CC8BA] font-semibold border border-white/[0.06]'
                : 'text-[#838D96] hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {chips.map((c) => (
          <button
            key={c.id}
            onClick={() => setFilter(c.id)}
            className={`min-h-[34px] px-3 rounded-full text-xs font-medium whitespace-nowrap transition ${
              filter === c.id
                ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/30'
                : 'bg-[#14181B] border border-[#1E2328] text-[#838D96]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {(filter === 'all' || filter === 'biometrics') && (
        <>
          {/* Weight & Calorie Deficit Combined Card */}
          <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
                  WEIGHT & CALORIE DEFICIT
                </div>
                <div className="text-lg font-semibold text-white tabular-nums mt-0.5">
                  {firstW !== undefined && lastW !== undefined
                    ? `${firstW} ${unit} → ${lastW} ${unit}`
                    : activeWeightKg > 0
                    ? `${toDisplayWeight(activeWeightKg, unit)} ${unit}`
                    : 'No weigh-ins yet'}
                </div>
                <div className="text-xs text-[#9CC8BA] tabular-nums mt-0.5">
                  Avg Deficit:{' '}
                  {avgSignedDeficit !== 0
                    ? `${avgSignedDeficit < 0 ? '—' : '+'}${Math.abs(avgSignedDeficit).toLocaleString()} kcal/day`
                    : 'Set BMR & calorie target'}
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#1E2328] text-[10px] text-[#838D96] uppercase">
                {timeWindow}
              </span>
            </div>

            {weightDeficitData.length === 0 ? (
              <div className="h-[190px] rounded-xl bg-[#0B0D0F] border border-[#1E2328] flex items-center justify-center p-4 text-center">
                <p className="text-xs text-[#838D96]">Log morning weight & calories in Daily Check-In to plot trends.</p>
              </div>
            ) : (
              <div className="h-[210px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={weightDeficitData} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#838D96', fontSize: 10, fontFamily: 'Inter' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="w"
                      domain={['dataMin - 1.5', 'dataMax + 1.5']}
                      tick={{ fill: '#838D96', fontSize: 10, fontFamily: 'Inter' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis yAxisId="d" orientation="right" hide domain={[0, 1400]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B0D0F',
                        border: '1px solid #1E2328',
                        borderRadius: 12,
                        fontSize: 11,
                        fontFamily: 'Inter',
                      }}
                    />
                    <Bar
                      yAxisId="d"
                      dataKey="deficitBar"
                      name="Deficit (kcal)"
                      fill="#1E2328"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={14}
                    />
                    <Line
                      yAxisId="w"
                      type="monotone"
                      dataKey="weight"
                      name={`Weight (${unit})`}
                      stroke="#9CC8BA"
                      strokeWidth={2.2}
                      dot={{ r: 3, fill: '#9CC8BA', strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#FFFFFF' }}
                      connectNulls
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* BMR & Metabolism Split Card */}
          <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
            <div>
              <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">BMR & METABOLISM</div>
              <div className="text-sm font-semibold text-white tabular-nums mt-1">
                BMR: {bmr > 0 ? `${bmr.toLocaleString()} kcal` : '—'} • TDEE:{' '}
                <span className="text-[#9CC8BA]">{tdee > 0 ? `${tdee.toLocaleString()} kcal` : '—'}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="h-2.5 rounded-full bg-[#1E2328] overflow-hidden flex">
                <div className="h-full bg-[#9CC8BA]" style={{ width: `${restingPct}%` }} />
                <div className="h-full bg-[#3A464C]" style={{ width: `${activityPct}%` }} />
              </div>
              <div className="flex items-center justify-between text-xs text-[#838D96] tabular-nums">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#9CC8BA]" /> Resting {restingPct}%
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#3A464C]" /> Activity {activityPct}%
                </span>
              </div>
            </div>
          </div>

          {/* Muscle Volume Balance Horizontal Progress Bars */}
          <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">MUSCLE VOLUME BALANCE</div>
              <span className="text-[11px] text-[#838D96]">Cycle Sets</span>
            </div>

            <div className="space-y-2.5">
              {volumeBalanceRows.map((row) => (
                <div key={row.group} className="space-y-1">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-white font-medium">{row.group}</span>
                    <span className="text-[#838D96]">
                      <strong className="text-[#9CC8BA] font-medium">{row.done}</strong>/{row.target}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1E2328] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#9CC8BA] transition-all duration-300"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <ProofLedger
            workouts={workouts}
            bodyMetrics={bodyMetrics}
            recoveryLog={recoveryLog}
            unit={unit}
            expanded
          />
          <DayOneMirrorCard
            profile={profile}
            workouts={workouts}
            bodyMetrics={bodyMetrics}
            personalRecords={personalRecords}
          />
          {(() => {
            const latestM = bodyMeasurements[0];
            const prevM = bodyMeasurements[1];
            const whtr = computeWaistToHeightRatio(latestM?.waistCm, profile.heightCm);
            const waistDelta =
              latestM?.waistCm && prevM?.waistCm
                ? Math.round((latestM.waistCm - prevM.waistCm) * 10) / 10
                : null;
            return (
              <button
                type="button"
                onClick={() => setSecondaryView('measurements')}
                data-testid="analytics-measurements-card"
                className="w-full rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-transform duration-100 ease-out"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#1E2328] flex items-center justify-center shrink-0">
                    <Ruler className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
                      BODY MEASUREMENTS & WHtR
                    </div>
                    <div className="text-sm font-semibold text-white tabular-nums mt-0.5 flex flex-wrap items-center gap-1.5">
                      {whtr ? (
                        <>
                          <span>WHtR {whtr.ratio.toFixed(2)}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#1E2328] text-[10px] font-medium text-[#9CC8BA]">
                            {whtr.label}
                          </span>
                          {waistDelta !== null && (
                            <span className="text-xs font-medium text-[#9CC8BA]">
                              ({waistDelta > 0 ? `+${waistDelta.toFixed(1)}` : waistDelta.toFixed(1)} cm)
                            </span>
                          )}
                        </>
                      ) : (
                        <span>Log waist, chest, arms & thighs</span>
                      )}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#838D96] shrink-0" strokeWidth={1.75} />
              </button>
            );
          })()}
          <PhysiqueComparisonView metrics={bodyMetrics} />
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
                <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
                  TODAY’S MEALS
                </div>
                <div className="text-sm font-semibold text-white tabular-nums mt-0.5">
                  {todayMeals.length > 0
                    ? `${todayMeals.length} ${todayMeals.length === 1 ? 'meal' : 'meals'} · ${todayMealCalories} kcal · ${todayMealProtein}g P`
                    : `0 meals · Target ${calorieCeiling} kcal / ${profile.proteinTargetMin || 150}g P`}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#838D96] shrink-0" strokeWidth={1.75} />
          </button>
        </>
      )}

      {(filter === 'all' || filter === 'strength') && (
        <Strength1RMChart
          exercises={exercises}
          workouts={workouts}
          sets={sets}
          personalRecords={personalRecords}
        />
      )}

      {(filter === 'all' || filter === 'cycles') && (
        <>
          <CycleVolumeChart workouts={workouts} sets={sets} exercises={exercises} />
          <CycleComparisonView workouts={workouts} sets={sets} exercises={exercises} />
          <ArmBalanceComparison routines={routines} sets={sets} exercises={exercises} workouts={workouts} />
          <MuscleRadarChart routines={routines} workouts={workouts} sets={sets} exercises={exercises} />
        </>
      )}

      {(filter === 'all' || filter === 'recovery') && (
        <>
          <RecoveryTrendChart recoveryLog={filteredRecovery} />
          <MacroStepChart
            profile={profile}
            bodyMetrics={filteredMetrics}
            recoveryLog={filteredRecovery}
            maxDays={windowDays}
          />
        </>
      )}
      <ReviewStoryModal
        open={reviewStoryType !== null}
        type={reviewStoryType || 'weekly'}
        onClose={() => setReviewStoryType(null)}
      />
    </div>
  );
};
