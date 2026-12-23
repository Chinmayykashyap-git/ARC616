import React from 'react';
import { toDisplayWeight } from '../../services/calculations';

interface ArcReactorGaugeProps {
  currentWeightKg: number;
  startingWeightKg: number;
  targetWeightKg: number;
  pctComplete: number;
  weeksRemaining: number;
  requiredWeeklyRate: number;
  proteinToday: number;
  proteinTarget: number;
  caloriesToday: number;
  calorieTarget: number;
  unit?: 'kg' | 'lb';
}

export const ArcReactorGauge: React.FC<ArcReactorGaugeProps> = ({
  currentWeightKg,
  startingWeightKg,
  targetWeightKg,
  pctComplete,
  weeksRemaining,
  requiredWeeklyRate,
  proteinToday,
  proteinTarget,
  caloriesToday,
  calorieTarget,
  unit = 'kg',
}) => {
  const outerR = 82;
  const outerCirc = 2 * Math.PI * outerR;
  const outerOffset = outerCirc * (1 - Math.min(100, Math.max(0, pctComplete)) / 100);

  const protPct = proteinTarget > 0 ? Math.min(100, Math.round((proteinToday / proteinTarget) * 100)) : 0;
  const protR = 66;
  const protCirc = 2 * Math.PI * protR;
  const protOffset = protCirc * (1 - protPct / 100);

  const calPct = calorieTarget > 0 ? Math.min(100, Math.round((caloriesToday / calorieTarget) * 100)) : 0;
  const calOver = calorieTarget > 0 && caloriesToday > calorieTarget;
  const calR = 52;
  const calCirc = 2 * Math.PI * calR;
  const calOffset = calCirc * (1 - calPct / 100);

  const dispCurr = currentWeightKg > 0 ? toDisplayWeight(currentWeightKg, unit) : 0;
  const dispStart = startingWeightKg > 0 ? toDisplayWeight(startingWeightKg, unit) : 0;
  const dispTarget = targetWeightKg > 0 ? toDisplayWeight(targetWeightKg, unit) : 0;
  const dispDelta = Math.round((dispCurr - dispStart) * 10) / 10;

  return (
    <div className="arc-panel rounded-[26px] p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="w-[148px] h-[148px] shrink-0">
          <svg viewBox="0 0 200 200" className="w-full h-full" role="img" aria-label="Goals Radial Progress Rings">
            <circle cx="100" cy="100" r="92" fill="rgba(6,24,22,0.75)" stroke="rgba(167,243,208,0.14)" strokeWidth="1" />

            {/* Outer Track: Weight Goal */}
            <circle cx="100" cy="100" r={outerR} fill="none" stroke="rgba(167,243,208,0.12)" strokeWidth="9" />
            <circle
              cx="100"
              cy="100"
              r={outerR}
              fill="none"
              stroke="#A7F3D0"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={outerCirc}
              strokeDashoffset={outerOffset}
              transform="rotate(-90 100 100)"
              className="transition-all duration-700"
            />

            {/* Middle Track: Protein */}
            <circle cx="100" cy="100" r={protR} fill="none" stroke="rgba(216,178,124,0.12)" strokeWidth="7" />
            <circle
              cx="100"
              cy="100"
              r={protR}
              fill="none"
              stroke="#D8B27C"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={protCirc}
              strokeDashoffset={protOffset}
              transform="rotate(-90 100 100)"
              className="transition-all duration-700"
            />

            {/* Inner Track: Calories */}
            <circle cx="100" cy="100" r={calR} fill="none" stroke="rgba(52,211,153,0.12)" strokeWidth="6" />
            <circle
              cx="100"
              cy="100"
              r={calR}
              fill="none"
              stroke={calOver ? '#E05252' : '#34D399'}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={calCirc}
              strokeDashoffset={calOffset}
              transform="rotate(-90 100 100)"
              className="transition-all duration-700"
            />

            <text
              x="100"
              y="92"
              textAnchor="middle"
              fill="#ECFAF6"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
              fontSize="21"
            >
              {dispCurr > 0 ? dispCurr : '—'}
            </text>
            <text
              x="100"
              y="108"
              textAnchor="middle"
              fill="#A7F3D0"
              fontFamily="JetBrains Mono, monospace"
              fontSize="10"
              fontWeight="600"
            >
              {unit.toUpperCase()} → {dispTarget > 0 ? dispTarget : '—'}
            </text>
            <text
              x="100"
              y="123"
              textAnchor="middle"
              fill="#D8B27C"
              fontFamily="JetBrains Mono, monospace"
              fontSize="9.5"
            >
              {pctComplete}% GOAL
            </text>
          </svg>
        </div>

        <div className="flex-1 min-w-0 space-y-2.5">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold">GOALS OVERVIEW</div>
            <div className="font-display font-semibold text-xl text-white leading-tight">
              Daily Rings
            </div>
            <div className="text-[11px] font-mono text-titanium">
              {weeksRemaining}w left • {toDisplayWeight(requiredWeeklyRate, unit)} {unit}/wk
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-titanium">
                <span className="w-2 h-2 rounded-full bg-asgard-gold" /> Protein
              </span>
              <span className="font-mono font-semibold text-asgard-gold">
                {proteinToday}/{proteinTarget || '—'}g
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-titanium">
                <span className={`w-2 h-2 rounded-full ${calOver ? 'bg-stark-crimson' : 'bg-arc-cyan'}`} /> Calories
              </span>
              <span className={`font-mono font-semibold ${calOver ? 'text-rose-300' : 'text-mint-glow'}`}>
                {caloriesToday}/{calorieTarget || '—'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-titanium">
                <span className="w-2 h-2 rounded-full bg-mint-glow" /> Net Change
              </span>
              <span className="font-mono font-semibold text-white">
                {dispDelta > 0 ? `+${dispDelta}` : dispDelta} {unit}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
