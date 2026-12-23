import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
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

  // Editorial Rounded Vertical Bar Overview matching Week / Month / Cycle segmented toggle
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
      <div className="flex items-end justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-asgard-gold">
            TELEMETRY & PROGRESS
          </div>
          <h1 className="font-display font-semibold text-3xl text-white leading-tight">Analytics</h1>
        </div>
        {workouts.length === 0 && (
          <button
            onClick={loadDemoTelemetry}
            className="min-h-[38px] px-3 rounded-full arc-panel text-[11px] font-mono text-mint-glow shrink-0 active:scale-95"
          >
            Seed Demo
          </button>
        )}
      </div>

      {/* Segmented Pill Toggles: Week / Month / Cycle */}
      <div
        role="tablist"
        aria-label="Analytics Timeframe"
        className="grid grid-cols-3 p-1 rounded-full bg-obsidian/75 border border-mint-glow/15"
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
            className={`min-h-[42px] rounded-full text-xs font-semibold transition ${
              timeWindow === tab.id
                ? 'bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark shadow-mint-glow'
                : 'text-titanium hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Editorial Rounded Vertical Bar Summary Card */}
      <div className="arc-panel rounded-[26px] p-4 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-titanium">
              {timeWindow === 'week' ? '7-Day Output' : timeWindow === 'month' ? 'Monthly Output' : 'ARC 616 Cycle Output'}
            </div>
            <div className="font-mono font-bold text-2xl text-white tabular-nums mt-0.5">
              {totalOverviewVol.toLocaleString()} <span className="text-sm text-mint-glow">{unit}</span>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-asgard-gold/15 border border-asgard-gold/35 font-mono text-xs text-asgard-gold">
            {totalOverviewSets} sets
          </span>
        </div>

        <div className="h-[185px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overviewBars} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="rgba(167,243,208,0.10)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#8EB0A8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#8EB0A8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(167,243,208,0.06)' }}
                contentStyle={{
                  backgroundColor: '#061816',
                  border: '1px solid rgba(167,243,208,0.22)',
                  borderRadius: 14,
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono',
                }}
              />
              <Bar dataKey="volume" name={`Volume (${unit})`} fill="#A7F3D0" radius={[10, 10, 4, 4]} maxBarSize={22} />
              <Bar dataKey="sets" name="Hard Sets" fill="#D8B27C" radius={[10, 10, 4, 4]} maxBarSize={14} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {chips.map((c) => (
          <button
            key={c.id}
            onClick={() => setFilter(c.id)}
            className={`min-h-[38px] px-3.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
              filter === c.id
                ? 'bg-doom-emerald border-mint-glow/50 text-mint-glow'
                : 'bg-obsidian/65 border-mint-glow/12 text-titanium'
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
