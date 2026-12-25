import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flame,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  Utensils,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { generateUUID } from '../../db/database';
import {
  calculateBMR,
  calculateGoalDailyCalorieTarget,
  calculateTDEE,
  getActiveStepTarget,
  getAutoAdjustedCalorieTarget,
} from '../../services/calculations';
import { generateDayVerdict } from '../../services/reviewEngine';
import { getProteinGapSuggestions, ProteinGapSuggestion } from '../../utils/proteinGap';
import {
  INDIAN_MEAL_PRESETS,
  IndianMealPreset,
  loadCustomMealPresets,
  MEAL_PRESET_CATEGORIES,
  MealPresetCategory,
  saveCustomMealPreset,
} from '../../data/indianMealPresets';
import { LoggedMeal } from '../../types';

function getTodayLocalIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function shiftDate(iso: string, delta: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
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

export const MealsView: React.FC = () => {
  const { profile, bodyMetrics, latestWeightKg, upsertDailyCheckIn, showToast } = useApp();

  const todayIso = getTodayLocalIso();
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const dayEntry = useMemo(
    () => bodyMetrics.find((m) => m.date === selectedDate && !m.deleted),
    [bodyMetrics, selectedDate]
  );

  const meals = useMemo(() => reindexMeals(dayEntry?.meals || []), [dayEntry?.meals]);
  const totals = useMemo(() => {
    if (meals.length > 0) return sumMeals(meals);
    return {
      calories: dayEntry?.caloriesConsumed || 0,
      protein: dayEntry?.proteinGrams || 0,
      carbs: dayEntry?.carbsG || 0,
      fat: dayEntry?.fatsG || 0,
    };
  }, [dayEntry?.caloriesConsumed, dayEntry?.carbsG, dayEntry?.fatsG, dayEntry?.proteinGrams, meals]);

  // "+ Add Meal" / Edit Meal inline form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formCal, setFormCal] = useState('');
  const [formProt, setFormProt] = useState('');
  const [formCarbs, setFormCarbs] = useState('');
  const [formFat, setFormFat] = useState('');

  // Indian Meal Database state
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
  const [proteinGapOpen, setProteinGapOpen] = useState(true);

  const activeWeightKg = latestWeightKg > 0 ? latestWeightKg : profile.startingWeightKg;
  const calorieCeiling = getAutoAdjustedCalorieTarget(profile, activeWeightKg);
  const proteinTarget = profile.proteinTargetMin || 150;

  const goalPlan = useMemo(
    () =>
      calculateGoalDailyCalorieTarget({
        weightKg: activeWeightKg,
        heightCm: profile.heightCm,
        age: profile.age || 25,
        sex: profile.sex === 'Female' ? 'Female' : 'Male',
        activityLevel: profile.activityLevel || 'moderate',
        targetWeightKg: profile.targetWeightKg,
        targetDate: profile.targetDate,
        todayIso,
        customDailyCalorieGoal: profile.dailyCalorieTarget,
        useCustomOverride: profile.useCustomCalorieTarget,
      }),
    [
      activeWeightKg,
      profile.activityLevel,
      profile.age,
      profile.dailyCalorieTarget,
      profile.heightCm,
      profile.sex,
      profile.targetDate,
      profile.targetWeightKg,
      profile.useCustomCalorieTarget,
      todayIso,
    ]
  );
  const effectiveCalorieTarget = goalPlan.dailyTarget > 0 ? goalPlan.dailyTarget : calorieCeiling;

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
  const stepTargetInfo = getActiveStepTarget(profile, new Date(`${selectedDate}T12:00:00`));

  const macroSplit = useMemo(() => {
    const pKcal = totals.protein * 4;
    const cKcal = totals.carbs * 4;
    const fKcal = totals.fat * 9;
    const totalKcal = pKcal + cKcal + fKcal;
    if (totalKcal <= 0) return { p: 0, c: 0, f: 0, hasMacros: false };
    const p = Math.round((pKcal / totalKcal) * 100);
    const c = Math.round((cKcal / totalKcal) * 100);
    const f = Math.max(0, 100 - p - c);
    return { p, c, f, hasMacros: true };
  }, [totals.carbs, totals.fat, totals.protein]);

  const allMealPresets = useMemo(
    () => [...customPresets, ...INDIAN_MEAL_PRESETS],
    [customPresets]
  );

  const remainingCalories = Math.max(0, effectiveCalorieTarget - totals.calories);
  const remainingProtein = Math.max(0, proteinTarget - totals.protein);

  const proteinGapSuggestions = useMemo(
    () => getProteinGapSuggestions(allMealPresets, remainingCalories, remainingProtein),
    [allMealPresets, remainingCalories, remainingProtein]
  );

  const handleLogGapSuggestion = async (suggestion: ProteinGapSuggestion) => {
    const created: LoggedMeal = {
      id: generateUUID(),
      mealNumber: meals.length + 1,
      name: suggestion.name,
      calories: suggestion.calories,
      protein: suggestion.proteinG,
      carbs: suggestion.carbsG,
      fat: suggestion.fatsG,
      loggedAt: new Date().toISOString(),
    };
    await commitMeals([...meals, created]);
    showToast(`Logged ${suggestion.name}`);
  };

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

  const commitMeals = async (nextRawMeals: LoggedMeal[]) => {
    const reindexed = reindexMeals(nextRawMeals);
    const nextTotals = sumMeals(reindexed);

    const updatedVerdict = dayEntry?.verdict
      ? generateDayVerdict(
          {
            steps: dayEntry.steps,
            calories: nextTotals.calories > 0 ? nextTotals.calories : undefined,
            proteinG: nextTotals.protein > 0 ? nextTotals.protein : undefined,
            carbsG: nextTotals.carbs > 0 ? nextTotals.carbs : undefined,
            fatsG: nextTotals.fat > 0 ? nextTotals.fat : undefined,
            sleepStart: dayEntry.sleepStart,
            sleepEnd: dayEntry.sleepEnd,
            sleepMinutes: dayEntry.sleepMinutes,
          },
          {
            tdee,
            calorieCeiling,
            proteinTarget,
            stepTarget: stepTargetInfo.target || 8000,
          }
        )
      : undefined;

    await upsertDailyCheckIn(selectedDate, {
      meals: reindexed,
      caloriesConsumed: nextTotals.calories,
      proteinGrams: nextTotals.protein,
      carbsG: nextTotals.carbs,
      fatsG: nextTotals.fat,
      verdict: updatedVerdict,
    });
  };

  const openAddForm = () => {
    const nextNum = meals.length + 1;
    setEditingMealId(null);
    setFormName(`Meal ${nextNum}`);
    setFormCal('');
    setFormProt('');
    setFormCarbs('');
    setFormFat('');
    setFormOpen(true);
  };

  const openEditForm = (meal: LoggedMeal) => {
    setEditingMealId(meal.id);
    setFormName(meal.name);
    setFormCal(String(meal.calories));
    setFormProt(String(meal.protein));
    setFormCarbs(String(meal.carbs));
    setFormFat(String(meal.fat));
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingMealId(null);
  };

  const handleSaveMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cal = Math.max(0, parseInt(formCal, 10) || 0);
    const prot = Math.max(0, parseInt(formProt, 10) || 0);
    const carbs = Math.max(0, parseInt(formCarbs, 10) || 0);
    const fat = Math.max(0, parseInt(formFat, 10) || 0);
    const fallbackLabel = editingMealId
      ? meals.find((m) => m.id === editingMealId)?.name || 'Meal'
      : `Meal ${meals.length + 1}`;
    const cleanName = formName.trim() || fallbackLabel;

    if (editingMealId) {
      const updated = meals.map((m) =>
        m.id === editingMealId
          ? { ...m, name: cleanName, calories: cal, protein: prot, carbs, fat }
          : m
      );
      await commitMeals(updated);
    } else {
      const created: LoggedMeal = {
        id: generateUUID(),
        mealNumber: meals.length + 1,
        name: cleanName,
        calories: cal,
        protein: prot,
        carbs,
        fat,
        loggedAt: new Date().toISOString(),
      };
      await commitMeals([...meals, created]);
    }
    closeForm();
  };

  const handleDeleteMeal = async (mealId: string) => {
    if (editingMealId === mealId) closeForm();
    await commitMeals(meals.filter((m) => m.id !== mealId));
  };

  const handleQuickAddPreset = async (preset: IndianMealPreset) => {
    const created: LoggedMeal = {
      id: generateUUID(),
      mealNumber: meals.length + 1,
      name: preset.name,
      calories: preset.calories,
      protein: preset.proteinG,
      carbs: preset.carbsG,
      fat: preset.fatsG,
      loggedAt: new Date().toISOString(),
    };
    await commitMeals([...meals, created]);
  };

  const handleUndoLast = async () => {
    if (meals.length === 0) return;
    await commitMeals(meals.slice(0, -1));
  };

  const handleCreateCustomPreset = async () => {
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
      await handleQuickAddPreset(updated[0]);
    }
    setCustomName('');
    setCustomCal('');
    setCustomP('');
    setCustomC('');
    setCustomF('');
    setShowCustomCreator(false);
    showToast(`Saved preset & logged ${cleanName}`);
  };

  const editingMealNumber = editingMealId
    ? meals.find((m) => m.id === editingMealId)?.mealNumber ?? meals.length + 1
    : meals.length + 1;

  return (
    <div className="space-y-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
      {/* Top Summary Card */}
      <div className="rounded-[24px] arc-hero-card p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="arc-eyebrow flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.5} />
              DAILY NUTRITION
            </div>
            <div className="text-xs text-[#838D96] tabular-nums mt-0.5">
              Target {effectiveCalorieTarget > 0 ? `${effectiveCalorieTarget} kcal` : 'Custom'} · {proteinTarget}g P
            </div>
          </div>

          <div className="flex items-center gap-0.5 rounded-full bg-[#1E2328] border border-white/[0.05] px-1 py-0.5">
            <button
              type="button"
              onClick={() => {
                setSelectedDate((d) => shiftDate(d, -1));
                closeForm();
              }}
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#838D96] hover:text-[#F2F4F5]"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
            <span className="text-[11px] font-medium text-[#F2F4F5] px-1 tabular-nums">
              {selectedDate === todayIso ? 'Today' : selectedDate.slice(5)}
            </span>
            <button
              type="button"
              disabled={selectedDate >= todayIso}
              onClick={() => {
                setSelectedDate((d) => (d < todayIso ? shiftDate(d, 1) : d));
                closeForm();
              }}
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#838D96] hover:text-[#F2F4F5] disabled:opacity-30"
              aria-label="Next day"
            >
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* 4 Live Totals */}
        <div className="grid grid-cols-4 gap-2 tabular-nums">
          <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] p-2.5 text-center">
            <div className="arc-eyebrow">kcal</div>
            <div className="text-lg font-semibold tracking-[-0.03em] text-[#F2F4F5] mt-0.5">{totals.calories}</div>
          </div>
          <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] p-2.5 text-center">
            <div className="arc-eyebrow">Protein</div>
            <div className="text-lg font-semibold tracking-[-0.03em] text-[#9CC8BA] mt-0.5">
              {totals.protein}
              <span className="text-[11px] font-normal text-[#838D96] ml-0.5">g</span>
            </div>
          </div>
          <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] p-2.5 text-center">
            <div className="arc-eyebrow">Carbs</div>
            <div className="text-lg font-semibold tracking-[-0.03em] text-[#F2F4F5] mt-0.5">
              {totals.carbs}
              <span className="text-[11px] font-normal text-[#838D96] ml-0.5">g</span>
            </div>
          </div>
          <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] p-2.5 text-center">
            <div className="arc-eyebrow">Fat</div>
            <div className="text-lg font-semibold tracking-[-0.03em] text-[#F2F4F5] mt-0.5">
              {totals.fat}
              <span className="text-[11px] font-normal text-[#838D96] ml-0.5">g</span>
            </div>
          </div>
        </div>

        {/* Subtle Macro Split Bar */}
        <div className="space-y-1.5">
          <div className="h-1.5 rounded-full bg-[#1E2328] overflow-hidden flex">
            {macroSplit.hasMacros && (
              <>
                <div className="h-full bg-[#9CC8BA]" style={{ width: `${macroSplit.p}%` }} />
                <div className="h-full bg-[#526369]" style={{ width: `${macroSplit.c}%` }} />
                <div className="h-full bg-[#2E373D]" style={{ width: `${macroSplit.f}%` }} />
              </>
            )}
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

        {/* Collapsible "What Should I Eat?" Protein Gap Filler */}
        {remainingProtein > 0 && proteinGapSuggestions.length > 0 && (
          <div
            data-testid="protein-gap-filler"
            className="pt-3 border-t border-white/[0.05] space-y-2.5"
          >
            <button
              type="button"
              onClick={() => setProteinGapOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[#9CC8BA] shrink-0" strokeWidth={1.5} />
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-[#F2F4F5]">Fill Protein Gap</span>
                  <span className="text-[11px] text-[#838D96] ml-2 tabular-nums">
                    {remainingProtein}g P left · {remainingCalories} kcal budget
                  </span>
                </div>
              </div>
              {proteinGapOpen ? (
                <ChevronUp className="w-4 h-4 text-[#838D96] shrink-0" strokeWidth={1.5} />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#838D96] shrink-0" strokeWidth={1.5} />
              )}
            </button>

            {proteinGapOpen && (
              <div className="space-y-1.5">
                {proteinGapSuggestions.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#0B0D0F] border border-[#1E2328] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">{item.name}</div>
                      <div className="text-[11px] text-[#838D96] tabular-nums mt-0.5">
                        <span className="text-[#9CC8BA] font-medium">+{item.proteinG}g P</span> ·{' '}
                        {item.calories} kcal · {item.efficiencyLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLogGapSuggestion(item)}
                      data-testid={`log-protein-suggestion-${item.id}`}
                      className="min-h-[34px] px-3 rounded-full bg-[#1E2328] border border-[#9CC8BA]/35 text-[11px] font-semibold text-[#9CC8BA] shrink-0 active:scale-95 transition"
                    >
                      + Log
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* "+ Add Meal" Button & Inline Form */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={openAddForm}
          data-testid="meals-add-btn"
          className="w-full min-h-[46px] rounded-2xl bg-[#1E2328] border border-[#9CC8BA]/30 text-sm font-semibold text-[#9CC8BA] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform duration-100 ease-out"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
          Add Meal
        </button>

        {formOpen && (
          <form
            onSubmit={handleSaveMeal}
            className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full bg-[#1E2328] text-[11px] font-medium text-[#9CC8BA] tabular-nums">
                {editingMealId ? `Editing Meal ${editingMealNumber}` : `Meal ${editingMealNumber}`}
              </span>
              <button
                type="button"
                onClick={closeForm}
                className="text-xs text-[#838D96] hover:text-white"
              >
                Cancel
              </button>
            </div>

            <input
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder={`Meal ${editingMealNumber} (e.g. Lunch — Dal Chawal)`}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm text-white placeholder:text-[#838D96]/60 focus:outline-none focus:border-[#9CC8BA]/50"
            />

            <div className="grid grid-cols-4 gap-2">
              <label className="space-y-1">
                <span className="block text-[10px] uppercase tracking-[0.12em] text-[#838D96] text-center">
                  Calories
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={formCal}
                  onChange={(e) => setFormCal(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[42px] px-2 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums text-center focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[10px] uppercase tracking-[0.12em] text-[#838D96] text-center">
                  Protein
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={formProt}
                  onChange={(e) => setFormProt(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[42px] px-2 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums text-center focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[10px] uppercase tracking-[0.12em] text-[#838D96] text-center">
                  Carbs
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={formCarbs}
                  onChange={(e) => setFormCarbs(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[42px] px-2 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums text-center focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[10px] uppercase tracking-[0.12em] text-[#838D96] text-center">
                  Fat
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={formFat}
                  onChange={(e) => setFormFat(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[42px] px-2 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums text-center focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={closeForm}
                className="min-h-[44px] rounded-xl bg-[#1E2328] text-xs font-medium text-[#838D96] active:scale-[0.98]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] text-xs font-semibold active:scale-[0.98]"
              >
                Save Meal
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Stored Meals List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
            LOGGED MEALS ({meals.length})
          </span>
          {meals.length > 0 && (
            <button
              type="button"
              onClick={handleUndoLast}
              className="text-xs text-[#838D96] hover:text-white inline-flex items-center gap-1"
            >
              <Undo2 className="w-3.5 h-3.5" strokeWidth={1.75} /> Undo last
            </button>
          )}
        </div>

        {meals.length === 0 ? (
          <div className="rounded-[20px] arc-card p-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center mx-auto">
              <Utensils className="w-4 h-4 text-[#838D96]" strokeWidth={1.5} />
            </div>
            <p className="text-xs text-[#838D96]">
              No meals logged yet for {selectedDate === todayIso ? 'today' : selectedDate}.
            </p>
            <button
              type="button"
              onClick={openAddForm}
              className="min-h-[36px] px-4 rounded-full bg-[#9CC8BA]/12 text-[#9CC8BA] border border-[#9CC8BA]/20 text-xs font-medium arc-press"
            >
              + Add Meal 1
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {meals.map((meal) => (
              <div
                key={meal.id}
                className="rounded-[20px] arc-card px-3.5 py-3 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="arc-pill-sage shrink-0 tabular-nums">
                      Meal {meal.mealNumber}
                    </span>
                    <span className="text-sm font-medium text-[#F2F4F5] truncate">{meal.name}</span>
                  </div>
                  <div className="text-xs text-[#838D96] tabular-nums">
                    {meal.calories} kcal · {meal.protein}g P · {meal.carbs}g C · {meal.fat}g F
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditForm(meal)}
                    aria-label={`Edit Meal ${meal.mealNumber}`}
                    className="w-9 h-9 rounded-xl bg-[#1E2328] flex items-center justify-center text-[#838D96] hover:text-[#F2F4F5] arc-press"
                  >
                    <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteMeal(meal.id)}
                    aria-label={`Delete Meal ${meal.mealNumber}`}
                    className="w-9 h-9 rounded-xl bg-[#1E2328] flex items-center justify-center text-[#838D96] hover:text-[#D95F5F] arc-press"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Connected Indian Meal Database */}
      <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
              INDIAN MEAL PRESETS
            </div>
            <div className="text-xs text-[#838D96] mt-0.5">
              Tap any item to log as Meal {meals.length + 1}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowCustomCreator((v) => !v)}
            className="min-h-[32px] px-2.5 rounded-full bg-[#1E2328] text-xs font-medium text-[#9CC8BA] inline-flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} /> Custom
          </button>
        </div>

        {/* Inline + Custom Preset Saver */}
        {showCustomCreator && (
          <div className="rounded-xl bg-[#0B0D0F] border border-[#1E2328] p-3 space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Preset name"
                className="col-span-2 min-h-[38px] px-3 rounded-lg bg-[#14181B] border border-[#1E2328] text-xs text-white placeholder:text-[#838D96]/60 focus:outline-none focus:border-[#9CC8BA]/50"
              />
              <select
                value={customCat}
                onChange={(e) => setCustomCat(e.target.value as MealPresetCategory)}
                className="min-h-[38px] px-2 rounded-lg bg-[#14181B] border border-[#1E2328] text-[11px] text-[#9CC8BA]"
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
                className="min-h-[36px] px-2 rounded-lg bg-[#14181B] border border-[#1E2328] text-xs text-white tabular-nums text-center"
              />
              <input
                type="number"
                inputMode="numeric"
                value={customP}
                onChange={(e) => setCustomP(e.target.value)}
                placeholder="P (g)"
                className="min-h-[36px] px-2 rounded-lg bg-[#14181B] border border-[#1E2328] text-xs text-white tabular-nums text-center"
              />
              <input
                type="number"
                inputMode="numeric"
                value={customC}
                onChange={(e) => setCustomC(e.target.value)}
                placeholder="C (g)"
                className="min-h-[36px] px-2 rounded-lg bg-[#14181B] border border-[#1E2328] text-xs text-white tabular-nums text-center"
              />
              <input
                type="number"
                inputMode="numeric"
                value={customF}
                onChange={(e) => setCustomF(e.target.value)}
                placeholder="F (g)"
                className="min-h-[36px] px-2 rounded-lg bg-[#14181B] border border-[#1E2328] text-xs text-white tabular-nums text-center"
              />
            </div>
            <button
              type="button"
              onClick={handleCreateCustomPreset}
              className="w-full min-h-[38px] rounded-lg bg-[#9CC8BA] text-[#0B0D0F] text-xs font-semibold active:scale-[0.98]"
            >
              Save Preset & Log Meal
            </button>
          </div>
        )}

        {/* Search + Category Pills */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#838D96] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={mealQuery}
            onChange={(e) => setMealQuery(e.target.value)}
            placeholder="Search meals..."
            className="w-full min-h-[40px] pl-9 pr-3.5 rounded-full bg-[#0B0D0F] border border-[#1E2328] text-xs text-white placeholder:text-[#838D96]/60 focus:outline-none focus:border-[#9CC8BA]/40"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {MEAL_PRESET_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setMealCategory(cat.id)}
              className={`min-h-[32px] px-3 rounded-full text-xs font-medium whitespace-nowrap transition ${
                mealCategory === cat.id
                  ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/30'
                  : 'bg-[#0B0D0F] text-[#838D96] border border-[#1E2328]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Preset Chips */}
        <div className="flex flex-wrap gap-2">
          {visibleMealPresets.length === 0 ? (
            <div className="w-full py-5 text-center text-xs text-[#838D96]">
              No presets match “{mealQuery}”. Use + Add Meal or + Custom above.
            </div>
          ) : (
            visibleMealPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleQuickAddPreset(preset)}
                className="px-3 py-2 rounded-xl bg-[#0B0D0F] border border-[#1E2328] hover:border-[#9CC8BA]/35 text-left active:scale-[0.98] transition-transform duration-100 ease-out"
              >
                <div className="text-xs font-medium text-white leading-tight">{preset.name}</div>
                <div className="text-[11px] text-[#838D96] tabular-nums mt-0.5">
                  {preset.calories} kcal · <span className="text-[#9CC8BA]">{preset.proteinG}g P</span> ·{' '}
                  {preset.carbsG}C · {preset.fatsG}F
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
