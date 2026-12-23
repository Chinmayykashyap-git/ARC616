import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Plus, Search, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EquipmentType, Exercise, MuscleGroup } from '../types';
import { ALL_MUSCLES, MUSCLE_LABELS } from '../services/calculations';
import { generateUUID } from '../db/database';

const EQUIPMENTS: EquipmentType[] = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'EZ Bar', 'Kettlebell'];

export const ArmouryPage: React.FC = () => {
  const { exercises, upsertExercise } = useApp();
  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'all'>('all');
  const [elbowOnly, setElbowOnly] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEquipment, setNewEquipment] = useState<EquipmentType>('Cable');
  const [newPrimary, setNewPrimary] = useState<MuscleGroup>('biceps');
  const [newCue, setNewCue] = useState('');

  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((e) => {
      if (elbowOnly && !e.elbowFriendly) return false;
      if (muscleFilter !== 'all' && !e.primaryMuscles.includes(muscleFilter) && !e.secondaryMuscles.includes(muscleFilter)) {
        return false;
      }
      if (q && !e.name.toLowerCase().includes(q) && !e.equipment.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [elbowOnly, exercises, muscleFilter, query]);

  const createCustomExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const item: Exercise = {
      id: generateUUID(),
      version: 0,
      updatedAt: new Date().toISOString(),
      name: newName.trim(),
      primaryMuscles: [newPrimary],
      secondaryMuscles: [],
      equipment: newEquipment,
      cues: newCue.trim() ? [newCue.trim()] : ['Controlled eccentric and full range of motion.'],
      substitutions: [],
      isCustom: true,
      isCompound: false,
      elbowFriendly: true,
    };
    await upsertExercise(item);
    setNewName('');
    setNewCue('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-3.5">
      {/* Search + Add Custom Bar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-titanium absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 48+ exercises or gear…"
            className="w-full min-h-[48px] pl-9 pr-3 rounded-2xl bg-obsidian-light border border-armour-green text-sm text-white placeholder:text-titanium/60 focus:outline-none focus:border-arc-cyan"
          />
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="min-w-[48px] min-h-[48px] px-3 rounded-2xl bg-arc-cyan text-obsidian font-display font-bold text-sm flex items-center gap-1 shrink-0"
        >
          <Plus className="w-4 h-4" /> New
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          onClick={() => setElbowOnly((v) => !v)}
          className={`min-h-[38px] px-3 rounded-full text-xs font-mono whitespace-nowrap border flex items-center gap-1 ${
            elbowOnly
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
              : 'bg-obsidian border-armour-green/60 text-titanium'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" /> Elbow-Safe
        </button>
        <button
          onClick={() => setMuscleFilter('all')}
          className={`min-h-[38px] px-3 rounded-full text-xs font-mono whitespace-nowrap border ${
            muscleFilter === 'all' ? 'bg-arc-cyan text-obsidian border-arc-cyan font-bold' : 'bg-obsidian border-armour-green/60 text-titanium'
          }`}
        >
          All ({exercises.length})
        </button>
        {ALL_MUSCLES.map((m) => (
          <button
            key={m}
            onClick={() => setMuscleFilter(m)}
            className={`min-h-[38px] px-3 rounded-full text-xs font-mono whitespace-nowrap border ${
              muscleFilter === m
                ? 'bg-doom-emerald border-arc-cyan text-arc-cyan font-bold'
                : 'bg-obsidian border-armour-green/60 text-titanium'
            }`}
          >
            {MUSCLE_LABELS[m]}
          </button>
        ))}
      </div>

      {/* Exercise Cards */}
      <div className="space-y-2">
        {filtered.map((ex) => {
          const isOpen = expandedId === ex.id;
          return (
            <div key={ex.id} className="arc-panel rounded-2xl p-3 space-y-2">
              <button
                onClick={() => setExpandedId(isOpen ? null : ex.id)}
                className="w-full text-left flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-white leading-tight">{ex.name}</div>
                  <div className="flex flex-wrap gap-1.5 mt-1 text-[10px] font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-obsidian border border-armour-green/60 text-arc-cyan">
                      {ex.equipment}
                    </span>
                    {ex.primaryMuscles.map((m) => (
                      <span
                        key={m}
                        className="px-1.5 py-0.5 rounded bg-doom-emerald/50 border border-armour-green text-asgard-gold"
                      >
                        {MUSCLE_LABELS[m]}
                      </span>
                    ))}
                    {ex.elbowFriendly && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">Elbow-Safe</span>
                    )}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-titanium shrink-0">{isOpen ? 'HIDE' : 'CUES'}</span>
              </button>

              {isOpen && (
                <div className="pt-2 border-t border-armour-green/40 space-y-2.5 text-xs">
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono uppercase text-arc-cyan">Execution Cues</div>
                    {ex.cues.map((c) => (
                      <div key={c} className="text-titanium-bright flex gap-1.5">
                        <span className="text-asgard-gold">•</span>
                        <span>{c}</span>
                      </div>
                    ))}
                  </div>

                  {ex.substitutions.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-mono uppercase text-asgard-gold flex items-center gap-1">
                        <ArrowLeftRight className="w-3 h-3" /> Smart Substitutions
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ex.substitutions.map((sid) => {
                          const sub = exMap.get(sid);
                          if (!sub) return null;
                          return (
                            <span
                              key={sid}
                              className="px-2 py-1 rounded-lg bg-obsidian border border-asgard-gold/40 text-[11px] text-white"
                            >
                              {sub.name}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Custom Exercise Sheet */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center">
          <form
            onSubmit={createCustomExercise}
            className="w-full max-w-2xl rounded-t-3xl bg-obsidian-light border-t border-armour-green p-4 pb-safe space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-xl text-white">ADD CUSTOM EXERCISE</h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="touch-target rounded-xl bg-obsidian border border-armour-green/60 flex items-center justify-center text-titanium"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Exercise Name (e.g., Cable Rope Hammer Curl)"
              className="w-full min-h-[48px] px-3 rounded-xl bg-obsidian border border-armour-green text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newPrimary}
                onChange={(e) => setNewPrimary(e.target.value as MuscleGroup)}
                className="min-h-[48px] px-3 rounded-xl bg-obsidian border border-armour-green text-xs text-white"
              >
                {ALL_MUSCLES.map((m) => (
                  <option key={m} value={m}>
                    {MUSCLE_LABELS[m]}
                  </option>
                ))}
              </select>
              <select
                value={newEquipment}
                onChange={(e) => setNewEquipment(e.target.value as EquipmentType)}
                className="min-h-[48px] px-3 rounded-xl bg-obsidian border border-armour-green text-xs text-white"
              >
                {EQUIPMENTS.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={newCue}
              onChange={(e) => setNewCue(e.target.value)}
              placeholder="Key technical form cue"
              className="w-full min-h-[48px] px-3 rounded-xl bg-obsidian border border-armour-green text-sm text-white"
            />
            <button
              type="submit"
              className="w-full min-h-[52px] rounded-2xl bg-arc-cyan text-obsidian font-display font-bold text-lg"
            >
              SAVE TO ARMOURY
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
