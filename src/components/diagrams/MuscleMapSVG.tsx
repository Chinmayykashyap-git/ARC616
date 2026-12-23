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
  if (score <= 5) return 'rgba(142, 176, 168, 0.14)';
  if (mode === 'recovery') {
    if (score >= 70) return '#E05252';
    if (score >= 45) return '#D97706';
    if (score >= 25) return '#D8B27C';
    return '#34D399';
  }
  if (score >= 85) return '#D8B27C';
  if (score >= 60) return '#A7F3D0';
  if (score >= 35) return '#34D399';
  return '#1E5247';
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
      if (primarySet.has(m)) return '#6EE7B7';
      if (secondarySet.has(m)) return '#D8B27C';
      return 'rgba(142, 176, 168, 0.14)';
    }
    return getHeatColor(heatmap?.[m]?.intensityScore ?? 0, mode);
  };

  const strokeFor = (m: MuscleGroup) => {
    if (selectedMuscle === m) return '#ECFAF6';
    if (isDailyTarget && primarySet.has(m)) return '#A7F3D0';
    if (isDailyTarget && secondarySet.has(m)) return '#E8CBA0';
    return '#061816';
  };

  const strokeWidthFor = (m: MuscleGroup) => {
    if (selectedMuscle === m) return 2.2;
    if (isDailyTarget && (primarySet.has(m) || secondarySet.has(m))) return 1.1;
    return 0.9;
  };

  const filterFor = (m: MuscleGroup) => {
    if (!isDailyTarget) return undefined;
    if (primarySet.has(m)) return 'url(#mintTargetGlow)';
    if (secondarySet.has(m)) return 'url(#goldTargetGlow)';
    return undefined;
  };

  const clickable = (m: MuscleGroup) => ({
    fill: fillFor(m),
    stroke: strokeFor(m),
    strokeWidth: strokeWidthFor(m),
    filter: filterFor(m),
    className: onSelectMuscle ? 'cursor-pointer transition-all duration-200 hover:brightness-110' : 'transition-all duration-200',
    onClick: onSelectMuscle ? () => onSelectMuscle(m) : undefined,
    role: onSelectMuscle ? 'button' : undefined,
    'aria-label': heatmap?.[m]?.label || MUSCLE_LABELS[m] || m,
  });

  const maxSvgW = compact ? 'max-w-[136px]' : 'max-w-[180px]';

  return (
    <div className="w-full">
      <div className="grid grid-cols-2 gap-2 items-center">
        {/* FRONT ANATOMY VIEW */}
        <div className="flex flex-col items-center">
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-mint-glow/85 mb-1">
            {compact ? 'Front' : 'Anterior (Front)'}
          </span>
          <svg
            viewBox="0 0 200 360"
            className={`w-full ${maxSvgW} h-auto select-none`}
            role="img"
            aria-label="Front Anatomical Muscle Map"
          >
            <defs>
              <filter id="mintTargetGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#6EE7B7" floodOpacity="0.45" />
              </filter>
              <filter id="goldTargetGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="#D8B27C" floodOpacity="0.38" />
              </filter>
            </defs>

            {/* Silhouette Head & Neck */}
            <circle cx="100" cy="26" r="16" fill="rgba(142, 176, 168, 0.08)" stroke="rgba(167, 243, 208, 0.16)" strokeWidth="1.1" />
            <rect x="92" y="42" width="16" height="12" rx="4" fill="rgba(142, 176, 168, 0.08)" stroke="rgba(167, 243, 208, 0.14)" strokeWidth="1" />

            {/* Chest */}
            <path d="M 65 62 Q 82 54 98 63 L 98 96 Q 80 102 64 90 Z" {...clickable('chest')} />
            <path d="M 135 62 Q 118 54 102 63 L 102 96 Q 120 102 136 90 Z" {...clickable('chest')} />

            {/* Front Delts */}
            <ellipse cx="56" cy="70" rx="11" ry="13" {...clickable('front_delts')} />
            <ellipse cx="144" cy="70" rx="11" ry="13" {...clickable('front_delts')} />

            {/* Lateral Delts */}
            <path d="M 45 64 Q 36 74 44 89 L 52 84 Q 48 73 51 64 Z" {...clickable('lateral_delts')} />
            <path d="M 155 64 Q 164 74 156 89 L 148 84 Q 152 73 149 64 Z" {...clickable('lateral_delts')} />

            {/* Biceps */}
            <ellipse cx="52" cy="108" rx="9" ry="19" {...clickable('biceps')} />
            <ellipse cx="148" cy="108" rx="9" ry="19" {...clickable('biceps')} />

            {/* Brachialis */}
            <rect x="40" y="108" width="6" height="22" rx="3" {...clickable('brachialis')} />
            <rect x="154" y="108" width="6" height="22" rx="3" {...clickable('brachialis')} />

            {/* Forearms */}
            <path d="M 42 132 L 56 132 L 50 182 L 38 180 Z" {...clickable('forearms')} />
            <path d="M 144 132 L 158 132 L 162 180 L 150 182 Z" {...clickable('forearms')} />

            {/* Abs */}
            <rect x="85" y="100" width="13" height="17" rx="3" {...clickable('abs')} />
            <rect x="102" y="100" width="13" height="17" rx="3" {...clickable('abs')} />
            <rect x="85" y="120" width="13" height="17" rx="3" {...clickable('abs')} />
            <rect x="102" y="120" width="13" height="17" rx="3" {...clickable('abs')} />
            <rect x="87" y="140" width="11" height="20" rx="3" {...clickable('abs')} />
            <rect x="102" y="140" width="11" height="20" rx="3" {...clickable('abs')} />

            {/* Obliques */}
            <path d="M 68 96 L 82 102 L 82 158 L 69 148 Z" {...clickable('obliques')} />
            <path d="M 132 96 L 118 102 L 118 158 L 131 148 Z" {...clickable('obliques')} />

            {/* Quads */}
            <path d="M 68 172 L 96 174 L 94 258 L 72 256 Q 63 215 68 172 Z" {...clickable('quads')} />
            <path d="M 132 172 L 104 174 L 106 258 L 128 256 Q 137 215 132 172 Z" {...clickable('quads')} />

            {/* Lower Leg / Calves */}
            <path d="M 73 266 L 92 266 L 88 338 L 75 338 Z" {...clickable('calves')} />
            <path d="M 108 266 L 127 266 L 125 338 L 112 338 Z" {...clickable('calves')} />
          </svg>
        </div>

        {/* REAR ANATOMY VIEW */}
        <div className="flex flex-col items-center">
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold/90 mb-1">
            {compact ? 'Rear' : 'Posterior (Rear)'}
          </span>
          <svg
            viewBox="0 0 200 360"
            className={`w-full ${maxSvgW} h-auto select-none`}
            role="img"
            aria-label="Rear Anatomical Muscle Map"
          >
            {/* Silhouette Head & Neck */}
            <circle cx="100" cy="26" r="16" fill="rgba(142, 176, 168, 0.08)" stroke="rgba(167, 243, 208, 0.16)" strokeWidth="1.1" />
            <rect x="92" y="42" width="16" height="12" rx="4" fill="rgba(142, 176, 168, 0.08)" stroke="rgba(167, 243, 208, 0.14)" strokeWidth="1" />

            {/* Back / Lats */}
            <path d="M 76 54 L 124 54 L 136 86 L 126 146 L 100 156 L 74 146 L 64 86 Z" {...clickable('back')} />

            {/* Rear Delts */}
            <ellipse cx="56" cy="72" rx="11" ry="13" {...clickable('rear_delts')} />
            <ellipse cx="144" cy="72" rx="11" ry="13" {...clickable('rear_delts')} />

            {/* Lateral Delts outer edge */}
            <path d="M 45 65 Q 36 75 44 90 L 51 85 Z" {...clickable('lateral_delts')} />
            <path d="M 155 65 Q 164 75 156 90 L 149 85 Z" {...clickable('lateral_delts')} />

            {/* Triceps */}
            <path d="M 44 90 L 62 90 L 59 131 L 43 128 Z" {...clickable('triceps')} />
            <path d="M 138 90 L 156 90 L 157 128 L 141 131 Z" {...clickable('triceps')} />

            {/* Forearms Rear */}
            <path d="M 42 134 L 56 134 L 50 182 L 38 180 Z" {...clickable('forearms')} />
            <path d="M 144 134 L 158 134 L 162 180 L 150 182 Z" {...clickable('forearms')} />

            {/* Glutes */}
            <path d="M 68 156 Q 84 150 99 162 L 99 200 Q 78 205 66 186 Z" {...clickable('glutes')} />
            <path d="M 132 156 Q 116 150 101 162 L 101 200 Q 122 205 134 186 Z" {...clickable('glutes')} />

            {/* Hamstrings */}
            <path d="M 70 202 L 96 202 L 93 262 L 72 260 Z" {...clickable('hamstrings')} />
            <path d="M 104 202 L 130 202 L 128 260 L 107 262 Z" {...clickable('hamstrings')} />

            {/* Calves */}
            <path d="M 72 268 Q 64 295 75 338 L 89 338 Q 97 295 92 268 Z" {...clickable('calves')} />
            <path d="M 128 268 Q 136 295 125 338 L 111 338 Q 103 295 108 268 Z" {...clickable('calves')} />
          </svg>
        </div>
      </div>

      {/* Legend */}
      {isDailyTarget ? (
        <div className="mt-2.5 flex items-center justify-center gap-5 text-[11px] font-mono text-titanium">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-mint-deep shadow-mint-glow" />
            Primary
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-asgard-gold" />
            Secondary
          </span>
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-titanium px-1">
          <span>{mode === 'recovery' ? 'Fresh (100%)' : 'Low / Untrained'}</span>
          <div className="flex items-center gap-1">
            {mode === 'recovery' ? (
              <>
                <span className="w-5 h-2 rounded bg-[#34D399]" />
                <span className="w-5 h-2 rounded bg-[#D8B27C]" />
                <span className="w-5 h-2 rounded bg-[#D97706]" />
                <span className="w-5 h-2 rounded bg-[#E05252]" />
              </>
            ) : (
              <>
                <span className="w-5 h-2 rounded bg-[#0D2B27] border border-mint-glow/20" />
                <span className="w-5 h-2 rounded bg-[#1E5247]" />
                <span className="w-5 h-2 rounded bg-[#34D399]" />
                <span className="w-5 h-2 rounded bg-[#A7F3D0]" />
                <span className="w-5 h-2 rounded bg-[#D8B27C]" />
              </>
            )}
          </div>
          <span>{mode === 'recovery' ? 'Fatigued' : 'Peak Load'}</span>
        </div>
      )}
    </div>
  );
};
