import React, { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Exercise, RoutineDay, WorkoutSession, WorkoutSet } from '../../types';
import { computeArmBalance } from '../../services/calculations';

interface Props {
  routines: RoutineDay[];
  sets: WorkoutSet[];
  exercises: Exercise[];
  workouts: WorkoutSession[];
}

export const ArmBalanceComparison: React.FC<Props> = ({ routines, sets, exercises, workouts }) => {
  const data = useMemo(
    () => computeArmBalance(routines, sets, exercises, workouts),
    [exercises, routines, sets, workouts]
  );

  const triceps = data.find((d) => d.key === 'triceps')?.plannedSets || 0;
  const biceps = data.find((d) => d.key === 'biceps')?.plannedSets || 0;
  const ratio = biceps > 0 ? Math.round((triceps / biceps) * 100) / 100 : 1;

  return (
    <div className="arc-panel-gold rounded-2xl p-3.5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase text-asgard-gold tracking-widest">
            ARM SPECIALIZATION BALANCE
          </div>
          <h3 className="font-display font-bold text-lg text-white">Triceps vs. Biceps, Brachialis, Forearms & Delts</h3>
        </div>
        <span className="px-2 py-1 rounded-lg bg-obsidian/80 border border-asgard-gold/50 text-[10px] font-mono text-asgard-gold shrink-0">
          Tri:Bi {ratio}:1
        </span>
      </div>

      <div className="h-[205px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 6, bottom: 0 }}>
            <CartesianGrid stroke="#1B5545" strokeOpacity={0.28} strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" tick={{ fill: '#8A9B9A', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="label"
              width={74}
              tick={{ fill: '#F3F6F5', fontSize: 11, fontFamily: 'Inter' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#111B1C',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 12,
                fontSize: 11,
                fontFamily: 'Inter',
              }}
            />
            <Bar dataKey="plannedSets" name="Planned Sets / 8-Day Cycle" fill="#4A7268" radius={[0, 8, 8, 0]} barSize={12} />
            <Bar dataKey="loggedSets" name="Logged Latest Cycle" fill="#8CE6AE" radius={[0, 8, 8, 0]} barSize={12} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="text-[11px] text-titanium leading-snug">
        Balanced across Days 1, 2, 5 & 7 for thick, proportionate arms (long & lateral triceps, biceps peak/thickness, brachialis, forearms & side delts) while avoiding elbow overuse.
      </p>
    </div>
  );
};
