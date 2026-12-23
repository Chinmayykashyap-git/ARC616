import React from 'react';
import { BodyMetric } from '../../types';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

interface Props {
  metrics: BodyMetric[];
}

export const PhysiqueComparisonView: React.FC<Props> = ({ metrics }) => {
  const sorted = [...metrics].filter((m) => !m.deleted).sort((a, b) => a.date.localeCompare(b.date));
  const start = sorted[0];
  const latest = sorted[sorted.length - 1];

  const findFirst = (key: keyof BodyMetric): number | undefined => {
    for (const m of sorted) {
      const v = m[key];
      if (typeof v === 'number' && v > 0) return v;
    }
    return undefined;
  };

  const findLatest = (key: keyof BodyMetric): number | undefined => {
    for (let i = sorted.length - 1; i >= 0; i--) {
      const v = sorted[i][key];
      if (typeof v === 'number' && v > 0) return v;
    }
    return undefined;
  };

  const fields: { key: keyof BodyMetric; label: string; unit: string; lowerIsBetter?: boolean }[] = [
    { key: 'weightKg', label: 'Body Weight', unit: 'kg', lowerIsBetter: true },
    { key: 'waistCm', label: 'Waist', unit: 'cm', lowerIsBetter: true },
    { key: 'chestCm', label: 'Chest', unit: 'cm' },
    { key: 'armsCm', label: 'Arms (Flexed)', unit: 'cm' },
    { key: 'thighsCm', label: 'Thighs', unit: 'cm' },
    { key: 'calvesCm', label: 'Calves', unit: 'cm' },
  ];

  return (
    <div className="arc-panel rounded-2xl p-3.5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase text-asgard-gold tracking-widest">PHYSIQUE EVOLUTION</div>
          <h3 className="font-display font-bold text-lg text-white">Start Date vs. Current Tape</h3>
        </div>
        {start && latest && (
          <div className="text-[10px] font-mono text-titanium text-right">
            <div>{start.date}</div>
            <div className="text-arc-cyan">→ {latest.date}</div>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="grid grid-cols-[1.2fr_0.8fr_0.8fr_0.9fr] text-[10px] font-mono uppercase text-titanium px-2.5">
          <span>Metric</span>
          <span className="text-right">Start</span>
          <span className="text-right">Now</span>
          <span className="text-right">Delta</span>
        </div>

        {fields.map((f) => {
          const sVal = findFirst(f.key);
          const lVal = findLatest(f.key);
          const delta = sVal !== undefined && lVal !== undefined ? Math.round((lVal - sVal) * 10) / 10 : null;
          const isPositiveOutcome =
            delta === null || delta === 0 ? null : f.lowerIsBetter ? delta < 0 : delta > 0;

          return (
            <div
              key={f.key}
              className="grid grid-cols-[1.2fr_0.8fr_0.8fr_0.9fr] items-center bg-obsidian/75 border border-armour-green/45 rounded-xl px-2.5 py-2 text-xs font-mono"
            >
              <span className="font-sans font-medium text-titanium-bright">{f.label}</span>
              <span className="text-right text-titanium">{sVal !== undefined ? `${sVal}` : '—'}</span>
              <span className="text-right text-white font-bold">{lVal !== undefined ? `${lVal}` : '—'}</span>
              <span
                className={`flex items-center justify-end gap-0.5 font-bold ${
                  isPositiveOutcome === true
                    ? 'text-emerald-400'
                    : isPositiveOutcome === false
                    ? 'text-asgard-gold'
                    : 'text-titanium'
                }`}
              >
                {delta === null ? (
                  '—'
                ) : delta === 0 ? (
                  <>
                    <Minus className="w-3 h-3" /> 0
                  </>
                ) : (
                  <>
                    {delta > 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                    {delta > 0 ? `+${delta}` : delta}
                    {f.unit}
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
