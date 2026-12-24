import {
  ActivityLevel,
  BodyMetric,
  Exercise,
  MuscleGroup,
  RecoveryEntry,
  RoutineDay,
  UserProfile,
  WorkoutSession,
  WorkoutSet,
} from '../types';

export const ACTIVITY_OPTIONS: {
  id: ActivityLevel;
  label: string;
  shortLabel: string;
  multiplier: number;
  description: string;
}[] = [
  { id: 'sedentary', label: 'Sedentary', shortLabel: 'Sedentary', multiplier: 1.2, description: 'Desk work, minimal daily movement' },
  { id: 'light', label: 'Light Activity', shortLabel: 'Light', multiplier: 1.375, description: '1–3 workouts/wk or light walking' },
  { id: 'moderate', label: 'Moderate Activity', shortLabel: 'Moderate', multiplier: 1.55, description: '3–5 workouts/wk + active days' },
  { id: 'high', label: 'High Activity', shortLabel: 'High', multiplier: 1.725, description: '6+ hard sessions/wk or active job' },
];

/**
 * Mifflin-St Jeor BMR equation (kcal/day)
 * Male:   (10 * weight_kg) + (6.25 * height_cm) - (5 * age) + 5
 * Female: (10 * weight_kg) + (6.25 * height_cm) - (5 * age) - 161
 */
export function calculateBMR(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: 'Male' | 'Female' = 'Male'
): number {
  if (!(weightKg > 0) || !(heightCm > 0) || !(age > 0)) return 0;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.max(0, Math.round(sex === 'Female' ? base - 161 : base + 5));
}

export function calculateTDEE(bmr: number, activityLevel: ActivityLevel = 'moderate'): number {
  if (!(bmr > 0)) return 0;
  const opt = ACTIVITY_OPTIONS.find((a) => a.id === activityLevel) || ACTIVITY_OPTIONS[2];
  return Math.round(bmr * opt.multiplier);
}

export interface GoalCalorieTargetResult {
  bmr: number;
  tdee: number;
  remainingKg: number;
  daysLeft: number;
  rawDailyTarget: number;
  safetyFloor: number;
  computedDailyTarget: number;
  dailyTarget: number;
  wasClampedToFloor: boolean;
  isCustomOverride: boolean;
}

/**
 * Computes the goal-aligned Daily Calorie Target required to reach targetWeightKg
 * by targetDate using Mifflin-St Jeor BMR & TDEE, with a biological safety floor:
 *   safetyFloor = Math.max(BMR, sex === 'Female' ? 1200 : 1500)
 */
export function calculateGoalDailyCalorieTarget(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: 'Male' | 'Female';
  activityLevel: ActivityLevel;
  targetWeightKg: number;
  targetDate?: string;
  todayIso: string;
  customDailyCalorieGoal?: number;
  useCustomOverride?: boolean;
}): GoalCalorieTargetResult {
  const bmr = calculateBMR(params.weightKg, params.heightCm, params.age, params.sex);
  const tdee = calculateTDEE(bmr, params.activityLevel);
  const remainingKg =
    params.weightKg > 0 && params.targetWeightKg > 0
      ? Math.max(0, params.weightKg - params.targetWeightKg)
      : 0;

  let daysLeft = 1;
  if (params.targetDate) {
    const targetObj = new Date(`${params.targetDate}T12:00:00`);
    const todayObj = new Date(`${params.todayIso}T12:00:00`);
    if (!Number.isNaN(targetObj.getTime()) && !Number.isNaN(todayObj.getTime())) {
      daysLeft = Math.max(1, Math.ceil((targetObj.getTime() - todayObj.getTime()) / 86400000));
    }
  }

  const safetyFloor = Math.max(bmr, params.sex === 'Female' ? 1200 : 1500);
  let rawDailyTarget = tdee;

  if (tdee > 0 && remainingKg > 0) {
    const totalKcalToLose = remainingKg * 7700;
    rawDailyTarget = Math.round(tdee - totalKcalToLose / daysLeft);
  } else if (tdee > 0 && params.targetWeightKg > params.weightKg && params.weightKg > 0) {
    const kgToGain = params.targetWeightKg - params.weightKg;
    const dailySurplus = Math.min(450, Math.round((kgToGain * 7700) / daysLeft));
    rawDailyTarget = tdee + dailySurplus;
  }

  const computedDailyTarget = tdee > 0 ? Math.max(safetyFloor, rawDailyTarget) : 0;
  const wasClampedToFloor = tdee > 0 && rawDailyTarget < safetyFloor;

  const isCustomOverride = Boolean(
    params.useCustomOverride && params.customDailyCalorieGoal && params.customDailyCalorieGoal >= 1000
  );
  const dailyTarget = isCustomOverride
    ? Math.max(safetyFloor, Math.round(params.customDailyCalorieGoal!))
    : computedDailyTarget;

  return {
    bmr,
    tdee,
    remainingKg,
    daysLeft,
    rawDailyTarget,
    safetyFloor,
    computedDailyTarget,
    dailyTarget,
    wasClampedToFloor,
    isCustomOverride,
  };
}

export interface BodyProfileResult {
  bmi: number;
  label: string;
  shortLabel: string;
  note: string;
}

