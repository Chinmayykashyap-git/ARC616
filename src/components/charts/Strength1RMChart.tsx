import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Exercise, PersonalRecord, WorkoutSession, WorkoutSet } from '../../types';
import { calculateBrzycki1RM, calculateEpley1RM } from '../../services/calculations';
import { Trophy } from 'lucide-react';

interface Props {
  exercises: Exercise[];
  workouts: WorkoutSession[];
  sets: WorkoutSet[];
  personalRecords: PersonalRecord[];
}

export const Strength1RMChart: React.FC<Props> = ({ exercises, workouts, sets, personalRecords }) => {
  const trainedExerciseIds = useMemo(() => {
    const ids = new Set<string>();
    sets.filter((s) => !s.deleted && s.completed && s.setType !== 'warmup').forEach((s) => ids.add(s.exerciseId));
    return Array.from(ids);
  }, [sets]);

  const selectableExercises = useMemo(() => {
    if (trainedExerciseIds.length > 0) {
      return exercises.filter((e) => trainedExerciseIds.includes(e.id));
    }
    return exercises.slice(0, 8);
  }, [exercises, trainedExerciseIds]);

  const [selectedExId, setSelectedExId] = useState<string>('');
  const activeExId = selectedExId && selectableExercises.some((e) => e.id === selectedExId)
    ? selectedExId
    : selectableExercises[0]?.id || '';

  const chartData = useMemo(() => {
    if (!activeExId) return [];
    const workoutMap = new Map(workouts.filter((w) => !w.deleted).map((w) => [w.id, w]));
    const byWorkout = new Map<string, WorkoutSet[]>();

    for (const s of sets) {
      if (s.deleted || !s.completed || s.setType === 'warmup' || s.exerciseId !== activeExId) continue;
      const arr = byWorkout.get(s.workoutId) || [];
      arr.push(s);
      byWorkout.set(s.workoutId, arr);
    }

    const points = Array.from(byWorkout.entries())
      .map(([workoutId, wSets]) => {
        const w = workoutMap.get(workoutId);
        if (!w) return null;
        const bestSet = wSets.reduce((best, s) => (s.estimated1RM > best.estimated1RM ? s : best), wSets[0]);
        const epley = calculateEpley1RM(bestSet.weightKg, bestSet.reps);
        const brzycki = calculateBrzycki1RM(bestSet.weightKg, bestSet.reps);
        return {
          date: (w.completedAt || w.startedAt).slice(0, 10),
          label: `C${w.cycleNumber}D${w.dayNumber}`,
          epley,
          brzycki,
          topSet: `${bestSet.weightKg}kg × ${bestSet.reps}`,
          isPR: Boolean(bestSet.isPR),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.date.localeCompare(b.date));

    return points;
  }, [activeExId, sets, workouts]);

  const bestPR = useMemo(() => {
    const matching = personalRecords.filter((p) => p.exerciseId === activeExId);
    if (matching.length === 0) return null;
    return matching.reduce((b, p) => (p.estimated1RM > b.estimated1RM ? p : b), matching[0]);
  }, [activeExId, personalRecords]);

  return (
    <div className="arc-panel rounded-2xl p-3.5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase text-asgard-gold tracking-widest">ESTIMATED 1RM TELEMETRY</div>
          <h3 className="font-display font-bold text-lg text-white">Strength Progression (Epley / Brzycki)</h3>
        </div>
        {bestPR && (
          <div className="px-2.5 py-1 rounded-xl bg-asgard-gold/15 border border-asgard-gold/50 text-right shrink-0">
            <div className="text-[9px] font-mono text-asgard-gold flex items-center gap-1 justify-end">
              <Trophy className="w-3 h-3" /> BEST PR
            </div>
            <div className="font-mono font-bold text-xs text-white">{bestPR.estimated1RM} kg</div>
          </div>
        )}
      </div>

      {/* Horizontal scrollable exercise chips */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {selectableExercises.slice(0, 14).map((ex) => (
          <button
            key={ex.id}
            onClick={() => setSelectedExId(ex.id)}
            className={`min-h-[36px] px-3 rounded-full text-xs font-medium whitespace-nowrap border transition ${
              activeExId === ex.id
                ? 'bg-doom-emerald border-arc-cyan text-arc-cyan'
                : 'bg-obsidian border-armour-green/60 text-titanium'
            }`}
          >
            {ex.name}
          </button>
        ))}
      </div>

      {chartData.length === 0 ? (
        <div className="h-[190px] rounded-xl bg-obsidian/70 border border-dashed border-armour-green/60 flex flex-col items-center justify-center p-4 text-center">
          <p className="text-xs font-mono text-titanium">No working sets logged yet for this exercise.</p>
          <p className="text-[11px] text-titanium/70 mt-1">Complete sets in Train to chart Epley/Brzycki 1RM progression.</p>
        </div>
      ) : (
        <div className="h-[210px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid stroke="#1B5545" strokeOpacity={0.28} strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fill: '#8A9B9A', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#8A9B9A', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111B1C',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 12,
                  fontSize: 11,
                  fontFamily: 'Inter',
                }}
              />
              <Line
                type="monotone"
                dataKey="epley"
                name="Epley 1RM (kg)"
                stroke="#8CE6AE"
                strokeWidth={2.4}
                dot={(props) => {
                  const { cx, cy, payload } = props;
                  if (cx == null || cy == null) return <g key="empty" />;
                  return (
                    <circle
                      key={`${cx}-${cy}`}
                      cx={cx}
                      cy={cy}
                      r={payload?.isPR ? 5.5 : 3.5}
                      fill={payload?.isPR ? '#F3F6F5' : '#8CE6AE'}
                      stroke="#111B1C"
                      strokeWidth={1.5}
                    />
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="brzycki"
                name="Brzycki 1RM (kg)"
                stroke="#5F877B"
                strokeWidth={1.8}
                strokeDasharray="4 3"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
