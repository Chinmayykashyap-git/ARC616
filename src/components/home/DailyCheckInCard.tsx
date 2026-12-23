import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, ChevronLeft, ChevronRight, Flame, Footprints, Scale } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  computeDailyWeightStats,
  fromDisplayWeight,
  getActiveStepTarget,
  getAutoAdjustedCalorieTarget,
  toDisplayWeight,
} from '../../services/calculations';

interface Props {
  focusField?: 'weight' | 'steps' | 'calories' | null;
}

function shiftDate(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const DailyCheckInCard: React.FC<Props> = ({ focusField }) => {
  const { profile, bodyMetrics, latestWeightKg, upsertDailyCheckIn } = useApp();
  const todayIso = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const unit = profile.defaultUnit || 'kg';
  const existingEntry = useMemo(
    () => bodyMetrics.find((m) => m.date === selectedDate),
    [bodyMetrics, selectedDate]
  );

  const [weightInput, setWeightInput] = useState('');
  const [stepsInput, setStepsInput] = useState('');
  const [caloriesInput, setCaloriesInput] = useState('');
  const [proteinInput, setProteinInput] = useState('');
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    setWeightInput(
      existingEntry && existingEntry.weightKg > 0
        ? String(toDisplayWeight(existingEntry.weightKg, unit))
        : ''
    );
    setStepsInput(existingEntry?.steps !== undefined ? String(existingEntry.steps) : '');
    setCaloriesInput(
      existingEntry?.caloriesConsumed !== undefined ? String(existingEntry.caloriesConsumed) : ''
    );
    setProteinInput(
      existingEntry?.proteinGrams !== undefined ? String(existingEntry.proteinGrams) : ''
    );
  }, [existingEntry, selectedDate, unit]);

  const stepTargetInfo = getActiveStepTarget(profile, new Date(`${selectedDate}T12:00:00`));
  const calorieCeiling = getAutoAdjustedCalorieTarget(profile, latestWeightKg || profile.startingWeightKg);
  const weightStats = useMemo(
    () => computeDailyWeightStats(bodyMetrics, selectedDate),
    [bodyMetrics, selectedDate]
  );

  const liveSteps = parseInt(stepsInput, 10) || 0;
  const stepPct = Math.min(100, Math.round((liveSteps / Math.max(1, stepTargetInfo.target)) * 100));
  const ringR = 20;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - stepPct / 100);

  const liveCalories = parseInt(caloriesInput, 10) || 0;
  const liveProtein = parseInt(proteinInput, 10) || 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedW = parseFloat(weightInput);
    const patch: {
      weightKg?: number;
      steps?: number;
      caloriesConsumed?: number;
      proteinGrams?: number;
    } = {};

    if (!Number.isNaN(parsedW) && parsedW > 0) {
      patch.weightKg = fromDisplayWeight(parsedW, unit);
    }
    if (stepsInput.trim() !== '') {
      patch.steps = Math.max(0, parseInt(stepsInput, 10) || 0);
    }
    if (caloriesInput.trim() !== '') {
      patch.caloriesConsumed = Math.max(0, parseInt(caloriesInput, 10) || 0);
    }
    if (proteinInput.trim() !== '') {
      patch.proteinGrams = Math.max(0, parseInt(proteinInput, 10) || 0);
    }

    await upsertDailyCheckIn(selectedDate, patch);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  return (
    <form
      id="daily-checkin-card"
      onSubmit={handleSave}
      className="arc-panel rounded-[26px] p-4 space-y-3.5"
    >
      {/* Header + Date Switcher */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold">
            DAILY CHECK-IN
          </div>
          <h3 className="font-display font-semibold text-xl text-white">Weight, Steps & Fuel</h3>
        </div>

        <div className="flex items-center gap-1 rounded-full bg-obsidian/70 border border-mint-glow/15 px-1.5 py-1">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
            className="w-8 h-8 rounded-full flex items-center justify-center text-titanium hover:text-white active:scale-95"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <label className="relative flex items-center gap-1 px-1 text-[11px] font-mono text-mint-glow cursor-pointer">
            <Calendar className="w-3 h-3" />
            <span>{selectedDate === todayIso ? 'Today' : selectedDate.slice(5)}</span>
            <input
              type="date"
              max={todayIso}
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="absolute inset-0 opacity-0 cursor-pointer"
              aria-label="Select check-in date"
            />
          </label>
          <button
            type="button"
            disabled={selectedDate >= todayIso}
            onClick={() => setSelectedDate((d) => (d < todayIso ? shiftDate(d, 1) : d))}
            className="w-8 h-8 rounded-full flex items-center justify-center text-titanium hover:text-white disabled:opacity-30 active:scale-95"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Morning Weight + Rolling Avg + Delta */}
      <div
        className={`rounded-2xl bg-obsidian/65 border p-3 space-y-2 transition ${
          focusField === 'weight' ? 'border-mint-glow' : 'border-mint-glow/12'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-titanium flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-mint-glow" /> Morning Weight ({unit})
          </span>
          <div className="flex items-center gap-2 font-mono text-[10px]">
            {weightStats.deltaFromPreviousKg !== null && (
              <span
                className={
                  weightStats.deltaFromPreviousKg <= 0 ? 'text-arc-cyan' : 'text-asgard-gold'
                }
              >
                {weightStats.deltaFromPreviousKg > 0 ? '+' : ''}
                {toDisplayWeight(weightStats.deltaFromPreviousKg, unit)} {unit} vs prev
              </span>
            )}
            {weightStats.rollingAvg7dKg !== null && (
              <span className="text-titanium">
                7d: <strong className="text-white">{toDisplayWeight(weightStats.rollingAvg7dKg, unit)}</strong>
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            step="0.1"
            inputMode="decimal"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            placeholder={
              latestWeightKg > 0 ? `${toDisplayWeight(latestWeightKg, unit)}` : `Enter ${unit}`
            }
            className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-obsidian-light/70 border border-armour-green/70 font-mono font-semibold text-base text-white placeholder:text-titanium/45 focus:outline-none focus:border-mint-glow"
          />
          <span className="font-mono text-xs text-titanium px-1">{unit}</span>
        </div>
      </div>

      {/* Steps Input with Live Progress Ring */}
      <div
        className={`rounded-2xl bg-obsidian/65 border p-3 flex items-center gap-3 transition ${
          focusField === 'steps' ? 'border-mint-glow' : 'border-mint-glow/12'
        }`}
      >
        <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 48 48" className="w-12 h-12 -rotate-90">
            <circle cx="24" cy="24" r={ringR} fill="none" stroke="rgba(167,243,208,0.12)" strokeWidth="4" />
            <circle
              cx="24"
              cy="24"
              r={ringR}
              fill="none"
              stroke={stepPct >= 100 ? '#9CC8BA' : '#566A6B'}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringOffset}
              className="transition-all duration-500"
            />
          </svg>
          <span className="absolute font-mono text-[10px] font-bold text-white">{stepPct}%</span>
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-titanium flex items-center gap-1">
              <Footprints className="w-3.5 h-3.5 text-asgard-gold" /> Steps
            </span>
            <span className="font-mono text-[10px] text-titanium">
              Goal {stepTargetInfo.target.toLocaleString()} ({stepTargetInfo.modeLabel})
            </span>
          </div>
          <input
            type="number"
            step="100"
            inputMode="numeric"
            value={stepsInput}
            onChange={(e) => setStepsInput(e.target.value)}
            placeholder={`Target ${stepTargetInfo.target}`}
            className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-light/70 border border-armour-green/70 font-mono font-semibold text-sm text-white placeholder:text-titanium/45 focus:outline-none focus:border-mint-glow"
          />
        </div>
      </div>

      {/* Calories & Protein Manual Inputs */}
      <div
        className={`rounded-2xl bg-obsidian/65 border p-3 space-y-2 transition ${
          focusField === 'calories' ? 'border-mint-glow' : 'border-mint-glow/12'
        }`}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="text-titanium flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-arc-cyan" /> Calories & Protein
          </span>
          <span className="font-mono text-[10px] text-titanium">
            Ceiling {calorieCeiling} kcal • {profile.proteinTargetMin}g P
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">CALORIES</span>
            <input
              type="number"
              inputMode="numeric"
              value={caloriesInput}
              onChange={(e) => setCaloriesInput(e.target.value)}
              placeholder={`${calorieCeiling}`}
              className={`w-full min-h-[44px] px-3 rounded-xl bg-obsidian-light/70 border font-mono font-semibold text-sm focus:outline-none focus:border-mint-glow ${
                liveCalories > calorieCeiling && calorieCeiling > 0
                  ? 'border-stark-crimson/70 text-rose-300'
                  : 'border-armour-green/70 text-white'
              }`}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-titanium">PROTEIN (g)</span>
            <input
              type="number"
              inputMode="numeric"
              value={proteinInput}
              onChange={(e) => setProteinInput(e.target.value)}
              placeholder={`${profile.proteinTargetMin}`}
              className={`w-full min-h-[44px] px-3 rounded-xl bg-obsidian-light/70 border font-mono font-semibold text-sm focus:outline-none focus:border-mint-glow ${
                liveProtein >= profile.proteinTargetMin && profile.proteinTargetMin > 0
                  ? 'border-arc-cyan/70 text-mint-glow'
                  : 'border-armour-green/70 text-asgard-gold'
              }`}
            />
          </label>
        </div>
      </div>

      <button
        type="submit"
        data-testid="save-checkin-btn"
        className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark font-semibold text-sm flex items-center justify-center gap-2 shadow-mint-glow active:scale-[0.98] transition"
      >
        <Check className="w-4 h-4 stroke-[2.6]" />
        {savedFlash ? 'Check-In Saved' : `Save Check-In (${selectedDate === todayIso ? 'Today' : selectedDate})`}
      </button>
    </form>
  );
};