/**
 * BMI-based Body Profile paired with estimated resting expenditure (BMR).
 * Explicitly frames guidance around BMI & energy balance rather than claiming BMR determines somatotype.
 */
export function getBodyProfile(weightKg: number, heightCm: number, bmr: number): BodyProfileResult {
  if (!(weightKg > 0) || !(heightCm > 0)) {
    return {
      bmi: 0,
      label: 'Profile Incomplete',
      shortLabel: 'Setup Needed',
      note: 'Enter your current height and weight to calculate BMI and resting BMR.',
    };
  }
  const heightM = heightCm / 100;
  const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;
  const bmrText = bmr > 0 ? ` (~${bmr.toLocaleString()} kcal resting BMR)` : '';

  if (bmi < 18.5) {
    return {
      bmi,
      label: 'Underweight / Lean Build',
      shortLabel: 'Lean Build',
      note: `BMI ${bmi}${bmrText}. A modest calorie surplus with progressive strength training supports healthy lean mass gain.`,
    };
  }
  if (bmi < 25) {
    return {
      bmi,
      label: 'Balanced / Maintenance',
      shortLabel: 'Balanced',
      note: `BMI ${bmi}${bmrText}. Well-positioned for body recomposition, strength progression, or a gentle cut.`,
    };
  }
  if (bmi < 30) {
    return {
      bmi,
      label: 'Overweight / Cutting Phase',
      shortLabel: 'Cutting Phase',
      note: `BMI ${bmi}${bmrText}. A steady 350–600 kcal daily deficit with high protein preserves muscle while leaning down.`,
    };
  }
  return {
    bmi,
    label: 'Obese / Fat-Loss Priority',
    shortLabel: 'Fat-Loss Priority',
    note: `BMI ${bmi}${bmrText}. Prioritizing sustainable daily deficit, steps, and resistance training drives strong early fat loss.`,
  };
}

export function calculateEpley1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export function calculateBrzycki1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  const denom = Math.max(0.25, 1.0278 - 0.0278 * Math.min(reps, 30));
  return Math.round((weightKg / denom) * 10) / 10;
}

export function calculateEstimated1RM(weightKg: number, reps: number): number {
  const epley = calculateEpley1RM(weightKg, reps);
  const brzycki = calculateBrzycki1RM(weightKg, reps);
  return Math.round(((epley + brzycki) / 2) * 10) / 10;
}

export function computeReadinessScore(input: {
  sleepHours: number;
  soreness: number;
  fatigue: number;
  stress: number;
  motivation: number;
  elbowJointComfort: number;
  painOrSymptoms: boolean;
}): { score: number; deloadRecommended: boolean } {
  const sleepScore = Math.min(10, Math.max(0, (input.sleepHours / 8) * 10));
  const sorenessScore = 11 - input.soreness;
  const fatigueScore = 11 - input.fatigue;
  const stressScore = 11 - input.stress;
  const raw =
    sleepScore * 0.25 +
    sorenessScore * 0.2 +
    fatigueScore * 0.2 +
    stressScore * 0.1 +
    input.motivation * 0.1 +
    input.elbowJointComfort * 0.15;

  let score = Math.round(Math.min(100, Math.max(5, raw * 10)));
  if (input.painOrSymptoms) {
    score = Math.min(score, 35);
  }
  const deloadRecommended =
    score < 55 || input.soreness >= 8 || input.fatigue >= 8 || input.elbowJointComfort <= 4 || input.painOrSymptoms;
  return { score, deloadRecommended };
}

export function getAutoAdjustedCalorieTarget(profile: UserProfile, currentWeightKg: number): number {
  if (!profile.autoAdjustCalories) return profile.dailyCalorieTarget;
  // Auto-adjust gently downward as weight drops (~12 kcal per kg lost, floor 1750 kcal)
  const lostKg = Math.max(0, profile.startingWeightKg - currentWeightKg);
  const adjusted = Math.round((profile.dailyCalorieTarget - lostKg * 10) / 25) * 25;
  return Math.max(1750, Math.min(profile.dailyCalorieTarget, adjusted));
}

export function getActiveStepTarget(profile: UserProfile, dateObj = new Date()): { target: number; modeLabel: string } {
  const day = dateObj.getDay(); // 0 Sun, 6 Sat
  const isWeekend =
    profile.stepModeOverride === 'weekend'
      ? true
      : profile.stepModeOverride === 'weekday'
      ? false
      : day === 0 || day === 6;

  const base = isWeekend ? profile.weekendStepTarget : profile.weekdayStepTarget;
  return {
    target: base + (profile.plateauStepBonus || 0),
    modeLabel: isWeekend ? 'Weekend Ramp' : 'Weekday Target',
  };
}

