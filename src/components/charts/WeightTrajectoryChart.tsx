import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BodyMetric, UserProfile } from '../../types';
import { buildWeightTrajectory, detectWeightPlateau, toDisplayWeight } from '../../services/calculations';

interface Props {
  profile: UserProfile;
  metrics: BodyMetric[];
}

export const WeightTrajectoryChart: React.FC<Props> = ({ profile, metrics }) => {
  const unit = profile.defaultUnit || 'kg';
  const raw = buildWeightTrajectory(profile, metrics);
  const data = raw.map((p) => ({
    ...p,
    actualWeight: p.actualWeight !== undefined ? toDisplayWeight(p.actualWeight, unit) : undefined,
    rollingAvg7d: p.rollingAvg7d !== undefined ? toDisplayWeight(p.rollingAvg7d, unit) : undefined,
    targetWeight: toDisplayWeight(p.targetWeight, unit),
  }));

  const plateau = detectWeightPlateau(metrics);
  const allNums = data.flatMap((d) => [d.actualWeight, d.rollingAvg7d, d.targetWeight].filter((v): v is number => typeof v === 'number' && v > 0));
  const minVal = allNums.length > 0 ? Math.floor(Math.min(...allNums) - 2) : 50;
  const maxVal = allNums.length > 0 ? Math.ceil(Math.max(...allNums) + 2) : 100;
  const dispTarget = toDisplayWeight(profile.targetWeightKg, unit);

  return (
    <div className="arc-panel rounded-[26px] p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold">WEIGHT TRAJECTORY</div>
          <h3 className="font-display font-semibold text-xl text-white">
            7-Day Average vs. {dispTarget > 0 ? `${dispTarget} ${unit}` : 'Goal'}
          </h3>
        </div>
        {plateau.isPlateau && (
          <span className="px-2.5 py-0.5 rounded-full bg-stark-crimson/20 border border-stark-crimson/60 text-[10px] font-mono text-rose-200">
            14D PLATEAU
          </span>
        )}
      </div>

      {data.length === 0 ? (
        <div className="h-[200px] rounded-2xl bg-obsidian/55 border border-dashed border-mint-glow/15 flex items-center justify-center p-4 text-center">
          <p className="text-xs text-titanium">Log your morning weight in Daily Check-In to plot your trajectory.</p>
        </div>
      ) : (
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#8A9B9A', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <YAxis
                domain={[minVal, maxVal]}
                tick={{ fill: '#8A9B9A', fontSize: 10, fontFamily: 'Inter' }}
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
                labelStyle={{ color: '#8CE6AE', fontWeight: 600 }}
              />
              {dispTarget > 0 && <ReferenceLine y={dispTarget} stroke="#5F877B" strokeDasharray="4 4" />}
              <Line
                type="monotone"
                dataKey="targetWeight"
                name={`Target (${unit})`}
                stroke="#5F877B"
                strokeWidth={1.6}
                strokeDasharray="5 4"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="actualWeight"
                name={`Scale (${unit})`}
                stroke="#8A9B9A"
                strokeWidth={1.4}
                dot={{ r: 3, fill: '#8A9B9A' }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="rollingAvg7d"
                name={`7-Day Avg (${unit})`}
                stroke="#8CE6AE"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#8CE6AE', strokeWidth: 0 }}
                activeDot={{ r: 5.5, fill: '#F3F6F5' }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-titanium">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-mint-glow" /> 7-Day Rolling Avg
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-asgard-gold" /> Goal Target ({profile.targetDate || 'Custom'})
        </span>
      </div>
    </div>
  );
};
