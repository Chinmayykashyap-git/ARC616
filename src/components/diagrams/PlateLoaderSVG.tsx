import React from 'react';
import { calculateBarbellPlates } from '../../services/calculations';

interface PlateLoaderSVGProps {
  targetWeightKg: number;
  barbellWeightKg?: number;
  onChangeWeight?: (nextKg: number) => void;
}

export const PlateLoaderSVG: React.FC<PlateLoaderSVGProps> = ({
  targetWeightKg,
  barbellWeightKg = 20,
  onChangeWeight,
}) => {
  const { platesPerSide, achievableKg, remainderKg } = calculateBarbellPlates(targetWeightKg, barbellWeightKg);
  const perSideKg = Math.round(((achievableKg - barbellWeightKg) / 2) * 100) / 100;

  // Group plate counts for fast gym reading
  const counts = new Map<number, { count: number; color: string }>();
  platesPerSide.forEach((p) => {
    const existing = counts.get(p.weightKg);
    if (existing) existing.count++;
    else counts.set(p.weightKg, { count: 1, color: p.color });
  });

  // Compute x positions along right barbell sleeve
  let cursorX = 112;
  const renderedPlates = platesPerSide.map((p, idx) => {
    const x = cursorX;
    cursorX += p.thicknessPx + 3;
    const h = Math.round((p.heightPct / 100) * 110);
    const y = 75 - h / 2;
    return { ...p, x, y, h, key: `${p.weightKg}-${idx}` };
  });

  return (
    <div className="arc-panel rounded-2xl p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] font-mono uppercase text-arc-cyan tracking-widest">BARBELL PLATE VISUALIZER</div>
          <div className="font-display font-bold text-lg text-white">
            {achievableKg} kg <span className="text-xs font-mono text-titanium">({barbellWeightKg}kg bar + {perSideKg}kg/side)</span>
          </div>
        </div>
        {remainderKg > 0 && (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-asgard-gold/15 text-asgard-gold border border-asgard-gold/40">
            ±{remainderKg}kg
          </span>
        )}
      </div>

      {/* Real-time SVG side-view barbell sleeve */}
      <div className="rounded-xl bg-obsidian border border-armour-green/60 p-2 overflow-hidden">
        <svg viewBox="0 0 340 150" className="w-full h-auto" role="img" aria-label="Barbell sleeve plate layout">
          {/* Knurled Shaft */}
          <rect x="8" y="69" width="84" height="12" rx="2" fill="#475569" stroke="#94A3B8" strokeWidth="0.8" />
          <line x1="20" y1="69" x2="20" y2="81" stroke="#080B0D" strokeWidth="1" strokeDasharray="2 2" />
          <line x1="60" y1="69" x2="60" y2="81" stroke="#080B0D" strokeWidth="1" strokeDasharray="2 2" />

          {/* Sleeve Collar */}
          <rect x="92" y="56" width="16" height="38" rx="3" fill="#64748B" stroke="#E2E8EC" strokeWidth="1" />

          {/* Loading Sleeve */}
          <rect x="108" y="65" width="218" height="20" rx="3" fill="#334155" stroke="#64748B" strokeWidth="1" />

          {/* Colour-Coded Plates */}
          {renderedPlates.map((plate) => (
            <g key={plate.key}>
              <rect
                x={plate.x}
                y={plate.y}
                width={plate.thicknessPx}
                height={plate.h}
                rx="3"
                fill={plate.color}
                stroke="#080B0D"
                strokeWidth="1.2"
              />
              {plate.thicknessPx >= 10 && (
                <text
                  x={plate.x + plate.thicknessPx / 2}
                  y={75}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={plate.weightKg === 5 ? '#080B0D' : '#FFFFFF'}
                  fontSize="8.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                  transform={`rotate(-90 ${plate.x + plate.thicknessPx / 2} 75)`}
                >
                  {plate.weightKg}
                </text>
              )}
            </g>
          ))}

          {/* Lock Clamp */}
          {renderedPlates.length > 0 && (
            <rect
              x={Math.min(312, cursorX + 2)}
              y="59"
              width="10"
              height="32"
              rx="2"
              fill="#D6AF62"
              stroke="#080B0D"
              strokeWidth="1"
            />
          )}

          {renderedPlates.length === 0 && (
            <text
              x="215"
              y="46"
              textAnchor="middle"
              fill="#AAB2B7"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
            >
              EMPTY BAR ({barbellWeightKg} KG)
            </text>
          )}
        </svg>
      </div>

      {/* Per-Side Plate Breakdown Chips */}
      <div className="flex flex-wrap gap-1.5">
        {Array.from(counts.entries()).length === 0 ? (
          <span className="text-xs font-mono text-titanium">Load empty {barbellWeightKg} kg Olympic bar.</span>
        ) : (
          Array.from(counts.entries()).map(([wt, info]) => (
            <span
              key={wt}
              className="px-2.5 py-1 rounded-lg bg-obsidian border border-armour-green/70 font-mono text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: info.color }} />
              {info.count} × {wt} kg
            </span>
          ))
        )}
      </div>

      {/* Quick Thumb Weight Controls */}
      {onChangeWeight && (
        <div className="grid grid-cols-5 gap-1.5 pt-1">
          {[-10, -2.5, +2.5, +5, +10].map((delta) => (
            <button
              key={delta}
              onClick={() => onChangeWeight(Math.max(barbellWeightKg, targetWeightKg + delta))}
              className="min-h-[44px] rounded-xl bg-doom-emerald/50 border border-armour-green font-mono text-xs font-bold text-white active:scale-95 transition"
            >
              {delta > 0 ? `+${delta}` : delta}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