export function detectWeightPlateau(metrics: BodyMetric[]): { isPlateau: boolean; daysTracked: number; delta14d: number } {
  const sorted = [...metrics].filter((m) => !m.deleted && m.weightKg > 0).sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length < 4) return { isPlateau: false, daysTracked: sorted.length, delta14d: 0 };
  const latest = sorted[sorted.length - 1];
  const latestTime = new Date(latest.date).getTime();
  const fourteenDaysAgo = latestTime - 14 * 86400000;
  // Find the most recent weigh-in at or before 14 days ago (fallback to earliest)
  const atOrBefore = sorted.filter((m) => new Date(m.date).getTime() <= fourteenDaysAgo);
  const reference = atOrBefore.length > 0 ? atOrBefore[atOrBefore.length - 1] : sorted[0];
  const spanDays = Math.round((latestTime - new Date(reference.date).getTime()) / 86400000);
  const delta14d = Math.round((latest.weightKg - reference.weightKg) * 10) / 10;
  const isPlateau = spanDays >= 14 && delta14d > -0.25;
  return { isPlateau, daysTracked: spanDays, delta14d };
}

export interface WeightTrajectoryPoint {
  date: string;
  label: string;
  actualWeight?: number;
  rollingAvg7d?: number;
  targetWeight: number;
}

export function buildWeightTrajectory(profile: UserProfile, metrics: BodyMetric[]): WeightTrajectoryPoint[] {
  const sorted = [...metrics].filter((m) => !m.deleted && m.weightKg > 0).sort((a, b) => a.date.localeCompare(b.date));
  const startMs = new Date(profile.startDate || new Date().toISOString().slice(0, 10)).getTime();
  const fallbackTargetDate = new Date(startMs + 180 * 86400000).toISOString().slice(0, 10);
  const targetDateStr = profile.targetDate || fallbackTargetDate;
  const targetMs = new Date(targetDateStr).getTime();
  const totalSpanMs = Math.max(86400000, targetMs - startMs);
  const totalDrop = profile.startingWeightKg - profile.targetWeightKg;

  const calcTargetAt = (dateStr: string) => {
    const t = new Date(dateStr).getTime();
    const frac = Math.min(1, Math.max(0, (t - startMs) / totalSpanMs));
    return Math.round((profile.startingWeightKg - totalDrop * frac) * 10) / 10;
  };

  if (sorted.length === 0) {
    if (!(profile.startingWeightKg > 0)) return [];
    const todayStr = new Date().toISOString().slice(0, 10);
    return [
      {
        date: todayStr,
        label: todayStr.slice(5),
        actualWeight: profile.startingWeightKg,
        rollingAvg7d: profile.startingWeightKg,
        targetWeight: calcTargetAt(todayStr),
      },
      {
        date: targetDateStr,
        label: 'Goal',
        targetWeight: profile.targetWeightKg,
      },
    ];
  }

  const points: WeightTrajectoryPoint[] = sorted.map((m, idx) => {
    const mTime = new Date(m.date).getTime();
    const windowItems = sorted.slice(0, idx + 1).filter((x) => mTime - new Date(x.date).getTime() <= 7 * 86400000);
    const avg = windowItems.reduce((acc, item) => acc + item.weightKg, 0) / Math.max(1, windowItems.length);
    return {
      date: m.date,
      label: m.date.slice(5),
      actualWeight: m.weightKg,
      rollingAvg7d: Math.round(avg * 10) / 10,
      targetWeight: calcTargetAt(m.date),
    };
  });

  // Add future milestone point toward target date
  const lastDate = sorted[sorted.length - 1].date;
  if (lastDate < profile.targetDate) {
    points.push({
      date: profile.targetDate,
      label: 'Goal',
      targetWeight: profile.targetWeightKg,
    });
  }

  return points;
}

export const LB_PER_KG = 2.20462;

export function toDisplayWeight(kg: number, unit: 'kg' | 'lb' = 'kg'): number {
  if (!Number.isFinite(kg)) return 0;
  return unit === 'lb' ? Math.round(kg * LB_PER_KG * 10) / 10 : Math.round(kg * 10) / 10;
}

export function fromDisplayWeight(val: number, unit: 'kg' | 'lb' = 'kg'): number {
  if (!Number.isFinite(val)) return 0;
  return unit === 'lb' ? Math.round((val / LB_PER_KG) * 10) / 10 : Math.round(val * 10) / 10;
}

export interface TimeAwareGreeting {
  headline: string;
  whisper: string;
}

export function getTimeAwareGreeting(firstName: string, dateObj = new Date()): TimeAwareGreeting {
  const hour = dateObj.getHours();
  const name = firstName.trim() || 'Athlete';
  if (hour >= 4 && hour < 8) {
    return {
      headline: 'Early Morning',
      whisper: `Before the world wakes up, ${name}.`,
    };
  }
  if (hour >= 8 && hour < 12) {
    return {
      headline: 'Good Morning',
      whisper: 'One good decision sets the whole day.',
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      headline: 'Good Afternoon',
      whisper: 'Still time to make today count.',
    };
  }
  if (hour >= 17 && hour < 21) {
    return {
      headline: 'Good Evening',
      whisper: 'Finish what you started.',
    };
  }
  return {
    headline: 'Late Session',
    whisper: 'Respect the quiet hours.',
  };
}

