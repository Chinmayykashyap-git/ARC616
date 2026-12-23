import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { MuscleGroup } from '../types';
import { ALL_MUSCLES, computeMuscleHeatmap, HeatmapMode, MUSCLE_LABELS } from '../services/calculations';
import { MuscleMapSVG } from '../components/diagrams/MuscleMapSVG';

const MODES: { id: HeatmapMode; label: string; desc: string }[] = [
  { id: 'volume', label: 'Volume', desc: 'Hard sets accumulated over the last 8-day microcycle.' },
  { id: 'frequency', label: 'Frequency', desc: 'Number of distinct sessions stimulating each muscle (8d).' },
  { id: 'recovery', label: 'Recovery', desc: 'Estimated tissue readiness based on hours since last trained & soreness.' },
  { id: 'historical', label: 'Historical', desc: 'All-time cumulative hard set development across all cycles.' },
];

export const AnatomyPage: React.FC = () => {
  const { workouts, sets, exercises, latestRecovery } = useApp();
  const [mode, setMode] = useState<HeatmapMode>('volume');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup>('triceps');

  const heatmap = useMemo(
    () => computeMuscleHeatmap(mode, workouts, sets, exercises, latestRecovery),
    [exercises, latestRecovery, mode, sets, workouts]
  );

  const activeData = heatmap[selectedMuscle];
  const matchingExercises = useMemo(
    () =>
      exercises.filter(
        (e) => e.primaryMuscles.includes(selectedMuscle) || e.secondaryMuscles.includes(selectedMuscle)
      ),
    [exercises, selectedMuscle]
  );

  return (
    <div className="space-y-4">
      {/* Mode Selector Chips */}
      <div className="grid grid-cols-4 gap-1.5">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`min-h-[44px] rounded-xl text-xs font-mono font-bold border transition ${
              mode === m.id
                ? 'bg-arc-cyan text-obsidian border-arc-cyan'
                : 'bg-obsidian border-armour-green/70 text-titanium'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <p className="text-[11px] font-mono text-titanium px-1">
        {MODES.find((m) => m.id === mode)?.desc} Tap any muscle region to inspect telemetry.
      </p>

      {/* Interactive Front & Rear SVG Map */}
      <div className="arc-panel rounded-3xl p-3.5">
        <MuscleMapSVG
          heatmap={heatmap}
          mode={mode}
          selectedMuscle={selectedMuscle}
          onSelectMuscle={setSelectedMuscle}
        />
      </div>

      {/* Horizontal Muscle Quick Selector for One-Handed Phone Ergonomics */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {ALL_MUSCLES.map((m) => (
          <button
            key={m}
            onClick={() => setSelectedMuscle(m)}
            className={`min-h-[38px] px-3 rounded-full text-xs font-mono whitespace-nowrap border ${
              selectedMuscle === m
                ? 'bg-doom-emerald border-asgard-gold text-asgard-gold font-bold'
                : 'bg-obsidian border-armour-green/60 text-titanium'
            }`}
          >
            {MUSCLE_LABELS[m]}
          </button>
        ))}
      </div>

      {/* Selected Muscle Telemetry Card */}
      {activeData && (
        <div className="arc-panel-gold rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase text-asgard-gold">SELECTED TARGET REGION</div>
              <h3 className="font-display font-bold text-2xl text-white">{activeData.label}</h3>
            </div>
            <div className="text-right font-mono">
              <div className="text-[10px] text-titanium">RECOVERY</div>
              <div
                className={`text-lg font-bold ${
                  activeData.recoveryPct >= 80
                    ? 'text-emerald-400'
                    : activeData.recoveryPct >= 50
                    ? 'text-asgard-gold'
                    : 'text-rose-400'
                }`}
              >
                {activeData.recoveryPct}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono text-center">
            <div className="rounded-xl bg-obsidian/80 border border-armour-green/50 p-2">
              <div className="text-[9px] text-titanium">8D SETS</div>
              <div className="text-sm font-bold text-arc-cyan">{activeData.setsRecent}</div>
            </div>
            <div className="rounded-xl bg-obsidian/80 border border-armour-green/50 p-2">
              <div className="text-[9px] text-titanium">8D SESSIONS</div>
              <div className="text-sm font-bold text-white">{activeData.sessionsRecent}</div>
            </div>
            <div className="rounded-xl bg-obsidian/80 border border-armour-green/50 p-2">
              <div className="text-[9px] text-titanium">ALL-TIME SETS</div>
              <div className="text-sm font-bold text-asgard-gold">{activeData.setsAllTime}</div>
            </div>
          </div>

          <div className="text-xs font-mono text-titanium">
            Last stimulated:{' '}
            <span className="text-white">
              {activeData.hoursSinceLastTrained !== null ? `${activeData.hoursSinceLastTrained}h ago` : 'Not logged yet'}
            </span>{' '}
            • Recent Tonnage:{' '}
            <span className="text-arc-cyan">{activeData.volumeRecentKg.toLocaleString()} kg</span>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase text-titanium">
              Targeted Exercises in Armoury ({matchingExercises.length})
            </div>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {matchingExercises.map((e) => (
                <div
                  key={e.id}
                  className="rounded-xl bg-obsidian/80 border border-armour-green/50 px-3 py-2 flex items-center justify-between text-xs"
                >
                  <span className="text-white font-medium">{e.name}</span>
                  <span className="text-[10px] font-mono text-asgard-gold">
                    {e.primaryMuscles.includes(selectedMuscle) ? 'PRIMARY' : 'SECONDARY'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
