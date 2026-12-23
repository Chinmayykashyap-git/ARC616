import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Exercise, WorkoutSession, WorkoutSet } from '../../types';
import { computeCycleStats } from '../../services/calculations';

interface Props {
  workouts: WorkoutSession[];
  sets: WorkoutSet[];
  exercises: Exercise[];
}

export const CycleVolumeChart: React.FC<Props> = ({ workouts, sets, exercises }) => {
  const data = useMemo(() => {
    const cycleNumbers = Array.from(
      new Set(workouts.filter((w) => !w.deleted).map((w) => w.cycleNumber))
    ).sort((a, b) => a - b);

    return cycleNumbers.map((c) => {
      const stats = computeCycleStats(c, workouts, sets, exercises);
      return {
        label: `Cycle ${c}`,
        tonnageTons: Math.round((stats.totalTonnageKg / 1000) * 10) / 10,
        tonnageKg: stats.totalTonnageKg,
        hardSets: stats.totalHardSets,
        prCount: stats.prCount,
      };
    });
  }, [exercises, sets, workouts]);

  return (
    <div className="arc-panel rounded-[26px] p-4 space-y-2.5">
      <div>
        <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-mint-glow">MICROCYCLE OUTPUT</div>
        <h3 className="font-display font-semibold text-xl text-white">Cycle Tonnage (t) & Hard Sets</h3>
      </div>

      {data.length === 0 ? (
        <div className="h-[190px] rounded-2xl bg-obsidian/55 border border-dashed border-mint-glow/15 flex items-center justify-center p-4 text-center">
          <p className="text-xs text-titanium">Log ARC 616 workouts to compare tonnage and sets per cycle.</p>
        </div>
      ) : (
        <div className="h-[210px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={6}>
              <CartesianGrid stroke="rgba(167,243,208,0.12)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#8A9B9A', fontSize: 11, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fill: '#8CE6AE', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fill: '#8A9B9A', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111B1C',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 12,
                  fontSize: 11,
                  fontFamily: 'Inter',
                }}
              />
              <Bar yAxisId="left" dataKey="tonnageTons" name="Tonnage (t)" fill="#8CE6AE" radius={[8, 8, 2, 2]} maxBarSize={24} />
              <Bar yAxisId="right" dataKey="hardSets" name="Hard Sets" fill="#4A7268" radius={[8, 8, 2, 2]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
