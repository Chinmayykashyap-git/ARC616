import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RecoveryEntry } from '../../types';

interface Props {
  recoveryLog: RecoveryEntry[];
}

export const RecoveryTrendChart: React.FC<Props> = ({ recoveryLog }) => {
  const data = recoveryLog.slice(-16).map((r) => ({
    label: r.date.slice(5),
    readiness: r.readinessScore,
    sleepScaled: Math.round(r.sleepHours * 10), // display on 0-100 scale cleanly
    sleepHours: r.sleepHours,
    sorenessScaled: r.soreness * 10,
  }));

  return (
    <div className="arc-panel rounded-2xl p-3.5 space-y-2.5">
      <div>
        <div className="text-[10px] font-mono uppercase text-emerald-400 tracking-widest">CNS & RECOVERY TRENDS</div>
        <h3 className="font-display font-bold text-lg text-white">Readiness vs. Sleep & Soreness</h3>
      </div>

      {data.length === 0 ? (
        <div className="h-[190px] rounded-xl bg-obsidian/70 border border-dashed border-armour-green/60 flex items-center justify-center p-4 text-center">
          <p className="text-xs font-mono text-titanium">Log a Recovery Check-In to visualize Sleep, Soreness & Readiness trends.</p>
        </div>
      ) : (
        <div className="h-[210px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="readinessGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#9CC8BA" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#9CC8BA" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="sorenessGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D95F5F" stopOpacity={0.24} />
                  <stop offset="95%" stopColor="#D95F5F" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#838D96', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fill: '#838D96', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B0D0F',
                  border: '1px solid #1E2328',
                  borderRadius: 12,
                  fontSize: 11,
                  fontFamily: 'Inter',
                }}
              />
              <Area type="monotone" dataKey="readiness" name="Readiness (%)" stroke="#9CC8BA" fill="url(#readinessGrad)" strokeWidth={2.2} />
              <Area type="monotone" dataKey="sleepScaled" name="Sleep (hrs ×10)" stroke="#536867" fill="none" strokeWidth={1.8} />
              <Area type="monotone" dataKey="sorenessScaled" name="Soreness (×10)" stroke="#D95F5F" fill="url(#sorenessGrad)" strokeWidth={1.8} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
