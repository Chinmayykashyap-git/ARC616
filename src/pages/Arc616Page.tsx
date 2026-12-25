import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Play,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MicrocycleRing } from '../components/diagrams/MicrocycleRing';
import { ArmBalanceComparison } from '../components/comparisons/ArmBalanceComparison';
import { ARC616_DELOAD_RULES } from '../data/arc616Program';
import {
  PERSONAL_PPL_DAILY_BASELINE,
  PERSONAL_PPL_PROGRAM_NAME,
} from '../data/personalPplProgram';
import { RoutineExerciseConfig } from '../types';
import { generateUUID } from '../db/database';

export const Arc616Page: React.FC = () => {
  const {
    profile,
    routines,
    exercises,
    workouts,
    sets,
    isPersonalPplActive,
    startWorkoutForDay,
    updateRoutineDay,
    updateProfile,
  } = useApp();

  const [selectedDay, setSelectedDay] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8>(
    (profile.currentCycleDay as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8) || 1
  );
  const [editing, setEditing] = useState(false);
  const [draftExercises, setDraftExercises] = useState<RoutineExerciseConfig[]>([]);

  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const completedDaysInCycle = useMemo(() => {
    const set = new Set<number>();
    workouts
      .filter((w) => w.cycleNumber === profile.currentCycleNumber)
      .forEach((w) => set.add(w.dayNumber));
    return set;
  }, [profile.currentCycleNumber, workouts]);

  const dayRoutine = routines.find((r) => r.dayNumber === selectedDay) || routines[0];

  const beginEdit = () => {
    if (!dayRoutine) return;
    setDraftExercises(dayRoutine.exercises.map((x) => ({ ...x })));
    setEditing(true);
  };

  const saveEdit = async () => {
    if (!dayRoutine) return;
    await updateRoutineDay({
      ...dayRoutine,
      exercises: draftExercises,
    });
    setEditing(false);
  };

  const addExerciseToDraft = () => {
    const first = exercises[0];
    if (!first) return;
    setDraftExercises((prev) => [
      ...prev,
      {
        id: generateUUID(),
        exerciseId: first.id,
        targetSets: 3,
        repRangeMin: 8,
        repRangeMax: 12,
        restSeconds: 90,
        rpeTarget: 8.5,
        rirTarget: 1.5,
        progressionRule: 'Double progression: add +2.5 kg once top reps are hit cleanly.',
      },
    ]);
  };

  return (
    <div className="space-y-4">
      {/* Interactive 8-Day Radial Microcycle Ring */}
      <div className="arc-panel rounded-3xl p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono uppercase text-asgard-gold tracking-widest">
              {isPersonalPplActive ? '3 ON / 1 OFF / 3 ON / 1 OFF' : 'INDEPENDENT OF CALENDAR WEEKS'}
            </div>
            <h2 className="font-display font-bold text-xl text-white">
              {isPersonalPplActive ? PERSONAL_PPL_PROGRAM_NAME : 'ARC 616 — 8-Day Microcycle'}
            </h2>
            {isPersonalPplActive && (
              <p className="text-[11px] text-[#9CC8BA] mt-0.5">
                Daily Baseline: {PERSONAL_PPL_DAILY_BASELINE}
              </p>
            )}
          </div>
          <button
            onClick={() =>
              updateProfile({
                currentCycleDay: selectedDay,
              })
            }
            className="min-h-[38px] px-2.5 rounded-xl bg-obsidian border border-arc-cyan/50 text-[11px] font-mono text-arc-cyan active:scale-95"
          >
            Set Active D{selectedDay}
          </button>
        </div>

        <MicrocycleRing
          routines={routines}
          currentCycleNumber={profile.currentCycleNumber}
          activeDayNumber={profile.currentCycleDay}
          selectedDayNumber={selectedDay}
          completedDaysInCycle={completedDaysInCycle}
          onSelectDay={(d) => {
            setSelectedDay(d);
            setEditing(false);
          }}
        />

        {/* Quick Horizontal Day Chips */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {routines.map((r) => (
            <button
              key={r.id}
              onClick={() => {
                setSelectedDay(r.dayNumber);
                setEditing(false);
              }}
              className={`min-h-[38px] px-3 rounded-xl font-mono text-xs font-bold whitespace-nowrap border transition ${
                selectedDay === r.dayNumber
                  ? 'bg-arc-cyan text-obsidian border-arc-cyan'
                  : 'bg-obsidian border-armour-green/60 text-titanium'
              }`}
            >
              {r.code}: {r.shortTitle}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Day Inspection & Editable Prescription */}
      {dayRoutine && (
        <div
          className={`rounded-3xl p-4 space-y-3 ${
            dayRoutine.category === 'arm_priority' ? 'arc-panel-gold' : 'arc-panel'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase text-arc-cyan">
                DAY {dayRoutine.dayNumber} PRESCRIPTION • ~{dayRoutine.estimatedMinutes} MIN
              </div>
              <h3 className="font-display font-bold text-2xl text-white">{dayRoutine.title}</h3>
              <p className="text-xs text-titanium mt-0.5 leading-relaxed">{dayRoutine.focusSummary}</p>
            </div>
            {dayRoutine.exercises.length > 0 && (
              <button
                onClick={editing ? saveEdit : beginEdit}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-mono font-bold flex items-center gap-1.5 shrink-0 ${
                  editing
                    ? 'bg-arc-cyan text-obsidian border-arc-cyan'
                    : 'bg-obsidian border-armour-green text-asgard-gold'
                }`}
              >
                {editing ? <Save className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                {editing ? 'Save' : 'Edit'}
              </button>
            )}
          </div>

          {dayRoutine.exercises.length === 0 && dayRoutine.recoveryChecklist ? (
            <div className="space-y-1.5">
              {dayRoutine.recoveryChecklist.map((item) => (
                <div
                  key={item}
                  className="rounded-xl bg-obsidian/75 border border-armour-green/50 px-3 py-2.5 text-xs text-titanium-bright flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-arc-cyan shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          ) : editing ? (
            <div className="space-y-2.5">
              {draftExercises.map((cfg, idx) => (
                <div
                  key={cfg.id}
                  className="rounded-2xl bg-obsidian/90 border border-armour-green/70 p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <select
                      value={cfg.exerciseId}
                      onChange={(e) =>
                        setDraftExercises((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, exerciseId: e.target.value } : x))
                        )
                      }
                      className="flex-1 min-h-[44px] px-2.5 rounded-xl bg-obsidian-light border border-armour-green text-xs text-white"
                    >
                      {exercises.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name} ({e.equipment})
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => setDraftExercises((prev) => prev.filter((_, i) => i !== idx))}
                      className="w-11 h-11 rounded-xl bg-stark-crimson/20 border border-stark-crimson/60 flex items-center justify-center text-rose-300"
                      aria-label="Remove exercise"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-xs font-mono">
                    <label className="block">
                      <span className="text-[9px] text-titanium">SETS</span>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={cfg.targetSets}
                        onChange={(e) =>
                          setDraftExercises((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, targetSets: Number(e.target.value) || 1 } : x))
                          )
                        }
                        className="w-full min-h-[40px] px-2 rounded-lg bg-obsidian-light border border-armour-green text-white text-center"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[9px] text-titanium">MIN REP</span>
                      <input
                        type="number"
                        min={1}
                        value={cfg.repRangeMin}
                        onChange={(e) =>
                          setDraftExercises((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, repRangeMin: Number(e.target.value) || 6 } : x))
                          )
                        }
                        className="w-full min-h-[40px] px-2 rounded-lg bg-obsidian-light border border-armour-green text-white text-center"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[9px] text-titanium">MAX REP</span>
                      <input
                        type="number"
                        min={1}
                        value={cfg.repRangeMax}
                        onChange={(e) =>
                          setDraftExercises((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, repRangeMax: Number(e.target.value) || 12 } : x))
                          )
                        }
                        className="w-full min-h-[40px] px-2 rounded-lg bg-obsidian-light border border-armour-green text-white text-center"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[9px] text-titanium">REST (s)</span>
                      <input
                        type="number"
                        step={15}
                        value={cfg.restSeconds}
                        onChange={(e) =>
                          setDraftExercises((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, restSeconds: Number(e.target.value) || 60 } : x))
                          )
                        }
                        className="w-full min-h-[40px] px-2 rounded-lg bg-obsidian-light border border-armour-green text-white text-center"
                      />
                    </label>
                  </div>
                </div>
              ))}

              <button
                onClick={addExerciseToDraft}
                className="w-full min-h-[48px] rounded-2xl border border-dashed border-arc-cyan/60 text-arc-cyan font-mono text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> ADD EXERCISE TO DAY {dayRoutine.dayNumber}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {dayRoutine.exercises.map((cfg, i) => {
                const ex = exMap.get(cfg.exerciseId);
                return (
                  <div
                    key={cfg.id}
                    className="rounded-2xl bg-obsidian/80 border border-armour-green/55 p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono text-arc-cyan mr-1.5">0{i + 1}</span>
                        <span className="font-semibold text-sm text-white">{ex?.name || cfg.exerciseId}</span>
                      </div>
                      <span className="font-mono text-xs font-bold text-asgard-gold shrink-0">
                        {cfg.targetSets}×{cfg.repRangeMin}–{cfg.repRangeMax}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[10px] font-mono text-titanium">
                      <span>REST {cfg.restSeconds}s</span>
                      <span>• RPE {cfg.rpeTarget} (RIR {cfg.rirTarget})</span>
                      {ex?.elbowFriendly && <span className="text-emerald-400">• Elbow-Safe</span>}
                    </div>
                    <div className="text-[11px] text-titanium/90">{cfg.progressionRule}</div>
                  </div>
                );
              })}
            </div>
          )}

          <button
            onClick={() => startWorkoutForDay(dayRoutine.dayNumber)}
            className="w-full min-h-[52px] rounded-2xl bg-arc-cyan text-obsidian font-display font-bold text-lg tracking-wider flex items-center justify-center gap-2 shadow-arc-glow active:scale-[0.98]"
          >
            <Play className="w-5 h-5 fill-obsidian" />
            START DAY {dayRoutine.dayNumber} NOW
          </button>
        </div>
      )}

      {/* Arm Specialization Balance Comparison */}
      <ArmBalanceComparison routines={routines} sets={sets} exercises={exercises} workouts={workouts} />

      {/* Safety, Fatigue & Deload Governance */}
      <div className="arc-panel rounded-2xl p-3.5 space-y-2">
        <div className="font-display font-bold text-base text-asgard-gold flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4" /> PROGRESSION & DELOAD SAFETY RULES
        </div>
        <ul className="space-y-1.5 text-xs text-titanium-bright">
          {ARC616_DELOAD_RULES.map((rule) => (
            <li key={rule} className="flex items-start gap-2">
              <span className="text-arc-cyan font-mono">▸</span>
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
