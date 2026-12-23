import React from 'react';
import { MuscleGroup } from '../../types';
import {
  DailyTargetMuscleSummary,
  HeatmapMode,
  MUSCLE_LABELS,
  MuscleTelemetry,
} from '../../services/calculations';

export type MuscleMapDisplayMode = HeatmapMode | 'daily-target';

interface MuscleMapSVGProps {
  heatmap?: Record<MuscleGroup, MuscleTelemetry>;
  mode: MuscleMapDisplayMode;
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle?: (muscle: MuscleGroup) => void;
  dailyTarget?: DailyTargetMuscleSummary;
  compact?: boolean;
}

function getHeatColor(score: number, mode: HeatmapMode): string {
  if (score <= 5) return 'rgba(131, 141, 150, 0.14)';
  if (mode === 'recovery') {
    if (score >= 70) return '#D95F5F';
    if (score >= 45) return '#A67C65';
    if (score >= 25) return '#66877F';
    return '#9CC8BA';
  }
  if (score >= 85) return '#B8DDD1';
  if (score >= 60) return '#9CC8BA';
  if (score >= 35) return '#587870';
  return '#2C3B3D';
}

export const MuscleMapSVG: React.FC<MuscleMapSVGProps> = ({
  heatmap,
  mode,
  selectedMuscle = null,
  onSelectMuscle,
  dailyTarget,
  compact = false,
}) => {
  const isDailyTarget = mode === 'daily-target';
  const primarySet = new Set(dailyTarget?.primary || []);
  const secondarySet = new Set(dailyTarget?.secondary || []);

  const fillFor = (m: MuscleGroup) => {
    if (isDailyTarget) {
      if (primarySet.has(m)) return '#9CC8BA';
      if (secondarySet.has(m)) return '#435558';
      return 'rgba(131, 141, 150, 0.14)';
    }
    return getHeatColor(heatmap?.[m]?.intensityScore ?? 0, mode);
  };

  const strokeFor = (m: MuscleGroup) => {
    if (selectedMuscle === m) return '#FFFFFF';
    return '#0B0D0F';
  };

  const strokeWidthFor = (m: MuscleGroup) => (selectedMuscle === m ? 2 : 0.9);

  const clickable = (m: MuscleGroup) => ({
    fill: fillFor(m),
    stroke: strokeFor(m),
    strokeWidth: strokeWidthFor(m),
    className: onSelectMuscle ? 'cursor-pointer transition-opacity duration-150 hover:opacity-85' : '',
    onClick: onSelectMuscle ? () => onSelectMuscle(m) : undefined,
    role: onSelectMuscle ? 'button' : undefined,
    'aria-label': heatmap?.[m]?.label || MUSCLE_LABELS[m] || m,
  });

  const maxSvgW = compact ? 'max-w-[132px]' : 'max-w-[176px]';

  return (
    <div className="w-full">
      <div className="grid grid-cols-2 gap-2 items-center">
        {/* FRONT VIEW */}
        <div className="flex flex-col items-center">
          <span className="text-[11px] font-medium text-titanium mb-1">Front</span>
          <svg
            viewBox="0 0 200 360"
            className={`w-full ${maxSvgW} h-auto select-none`}
            role="img"
            aria-label="Front Anatomical Muscle Map"
          >
            <circle cx="100" cy="26" r="16" fill="rgba(138, 155, 154, 0.10)" />
            <rect x="92" y="42" width="16" height="12" rx="4" fill="rgba(138, 155, 154, 0.10)" />

            <path d="M 65 62 Q 82 54 98 63 L 98 96 Q 80 102 64 90 Z" {...clickable('chest')} />
            <path d="M 135 62 Q 118 54 102 63 L 102 96 Q 120 102 136 90 Z" {...clickable('chest')} />

            <ellipse cx="56" cy="70" rx="11" ry="13" {...clickable('front_delts')} />
            <ellipse cx="144" cy="70" rx="11" ry="13" {...clickable('front_delts')} />

            <path d="M 45 64 Q 36 74 44 89 L 52 84 Q 48 73 51 64 Z" {...clickable('lateral_delts')} />
            <path d="M 155 64 Q 164 74 156 89 L 148 84 Q 152 73 149 64 Z" {...clickable('lateral_delts')} />

            <ellipse cx="52" cy="108" rx="9" ry="19" {...clickable('biceps')} />
            <ellipse cx="148" cy="108" rx="9" ry="19" {...clickable('biceps')} />

            <rect x="40" y="108" width="6" height="22" rx="3" {...clickable('brachialis')} />
            <rect x="154" y="108" width="6" height="22" rx="3" {...clickable('brachialis')} />

            <path d="M 42 132 L 56 132 L 50 182 L 38 180 Z" {...clickable('forearms')} />
            <path d="M 144 132 L 158 132 L 162 180 L 150 182 Z" {...clickable('forearms')} />

            <rect x="85" y="100" width="13" height="17" rx="3" {...clickable('abs')} />
            <rect x="102" y="100" width="13" height="17" rx="3" {...clickable('abs')} />
            <rect x="85" y="120" width="13" height="17" rx="3" {...clickable('abs')} />
            <rect x="102" y="120" width="13" height="17" rx="3" {...clickable('abs')} />
            <rect x="87" y="140" width="11" height="20" rx="3" {...clickable('abs')} />
            <rect x="102" y="140" width="11" height="20" rx="3" {...clickable('abs')} />

            <path d="M 68 96 L 82 102 L 82 158 L 69 148 Z" {...clickable('obliques')} />
            <path d="M 132 96 L 118 102 L 118 158 L 131 148 Z" {...clickable('obliques')} />

            <path d="M 68 172 L 96 174 L 94 258 L 72 256 Q 63 215 68 172 Z" {...clickable('quads')} />
            <path d="M 132 172 L 104 174 L 106 258 L 128 256 Q 137 215 132 172 Z" {...clickable('quads')} />

            <path d="M 73 266 L 92 266 L 88 338 L 75 338 Z" {...clickable('calves')} />
            <path d="M 108 266 L 127 266 L 125 338 L 112 338 Z" {...clickable('calves')} />
          </svg>
        </div>

        {/* REAR VIEW */}
        <div className="flex flex-col items-center">
          <span className="text-[11px] font-medium text-titanium mb-1">Rear</span>
          <svg
            viewBox="0 0 200 360"
            className={`w-full ${maxSvgW} h-auto select-none`}
            role="img"
            aria-label="Rear Anatomical Muscle Map"
          >
            <circle cx="100" cy="26" r="16" fill="rgba(138, 155, 154, 0.10)" />
            <rect x="92" y="42" width="16" height="12" rx="4" fill="rgba(138, 155, 154, 0.10)" />

            <path d="M 76 54 L 124 54 L 136 86 L 126 146 L 100 156 L 74 146 L 64 86 Z" {...clickable('back')} />

            <ellipse cx="56" cy="72" rx="11" ry="13" {...clickable('rear_delts')} />
            <ellipse cx="144" cy="72" rx="11" ry="13" {...clickable('rear_delts')} />

            <path d="M 45 65 Q 36 75 44 90 L 51 85 Z" {...clickable('lateral_delts')} />
            <path d="M 155 65 Q 164 75 156 90 L 149 85 Z" {...clickable('lateral_delts')} />

            <path d="M 44 90 L 62 90 L 59 131 L 43 128 Z" {...clickable('triceps')} />
            <path d="M 138 90 L 156 90 L 157 128 L 141 131 Z" {...clickable('triceps')} />

            <path d="M 42 134 L 56 134 L 50 182 L 38 180 Z" {...clickable('forearms')} />
            <path d="M 144 134 L 158 134 L 162 180 L 150 182 Z" {...clickable('forearms')} />

            <path d="M 68 156 Q 84 150 99 162 L 99 200 Q 78 205 66 186 Z" {...clickable('glutes')} />
            <path d="M 132 156 Q 116 150 101 162 L 101 200 Q 122 205 134 186 Z" {...clickable('glutes')} />

            <path d="M 70 202 L 96 202 L 93 262 L 72 260 Z" {...clickable('hamstrings')} />
            <path d="M 104 202 L 130 202 L 128 260 L 107 262 Z" {...clickable('hamstrings')} />

            <path d="M 72 268 Q 64 295 75 338 L 89 338 Q 97 295 92 268 Z" {...clickable('calves')} />
            <path d="M 128 268 Q 136 295 125 338 L 111 338 Q 103 295 108 268 Z" {...clickable('calves')} />
          </svg>
        </div>
      </div>

      {isDailyTarget ? (
        <div className="mt-2.5 flex items-center justify-center gap-5 text-xs text-titanium">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-arc-cyan" />
            Primary
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4A7268]" />
            Secondary
          </span>
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-between text-[11px] text-titanium px-1">
          <span>{mode === 'recovery' ? 'Fresh' : 'Low'}</span>
          <div className="flex items-center gap-1">
            {mode === 'recovery' ? (
              <>
                <span className="w-5 h-2 rounded bg-[#9CC8BA]" />
                <span className="w-5 h-2 rounded bg-[#5D8078]" />
                <span className="w-5 h-2 rounded bg-[#A6785E]" />
                <span className="w-5 h-2 rounded bg-[#D95F5F]" />
              </>
            ) : (
              <>
                <span className="w-5 h-2 rounded bg-[#1E2328]" />
                <span className="w-5 h-2 rounded bg-[#2B3B3A]" />
                <span className="w-5 h-2 rounded bg-[#4A6B64]" />
                <span className="w-5 h-2 rounded bg-[#7AA699]" />
                <span className="w-5 h-2 rounded bg-[#9CC8BA]" />
              </>
            )}
          </div>
          <span>{mode === 'recovery' ? 'Fatigued' : 'Peak'}</span>
        </div>
      )}
    </div>
  );
};
