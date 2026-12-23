import React from 'react';
import { UserProfile } from '../../types';
import { computeDietComparison, getAutoAdjustedCalorieTarget } from '../../services/calculations';
import { Check, Sparkles } from 'lucide-react';

interface Props {
  profile: UserProfile;
  latestWeightKg: number;
  onToggleSwap: (swapId: string) => void;
  compact?: boolean;
}

export const DietComparisonView: React.FC<Props> = ({
  profile,
  latestWeightKg,
  onToggleSwap,
  compact = false,
}) => {
  const diet = computeDietComparison(profile);
  const calorieCeiling = getAutoAdjustedCalorieTarget(profile, latestWeightKg || profile.startingWeightKg);
  const targetProtein = profile.proteinTargetMin || 150;

  if (profile.dietTemplate.length === 0) {
    return (
      <div className="arc-panel rounded-[26px] p-4 space-y-2">
        <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold flex items-center gap-1">
          <Sparkles className="w-3 h-3" /> NUTRITION TEMPLATE
        </div>
        <h3 className="font-display font-semibold text-xl text-white">Custom Meal Plan Comparison</h3>
        <p className="text-xs text-titanium leading-relaxed">
          No meals saved yet. Add your personal daily meals in <strong>Profile</strong> to compare baseline nutrition against your {calorieCeiling} kcal / {targetProtein}g protein targets.
        </p>
      </div>
    );
  }

  const maxProt = Math.max(targetProtein, profile.proteinTargetMax || targetProtein, diet.optimizedProtein, 1);
  const baseProtPct = Math.min(100, Math.round((diet.baselineProtein / maxProt) * 100));
  const optProtPct = Math.min(100, Math.round((diet.optimizedProtein / maxProt) * 100));

  const maxCal = Math.max(calorieCeiling + 200, diet.optimizedCalories, 1);
  const baseCalPct = Math.min(100, Math.round((diet.baselineCalories / maxCal) * 100));
  const optCalPct = Math.min(100, Math.round((diet.optimizedCalories / maxCal) * 100));

  const hitsProtein = diet.optimizedProtein >= targetProtein;
  const withinCalories = diet.optimizedCalories <= calorieCeiling;

  return (
    <div className="arc-panel rounded-[26px] p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> DIET COMPARISON
          </div>
          <h3 className="font-display font-semibold text-xl text-white">Baseline vs. Target</h3>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
            hitsProtein && withinCalories
              ? 'bg-arc-cyan/15 border-arc-cyan/50 text-mint-glow'
              : 'bg-asgard-gold/15 border-asgard-gold/50 text-asgard-gold'
          }`}
        >
          {hitsProtein ? 'ON TARGET' : `NEED +${targetProtein - diet.optimizedProtein}g P`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-obsidian/70 border border-mint-glow/12 p-3 space-y-2">
          <div className="text-[10px] font-mono uppercase text-titanium">Base Meals</div>
          <div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-titanium">Protein</span>
              <span className="text-white font-bold">{diet.baselineProtein} g</span>
            </div>
            <div className="h-2 rounded-full bg-doom-emerald/60 mt-1 overflow-hidden">
              <div className="h-full bg-asgard-gold/75 rounded-full" style={{ width: `${baseProtPct}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-titanium">Calories</span>
              <span className="text-titanium-bright font-bold">{diet.baselineCalories}</span>
            </div>
            <div className="h-2 rounded-full bg-doom-emerald/60 mt-1 overflow-hidden">
              <div className="h-full bg-titanium/70 rounded-full" style={{ width: `${baseCalPct}%` }} />
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-doom-emerald/55 border border-mint-glow/25 p-3 space-y-2">
          <div className="text-[10px] font-mono uppercase text-mint-glow">With Swaps</div>
          <div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-titanium">Protein</span>
              <span className="text-asgard-gold font-bold">
                {diet.optimizedProtein}g <span className="text-[10px] text-titanium">/{targetProtein}</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-obsidian mt-1 overflow-hidden">
              <div className="h-full bg-asgard-gold rounded-full transition-all" style={{ width: `${optProtPct}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-titanium">Calories</span>
              <span className={`font-bold ${withinCalories ? 'text-mint-glow' : 'text-rose-300'}`}>
                {diet.optimizedCalories} <span className="text-[10px] text-titanium">/{calorieCeiling}</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-obsidian mt-1 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${withinCalories ? 'bg-arc-cyan' : 'bg-stark-crimson'}`}
                style={{ width: `${optCalPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {profile.dietSwaps.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase text-titanium">Optional Macro Swaps</div>
          {(compact ? profile.dietSwaps.slice(0, 2) : profile.dietSwaps).map((swap) => (
            <button
              key={swap.id}
              onClick={() => onToggleSwap(swap.id)}
              className={`w-full min-h-[48px] px-3 py-2 rounded-2xl border text-left flex items-center justify-between gap-2 transition active:scale-[0.98] ${
                swap.enabled
                  ? 'bg-doom-emerald/65 border-mint-glow/40 text-white'
                  : 'bg-obsidian/60 border-mint-glow/12 text-titanium'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{swap.label}</div>
                {!compact && <div className="text-[10px] text-titanium truncate">{swap.description}</div>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[11px] text-asgard-gold">
                  {swap.proteinDelta >= 0 ? `+${swap.proteinDelta}g` : `${swap.proteinDelta}g`} P
                </span>
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                    swap.enabled ? 'bg-mint-glow border-mint-glow text-ink-dark' : 'border-armour-green text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
