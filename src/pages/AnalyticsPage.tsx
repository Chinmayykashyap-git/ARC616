import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { WeightTrajectoryChart } from '../components/charts/WeightTrajectoryChart';
import { Strength1RMChart } from '../components/charts/Strength1RMChart';
import { CycleVolumeChart } from '../components/charts/CycleVolumeChart';
import { MuscleRadarChart } from '../components/charts/MuscleRadarChart';
import { RecoveryTrendChart } from '../components/charts/RecoveryTrendChart';
import { MacroStepChart } from '../components/charts/MacroStepChart';
import { CycleComparisonView } from '../components/comparisons/CycleComparisonView';
import { PhysiqueComparisonView } from '../components/comparisons/PhysiqueComparisonView';
import { ArmBalanceComparison } from '../components/comparisons/ArmBalanceComparison';
import { DietComparisonView } from '../components/comparisons/DietComparisonView';
import { DayOneMirrorCard } from '../components/comparisons/DayOneMirrorCard';
import { ProofLedger } from '../components/home/ProofLedger';
import { toDisplayWeight } from '../services/calculations';

type TimeWindow = 'week' | 'month' | 'cycle';
type AnalyticsFilter = 'all' | 'cut' | 'strength' | 'cycles' | 'arms' | 'recovery';

