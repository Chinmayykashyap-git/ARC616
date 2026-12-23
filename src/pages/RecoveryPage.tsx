import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, HeartPulse, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeDietComparison, computeReadinessScore, getActiveStepTarget } from '../services/calculations';
import { RecoveryTrendChart } from '../components/charts/RecoveryTrendChart';

export const RecoveryPage: React.FC = () => {
  const { profile, recoveryLog, logRecovery } = useApp();
  const diet = computeDietComparison(profile);
  const stepInfo = getActiveStepTarget(profile);

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [sleepHours, setSleepHours] = useState(7.5);
  const [soreness, setSoreness] = useState(3);
  const [fatigue, setFatigue] = useState(3);
  const [stress, setStress] = useState(3);
  const [motivation, setMotivation] = useState(8);
  const [elbowJointComfort, setElbowJointComfort] = useState(9);
  const [steps, setSteps] = useState(stepInfo.target || 8000);
  const [proteinGrams, setProteinGrams] = useState(
    diet.optimizedProtein > 0 ? diet.optimizedProtein : profile.proteinTargetMin || 150
  );
  const [caloriesKcal, setCaloriesKcal] = useState(
    diet.optimizedCalories > 0 ? diet.optimizedCalories : profile.dailyCalorieTarget || 2000
  );
  const [painOrSymptoms, setPainOrSymptoms] = useState(false);
  const [symptomNotes, setSymptomNotes] = useState('');

  const preview = computeReadinessScore({
    sleepHours,
    soreness,
    fatigue,
    stress,
    motivation,
    elbowJointComfort,
    painOrSymptoms,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await logRecovery({
      date,
      sleepHours,
      soreness,
      fatigue,
      stress,
      motivation,
      elbowJointComfort,
      readinessScore: preview.score,
      steps,
      proteinGrams,
      caloriesKcal,
      painOrSymptoms,
      symptomNotes: symptomNotes.trim() || undefined,
      deloadRecommended: preview.deloadRecommended,
    });
  };

  return (
    <div className="space-y-4">
      {/* Live Readiness Preview Gauge */}
      <div className={`rounded-3xl p-4 flex items-center justify-between gap-3 ${preview.deloadRecommended ? 'arc-panel-crimson' : 'arc-panel'}`}>
        <div>
          <div className="text-[10px] font-mono uppercase text-arc-cyan tracking-widest flex items-center gap-1">
            <HeartPulse className="w-3.5 h-3.5" /> READINESS TELEMETRY
          </div>
          <div className="font-display font-bold text-3xl text-white mt-0.5">{preview.score}%</div>
          <div className="text-xs text-titanium">
            {preview.deloadRecommended
              ? 'Volume escalation locked — prioritize recovery or deload.'
              : 'Cleared for progressive overload on ARC 616.'}
          </div>
        </div>
        <div
          className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold border shrink-0 ${
            preview.deloadRecommended
              ? 'bg-stark-crimson/25 border-stark-crimson text-rose-300'
              : 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
          }`}
        >
          {preview.deloadRecommended ? 'HOLD VOLUME' : 'GREEN LIGHT'}
        </div>
      </div>

      {/* Safety Alert when Pain/Dizziness/Symptoms Checked */}
      {painOrSymptoms && (
        <div className="arc-panel-crimson rounded-2xl p-3.5 flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div className="font-bold text-rose-300">MEDICAL SAFETY RECOMMENDATION</div>
            <p className="text-titanium-bright leading-relaxed">
              Because you reported pain, dizziness, or unusual symptoms, stop the aggravating activity immediately. ARC 616 will NOT increase sets or load — please consult a qualified medical professional before resuming strenuous training.
            </p>
          </div>
        </div>
      )}

      {/* Daily Check-In Form */}
      <form onSubmit={handleSave} className="arc-panel rounded-3xl p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-lg text-white">Daily Readiness Check-In</h3>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-[38px] px-2.5 rounded-xl bg-obsidian border border-armour-green text-xs font-mono text-white"
          />
        </div>

        {/* Sliders */}
        {[
          { label: 'Sleep Duration', value: sleepHours, min: 3, max: 11, step: 0.5, unit: 'h', set: setSleepHours },
          { label: 'Muscle Soreness (1 fresh → 10 severe)', value: soreness, min: 1, max: 10, step: 1, unit: '/10', set: setSoreness },
          { label: 'Systemic Fatigue (1 low → 10 high)', value: fatigue, min: 1, max: 10, step: 1, unit: '/10', set: setFatigue },
          { label: 'Elbow / Joint Comfort (1 painful → 10 solid)', value: elbowJointComfort, min: 1, max: 10, step: 1, unit: '/10', set: setElbowJointComfort },
          { label: 'Stress Level', value: stress, min: 1, max: 10, step: 1, unit: '/10', set: setStress },
          { label: 'Training Drive', value: motivation, min: 1, max: 10, step: 1, unit: '/10', set: setMotivation },
        ].map((item) => (
          <div key={item.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-titanium">{item.label}</span>
              <span className="font-mono font-bold text-arc-cyan">
                {item.value}
                {item.unit}
              </span>
            </div>
            <input
              type="range"
              min={item.min}
              max={item.max}
              step={item.step}
              value={item.value}
              onChange={(e) => item.set(parseFloat(e.target.value))}
              className="w-full h-2"
            />
          </div>
        ))}

        {/* Steps, Protein, Calories */}
        <div className="grid grid-cols-3 gap-2 pt-1 font-mono">
          <label className="block space-y-1">
            <span className="text-[10px] text-titanium">STEPS ({stepInfo.target / 1000}k)</span>
            <input
              type="number"
              value={steps}
              onChange={(e) => setSteps(parseInt(e.target.value, 10) || 0)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian border border-armour-green text-sm text-white text-center"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[10px] text-titanium">PROTEIN (g)</span>
            <input
              type="number"
              value={proteinGrams}
              onChange={(e) => setProteinGrams(parseInt(e.target.value, 10) || 0)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian border border-armour-green text-sm text-asgard-gold text-center"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[10px] text-titanium">KCAL</span>
            <input
              type="number"
              value={caloriesKcal}
              onChange={(e) => setCaloriesKcal(parseInt(e.target.value, 10) || 0)}
              className="w-full min-h-[44px] px-2 rounded-xl bg-obsidian border border-armour-green text-sm text-arc-cyan text-center"
            />
          </label>
        </div>

        {/* Pain / Dizziness / Unusual Symptoms Toggle */}
        <button
          type="button"
          onClick={() => setPainOrSymptoms((v) => !v)}
          className={`w-full min-h-[50px] px-3 rounded-2xl border flex items-center justify-between text-xs font-medium transition ${
            painOrSymptoms
              ? 'bg-stark-crimson/25 border-stark-crimson text-rose-200'
              : 'bg-obsidian border-armour-green/70 text-titanium'
          }`}
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            Experiencing sharp pain, dizziness, or unusual symptoms?
          </span>
          <span className="font-mono font-bold">{painOrSymptoms ? 'YES' : 'NO'}</span>
        </button>

        {painOrSymptoms && (
          <input
            value={symptomNotes}
            onChange={(e) => setSymptomNotes(e.target.value)}
            placeholder="Describe location/symptom (for your own log & doctor)"
            className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian border border-stark-crimson/60 text-xs text-white"
          />
        )}

        <button
          type="submit"
          className="w-full min-h-[52px] rounded-2xl bg-arc-cyan text-obsidian font-display font-bold text-lg tracking-wider flex items-center justify-center gap-2 shadow-arc-glow"
        >
          <CheckCircle2 className="w-5 h-5" /> SAVE READINESS CHECK-IN
        </button>
      </form>

      <RecoveryTrendChart recoveryLog={recoveryLog} />
    </div>
  );
};