export function didMissYesterday(workouts: WorkoutSession[], metrics: BodyMetric[]): boolean {
  if (workouts.length === 0 && metrics.length <= 1) return false;
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  const yesterdayIso = y.toISOString().slice(0, 10);

  const hasActivityOn = (iso: string) =>
    workouts.some((w) => !w.deleted && (w.completedAt || w.startedAt).slice(0, 10) === iso) ||
    metrics.some(
      (m) =>
        !m.deleted &&
        m.date === iso &&
        (m.weightKg > 0 || (m.steps ?? 0) > 0 || (m.caloriesConsumed ?? 0) > 0)
    );

  // Only show "Never miss twice." if yesterday had nothing logged and there's earlier history
  const hasOlderHistory =
    workouts.some((w) => !w.deleted && (w.completedAt || w.startedAt).slice(0, 10) < yesterdayIso) ||
    metrics.some((m) => !m.deleted && m.date < yesterdayIso);

  return hasOlderHistory && !hasActivityOn(yesterdayIso) && !hasActivityOn(todayIso);
}

export function getRealWorldTonnageEquivalents(tonnageKg: number): string[] {
  if (tonnageKg <= 0) return ['Active recovery session'];
  const cars = Math.max(0.1, Math.round((tonnageKg / 1500) * 10) / 10);
  const motorcycles = Math.max(0.1, Math.round((tonnageKg / 210) * 10) / 10);
  const pianos = Math.max(0.1, Math.round((tonnageKg / 350) * 10) / 10);
  return [
    `≈ ${cars} midsize ${cars === 1 ? 'car' : 'cars'}`,
    `≈ ${motorcycles} ${motorcycles === 1 ? 'motorcycle' : 'motorcycles'}`,
    `≈ ${pianos} grand ${pianos === 1 ? 'piano' : 'pianos'}`,
  ];
}

