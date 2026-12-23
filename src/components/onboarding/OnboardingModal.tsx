import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Check, Sparkles, Upload } from 'lucide-react';
import { buildProfileFromOnboarding, deriveInitials } from '../../data/seedProfile';
import { UserProfile } from '../../types';

interface Props {
  onComplete: (profile: UserProfile) => Promise<void>;
  onImportBackup: (jsonText: string) => Promise<{ ok: boolean; message: string }>;
}

const LB_PER_KG = 2.20462;

function toKg(val: number, unit: 'kg' | 'lb'): number {
  return unit === 'lb' ? Math.round((val / LB_PER_KG) * 10) / 10 : Math.round(val * 10) / 10;
}

export const OnboardingModal: React.FC<Props> = ({ onComplete, onImportBackup }) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [name, setName] = useState('');
  const [initials, setInitials] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(undefined);
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg');

  const [currentWeightInput, setCurrentWeightInput] = useState('');
  const [targetWeightInput, setTargetWeightInput] = useState('');
  const [heightCmInput, setHeightCmInput] = useState('');
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });

  const [dailyCalories, setDailyCalories] = useState('');
  const [dailyProtein, setDailyProtein] = useState('');
  const [weekdaySteps, setWeekdaySteps] = useState('');
  const [weekendSteps, setWeekendSteps] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 128;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        setAvatarDataUrl(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await onImportBackup(text);
    if (!res.ok) setError(res.message);
    e.target.value = '';
  };

  const nextStep = () => {
    setError(null);
    if (step === 1) {
      if (!name.trim()) {
        setError('Please enter your name to personalize ARC 616.');
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      const cw = parseFloat(currentWeightInput);
      const tw = parseFloat(targetWeightInput);
      const ht = parseFloat(heightCmInput);
      if (!(cw > 20) || !(tw > 20) || !(ht > 90) || !targetDate) {
        setError('Enter valid current weight, target weight, height, and goal date.');
        return;
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      const cal = parseInt(dailyCalories, 10);
      const prot = parseInt(dailyProtein, 10);
      const wkd = parseInt(weekdaySteps, 10);
      const wke = parseInt(weekendSteps, 10);
      if (!(cal >= 800) || !(prot >= 40) || !(wkd >= 1000) || !(wke >= 1000)) {
        setError('Please complete your daily calorie, protein, and step goals.');
        return;
      }
      setStep(4);
    }
  };

  const handleFinish = async () => {
    setSubmitting(true);
    try {
      const profile = buildProfileFromOnboarding({
        athleteName: name.trim(),
        avatarInitials: initials.trim() || deriveInitials(name),
        avatarDataUrl,
        defaultUnit: unit,
        startingWeightKg: toKg(parseFloat(currentWeightInput), unit),
        targetWeightKg: toKg(parseFloat(targetWeightInput), unit),
        heightCm: Math.round(parseFloat(heightCmInput)),
        targetDate,
        dailyCalorieTarget: parseInt(dailyCalories, 10),
        proteinTargetMin: parseInt(dailyProtein, 10),
        weekdayStepTarget: parseInt(weekdaySteps, 10),
        weekendStepTarget: parseInt(weekendSteps, 10),
      });
      await onComplete(profile);
    } finally {
      setSubmitting(false);
    }
  };

  const displayInitials = (initials.trim() || deriveInitials(name)).slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen w-full arc-grid-bg text-titanium-bright flex flex-col justify-between px-4 py-6 pt-safe pb-safe">
      <div className="w-full max-w-md mx-auto space-y-6 my-auto">
        {/* Brand & Progress Header */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-mint-glow to-mint-deep text-ink-dark font-display font-bold text-sm flex items-center justify-center shadow-mint-glow">
                616
              </div>
              <span className="font-mono text-xs tracking-[0.22em] text-asgard-gold uppercase">ARC 616 Setup</span>
            </div>
            <span className="font-mono text-xs text-titanium">Step {step} of 4</span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  n <= step ? 'bg-gradient-to-r from-mint-glow to-arc-cyan' : 'bg-doom-emerald/70'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Main Frosted Glass Step Card */}
        <div className="arc-panel rounded-[28px] p-5 space-y-5 view-transition">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display font-semibold text-3xl text-white leading-tight">
                  Welcome to ARC 616
                </h1>
                <p className="text-sm text-titanium mt-1.5">
                  Personalize your private offline training & physique command centre. Nothing is prefilled.
                </p>
              </div>

              {/* Optional Avatar Photo / Initials */}
              <div className="flex items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="relative w-16 h-16 rounded-full bg-doom-emerald border border-mint-glow/30 flex items-center justify-center overflow-hidden shrink-0 active:scale-95 transition"
                  aria-label="Upload optional profile photo"
                >
                  {avatarDataUrl ? (
                    <img src={avatarDataUrl} alt="Profile avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-display font-semibold text-xl text-mint-glow">{displayInitials}</span>
                  )}
                  <span className="absolute bottom-0 inset-x-0 bg-obsidian/70 py-0.5 flex justify-center">
                    <Camera className="w-3 h-3 text-mint-glow" />
                  </span>
                </button>
                <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                <div className="flex-1 space-y-1">
                  <label className="block text-[11px] font-mono uppercase text-titanium">
                    Avatar Initials (Optional)
                  </label>
                  <input
                    maxLength={2}
                    value={initials}
                    onChange={(e) => setInitials(e.target.value.toUpperCase())}
                    placeholder={deriveInitials(name)}
                    className="w-24 min-h-[42px] px-3 rounded-xl bg-obsidian/80 border border-armour-green/70 font-mono text-sm text-white uppercase focus:outline-none focus:border-mint-glow"
                  />
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-titanium">Your Name</span>
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your first or full name"
                  className="w-full min-h-[50px] px-4 rounded-2xl bg-obsidian/80 border border-armour-green/70 text-base text-white placeholder:text-titanium/50 focus:outline-none focus:border-mint-glow"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-titanium">Preferred Weight Units</span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['kg', 'lb'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`min-h-[48px] rounded-2xl font-mono font-semibold text-sm border transition ${
                        unit === u
                          ? 'bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark border-mint-glow'
                          : 'bg-obsidian/70 border-armour-green/70 text-titanium'
                      }`}
                    >
                      {u === 'kg' ? 'Kilograms (kg)' : 'Pounds (lb)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-mint-glow/10 flex items-center justify-between text-xs text-titanium">
                <span>Returning with a backup?</span>
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-asgard-gold font-medium min-h-[36px] px-2"
                >
                  <Upload className="w-3.5 h-3.5" /> Import JSON
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleRestoreBackup}
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display font-semibold text-2xl text-white">Body & Goal Trajectory</h2>
                <p className="text-xs text-titanium mt-1">
                  Powers your goal progress ring, rolling average curve, and weekly pace target.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="text-xs text-titanium">Current Weight ({unit})</span>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    value={currentWeightInput}
                    onChange={(e) => setCurrentWeightInput(e.target.value)}
                    placeholder={unit === 'kg' ? 'e.g. 82.0' : 'e.g. 180.0'}
                    className="w-full min-h-[50px] px-3.5 rounded-2xl bg-obsidian/80 border border-armour-green/70 font-mono text-base text-white focus:outline-none focus:border-mint-glow"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs text-titanium">Target Weight ({unit})</span>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    value={targetWeightInput}
                    onChange={(e) => setTargetWeightInput(e.target.value)}
                    placeholder={unit === 'kg' ? 'e.g. 74.0' : 'e.g. 165.0'}
                    className="w-full min-h-[50px] px-3.5 rounded-2xl bg-obsidian/80 border border-armour-green/70 font-mono text-base text-mint-glow focus:outline-none focus:border-mint-glow"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="text-xs text-titanium">Height (cm)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={heightCmInput}
                    onChange={(e) => setHeightCmInput(e.target.value)}
                    placeholder="e.g. 178"
                    className="w-full min-h-[50px] px-3.5 rounded-2xl bg-obsidian/80 border border-armour-green/70 font-mono text-base text-white focus:outline-none focus:border-mint-glow"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs text-titanium">Target Deadline</span>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full min-h-[50px] px-3 rounded-2xl bg-obsidian/80 border border-armour-green/70 font-mono text-sm text-white focus:outline-none focus:border-mint-glow"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display font-semibold text-2xl text-white">Daily Fuel & Step Targets</h2>
                <p className="text-xs text-titanium mt-1">
                  Drives your Daily Check-In rings, protein compliance, and weekday/weekend step output.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="text-xs text-titanium">Daily Calories (kcal)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={dailyCalories}
                    onChange={(e) => setDailyCalories(e.target.value)}
                    placeholder="e.g. 2200"
                    className="w-full min-h-[50px] px-3.5 rounded-2xl bg-obsidian/80 border border-armour-green/70 font-mono text-base text-white focus:outline-none focus:border-mint-glow"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs text-titanium">Daily Protein (g)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={dailyProtein}
                    onChange={(e) => setDailyProtein(e.target.value)}
                    placeholder="e.g. 165"
                    className="w-full min-h-[50px] px-3.5 rounded-2xl bg-obsidian/80 border border-armour-green/70 font-mono text-base text-asgard-gold focus:outline-none focus:border-mint-glow"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="text-xs text-titanium">Weekday Step Goal</span>
                  <input
                    type="number"
                    step="500"
                    inputMode="numeric"
                    value={weekdaySteps}
                    onChange={(e) => setWeekdaySteps(e.target.value)}
                    placeholder="e.g. 8000"
                    className="w-full min-h-[50px] px-3.5 rounded-2xl bg-obsidian/80 border border-armour-green/70 font-mono text-base text-white focus:outline-none focus:border-mint-glow"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs text-titanium">Weekend Step Goal</span>
                  <input
                    type="number"
                    step="500"
                    inputMode="numeric"
                    value={weekendSteps}
                    onChange={(e) => setWeekendSteps(e.target.value)}
                    placeholder="e.g. 12000"
                    className="w-full min-h-[50px] px-3.5 rounded-2xl bg-obsidian/80 border border-armour-green/70 font-mono text-base text-mint-glow focus:outline-none focus:border-mint-glow"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-mint-glow to-mint-deep text-ink-dark font-display font-bold text-lg flex items-center justify-center overflow-hidden shrink-0">
                  {avatarDataUrl ? (
                    <img src={avatarDataUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    displayInitials
                  )}
                </div>
                <div>
                  <div className="text-[11px] font-mono uppercase text-asgard-gold flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Ready to Launch
                  </div>
                  <h2 className="font-display font-semibold text-2xl text-white">Hello, {name.trim()}</h2>
                </div>
              </div>

              <div className="arc-hero-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-medium opacity-80">
                  <span>Weight Trajectory</span>
                  <span className="font-mono">Target {targetDate}</span>
                </div>
                <div className="font-mono font-bold text-2xl tracking-tight">
                  {currentWeightInput} → {targetWeightInput} {unit}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-xs font-mono border-t border-ink-dark/15">
                  <div>
                    <div className="text-[10px] opacity-70">CALORIES</div>
                    <div className="font-bold">{dailyCalories}</div>
                  </div>
                  <div>
                    <div className="text-[10px] opacity-70">PROTEIN</div>
                    <div className="font-bold">{dailyProtein}g</div>
                  </div>
                  <div>
                    <div className="text-[10px] opacity-70">STEPS</div>
                    <div className="font-bold">
                      {(parseInt(weekdaySteps, 10) / 1000).toFixed(1)}k/{(parseInt(weekendSteps, 10) / 1000).toFixed(1)}k
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-xs text-titanium leading-relaxed">
                Stored offline-first in IndexedDB and queued for optional Google Sheets cloud sync. Your 8-day ARC 616
                microcycle and 48-exercise armoury are ready and fully editable at any time.
              </p>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-stark-crimson/20 border border-stark-crimson/50 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center gap-2.5 pt-1">
            {step > 1 && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
                }}
                className="min-w-[52px] min-h-[52px] rounded-2xl bg-obsidian/80 border border-armour-green/70 flex items-center justify-center text-titanium active:scale-95 transition"
                aria-label="Previous step"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={nextStep}
                className="flex-1 min-h-[52px] rounded-2xl bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark font-semibold text-base flex items-center justify-center gap-2 shadow-mint-glow active:scale-[0.98] transition"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinish}
                className="flex-1 min-h-[52px] rounded-2xl bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark font-semibold text-base flex items-center justify-center gap-2 shadow-mint-glow active:scale-[0.98] transition disabled:opacity-60"
              >
                <Check className="w-5 h-5" />
                {submitting ? 'Setting up…' : 'Confirm & Launch'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
