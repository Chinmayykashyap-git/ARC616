import React, { useMemo, useState } from 'react';
import { Exercise, WorkoutSession, WorkoutSet } from '../../types';
import { computeCycleStats } from '../../services/calculations';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

interface Props {
  workouts: WorkoutSession[];
  sets: WorkoutSet[];
  exercises: Exercise[];
}

export const CycleComparisonView: React.FC<Props> = ({ workouts, sets, exercises }) => {
  const cycles = useMemo(() => {
    const unique = Array.from(new Set(workouts.filter((w) => !w.deleted).map((w) => w.cycleNumber))).sort(
      (a, b) => a - b
    );
    return unique.length > 0 ? unique : [1];
  }, [workouts]);

  const [cycleA, setCycleA] = useState<number>(cycles[0]);
  const [cycleB, setCycleB] = useState<number>(cycles[cycles.length - 1]);

  const validA = cycles.includes(cycleA) ? cycleA : cycles[0];
  const validB = cycles.includes(cycleB) ? cycleB : cycles[cycles.length - 1];

  const statsA = useMemo(() => computeCycleStats(validA, workouts, sets, exercises), [validA, workouts, sets, exercises]);
  const statsB = useMemo(() => computeCycleStats(validB, workouts, sets, exercises), [validB, workouts, sets, exercises]);

  const rows = [
    { label: 'Total Tonnage', a: `${statsA.totalTonnageKg.toLocaleString()} kg`, b: `${statsB.totalTonnageKg.toLocaleString()} kg`, delta: statsB.totalTonnageKg - statsA.totalTonnageKg, unit: 'kg' },
    { label: 'Hard Sets', a: `${statsA.totalHardSets}`, b: `${statsB.totalHardSets}`, delta: statsB.totalHardSets - statsA.totalHardSets, unit: '' },
    { label: 'Avg RPE', a: `${statsA.avgRpe}`, b: `${statsB.avgRpe}`, delta: Math.round((statsB.avgRpe - statsA.avgRpe) * 10) / 10, unit: '' },
    { label: 'Avg Duration', a: `${statsA.avgDurationMin}m`, b: `${statsB.avgDurationMin}m`, delta: statsB.avgDurationMin - statsA.avgDurationMin, unit: 'm' },
    { label: 'PRs Forged', a: `${statsA.prCount}`, b: `${statsB.prCount}`, delta: statsB.prCount - statsA.prCount, unit: '' },
  ];

  const muscleGroups = Object.keys(statsA.muscleSets);

  return (
    <div className="arc-panel rounded-2xl p-3.5 space-y-3">
      <div>
        <div className="text-[10px] font-mono uppercase text-arc-cyan tracking-widest">CYCLE-OVER-CYCLE COMPARISON</div>
        <h3 className="font-display font-bold text-lg text-white">ARC 616 Microcycle Delta Matrix</h3>
      </div>

      {/* Cycle Selectors */}
      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="text-[10px] font-mono text-titanium uppercase">Baseline Cycle</span>
          <select
            value={validA}
            onChange={(e) => setCycleA(Number(e.target.value))}
            className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian border border-armour-green text-sm font-mono text-white"
          >
            {cycles.map((c) => (
              <option key={c} value={c}>
                Cycle {c}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[10px] font-mono text-asgard-gold uppercase">Compare Cycle</span>
          <select
            value={validB}
            onChange={(e) => setCycleB(Number(e.target.value))}
            className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian border border-asgard-gold/60 text-sm font-mono text-asgard-gold"
          >
            {cycles.map((c) => (
              <option key={c} value={c}>
                Cycle {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* KPI Comparison Rows */}
      <div className="space-y-1.5">
        {rows.map((r) => (
          <div
            key={r.label}
            className="grid grid-cols-[1.15fr_0.9fr_0.9fr_0.85fr] items-center gap-1.5 bg-obsidian/75 border border-armour-green/45 rounded-xl px-2.5 py-2 text-xs font-mono"
          >
            <span className="text-titanium font-sans font-medium truncate">{r.label}</span>
            <span className="text-titanium-bright text-right">{r.a}</span>
            <span className="text-white font-bold text-right">{r.b}</span>
            <span
              className={`flex items-center justify-end gap-0.5 font-bold ${
                r.delta > 0 ? 'text-emerald-400' : r.delta < 0 ? 'text-rose-400' : 'text-titanium'
              }`}
            >
              {r.delta > 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : r.delta < 0 ? <ArrowDownRight className="w-3.5 h-3.5" /> : <Minus className="w-3 h-3" />}
              {r.delta > 0 ? `+${r.delta}` : r.delta}
              {r.unit}
            </span>
          </div>
        ))}
      </div>

      {/* Muscle Group Set Counts Side by Side */}
      <div className="space-y-1.5 pt-1">
        <div className="text-[10px] font-mono uppercase text-titanium">Muscle-Group Hard Sets (C{validA} vs C{validB})</div>
        <div className="grid grid-cols-2 gap-1.5">
          {muscleGroups.map((mg) => {
            const aVal = statsA.muscleSets[mg] || 0;
            const bVal = statsB.muscleSets[mg] || 0;
            const d = bVal - aVal;
            return (
              <div
                key={mg}
                className="flex items-center justify-between bg-obsidian/70 border border-armour-green/40 rounded-lg px-2.5 py-1.5 text-xs"
              >
                <span className="text-titanium">{mg}</span>
                <span className="font-mono text-white">
                  {aVal} → <strong className="text-arc-cyan">{bVal}</strong>
                  {d !== 0 && (
                    <span className={`ml-1 text-[10px] ${d > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      ({d > 0 ? `+${d}` : d})
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