export function computeActiveStreak(workouts: WorkoutSession[], metrics: BodyMetric[]): number {
  const activeDates = new Set<string>();
  workouts.filter((w) => !w.deleted).forEach((w) => activeDates.add((w.completedAt || w.startedAt).slice(0, 10)));
  metrics
    .filter((m) => !m.deleted && (m.weightKg > 0 || (m.steps ?? 0) > 0 || (m.caloriesConsumed ?? 0) > 0))
    .forEach((m) => activeDates.add(m.date));

  if (activeDates.size === 0) return 0;
  const cursor = new Date();
  let streak = 0;
  // Allow streak starting today or yesterday if today not yet logged
  const todayIso = cursor.toISOString().slice(0, 10);
  if (!activeDates.has(todayIso)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDates.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function computeDailyWeightStats(metrics: BodyMetric[], selectedDate: string): {
  previousWeightKg: number | null;
  deltaFromPreviousKg: number | null;
  rollingAvg7dKg: number | null;
} {
  const valid = [...metrics]
    .filter((m) => !m.deleted && m.weightKg > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const current = valid.find((m) => m.date === selectedDate);
  const prior = valid.filter((m) => m.date < selectedDate);
  const prevEntry = prior.length > 0 ? prior[prior.length - 1] : null;

  const targetMs = new Date(selectedDate).getTime();
  const window7d = valid.filter((m) => {
    const diff = targetMs - new Date(m.date).getTime();
    return diff >= 0 && diff <= 6 * 86400000;
  });

  const rollingAvg7dKg =
    window7d.length > 0
      ? Math.round((window7d.reduce((s, x) => s + x.weightKg, 0) / window7d.length) * 10) / 10
      : null;

  const deltaFromPreviousKg =
    current && prevEntry ? Math.round((current.weightKg - prevEntry.weightKg) * 10) / 10 : null;

  return {
    previousWeightKg: prevEntry ? prevEntry.weightKg : null,
    deltaFromPreviousKg,
    rollingAvg7dKg,
  };
}

export function getCutProgressStats(profile: UserProfile, latestWeightKg: number) {
  const isGainGoal = profile.targetWeightKg > profile.startingWeightKg;
  const totalDelta = Math.max(0.1, Math.abs(profile.startingWeightKg - profile.targetWeightKg));
  const achieved = isGainGoal
    ? Math.round((latestWeightKg - profile.startingWeightKg) * 10) / 10
    : Math.round((profile.startingWeightKg - latestWeightKg) * 10) / 10;
  const remainingKg = Math.max(0, Math.round(Math.abs(latestWeightKg - profile.targetWeightKg) * 10) / 10);
  const pctComplete =
    profile.startingWeightKg > 0 && profile.targetWeightKg > 0
      ? Math.min(100, Math.max(0, Math.round((achieved / totalDelta) * 100)))
      : 0;

  const nowMs = Date.now();
  const targetMs = profile.targetDate ? new Date(profile.targetDate).getTime() : nowMs + 180 * 86400000;
  const weeksRemaining = Math.max(1, Math.round((targetMs - nowMs) / (7 * 86400000)));
  const requiredWeeklyRate = Math.round((remainingKg / weeksRemaining) * 100) / 100;

  return {
    totalToLose: totalDelta,
    lostSoFar: achieved,
    remainingKg,
    pctComplete,
    weeksRemaining,
    requiredWeeklyRate,
    isGainGoal,
  };
}

export interface PlateItem {
  weightKg: number;
  color: string;
  heightPct: number;
  thicknessPx: number;
}

const STANDARD_PLATES: PlateItem[] = [
  { weightKg: 25, color: '#A72D35', heightPct: 100, thicknessPx: 18 },
  { weightKg: 20, color: '#00A8CC', heightPct: 96, thicknessPx: 16 },
  { weightKg: 15, color: '#EAB308', heightPct: 86, thicknessPx: 14 },
  { weightKg: 10, color: '#1B8A5A', heightPct: 74, thicknessPx: 12 },
  { weightKg: 5, color: '#E2E8EC', heightPct: 60, thicknessPx: 10 },
  { weightKg: 2.5, color: '#7B8794', heightPct: 48, thicknessPx: 8 },
  { weightKg: 1.25, color: '#00D9FF', heightPct: 38, thicknessPx: 6 },
];

export function calculateBarbellPlates(
  targetTotalKg: number,
  barbellWeightKg = 20
): { platesPerSide: PlateItem[]; achievableKg: number; remainderKg: number } {
  const usable = Math.max(0, targetTotalKg - barbellWeightKg);
  let remainingPerSide = usable / 2;
  const platesPerSide: PlateItem[] = [];

  for (const plate of STANDARD_PLATES) {
    while (remainingPerSide >= plate.weightKg - 0.001) {
      platesPerSide.push(plate);
      remainingPerSide = Math.round((remainingPerSide - plate.weightKg) * 100) / 100;
    }
  }

  const sideSum = platesPerSide.reduce((s, p) => s + p.weightKg, 0);
  const achievableKg = Math.round((barbellWeightKg + sideSum * 2) * 100) / 100;
  const remainderKg = Math.round((targetTotalKg - achievableKg) * 100) / 100;

  return { platesPerSide, achievableKg, remainderKg };
}

export type HeatmapMode = 'volume' | 'frequency' | 'recovery' | 'historical';

export interface MuscleTelemetry {
  muscle: MuscleGroup;
  label: string;
  setsRecent: number;
  setsAllTime: number;
  volumeRecentKg: number;
  sessionsRecent: number;
  hoursSinceLastTrained: number | null;
  recoveryPct: number;
  intensityScore: number; // 0..100 for current heatmap mode
}

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  front_delts: 'Front Delts',
  lateral_delts: 'Side Delts',
  rear_delts: 'Rear Delts',
  biceps: 'Biceps',
  brachialis: 'Brachialis',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  back: 'Back / Lats',
};

export const ALL_MUSCLES: MuscleGroup[] = [
  'chest',
  'front_delts',
  'lateral_delts',
  'rear_delts',
  'biceps',
  'brachialis',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'back',
];

export interface DailyMuscleExerciseHit {
  exerciseId: string;
  exerciseName: string;
  role: 'primary' | 'secondary';
  sets: number;
}

export interface DailyTargetMuscleSummary {
  isRecoveryDay: boolean;
  primary: MuscleGroup[];
  secondary: MuscleGroup[];
  setsByMuscle: Partial<Record<MuscleGroup, number>>;
  exercisesByMuscle: Partial<Record<MuscleGroup, DailyMuscleExerciseHit[]>>;
}

export function getTargetMusclesForDay(
  day: RoutineDay | undefined,
  exerciseLibrary: Exercise[]
): DailyTargetMuscleSummary {
  if (!day || day.exercises.length === 0) {
    return {
      isRecoveryDay: true,
      primary: [],
      secondary: [],
      setsByMuscle: {},
      exercisesByMuscle: {},
    };
  }

  const exMap = new Map(exerciseLibrary.map((e) => [e.id, e]));
  const primarySet = new Set<MuscleGroup>();
  const secondarySet = new Set<MuscleGroup>();
  const setsByMuscle: Partial<Record<MuscleGroup, number>> = {};
  const exercisesByMuscle: Partial<Record<MuscleGroup, DailyMuscleExerciseHit[]>> = {};

  const recordHit = (muscle: MuscleGroup, ex: Exercise, role: 'primary' | 'secondary', sets: number) => {
    setsByMuscle[muscle] = (setsByMuscle[muscle] || 0) + sets;
    const list = exercisesByMuscle[muscle] || [];
    const existing = list.find((item) => item.exerciseId === ex.id);
    if (existing) {
      existing.sets += sets;
      if (role === 'primary') existing.role = 'primary';
    } else {
      list.push({ exerciseId: ex.id, exerciseName: ex.name, role, sets });
    }
    exercisesByMuscle[muscle] = list;
  };

  for (const cfg of day.exercises) {
    const ex = exMap.get(cfg.exerciseId);
    if (!ex) continue;
    ex.primaryMuscles.forEach((m) => {
      primarySet.add(m);
      recordHit(m, ex, 'primary', cfg.targetSets);
    });
    ex.secondaryMuscles.forEach((m) => {
      secondarySet.add(m);
      recordHit(m, ex, 'secondary', cfg.targetSets);
    });
  }

  // Primary takes visual precedence when a muscle is both primary & secondary across exercises
  primarySet.forEach((m) => secondarySet.delete(m));

  return {
    isRecoveryDay: false,
    primary: Array.from(primarySet),
    secondary: Array.from(secondarySet),
    setsByMuscle,
    exercisesByMuscle,
  };
}

export function getTrainedMusclesForSession(
  completedSets: WorkoutSet[],
  exerciseLibrary: Exercise[]
): DailyTargetMuscleSummary {
  const workingSets = completedSets.filter((s) => !s.deleted && s.completed && s.setType !== 'warmup');
  if (workingSets.length === 0) {
    return {
      isRecoveryDay: true,
      primary: [],
      secondary: [],
      setsByMuscle: {},
      exercisesByMuscle: {},
    };
  }

  const exMap = new Map(exerciseLibrary.map((e) => [e.id, e]));
  const countByExercise = new Map<string, number>();
  for (const s of workingSets) {
    countByExercise.set(s.exerciseId, (countByExercise.get(s.exerciseId) || 0) + 1);
  }

  const primarySet = new Set<MuscleGroup>();
  const secondarySet = new Set<MuscleGroup>();
  const setsByMuscle: Partial<Record<MuscleGroup, number>> = {};
  const exercisesByMuscle: Partial<Record<MuscleGroup, DailyMuscleExerciseHit[]>> = {};

  const recordHit = (muscle: MuscleGroup, ex: Exercise, role: 'primary' | 'secondary', sets: number) => {
    setsByMuscle[muscle] = (setsByMuscle[muscle] || 0) + sets;
    const list = exercisesByMuscle[muscle] || [];
    list.push({ exerciseId: ex.id, exerciseName: ex.name, role, sets });
    exercisesByMuscle[muscle] = list;
  };

  for (const [exId, setCount] of countByExercise.entries()) {
    const ex = exMap.get(exId);
    if (!ex) continue;
    ex.primaryMuscles.forEach((m) => {
      primarySet.add(m);
      recordHit(m, ex, 'primary', setCount);
    });
    ex.secondaryMuscles.forEach((m) => {
      secondarySet.add(m);
      recordHit(m, ex, 'secondary', setCount);
    });
  }

  primarySet.forEach((m) => secondarySet.delete(m));

  return {
    isRecoveryDay: false,
    primary: Array.from(primarySet),
    secondary: Array.from(secondarySet),
    setsByMuscle,
    exercisesByMuscle,
  };
}

export function computeMuscleHeatmap(
  mode: HeatmapMode,
  workouts: WorkoutSession[],
  sets: WorkoutSet[],
  exercises: Exercise[],
  latestRecovery?: RecoveryEntry
): Record<MuscleGroup, MuscleTelemetry> {
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const workoutMap = new Map(workouts.filter((w) => !w.deleted).map((w) => [w.id, w]));
  const nowMs = Date.now();
  const recentWindowMs = 8 * 86400000; // 1 ARC 616 microcycle (8 days)

  const acc = {} as Record<
    MuscleGroup,
    {
      setsRecent: number;
      setsAllTime: number;
      volumeRecentKg: number;
      recentWorkoutIds: Set<string>;
      lastTrainedMs: number | null;
    }
  >;

  for (const m of ALL_MUSCLES) {
    acc[m] = {
      setsRecent: 0,
      setsAllTime: 0,
      volumeRecentKg: 0,
      recentWorkoutIds: new Set(),
      lastTrainedMs: null,
    };
  }

  for (const s of sets) {
    if (s.deleted || !s.completed || s.setType === 'warmup') continue;
    const workout = workoutMap.get(s.workoutId);
    if (!workout) continue;
    const ex = exMap.get(s.exerciseId);
    if (!ex) continue;

    const completedMs = new Date(workout.completedAt || workout.startedAt).getTime();
    const isRecent = nowMs - completedMs <= recentWindowMs;

    const applyMuscle = (m: MuscleGroup, weight: number) => {
      const bucket = acc[m];
      if (!bucket) return;
      bucket.setsAllTime += weight;
      if (isRecent) {
        bucket.setsRecent += weight;
        bucket.volumeRecentKg += s.volumeKg * weight;
        bucket.recentWorkoutIds.add(workout.id);
      }
      if (bucket.lastTrainedMs === null || completedMs > bucket.lastTrainedMs) {
        bucket.lastTrainedMs = completedMs;
      }
    };

    ex.primaryMuscles.forEach((m) => applyMuscle(m, 1));
    ex.secondaryMuscles.forEach((m) => applyMuscle(m, 0.5));
  }

  const maxAllTime = Math.max(12, ...ALL_MUSCLES.map((m) => acc[m].setsAllTime));
  const sorenessPenalty = latestRecovery ? Math.max(0, (latestRecovery.soreness - 4) * 5) : 0;

  const result = {} as Record<MuscleGroup, MuscleTelemetry>;
  for (const m of ALL_MUSCLES) {
    const b = acc[m];
    const hoursSince = b.lastTrainedMs !== null ? Math.max(0, Math.round((nowMs - b.lastTrainedMs) / 3600000)) : null;
    const recoveryPct =
      hoursSince === null
        ? 100
        : Math.max(15, Math.min(100, Math.round((hoursSince / 64) * 100 - sorenessPenalty)));

    let intensityScore = 0;
    if (mode === 'volume') {
      intensityScore = Math.min(100, Math.round((b.setsRecent / 14) * 100));
    } else if (mode === 'frequency') {
      intensityScore = Math.min(100, Math.round((b.recentWorkoutIds.size / 3) * 100));
    } else if (mode === 'recovery') {
      // Higher score = more fatigued / needs recovery so map highlights hot spots
      intensityScore = 100 - recoveryPct;
    } else {
      intensityScore = Math.min(100, Math.round((b.setsAllTime / maxAllTime) * 100));
    }

    result[m] = {
      muscle: m,
      label: MUSCLE_LABELS[m],
      setsRecent: Math.round(b.setsRecent * 10) / 10,
      setsAllTime: Math.round(b.setsAllTime * 10) / 10,
      volumeRecentKg: Math.round(b.volumeRecentKg),
      sessionsRecent: b.recentWorkoutIds.size,
      hoursSinceLastTrained: hoursSince,
      recoveryPct,
      intensityScore,
    };
  }

  return result;
}

export interface ArmBalanceMetric {
  key: string;
  label: string;
  plannedSets: number;
  loggedSets: number;
  color: string;
}

export function computeArmBalance(
  routines: RoutineDay[],
  sets: WorkoutSet[],
  exercises: Exercise[],
  workouts: WorkoutSession[],
  cycleFilter?: number
): ArmBalanceMetric[] {
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const categories = [
    { key: 'triceps', label: 'Triceps', color: '#9CC8BA' },
    { key: 'biceps', label: 'Biceps', color: '#7AA699' },
    { key: 'brachialis', label: 'Brachialis', color: '#5D8078' },
    { key: 'forearms', label: 'Forearms', color: '#4A555E' },
    { key: 'lateral_delts', label: 'Side Delts', color: '#838D96' },
  ];

  const planned: Record<string, number> = { triceps: 0, biceps: 0, brachialis: 0, forearms: 0, lateral_delts: 0 };
  const logged: Record<string, number> = { triceps: 0, biceps: 0, brachialis: 0, forearms: 0, lateral_delts: 0 };

  const classify = (ex: Exercise): string[] => {
    const hits: string[] = [];
    if (ex.armSpecializationTag === 'triceps_long' || ex.armSpecializationTag === 'triceps_lateral' || ex.primaryMuscles.includes('triceps')) {
      hits.push('triceps');
    }
    if (ex.armSpecializationTag === 'biceps_peak' || ex.armSpecializationTag === 'biceps_thickness' || ex.primaryMuscles.includes('biceps')) {
      hits.push('biceps');
    }
    if (ex.armSpecializationTag === 'brachialis' || ex.primaryMuscles.includes('brachialis')) {
      hits.push('brachialis');
    }
    if (ex.armSpecializationTag === 'forearms' || ex.primaryMuscles.includes('forearms')) {
      hits.push('forearms');
    }
    if (ex.armSpecializationTag === 'lateral_delts' || ex.primaryMuscles.includes('lateral_delts')) {
      hits.push('lateral_delts');
    }
    return hits;
  };

  for (const r of routines) {
    for (const cfg of r.exercises) {
      const ex = exMap.get(cfg.exerciseId);
      if (!ex) continue;
      classify(ex).forEach((k) => {
        planned[k] += cfg.targetSets;
      });
    }
  }

  const latestCycle = cycleFilter ?? Math.max(1, ...workouts.filter((w) => !w.deleted).map((w) => w.cycleNumber));
  const cycleWorkoutIds = new Set(
    workouts.filter((w) => !w.deleted && w.cycleNumber === latestCycle).map((w) => w.id)
  );

  for (const s of sets) {
    if (s.deleted || !s.completed || s.setType === 'warmup') continue;
    if (!cycleWorkoutIds.has(s.workoutId)) continue;
    const ex = exMap.get(s.exerciseId);
    if (!ex) continue;
    classify(ex).forEach((k) => {
      logged[k] += 1;
    });
  }

  return categories.map((c) => ({
    key: c.key,
    label: c.label,
    plannedSets: planned[c.key],
    loggedSets: logged[c.key],
    color: c.color,
  }));
}

export interface ExerciseComparisonDelta {
  previousWeightKg: number | null;
  previousReps: number | null;
  previousVolumeKg: number | null;
  weightDelta: number;
  repDelta: number;
  volumeDelta: number;
  hasPrevious: boolean;
}

export function getPreviousExerciseDelta(
  exerciseId: string,
  currentSets: WorkoutSet[],
  historicalSets: WorkoutSet[],
  workouts: WorkoutSession[],
  excludeWorkoutId?: string
): ExerciseComparisonDelta {
  const validWorkouts = workouts
    .filter((w) => !w.deleted && w.id !== excludeWorkoutId)
    .sort((a, b) => (b.completedAt || b.startedAt).localeCompare(a.completedAt || a.startedAt));

  let prevSets: WorkoutSet[] = [];
  for (const w of validWorkouts) {
    const found = historicalSets.filter(
      (s) => !s.deleted && s.workoutId === w.id && s.exerciseId === exerciseId && s.completed && s.setType !== 'warmup'
    );
    if (found.length > 0) {
      prevSets = found;
      break;
    }
  }

  if (prevSets.length === 0) {
    return {
      previousWeightKg: null,
      previousReps: null,
      previousVolumeKg: null,
      weightDelta: 0,
      repDelta: 0,
      volumeDelta: 0,
      hasPrevious: false,
    };
  }

  const prevBest = prevSets.reduce((best, s) => (s.weightKg > best.weightKg || (s.weightKg === best.weightKg && s.reps > best.reps) ? s : best), prevSets[0]);
  const prevVol = prevSets.reduce((acc, s) => acc + s.volumeKg, 0);

  const curWorking = currentSets.filter((s) => s.completed && s.setType !== 'warmup');
  const curPool = curWorking.length > 0 ? curWorking : currentSets;
  const curBest = curPool.length > 0
    ? curPool.reduce((best, s) => (s.weightKg > best.weightKg || (s.weightKg === best.weightKg && s.reps > best.reps) ? s : best), curPool[0])
    : null;
  const curVol = curWorking.reduce((acc, s) => acc + s.volumeKg, 0);

  return {
    previousWeightKg: prevBest.weightKg,
    previousReps: prevBest.reps,
    previousVolumeKg: Math.round(prevVol),
    weightDelta: curBest ? Math.round((curBest.weightKg - prevBest.weightKg) * 10) / 10 : 0,
    repDelta: curBest ? curBest.reps - prevBest.reps : 0,
    volumeDelta: Math.round(curVol - prevVol),
    hasPrevious: true,
  };
}

export interface CycleSummaryStats {
  cycleNumber: number;
  sessionsCount: number;
  totalTonnageKg: number;
  totalHardSets: number;
  avgRpe: number;
  avgDurationMin: number;
  prCount: number;
  muscleSets: Record<string, number>;
}

export function computeCycleStats(
  cycleNumber: number,
  workouts: WorkoutSession[],
  sets: WorkoutSet[],
  exercises: Exercise[]
): CycleSummaryStats {
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const cycleWorkouts = workouts.filter((w) => !w.deleted && w.cycleNumber === cycleNumber);
  const ids = new Set(cycleWorkouts.map((w) => w.id));
  const cycleSets = sets.filter((s) => !s.deleted && s.completed && s.setType !== 'warmup' && ids.has(s.workoutId));

  const totalTonnageKg = Math.round(cycleSets.reduce((acc, s) => acc + s.volumeKg, 0));
  const totalHardSets = cycleSets.length;
  const rpeValues = cycleSets.filter((s) => s.rpe > 0).map((s) => s.rpe);
  const avgRpe = rpeValues.length > 0 ? Math.round((rpeValues.reduce((a, b) => a + b, 0) / rpeValues.length) * 10) / 10 : 0;
  const trainingWorkouts = cycleWorkouts.filter((w) => !w.isRecoverySession);
  const avgDurationMin =
    trainingWorkouts.length > 0
      ? Math.round(trainingWorkouts.reduce((a, b) => a + b.durationMinutes, 0) / trainingWorkouts.length)
      : 0;
  const prCount = cycleWorkouts.reduce((a, b) => a + (b.prCount || 0), 0);

  const muscleSets: Record<string, number> = {
    Chest: 0,
    Back: 0,
    Quads: 0,
    Hamstrings: 0,
    Delts: 0,
    Arms: 0,
    Core: 0,
  };

  for (const s of cycleSets) {
    const ex = exMap.get(s.exerciseId);
    if (!ex) continue;
    const p = ex.primaryMuscles;
    if (p.includes('chest')) muscleSets.Chest += 1;
    if (p.includes('back')) muscleSets.Back += 1;
    if (p.includes('quads')) muscleSets.Quads += 1;
    if (p.includes('hamstrings') || p.includes('glutes')) muscleSets.Hamstrings += 1;
    if (p.includes('front_delts') || p.includes('lateral_delts') || p.includes('rear_delts')) muscleSets.Delts += 1;
    if (p.includes('biceps') || p.includes('triceps') || p.includes('brachialis') || p.includes('forearms')) muscleSets.Arms += 1;
    if (p.includes('abs') || p.includes('obliques')) muscleSets.Core += 1;
  }

  return {
    cycleNumber,
    sessionsCount: cycleWorkouts.length,
    totalTonnageKg,
    totalHardSets,
    avgRpe,
    avgDurationMin,
    prCount,
    muscleSets,
  };
}

export function computeDietComparison(profile: UserProfile) {
  const baselineProtein = profile.dietTemplate.reduce((s, m) => s + m.proteinGrams, 0);
  const baselineCalories = profile.dietTemplate.reduce((s, m) => s + m.calories, 0);
  const baselineCarbs = profile.dietTemplate.reduce((s, m) => s + m.carbsGrams, 0);
  const baselineFat = profile.dietTemplate.reduce((s, m) => s + m.fatGrams, 0);

  const enabledSwaps = profile.dietSwaps.filter((s) => s.enabled);
  const swapProteinDelta = enabledSwaps.reduce((s, x) => s + x.proteinDelta, 0);
  const swapCalorieDelta = enabledSwaps.reduce((s, x) => s + x.calorieDelta, 0);

  return {
    baselineProtein,
    baselineCalories,
    baselineCarbs,
    baselineFat,
    optimizedProtein: Math.max(0, baselineProtein + swapProteinDelta),
    optimizedCalories: Math.max(0, baselineCalories + swapCalorieDelta),
    swapProteinDelta,
    swapCalorieDelta,
  };
}
