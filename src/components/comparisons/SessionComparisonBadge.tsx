import React from 'react';
import { ExerciseComparisonDelta } from '../../services/calculations';

interface Props {
  delta: ExerciseComparisonDelta;
}

function chipClass(val: number): string {
  if (val > 0) return 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300';
  if (val < 0) return 'bg-stark-crimson/20 border-stark-crimson/60 text-rose-300';
  return 'bg-obsidian border-armour-green/60 text-titanium';
}

function fmtDelta(val: number, unit: string): string {
  if (val > 0) return `+${val}${unit}`;
  if (val < 0) return `${val}${unit}`;
  return `= ${unit.trim()}`;
}

export const SessionComparisonBadge: React.FC<Props> = ({ delta }) => {
  if (!delta.hasPrevious) {
    return (
      <div className="flex items-center gap-1.5 text-[10px] font-mono text-titanium">
        <span className="px-2 py-0.5 rounded-md bg-obsidian border border-armour-green/50">
          FIRST SESSION BASELINE
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
      <span className="text-titanium">
        PREV: {delta.previousWeightKg}kg × {delta.previousReps}
      </span>
      <span className={`px-1.5 py-0.5 rounded border ${chipClass(delta.weightDelta)}`}>
        {delta.weightDelta === 0 ? '=' : fmtDelta(delta.weightDelta, ' kg')}
      </span>
      <span className={`px-1.5 py-0.5 rounded border ${chipClass(delta.repDelta)}`}>
        {delta.repDelta === 0 ? '= rep' : fmtDelta(delta.repDelta, ' rep')}
      </span>
      <span className={`px-1.5 py-0.5 rounded border ${chipClass(delta.volumeDelta)}`}>
        {delta.volumeDelta === 0 ? '= vol' : fmtDelta(delta.volumeDelta, ' kg vol')}
      </span>
    </div>
  );
};
