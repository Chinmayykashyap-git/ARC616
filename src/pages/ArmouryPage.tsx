import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronUp, Plus, Search, ShieldCheck, X } from 'lucide-react';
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
    <div className="space-y-4">
      {/* Clean Dark Pill Search Bar (#1E2C2E, rounded-full) */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-titanium absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercises or equipment"
            className="w-full min-h-[46px] pl-10 pr-4 rounded-full bg-[#1E2C2E] text-sm text-white placeholder:text-titanium focus:outline-none focus:ring-1 focus:ring-arc-cyan"
          />
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="min-w-[46px] min-h-[46px] px-4 rounded-full bg-arc-cyan text-ink-dark font-semibold text-sm flex items-center gap-1 shrink-0 active:scale-95 transition"
        >
          <Plus className="w-4 h-4" /> New
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          onClick={() => setElbowOnly((v) => !v)}
          className={`min-h-[36px] px-3 rounded-full text-xs font-medium whitespace-nowrap flex items-center gap-1 transition ${
            elbowOnly
              ? 'bg-arc-cyan text-ink-dark font-semibold'
              : 'bg-obsidian-elevated text-titanium'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" /> Elbow-Safe
        </button>
        <button
          onClick={() => setMuscleFilter('all')}
          className={`min-h-[36px] px-3 rounded-full text-xs font-medium whitespace-nowrap transition ${
            muscleFilter === 'all' ? 'bg-arc-cyan text-ink-dark font-semibold' : 'bg-obsidian-elevated text-titanium'
          }`}
        >
          All ({exercises.length})
        </button>
        {ALL_MUSCLES.map((m) => (
          <button
            key={m}
            onClick={() => setMuscleFilter(m)}
            className={`min-h-[36px] px-3 rounded-full text-xs font-medium whitespace-nowrap transition ${
              muscleFilter === m
                ? 'bg-arc-cyan text-ink-dark font-semibold'
                : 'bg-obsidian-elevated text-titanium'
            }`}
          >
            {MUSCLE_LABELS[m]}
          </button>
        ))}
      </div>

      {/* Clean Rows Separated by Whitespace (No Nested Boxed Cards) */}
      <div className="divide-y divide-white/[0.06]">
        {filtered.map((ex) => {
          const isOpen = expandedId === ex.id;
          return (
            <div key={ex.id} className="py-3.5 space-y-2.5">
              <button
                onClick={() => setExpandedId(isOpen ? null : ex.id)}
                className="w-full text-left flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-medium text-sm text-titanium-bright">{ex.name}</div>
                  <div className="text-xs text-titanium mt-0.5 truncate">
                    {ex.equipment} · {ex.primaryMuscles.map((m) => MUSCLE_LABELS[m]).join(', ')}
                    {ex.elbowFriendly ? ' · Elbow-safe' : ''}
                  </div>
                </div>
                <span className="text-titanium shrink-0">
                  {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </button>

              {isOpen && (
                <div className="pl-1 space-y-3 text-xs">
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-arc-cyan">Form Cues</div>
                    {ex.cues.map((c) => (
                      <div key={c} className="text-titanium flex gap-2 leading-relaxed">
                        <span>·</span>
                        <span>{c}</span>
                      </div>
                    ))}
                  </div>

                  {ex.substitutions.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-titanium flex items-center gap-1">
                        <ArrowLeftRight className="w-3 h-3" /> Substitutions
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ex.substitutions.map((sid) => {
                          const sub = exMap.get(sid);
                          if (!sub) return null;
                          return (
                            <span
                              key={sid}
                              className="px-2.5 py-1 rounded-full bg-obsidian-elevated text-xs text-titanium-bright"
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
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center">
          <form
            onSubmit={createCustomExercise}
            className="w-full max-w-2xl rounded-t-3xl bg-obsidian-light border-t border-white/[0.08] p-5 pb-safe space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Add Custom Exercise</h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="w-9 h-9 rounded-full bg-obsidian-elevated flex items-center justify-center text-titanium"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Exercise name"
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newPrimary}
                onChange={(e) => setNewPrimary(e.target.value as MuscleGroup)}
                className="min-h-[46px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-xs text-white"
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
                className="min-h-[46px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-xs text-white"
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
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-sm text-white"
            />
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-arc-cyan text-ink-dark font-semibold text-sm"
            >
              Save Exercise
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
