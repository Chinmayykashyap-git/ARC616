import React from 'react';
import { RoutineDay } from '../../types';

interface MicrocycleRingProps {
  routines: RoutineDay[];
  currentCycleNumber: number;
  activeDayNumber: number;
  selectedDayNumber: number;
  completedDaysInCycle: Set<number>;
  onSelectDay: (dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8) => void;
  compact?: boolean;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

export const MicrocycleRing: React.FC<MicrocycleRingProps> = ({
  routines,
  currentCycleNumber,
  activeDayNumber,
  selectedDayNumber,
  completedDaysInCycle,
  onSelectDay,
  compact = false,
}) => {
  const size = compact ? 220 : 284;
  const cx = size / 2;
  const cy = size / 2;
  const radius = compact ? 76 : 104;
  const strokeWidth = compact ? 22 : 28;
  const labelRadius = compact ? 76 : 104;
  const segmentAngle = 360 / 8;
  const gapAngle = 5;

  const selectedRoutine = routines.find((r) => r.dayNumber === selectedDayNumber) || routines[0];

  return (
    <div className="flex flex-col items-center w-full">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[290px] h-auto select-none overflow-visible"
        role="img"
        aria-label="ARC 616 8-Day Microcycle Radial Ring"
      >
        <defs>
          <filter id="arcEmeraldGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle
          cx={cx}
          cy={cy}
          r={radius + strokeWidth / 2 + 8}
          fill="none"
          stroke="rgba(167,243,208,0.16)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />

        <circle
          cx={cx}
          cy={cy}
          r={radius - strokeWidth / 2 - 8}
          fill="rgba(6,24,22,0.85)"
          stroke="rgba(167,243,208,0.16)"
          strokeWidth="1.5"
        />

        {routines.map((day, idx) => {
          const startA = idx * segmentAngle + gapAngle / 2;
          const endA = (idx + 1) * segmentAngle - gapAngle / 2;
          const midA = (startA + endA) / 2;
          const isCurrent = day.dayNumber === activeDayNumber;
          const isSelected = day.dayNumber === selectedDayNumber;
          const isCompleted = completedDaysInCycle.has(day.dayNumber);
          const pos = polarToCartesian(cx, cy, labelRadius, midA);
          const tickPos = polarToCartesian(cx, cy, radius + strokeWidth / 2 + 12, midA);

          const arcColor =
            day.category === 'arm_priority'
              ? '#D8B27C'
              : day.category === 'active_recovery' || day.category === 'complete_recovery'
              ? '#3E655E'
              : day.category === 'posterior'
              ? '#6EE7B7'
              : '#34D399';

          return (
            <g
              key={day.id}
              onClick={() => onSelectDay(day.dayNumber)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`Day ${day.dayNumber}: ${day.title}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectDay(day.dayNumber);
                }
              }}
            >
              {(isCurrent || isSelected) && (
                <path
                  d={describeArc(cx, cy, radius, startA, endA)}
                  fill="none"
                  stroke={isCurrent ? '#A7F3D0' : '#D8B27C'}
                  strokeWidth={strokeWidth + 7}
                  strokeLinecap="butt"
                  opacity={isCurrent ? 0.34 : 0.28}
                  filter="url(#arcEmeraldGlow)"
                />
              )}

              <path
                d={describeArc(cx, cy, radius, startA, endA)}
                fill="none"
                stroke={arcColor}
                strokeWidth={isSelected ? strokeWidth + 3 : strokeWidth}
                opacity={isSelected ? 1 : isCompleted ? 0.9 : 0.52}
                className="transition-all duration-200"
              />

              <text
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill={isSelected || isCurrent ? '#06211D' : '#ECFAF6'}
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
                fontSize={compact ? 11 : 12}
              >
                {day.code}
              </text>

              {isCompleted && (
                <g transform={`translate(${tickPos.x}, ${tickPos.y})`}>
                  <circle r="7" fill="#0B2B26" stroke="#A7F3D0" strokeWidth="1.5" />
                  <path
                    d="M -3 0 L -1 2.2 L 3.2 -2.2"
                    fill="none"
                    stroke="#A7F3D0"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )}
            </g>
          );
        })}

        <text
          x={cx}
          y={cy - (compact ? 18 : 24)}
          textAnchor="middle"
          fill="#D8B27C"
          fontFamily="JetBrains Mono, monospace"
          fontSize={compact ? 9 : 11}
          fontWeight="600"
          letterSpacing="2"
        >
          CYCLE {currentCycleNumber}
        </text>
        <text
          x={cx}
          y={cy + (compact ? 2 : 3)}
          textAnchor="middle"
          fill="#ECFAF6"
          fontFamily="Playfair Display, Georgia, serif"
          fontSize={compact ? 19 : 25}
          fontWeight="600"
        >
          Day {selectedRoutine?.dayNumber ?? activeDayNumber}
        </text>
        <text
          x={cx}
          y={cy + (compact ? 20 : 24)}
          textAnchor="middle"
          fill={selectedRoutine?.category === 'arm_priority' ? '#D8B27C' : '#8EB0A8'}
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontSize={compact ? 9.5 : 11}
          fontWeight="500"
        >
          {selectedRoutine?.shortTitle || 'ARC 616'}
        </text>
        <text
          x={cx}
          y={cy + (compact ? 35 : 42)}
          textAnchor="middle"
          fill="#8EB0A8"
          fontFamily="JetBrains Mono, monospace"
          fontSize={compact ? 8 : 9.5}
        >
          {completedDaysInCycle.size}/8 LOGGED
        </text>
      </svg>

      {!compact && (
        <div className="flex flex-wrap items-center justify-center gap-3 mt-1 text-[10px] font-mono text-titanium">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-arc-cyan" /> Strength
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-asgard-gold" /> Arm Priority
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3E655E]" /> Recovery
          </span>
        </div>
      )}
    </div>
  );
};
