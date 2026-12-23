import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BodyMetric, RecoveryEntry, UserProfile } from '../../types';

interface Props {
  profile: UserProfile;
  bodyMetrics: BodyMetric[];
  recoveryLog: RecoveryEntry[];
  maxDays?: number;
}

export const MacroStepChart: React.FC<Props> = ({ profile, bodyMetrics, recoveryLog, maxDays = 14 }) => {
  const data = useMemo(() => {
    const byDate = new Map<string, { label: string; protein: number; calories: number; stepsK: number }>();

    const upsertDay = (date: string, protein?: number, calories?: number, steps?: number) => {
      const existing = byDate.get(date);
      byDate.set(date, {
        label: date.slice(5),
        protein: Math.max(existing?.protein ?? 0, protein ?? 0),
        calories: Math.max(existing?.calories ?? 0, calories ?? 0),
        stepsK: Math.round((Math.max((existing?.stepsK ?? 0) * 1000, steps ?? 0) / 1000) * 10) / 10,
      });
    };

    bodyMetrics.forEach((m) => upsertDay(m.date, m.proteinGrams, m.caloriesConsumed, m.steps));
    recoveryLog.forEach((r) => upsertDay(r.date, r.proteinGrams, r.caloriesKcal, r.steps));

    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-maxDays)
      .map(([, v]) => v);
  }, [bodyMetrics, maxDays, recoveryLog]);

  return (
    <div className="arc-panel rounded-[26px] p-4 space-y-3">
      <div>
        <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold">FUEL & STEPS</div>
        <h3 className="font-display font-semibold text-xl text-white">Protein (g) & Step Output (k)</h3>
      </div>

      {data.length === 0 ? (
        <div className="h-[190px] rounded-2xl bg-obsidian/55 border border-dashed border-mint-glow/15 flex items-center justify-center p-4 text-center">
          <p className="text-xs text-titanium">Log daily steps, calories & protein on Home to track compliance.</p>
        </div>
      ) : (
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={4}>
              <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#838D96', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="p" tick={{ fill: '#838D96', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="s" orientation="right" tick={{ fill: '#9CC8BA', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B0D0F',
                  border: '1px solid #1E2328',
                  borderRadius: 12,
                  fontSize: 11,
                  fontFamily: 'Inter',
                }}
              />
              {profile.proteinTargetMin > 0 && (
                <ReferenceLine yAxisId="p" y={profile.proteinTargetMin} stroke="#5F877B" strokeDasharray="4 4" />
              )}
              <Bar yAxisId="p" dataKey="protein" name="Protein (g)" fill="#3A464C" radius={[6, 6, 0, 0]} maxBarSize={18} />
              <Bar yAxisId="s" dataKey="stepsK" name="Steps (k)" fill="#9CC8BA" radius={[6, 6, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
