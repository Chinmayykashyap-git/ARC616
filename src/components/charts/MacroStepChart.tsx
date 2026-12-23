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
              <CartesianGrid stroke="rgba(167,243,208,0.12)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#8EB0A8', fontSize: 10, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="p" tick={{ fill: '#D8B27C', fontSize: 10, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="s" orientation="right" tick={{ fill: '#A7F3D0', fontSize: 10, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#061816',
                  border: '1px solid rgba(167,243,208,0.22)',
                  borderRadius: 14,
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono',
                }}
              />
              {profile.proteinTargetMin > 0 && (
                <ReferenceLine yAxisId="p" y={profile.proteinTargetMin} stroke="#D8B27C" strokeDasharray="4 4" />
              )}
              <Bar yAxisId="p" dataKey="protein" name="Protein (g)" fill="#D8B27C" radius={[8, 8, 2, 2]} maxBarSize={18} />
              <Bar yAxisId="s" dataKey="stepsK" name="Steps (k)" fill="#34D399" radius={[8, 8, 2, 2]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