export const AnalyticsPage: React.FC = () => {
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
    updateProfile,
    loadDemoTelemetry,
  } = useApp();

  const [timeWindow, setTimeWindow] = useState<TimeWindow>('week');
  const [filter, setFilter] = useState<AnalyticsFilter>('all');
  const unit = profile.defaultUnit || 'kg';

  const nowMs = Date.now();
  const windowDays = timeWindow === 'week' ? 7 : timeWindow === 'month' ? 30 : 8;

  const filteredMetrics = useMemo(() => {
    if (timeWindow === 'cycle') {
      return bodyMetrics.slice(-16);
    }
    const cutoff = nowMs - windowDays * 86400000;
    const within = bodyMetrics.filter((m) => new Date(m.date).getTime() >= cutoff);
    return within.length > 0 ? within : bodyMetrics.slice(-windowDays);
  }, [bodyMetrics, nowMs, timeWindow, windowDays]);

  const filteredRecovery = useMemo(() => {
    const cutoff = nowMs - windowDays * 86400000;
    const within = recoveryLog.filter((r) => new Date(r.date).getTime() >= cutoff);
    return within.length > 0 ? within : recoveryLog.slice(-windowDays);
  }, [nowMs, recoveryLog, windowDays]);

  const overviewBars = useMemo(() => {
    if (timeWindow === 'cycle') {
      const cycleWorkouts = workouts.filter((w) => w.cycleNumber === profile.currentCycleNumber);
      const latestCycle =
        cycleWorkouts.length > 0
          ? profile.currentCycleNumber
          : Math.max(1, ...workouts.map((w) => w.cycleNumber));
      return routines.map((r) => {
        const w = workouts.find((x) => x.cycleNumber === latestCycle && x.dayNumber === r.dayNumber);
        return {
          label: r.code,
          volume: w ? Math.round(toDisplayWeight(w.totalVolumeKg, unit)) : 0,
          sets: w ? w.totalHardSets : 0,
        };
      });
    }

    const days = timeWindow === 'week' ? 7 : 14;
    const bars: { label: string; volume: number; sets: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(nowMs - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const dayWorkouts = workouts.filter((w) => (w.completedAt || w.startedAt).slice(0, 10) === iso);
      const vol = dayWorkouts.reduce((acc, w) => acc + w.totalVolumeKg, 0);
      const sCount = dayWorkouts.reduce((acc, w) => acc + w.totalHardSets, 0);
      bars.push({
        label: timeWindow === 'week' ? d.toLocaleDateString(undefined, { weekday: 'short' }) : iso.slice(5),
        volume: Math.round(toDisplayWeight(vol, unit)),
        sets: sCount,
      });
    }
    return bars;
  }, [nowMs, profile.currentCycleNumber, routines, timeWindow, unit, workouts]);

  const totalOverviewVol = overviewBars.reduce((acc, b) => acc + b.volume, 0);
  const totalOverviewSets = overviewBars.reduce((acc, b) => acc + b.sets, 0);

  const chips: { id: AnalyticsFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'cut', label: 'Weight & Fuel' },
    { id: 'strength', label: 'Strength 1RM' },
    { id: 'cycles', label: 'Cycles' },
    { id: 'arms', label: 'Arms & Radar' },
    { id: 'recovery', label: 'Recovery' },
  ];

  const toggleDietSwap = async (swapId: string) => {
    const updated = profile.dietSwaps.map((s) => (s.id === swapId ? { ...s, enabled: !s.enabled } : s));
    await updateProfile({ dietSwaps: updated });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold text-white">Analytics</h1>
        {workouts.length === 0 && (
          <button
            onClick={loadDemoTelemetry}
            className="min-h-[36px] px-3 rounded-full bg-obsidian-elevated text-xs font-medium text-arc-cyan shrink-0 active:scale-95"
          >
            Seed Demo
          </button>
        )}
      </div>

      {/* Clean Matte Segmented Pill Switcher (#203032) */}
      <div
        role="tablist"
        aria-label="Analytics Timeframe"
        className="grid grid-cols-3 p-1 rounded-full bg-obsidian-elevated"
      >
        {(
          [
            { id: 'week', label: 'Week' },
            { id: 'month', label: 'Month' },
            { id: 'cycle', label: 'Cycle' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={timeWindow === tab.id}
            onClick={() => setTimeWindow(tab.id)}
            className={`min-h-[38px] rounded-full text-xs font-semibold transition ${
              timeWindow === tab.id
                ? 'bg-arc-cyan text-ink-dark'
                : 'text-titanium hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Rounded Vertical Bar Chart (Solid #8CE6AE on #182526, Zero Heavy Gridlines) */}
      <div className="arc-panel rounded-2xl p-4 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="text-xs text-titanium">
              {timeWindow === 'week' ? '7-Day Volume' : timeWindow === 'month' ? 'Monthly Volume' : 'ARC 616 Cycle Volume'}
            </div>
            <div className="text-2xl font-bold text-white tabular-nums mt-0.5">
              {totalOverviewVol.toLocaleString()} <span className="text-sm font-medium text-arc-cyan">{unit}</span>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-obsidian-elevated text-xs font-medium text-titanium-bright tabular-nums">
            {totalOverviewSets} sets
          </span>
        </div>

        <div className="h-[185px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overviewBars} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
              <XAxis
                dataKey="label"
                tick={{ fill: '#8A9B9A', fontSize: 11, fontFamily: 'Inter' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#8A9B9A', fontSize: 10, fontFamily: 'Inter' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                contentStyle={{
                  backgroundColor: '#111B1C',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 12,
                  fontSize: 12,
                  fontFamily: 'Inter',
                }}
              />
              <Bar dataKey="volume" name={`Volume (${unit})`} fill="#8CE6AE" radius={[8, 8, 4, 4]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {chips.map((c) => (
          <button
            key={c.id}
            onClick={() => setFilter(c.id)}
            className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
              filter === c.id
                ? 'bg-arc-cyan text-ink-dark font-semibold'
                : 'bg-obsidian-elevated text-titanium hover:text-white'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {(filter === 'all' || filter === 'cut') && (
        <>
          <DayOneMirrorCard
            profile={profile}
            workouts={workouts}
            bodyMetrics={bodyMetrics}
            personalRecords={personalRecords}
          />
          <ProofLedger
            workouts={workouts}
            bodyMetrics={bodyMetrics}
            recoveryLog={recoveryLog}
            unit={unit}
            expanded
          />
          <WeightTrajectoryChart profile={profile} metrics={filteredMetrics} />
          <PhysiqueComparisonView metrics={bodyMetrics} />
          <DietComparisonView
            profile={profile}
            latestWeightKg={latestWeightKg}
            onToggleSwap={toggleDietSwap}
          />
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
        </>
      )}

      {(filter === 'all' || filter === 'arms') && (
        <>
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
    </div>
  );
};
