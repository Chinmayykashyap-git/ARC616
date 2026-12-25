import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Footprints,
  HeartPulse,
  Moon,
  Pencil,
  Plus,
  Search,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { generateUUID } from '../../db/database';
import {
  calculateBMR,
  calculateTDEE,
  getActiveStepTarget,
  getAutoAdjustedCalorieTarget,
} from '../../services/calculations';
import {
  calculateSleepMinutes,
  formatSleepDuration,
  generateDayVerdict,
} from '../../services/reviewEngine';
import {
  INDIAN_MEAL_PRESETS,
  IndianMealPreset,
  loadCustomMealPresets,
  MEAL_PRESET_CATEGORIES,
  MealPresetCategory,
  saveCustomMealPreset,
} from '../../data/indianMealPresets';
import { DayVerdictLabel, LoggedMeal } from '../../types';

interface Props {
  open: boolean;
  onClose: () => void;
  initialDate?: string;
}

function shiftDate(iso: string, delta: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function reindexMeals(list: LoggedMeal[]): LoggedMeal[] {
  return list.map((meal, idx) => ({ ...meal, mealNumber: idx + 1 }));
}

function sumMeals(list: LoggedMeal[]) {
  return list.reduce(
    (acc, m) => ({
      calories: acc.calories + (m.calories || 0),
      protein: acc.protein + (m.protein || 0),
      carbs: acc.carbs + (m.carbs || 0),
      fat: acc.fat + (m.fat || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

function getVerdictBadgeStyle(label: DayVerdictLabel): string {
  switch (label) {
    case 'Locked In':
      return 'bg-[#9CC8BA]/15 text-[#9CC8BA] border-[#9CC8BA]/35';
    case 'Solid Day':
      return 'bg-[#1E2328] text-white border-white/10';
    case 'Recovery Debt':
      return 'bg-[#D95F5F]/15 text-[#D95F5F] border-[#D95F5F]/35';
    case 'Reset Tomorrow':
      return 'bg-[#D95F5F]/10 text-[#D95F5F] border-[#D95F5F]/25';
    default:
      return 'bg-[#1E2328] text-[#838D96] border-[#1E2328]';
  }
}

export const NightLogSheet: React.FC<Props> = ({ open, onClose, initialDate }) => {
  const {
    profile,
    bodyMetrics,
    latestWeightKg,
    upsertDailyCheckIn,
    setSecondaryView,
    showToast,
  } = useApp();

  const nowDate = new Date();
  const todayIso = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(
    nowDate.getDate()
  ).padStart(2, '0')}`;
  const [selectedDate, setSelectedDate] = useState(initialDate || todayIso);

  const existingEntry = useMemo(
    () => bodyMetrics.find((m) => m.date === selectedDate && !m.deleted),
    [bodyMetrics, selectedDate]
  );

  const [stepsInput, setStepsInput] = useState('');
  const [caloriesInput, setCaloriesInput] = useState('');
  const [proteinInput, setProteinInput] = useState('');
  const [carbsInput, setCarbsInput] = useState('');
  const [fatsInput, setFatsInput] = useState('');
  const [meals, setMeals] = useState<LoggedMeal[]>([]);
  const [sleepStart, setSleepStart] = useState('23:00');
  const [sleepEnd, setSleepEnd] = useState('06:30');
  const [sleepTouched, setSleepTouched] = useState(false);
  const [savedView, setSavedView] = useState(false);

  // "+ Add Meal" / Inline Edit Meal Form State
  const [mealFormOpen, setMealFormOpen] = useState(false);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [mealFormName, setMealFormName] = useState('');
  const [mealFormCal, setMealFormCal] = useState('');
  const [mealFormProt, setMealFormProt] = useState('');
  const [mealFormCarbs, setMealFormCarbs] = useState('');
  const [mealFormFat, setMealFormFat] = useState('');

  // Indian Meal Preset Picker State
  const [mealCategory, setMealCategory] = useState<'All' | MealPresetCategory>('All');
  const [mealQuery, setMealQuery] = useState('');
  const [customPresets, setCustomPresets] = useState<IndianMealPreset[]>(() => loadCustomMealPresets());
  const [showCustomCreator, setShowCustomCreator] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCal, setCustomCal] = useState('');
  const [customP, setCustomP] = useState('');
  const [customC, setCustomC] = useState('');
  const [customF, setCustomF] = useState('');
  const [customCat, setCustomCat] = useState<MealPresetCategory>('Staples');

  const allMealPresets = useMemo(
    () => [...customPresets, ...INDIAN_MEAL_PRESETS],
    [customPresets]
  );

  const visibleMealPresets = useMemo(() => {
    const q = mealQuery.trim().toLowerCase();
    return allMealPresets.filter((item) => {
      if (mealCategory !== 'All' && item.category !== mealCategory) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allMealPresets, mealCategory, mealQuery]);

  useEffect(() => {
    if (!open) {
      setSavedView(false);
      setMealFormOpen(false);
      setEditingMealId(null);
      return;
    }
    if (initialDate) {
      setSelectedDate(initialDate);
    }
  }, [initialDate, open]);

  // Hydrate fields whenever the sheet opens or the selected date changes
  useEffect(() => {
    if (!open) return;
    const storedMeals = reindexMeals(existingEntry?.meals || []);
    setMeals(storedMeals);
    setStepsInput(existingEntry?.steps !== undefined ? String(existingEntry.steps) : '');

    if (storedMeals.length > 0) {
      const totals = sumMeals(storedMeals);
      setCaloriesInput(String(totals.calories));
      setProteinInput(String(totals.protein));
      setCarbsInput(String(totals.carbs));
      setFatsInput(String(totals.fat));
    } else {
      setCaloriesInput(
        existingEntry?.caloriesConsumed !== undefined ? String(existingEntry.caloriesConsumed) : ''
      );
      setProteinInput(
        existingEntry?.proteinGrams !== undefined ? String(existingEntry.proteinGrams) : ''
      );
      setCarbsInput(existingEntry?.carbsG !== undefined ? String(existingEntry.carbsG) : '');
      setFatsInput(existingEntry?.fatsG !== undefined ? String(existingEntry.fatsG) : '');
    }

    if (existingEntry?.sleepStart && existingEntry?.sleepEnd) {
      setSleepStart(existingEntry.sleepStart);
      setSleepEnd(existingEntry.sleepEnd);
      setSleepTouched(true);
    } else {
      setSleepStart('23:00');
      setSleepEnd('06:30');
      setSleepTouched(false);
    }
    setSavedView(false);
    setMealFormOpen(false);
    setEditingMealId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedDate]);

  const activeWeightKg = latestWeightKg > 0 ? latestWeightKg : profile.startingWeightKg;
  const bmr = useMemo(
    () =>
      calculateBMR(
        activeWeightKg,
        profile.heightCm,
        profile.age || 25,
        profile.sex === 'Female' ? 'Female' : 'Male'
      ),
    [activeWeightKg, profile.age, profile.heightCm, profile.sex]
  );
  const tdee = useMemo(
    () => calculateTDEE(bmr, profile.activityLevel || 'moderate'),
    [bmr, profile.activityLevel]
  );
  const calorieCeiling = getAutoAdjustedCalorieTarget(profile, activeWeightKg);
  const stepTargetInfo = getActiveStepTarget(profile, new Date(`${selectedDate}T12:00:00`));

  const mealTotals = useMemo(() => sumMeals(meals), [meals]);
  const hasStoredMeals = meals.length > 0;

  const parsedSteps = parseInt(stepsInput, 10) || 0;
  const parsedCalories = hasStoredMeals ? mealTotals.calories : parseInt(caloriesInput, 10) || 0;
  const parsedProtein = hasStoredMeals ? mealTotals.protein : parseInt(proteinInput, 10) || 0;
  const parsedCarbs = hasStoredMeals ? mealTotals.carbs : parseInt(carbsInput, 10) || 0;
  const parsedFats = hasStoredMeals ? mealTotals.fat : parseInt(fatsInput, 10) || 0;

  const sleepMinutes = useMemo(
    () => (sleepTouched ? calculateSleepMinutes(sleepStart, sleepEnd) : 0),
    [sleepEnd, sleepStart, sleepTouched]
  );
  const previewSleepMinutes = useMemo(
    () => calculateSleepMinutes(sleepStart, sleepEnd),
    [sleepEnd, sleepStart]
  );

  // Macro kcal split percentages
  const macroSplit = useMemo(() => {
    const pKcal = parsedProtein * 4;
    const cKcal = parsedCarbs * 4;
    const fKcal = parsedFats * 9;
    const total = pKcal + cKcal + fKcal;
    if (total <= 0) return { p: 0, c: 0, f: 0, hasMacros: false, totalKcal: 0 };
    const p = Math.round((pKcal / total) * 100);
    const c = Math.round((cKcal / total) * 100);
    const f = Math.max(0, 100 - p - c);
    return { p, c, f, hasMacros: true, totalKcal: total };
  }, [parsedCarbs, parsedFats, parsedProtein]);

  const liveVerdict = useMemo(
    () =>
      generateDayVerdict(
        {
          steps: parsedSteps > 0 ? parsedSteps : undefined,
          calories: parsedCalories > 0 ? parsedCalories : undefined,
          proteinG: parsedProtein > 0 ? parsedProtein : undefined,
          carbsG: parsedCarbs > 0 ? parsedCarbs : undefined,
          fatsG: parsedFats > 0 ? parsedFats : undefined,
          sleepStart: sleepTouched ? sleepStart : undefined,
          sleepEnd: sleepTouched ? sleepEnd : undefined,
          sleepMinutes: sleepTouched ? sleepMinutes : undefined,
        },
        {
          tdee,
          calorieCeiling,
          proteinTarget: profile.proteinTargetMin || 150,
          stepTarget: stepTargetInfo.target || 8000,
        }
      ),
    [
      calorieCeiling,
      parsedCalories,
      parsedCarbs,
      parsedFats,
      parsedProtein,
      parsedSteps,
      profile.proteinTargetMin,
      sleepEnd,
      sleepMinutes,
      sleepStart,
      sleepTouched,
      stepTargetInfo.target,
      tdee,
    ]
  );

  if (!open) return null;

  const bumpSteps = (delta: number) => {
    const next = Math.max(0, parsedSteps + delta);
    setStepsInput(String(next));
  };

  /**
   * Re-indexes meals (Meal 1, Meal 2...), recalculates daily totals, persists immediately
   * to IndexedDB BODY_METRICS, and triggers silent background Google OAuth sync.
   */
  const commitMeals = async (nextRawMeals: LoggedMeal[]) => {
    const reindexed = reindexMeals(nextRawMeals);
    const totals = sumMeals(reindexed);
    setMeals(reindexed);
    setCaloriesInput(reindexed.length > 0 ? String(totals.calories) : '');
    setProteinInput(reindexed.length > 0 ? String(totals.protein) : '');
    setCarbsInput(reindexed.length > 0 ? String(totals.carbs) : '');
    setFatsInput(reindexed.length > 0 ? String(totals.fat) : '');

    const computedVerdict = generateDayVerdict(
      {
        steps: parsedSteps > 0 ? parsedSteps : undefined,
        calories: totals.calories > 0 ? totals.calories : undefined,
        proteinG: totals.protein > 0 ? totals.protein : undefined,
        carbsG: totals.carbs > 0 ? totals.carbs : undefined,
        fatsG: totals.fat > 0 ? totals.fat : undefined,
        sleepStart: sleepTouched ? sleepStart : undefined,
        sleepEnd: sleepTouched ? sleepEnd : undefined,
        sleepMinutes: sleepTouched ? sleepMinutes : undefined,
      },
      {
        tdee,
        calorieCeiling,
        proteinTarget: profile.proteinTargetMin || 150,
        stepTarget: stepTargetInfo.target || 8000,
      }
    );

    await upsertDailyCheckIn(selectedDate, {
      meals: reindexed,
      caloriesConsumed: totals.calories,
      proteinGrams: totals.protein,
      carbsG: totals.carbs,
      fatsG: totals.fat,
      verdict: existingEntry?.verdict ? computedVerdict : undefined,
    });
  };

  const openAddMealForm = () => {
    const nextNum = meals.length + 1;
    setEditingMealId(null);
    setMealFormName(`Meal ${nextNum}`);
    setMealFormCal('');
    setMealFormProt('');
    setMealFormCarbs('');
    setMealFormFat('');
    setMealFormOpen(true);
  };

  const openEditMealForm = (meal: LoggedMeal) => {
    setEditingMealId(meal.id);
    setMealFormName(meal.name);
    setMealFormCal(String(meal.calories));
    setMealFormProt(String(meal.protein));
    setMealFormCarbs(String(meal.carbs));
    setMealFormFat(String(meal.fat));
    setMealFormOpen(true);
  };

  const closeMealForm = () => {
    setMealFormOpen(false);
    setEditingMealId(null);
  };

  const handleSaveMealForm = async () => {
    const cal = Math.max(0, parseInt(mealFormCal, 10) || 0);
    const prot = Math.max(0, parseInt(mealFormProt, 10) || 0);
    const carbs = Math.max(0, parseInt(mealFormCarbs, 10) || 0);
    const fat = Math.max(0, parseInt(mealFormFat, 10) || 0);
    const fallbackLabel = editingMealId
      ? meals.find((m) => m.id === editingMealId)?.name || 'Meal'
      : `Meal ${meals.length + 1}`;
    const cleanName = mealFormName.trim() || fallbackLabel;

    if (editingMealId) {
      const updated = meals.map((m) =>
        m.id === editingMealId
          ? { ...m, name: cleanName, calories: cal, protein: prot, carbs, fat }
          : m
      );
      await commitMeals(updated);
    } else {
      const newMeal: LoggedMeal = {
        id: generateUUID(),
        mealNumber: meals.length + 1,
        name: cleanName,
        calories: cal,
        protein: prot,
        carbs,
        fat,
        loggedAt: new Date().toISOString(),
      };
      await commitMeals([...meals, newMeal]);
    }
    closeMealForm();
  };

  const handleDeleteMeal = async (mealId: string) => {
    if (editingMealId === mealId) closeMealForm();
    const filtered = meals.filter((m) => m.id !== mealId);
    await commitMeals(filtered);
  };

  const applyMealPreset = async (preset: IndianMealPreset) => {
    const newMeal: LoggedMeal = {
      id: generateUUID(),
      mealNumber: meals.length + 1,
      name: preset.name,
      calories: preset.calories,
      protein: preset.proteinG,
      carbs: preset.carbsG,
      fat: preset.fatsG,
      loggedAt: new Date().toISOString(),
    };
    await commitMeals([...meals, newMeal]);
  };

  const undoLastMeal = async () => {
    if (meals.length === 0) return;
    await commitMeals(meals.slice(0, -1));
  };

  const createAndApplyCustomMeal = async () => {
    const cleanName = customName.trim();
    const kcal = Math.max(0, parseInt(customCal, 10) || 0);
    const p = Math.max(0, parseInt(customP, 10) || 0);
    const c = Math.max(0, parseInt(customC, 10) || 0);
    const f = Math.max(0, parseInt(customF, 10) || 0);
    if (!cleanName || (kcal === 0 && p === 0 && c === 0 && f === 0)) return;

    const updated = saveCustomMealPreset({
      name: cleanName,
      category: customCat,
      calories: kcal,
      proteinG: p,
      carbsG: c,
      fatsG: f,
    });
    setCustomPresets(updated);
    if (updated[0]) {
      await applyMealPreset(updated[0]);
    }
    setCustomName('');
    setCustomCal('');
    setCustomP('');
    setCustomC('');
    setCustomF('');
    setShowCustomCreator(false);
    showToast(`Added custom meal: ${cleanName}`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalSleepMinutes = sleepTouched ? calculateSleepMinutes(sleepStart, sleepEnd) : undefined;
    const finalVerdict = generateDayVerdict(
      {
        steps: stepsInput.trim() !== '' ? parsedSteps : undefined,
        calories: parsedCalories > 0 ? parsedCalories : undefined,
        proteinG: parsedProtein > 0 ? parsedProtein : undefined,
        carbsG: parsedCarbs > 0 ? parsedCarbs : undefined,
        fatsG: parsedFats > 0 ? parsedFats : undefined,
        sleepStart: sleepTouched ? sleepStart : undefined,
        sleepEnd: sleepTouched ? sleepEnd : undefined,
        sleepMinutes: finalSleepMinutes,
      },
      {
        tdee,
        calorieCeiling,
        proteinTarget: profile.proteinTargetMin || 150,
        stepTarget: stepTargetInfo.target || 8000,
      }
    );

    await upsertDailyCheckIn(selectedDate, {
      steps: stepsInput.trim() !== '' ? parsedSteps : undefined,
      caloriesConsumed: hasStoredMeals || caloriesInput.trim() !== '' ? parsedCalories : undefined,
      proteinGrams: hasStoredMeals || proteinInput.trim() !== '' ? parsedProtein : undefined,
      carbsG: hasStoredMeals || carbsInput.trim() !== '' ? parsedCarbs : undefined,
      fatsG: hasStoredMeals || fatsInput.trim() !== '' ? parsedFats : undefined,
      meals: reindexMeals(meals),
      sleepStart: sleepTouched ? sleepStart : undefined,
      sleepEnd: sleepTouched ? sleepEnd : undefined,
      sleepMinutes: finalSleepMinutes,
      verdict: finalVerdict,
      nightLoggedAt: new Date().toISOString(),
    });

    showToast(`Night log saved · ${finalVerdict.label}`);
    setSavedView(true);
  };

  const editingMealNumber = editingMealId
    ? meals.find((m) => m.id === editingMealId)?.mealNumber ?? meals.length + 1
    : meals.length + 1;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm backdrop-fade flex items-end justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Night Log"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] arc-glass-sheet sheet-slide-up p-5 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]"
      >
        {/* Top Bar */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/[0.05]">
          <div>
            <div className="text-[10px] font-medium tracking-[0.2em] uppercase text-[#838D96]">
              DAILY NIGHT LOG
            </div>
            <h2 className="text-lg font-semibold text-white mt-0.5">
              {savedView ? 'Tonight’s Verdict' : 'Close the Loop'}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {!savedView && (
              <div className="flex items-center gap-0.5 rounded-full bg-[#1E2328] px-1 py-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#838D96] hover:text-white"
                  aria-label="Previous date"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-medium text-white px-1 tabular-nums">
                  {selectedDate === todayIso ? 'Today' : selectedDate.slice(5)}
                </span>
                <button
                  type="button"
                  disabled={selectedDate >= todayIso}
                  onClick={() => setSelectedDate((d) => (d < todayIso ? shiftDate(d, 1) : d))}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#838D96] hover:text-white disabled:opacity-30"
                  aria-label="Next date"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96]"
              aria-label="Close Night Log"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {savedView ? (
          /* Crisp Post-Save Verdict Summary */
          <div className="py-5 space-y-5 view-transition">
            <div className="rounded-2xl bg-[#0B0D0F] border border-[#1E2328] p-5 text-center space-y-3">
              <div className="flex items-center justify-center">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-medium border ${getVerdictBadgeStyle(
                    liveVerdict.label
                  )}`}
                >
                  {liveVerdict.label}
                </span>
              </div>

              <div className="flex items-baseline justify-center gap-1">
                <span className="text-[48px] font-semibold tracking-[-0.03em] leading-none text-white tabular-nums">
                  {liveVerdict.score}
                </span>
                <span className="text-sm text-[#838D96] tabular-nums">/100</span>
              </div>

              <p className="text-xs text-[#838D96] leading-relaxed max-w-xs mx-auto">
                {liveVerdict.summary}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 tabular-nums">
              <div className="rounded-xl bg-[#1E2328] p-3 text-center">
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">Steps</div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {parsedSteps > 0 ? parsedSteps.toLocaleString() : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#1E2328] p-3 text-center">
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">Calories</div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {parsedCalories > 0 ? `${parsedCalories}` : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#1E2328] p-3 text-center">
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">Sleep</div>
                <div className="text-sm font-semibold text-[#9CC8BA] mt-0.5">
                  {sleepTouched ? formatSleepDuration(sleepMinutes) : '—'}
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSavedView(false)}
                className="flex-1 min-h-[48px] rounded-xl bg-[#1E2328] text-sm font-medium text-[#838D96] active:scale-[0.98] transition-transform duration-100 ease-out"
              >
                Edit Log
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[48px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] text-sm font-semibold active:scale-[0.98] transition-transform duration-100 ease-out"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="divide-y divide-white/[0.05]">
            {/* Section 1: Steps */}
            <div className="py-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-white flex items-center gap-1.5">
                  <Footprints className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.75} />
                  Steps
                </span>
                <span className="text-[11px] text-[#838D96] tabular-nums">
                  Target {stepTargetInfo.target.toLocaleString()}
                </span>
              </div>

              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={stepsInput}
                onChange={(e) => setStepsInput(e.target.value)}
                placeholder="0"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-base font-semibold text-white tabular-nums placeholder:text-[#838D96]/40 focus:outline-none focus:border-[#9CC8BA]/50"
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => bumpSteps(1000)}
                  className="flex-1 min-h-[36px] rounded-full bg-[#1E2328] text-xs font-medium text-white tabular-nums active:scale-[0.98]"
                >
                  +1k
                </button>
                <button
                  type="button"
                  onClick={() => bumpSteps(2500)}
                  className="flex-1 min-h-[36px] rounded-full bg-[#1E2328] text-xs font-medium text-white tabular-nums active:scale-[0.98]"
                >
                  +2.5k
                </button>
                <button
                  type="button"
                  onClick={() => setStepsInput('10000')}
                  className="flex-1 min-h-[36px] rounded-full bg-[#1E2328] text-xs font-medium text-[#9CC8BA] tabular-nums active:scale-[0.98]"
                >
                  10k
                </button>
              </div>
            </div>

            {/* Section 2: Nutrition, Per-Meal Logging & Macros */}
            <div className="py-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-white flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.75} />
                  Nutrition & Macros
                </span>
                <span className="text-[11px] text-[#838D96] tabular-nums">
                  {calorieCeiling > 0 ? `${calorieCeiling} kcal` : 'Custom'} ·{' '}
                  {profile.proteinTargetMin || 150}g P
                </span>
              </div>

              {/* Daily Totals (Auto-summed when meals exist, or directly editable when no meals logged) */}
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">
                    Calories (kcal) {hasStoredMeals ? '· Sum' : ''}
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    readOnly={hasStoredMeals}
                    value={hasStoredMeals ? String(parsedCalories) : caloriesInput}
                    onChange={(e) => !hasStoredMeals && setCaloriesInput(e.target.value)}
                    placeholder={calorieCeiling > 0 ? String(calorieCeiling) : '2000'}
                    className={`w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/40 focus:outline-none focus:border-[#9CC8BA]/50 ${
                      hasStoredMeals ? 'opacity-90' : ''
                    }`}
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">
                    Protein (g) {hasStoredMeals ? '· Sum' : ''}
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    readOnly={hasStoredMeals}
                    value={hasStoredMeals ? String(parsedProtein) : proteinInput}
                    onChange={(e) => !hasStoredMeals && setProteinInput(e.target.value)}
                    placeholder={String(profile.proteinTargetMin || 160)}
                    className={`w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/40 focus:outline-none focus:border-[#9CC8BA]/50 ${
                      hasStoredMeals ? 'opacity-90' : ''
                    }`}
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">
                    Carbs (g) {hasStoredMeals ? '· Sum' : ''}
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    readOnly={hasStoredMeals}
                    value={hasStoredMeals ? String(parsedCarbs) : carbsInput}
                    onChange={(e) => !hasStoredMeals && setCarbsInput(e.target.value)}
                    placeholder="180"
                    className={`w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/40 focus:outline-none focus:border-[#9CC8BA]/50 ${
                      hasStoredMeals ? 'opacity-90' : ''
                    }`}
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">
                    Fats (g) {hasStoredMeals ? '· Sum' : ''}
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    readOnly={hasStoredMeals}
                    value={hasStoredMeals ? String(parsedFats) : fatsInput}
                    onChange={(e) => !hasStoredMeals && setFatsInput(e.target.value)}
                    placeholder="60"
                    className={`w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/40 focus:outline-none focus:border-[#9CC8BA]/50 ${
                      hasStoredMeals ? 'opacity-90' : ''
                    }`}
                  />
                </label>
              </div>

              {/* "+ Add Meal" Button */}
              <div className="pt-0.5 space-y-2.5">
                <button
                  type="button"
                  onClick={openAddMealForm}
                  data-testid="add-meal-btn"
                  className="w-full min-h-[42px] rounded-xl bg-[#1E2328] border border-[#9CC8BA]/30 text-xs font-semibold text-[#9CC8BA] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform duration-100 ease-out"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
                  Add Meal
                </button>

                {/* Inline Add / Edit Meal Card */}
                {mealFormOpen && (
                  <div
                    data-testid="inline-meal-form"
                    className="rounded-2xl bg-[#0B0D0F] border border-[#1E2328] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full bg-[#1E2328] text-[10px] font-medium text-[#9CC8BA] tabular-nums">
                        {editingMealId ? `Editing Meal ${editingMealNumber}` : `Meal ${editingMealNumber}`}
                      </span>
                      <button
                        type="button"
                        onClick={closeMealForm}
                        className="text-[11px] text-[#838D96] hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>

                    <input
                      type="text"
                      value={mealFormName}
                      onChange={(e) => setMealFormName(e.target.value)}
                      placeholder={`Meal ${editingMealNumber} (e.g. Lunch — Dal Chawal)`}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#14181B] border border-[#1E2328] text-xs font-medium text-white placeholder:text-[#838D96]/60 focus:outline-none focus:border-[#9CC8BA]/50"
                    />

                    <div className="grid grid-cols-4 gap-1.5">
                      <label className="space-y-1">
                        <span className="block text-[9px] uppercase tracking-[0.12em] text-[#838D96] text-center">
                          kcal
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={mealFormCal}
                          onChange={(e) => setMealFormCal(e.target.value)}
                          placeholder="0"
                          className="w-full min-h-[38px] px-2 rounded-xl bg-[#14181B] border border-[#1E2328] text-xs font-semibold text-white tabular-nums text-center focus:outline-none focus:border-[#9CC8BA]/50"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[9px] uppercase tracking-[0.12em] text-[#838D96] text-center">
                          Protein
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={mealFormProt}
                          onChange={(e) => setMealFormProt(e.target.value)}
                          placeholder="0"
                          className="w-full min-h-[38px] px-2 rounded-xl bg-[#14181B] border border-[#1E2328] text-xs font-semibold text-white tabular-nums text-center focus:outline-none focus:border-[#9CC8BA]/50"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[9px] uppercase tracking-[0.12em] text-[#838D96] text-center">
                          Carbs
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={mealFormCarbs}
                          onChange={(e) => setMealFormCarbs(e.target.value)}
                          placeholder="0"
                          className="w-full min-h-[38px] px-2 rounded-xl bg-[#14181B] border border-[#1E2328] text-xs font-semibold text-white tabular-nums text-center focus:outline-none focus:border-[#9CC8BA]/50"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[9px] uppercase tracking-[0.12em] text-[#838D96] text-center">
                          Fat
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={mealFormFat}
                          onChange={(e) => setMealFormFat(e.target.value)}
                          placeholder="0"
                          className="w-full min-h-[38px] px-2 rounded-xl bg-[#14181B] border border-[#1E2328] text-xs font-semibold text-white tabular-nums text-center focus:outline-none focus:border-[#9CC8BA]/50"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={closeMealForm}
                        className="min-h-[40px] rounded-xl bg-[#1E2328] text-xs font-medium text-[#838D96] active:scale-[0.98]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveMealForm}
                        data-testid="save-meal-btn"
                        className="min-h-[40px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] text-xs font-semibold active:scale-[0.98]"
                      >
                        Save Meal
                      </button>
                    </div>
                  </div>
                )}

                {/* Stored Meals List (View, Edit & Delete) */}
                {meals.length > 0 && (
                  <div className="space-y-1.5" data-testid="stored-meals-list">
                    {meals.map((meal) => (
                      <div
                        key={meal.id}
                        className="rounded-xl bg-[#14181B] border border-[#1E2328] px-3 py-2.5 flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="px-2 py-0.5 rounded-full bg-[#1E2328] text-[10px] font-medium text-[#9CC8BA] shrink-0 tabular-nums">
                              Meal {meal.mealNumber}
                            </span>
                            <span className="text-xs font-medium text-white truncate">
                              {meal.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#838D96] tabular-nums">
                            {meal.calories} kcal · {meal.protein}g P · {meal.carbs}g C · {meal.fat}g F
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditMealForm(meal)}
                            aria-label={`Edit Meal ${meal.mealNumber}`}
                            className="w-8 h-8 rounded-lg bg-[#1E2328] flex items-center justify-center text-[#838D96] hover:text-white active:scale-[0.98]"
                          >
                            <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMeal(meal.id)}
                            aria-label={`Delete Meal ${meal.mealNumber}`}
                            className="w-8 h-8 rounded-lg bg-[#1E2328] flex items-center justify-center text-[#838D96] hover:text-[#D95F5F] active:scale-[0.98]"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick-Add Indian Meal Presets */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">
                    QUICK-ADD PRESETS
                  </span>
                  <div className="flex items-center gap-2">
                    {meals.length > 0 && (
                      <button
                        type="button"
                        onClick={undoLastMeal}
                        data-testid="undo-meal-preset-btn"
                        className="text-[11px] text-[#838D96] hover:text-white inline-flex items-center gap-1"
                      >
                        <Undo2 className="w-3 h-3" strokeWidth={1.75} /> Undo last
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowCustomCreator((v) => !v)}
                      data-testid="toggle-custom-meal-btn"
                      className="text-[11px] font-medium text-[#9CC8BA] inline-flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" strokeWidth={2} /> Custom
                    </button>
                  </div>
                </div>

                {/* Inline + Custom Preset Creator */}
                {showCustomCreator && (
                  <div className="rounded-xl bg-[#0B0D0F] border border-[#1E2328] p-3 space-y-2">
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="text"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="Preset name"
                        className="col-span-2 min-h-[36px] px-2.5 rounded-lg bg-[#14181B] border border-[#1E2328] text-xs text-white placeholder:text-[#838D96]/60 focus:outline-none focus:border-[#9CC8BA]/50"
                      />
                      <select
                        value={customCat}
                        onChange={(e) => setCustomCat(e.target.value as MealPresetCategory)}
                        className="min-h-[36px] px-2 rounded-lg bg-[#14181B] border border-[#1E2328] text-[11px] text-[#9CC8BA]"
                      >
                        <option value="Breakfast">Breakfast</option>
                        <option value="Staples">Staples</option>
                        <option value="Protein">Protein</option>
                        <option value="Snacks">Snacks</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={customCal}
                        onChange={(e) => setCustomCal(e.target.value)}
                        placeholder="kcal"
                        className="min-h-[34px] px-2 rounded-lg bg-[#14181B] border border-[#1E2328] text-xs text-white tabular-nums text-center"
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        value={customP}
                        onChange={(e) => setCustomP(e.target.value)}
                        placeholder="P (g)"
                        className="min-h-[34px] px-2 rounded-lg bg-[#14181B] border border-[#1E2328] text-xs text-white tabular-nums text-center"
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        value={customC}
                        onChange={(e) => setCustomC(e.target.value)}
                        placeholder="C (g)"
                        className="min-h-[34px] px-2 rounded-lg bg-[#14181B] border border-[#1E2328] text-xs text-white tabular-nums text-center"
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        value={customF}
                        onChange={(e) => setCustomF(e.target.value)}
                        placeholder="F (g)"
                        className="min-h-[34px] px-2 rounded-lg bg-[#14181B] border border-[#1E2328] text-xs text-white tabular-nums text-center"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={createAndApplyCustomMeal}
                      className="w-full min-h-[36px] rounded-lg bg-[#1E2328] border border-[#9CC8BA]/30 text-xs font-semibold text-[#9CC8BA] active:scale-[0.98]"
                    >
                      Save Preset & Add Meal
                    </button>
                  </div>
                )}

                {/* Slim Category Filter Pill Strip */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {MEAL_PRESET_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setMealCategory(cat.id)}
                      className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap transition ${
                        mealCategory === cat.id
                          ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/30'
                          : 'bg-[#0B0D0F] text-[#838D96] border border-[#1E2328]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Compact Meal Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#838D96] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={mealQuery}
                    onChange={(e) => setMealQuery(e.target.value)}
                    placeholder="Search meals..."
                    className="w-full min-h-[36px] pl-8 pr-3 rounded-full bg-[#0B0D0F] border border-[#1E2328] text-xs text-white placeholder:text-[#838D96]/60 focus:outline-none focus:border-[#9CC8BA]/40"
                  />
                </div>

                {/* Scrollable Quick-Add Chips */}
                <div className="max-h-[160px] overflow-y-auto flex flex-wrap gap-1.5 pr-0.5">
                  {visibleMealPresets.length === 0 ? (
                    <div className="w-full py-3 text-center text-[11px] text-[#838D96]">
                      No meals match “{mealQuery}”. Tap + Add Meal or + Custom above.
                    </div>
                  ) : (
                    visibleMealPresets.map((meal) => (
                      <button
                        key={meal.id}
                        type="button"
                        onClick={() => applyMealPreset(meal)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] hover:border-[#9CC8BA]/35 text-left active:scale-[0.98] transition-transform duration-100 ease-out"
                      >
                        <div className="text-[11px] font-medium text-white leading-tight">
                          {meal.name}
                        </div>
                        <div className="text-[10px] text-[#838D96] tabular-nums mt-0.5">
                          {meal.calories} kcal · <span className="text-[#9CC8BA]">{meal.proteinG}g P</span> · {meal.carbsG}C · {meal.fatsG}F
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Subtle Horizontal Macro Split Bar */}
              <div className="space-y-1.5 pt-0.5">
                <div className="h-1.5 rounded-full bg-[#1E2328] overflow-hidden flex">
                  {macroSplit.hasMacros ? (
                    <>
                      <div className="h-full bg-[#9CC8BA]" style={{ width: `${macroSplit.p}%` }} />
                      <div className="h-full bg-[#526369]" style={{ width: `${macroSplit.c}%` }} />
                      <div className="h-full bg-[#2E373D]" style={{ width: `${macroSplit.f}%` }} />
                    </>
                  ) : null}
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#838D96] tabular-nums">
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#9CC8BA]" /> P {macroSplit.p}%
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#526369]" /> C {macroSplit.c}%
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2E373D]" /> F {macroSplit.f}%
                  </span>
                </div>
              </div>
            </div>

            {/* Section 3: Sleep Window */}
            <div className="py-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-white flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.75} />
                  Sleep Window
                </span>
                <span className="text-xs font-semibold text-[#9CC8BA] tabular-nums">
                  {sleepTouched
                    ? formatSleepDuration(sleepMinutes)
                    : `${formatSleepDuration(previewSleepMinutes)} · tap to log`}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">
                    Slept at
                  </span>
                  <input
                    type="time"
                    value={sleepStart}
                    onChange={(e) => {
                      setSleepStart(e.target.value);
                      setSleepTouched(true);
                    }}
                    onFocus={() => setSleepTouched(true)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums focus:outline-none focus:border-[#9CC8BA]/50"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">
                    Woke up at
                  </span>
                  <input
                    type="time"
                    value={sleepEnd}
                    onChange={(e) => {
                      setSleepEnd(e.target.value);
                      setSleepTouched(true);
                    }}
                    onFocus={() => setSleepTouched(true)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums focus:outline-none focus:border-[#9CC8BA]/50"
                  />
                </label>
              </div>
            </div>

            {/* Section 4: Instant Live Verdict Preview */}
            <div className="py-4 space-y-3">
              <div className="rounded-2xl bg-[#0B0D0F] border border-[#1E2328] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#838D96]">
                    LIVE VERDICT PREVIEW
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${getVerdictBadgeStyle(
                        liveVerdict.label
                      )}`}
                    >
                      {liveVerdict.label}
                    </span>
                    <span className="text-xs font-semibold text-white tabular-nums">
                      {liveVerdict.score}
                      <span className="text-[#838D96] font-normal">/100</span>
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#838D96] leading-relaxed">{liveVerdict.summary}</p>
              </div>

              <button
                type="submit"
                data-testid="save-night-log-btn"
                className="w-full min-h-[50px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform duration-100 ease-out"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                Save Night Log
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setSecondaryView('recovery');
                }}
                className="w-full py-1.5 text-[11px] text-[#838D96] hover:text-white flex items-center justify-center gap-1.5"
              >
                <HeartPulse className="w-3.5 h-3.5" strokeWidth={1.75} />
                Open Soreness & Readiness Audit
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
