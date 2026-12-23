import {
  BodyMetric,
  DayVerdict,
  DayVerdictLabel,
  Exercise,
  RecoveryEntry,
  UserProfile,
  WorkoutSession,
  WorkoutSet,
} from '../types';
import {
  calculateBMR,
  calculateTDEE,
  getActiveStepTarget,
  getAutoAdjustedCalorieTarget,
  getRealWorldTonnageEquivalents,
  toDisplayWeight,
} from './calculations';

export interface DailyCheckInSnapshot {
  steps?: number;
  calories?: number;
  caloriesConsumed?: number;
  proteinG?: number;
  proteinGrams?: number;
  carbsG?: number;
  fatsG?: number;
  sleepStart?: string;
  sleepEnd?: string;
  sleepMinutes?: number;
}

export interface DayVerdictTargets {
  tdee: number;
  calorieCeiling: number;
  proteinTarget: number;
  stepTarget: number;
  sleepTargetMinutes?: number;
}

/**
 * Calculates total sleep duration in minutes from 24h "HH:mm" strings.
 * Handles overnight wrap cleanly (e.g., "23:30" -> "06:45" = 435 min).
 */
export function calculateSleepMinutes(startHHMM?: string, endHHMM?: string): number {
  if (!startHHMM || !endHHMM) return 0;
  const startMatch = /^(\d{1,2}):(\d{2})$/.exec(startHHMM.trim());
  const endMatch = /^(\d{1,2}):(\d{2})$/.exec(endHHMM.trim());
  if (!startMatch || !endMatch) return 0;

  const sh = parseInt(startMatch[1], 10);
  const sm = parseInt(startMatch[2], 10);
  const eh = parseInt(endMatch[1], 10);
  const em = parseInt(endMatch[2], 10);

  if (sh < 0 || sh > 23 || eh < 0 || eh > 23 || sm < 0 || sm > 59 || em < 0 || em > 59) {
    return 0;
  }

  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  let diff = endTotal - startTotal;
  if (diff <= 0) {
    diff += 24 * 60;
  }
  return diff;
}

export function formatSleepDuration(minutes?: number): string {
  if (!minutes || minutes <= 0) return '—';
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (mins === 0) return `${hrs}h 00m`;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

function parseHHMMToMinutes(hhmm?: string): number | null {
  if (!hhmm) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function formatClockFromMinutes(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function averageSleepTimeClock(times: string[], isBedtime: boolean): string {
  const mins = times
    .map(parseHHMMToMinutes)
    .filter((v): v is number => v !== null)
    .map((m) => (isBedtime && m < 12 * 60 ? m + 1440 : m));
  if (mins.length === 0) return '—';
  const avg = mins.reduce((a, b) => a + b, 0) / mins.length;
  return formatClockFromMinutes(avg);
}

/**
 * Deterministic daily verdict engine (0–100) across Calories/Deficit, Protein, Steps & Sleep.
 */
export function generateDayVerdict(
  checkin: DailyCheckInSnapshot,
  targets: DayVerdictTargets
): DayVerdict {
  const steps = checkin.steps ?? 0;
  const calories = checkin.calories ?? checkin.caloriesConsumed ?? 0;
  const protein = checkin.proteinG ?? checkin.proteinGrams ?? 0;
  const sleepMin =
    checkin.sleepMinutes && checkin.sleepMinutes > 0
      ? checkin.sleepMinutes
      : calculateSleepMinutes(checkin.sleepStart, checkin.sleepEnd);

  const sleepTarget = targets.sleepTargetMinutes || 450; // 7h 30m default
  const calGoal = targets.calorieCeiling > 0 ? targets.calorieCeiling : targets.tdee > 0 ? targets.tdee - 400 : 2000;
  const protGoal = targets.proteinTarget > 0 ? targets.proteinTarget : 150;
  const stepGoal = targets.stepTarget > 0 ? targets.stepTarget : 8000;

  let loggedPillars = 0;
  let earnedPoints = 0;
  let possiblePoints = 0;

  const wins: string[] = [];
  const gaps: string[] = [];

  // 1. Energy / Calorie discipline (25 pts)
  if (calories > 0) {
    loggedPillars++;
    possiblePoints += 25;
    const diff = calories - calGoal;
    if (diff <= 100 && calories >= calGoal * 0.65) {
      earnedPoints += 25;
      wins.push('energy target hit');
    } else if (diff <= 250 && calories >= calGoal * 0.55) {
      earnedPoints += 18;
    } else if (diff <= 450) {
      earnedPoints += 10;
      gaps.push(`calories ran +${Math.round(diff)} kcal over ceiling`);
    } else {
      earnedPoints += 4;
      gaps.push(`calories exceeded target by +${Math.round(diff)} kcal`);
    }
  }

  // 2. Protein compliance (25 pts)
  if (protein > 0) {
    loggedPillars++;
    possiblePoints += 25;
    const ratio = protein / protGoal;
    if (ratio >= 0.95) {
      earnedPoints += 25;
      wins.push(`${Math.round(protein)}g protein locked in`);
    } else if (ratio >= 0.8) {
      earnedPoints += 19;
    } else if (ratio >= 0.65) {
      earnedPoints += 12;
      gaps.push(`protein fell short at ${Math.round(protein)}g`);
    } else {
      earnedPoints += 5;
      gaps.push(`protein was low (${Math.round(protein)}g vs ${protGoal}g)`);
    }
  }

  // 3. Steps output (25 pts)
  if (steps > 0) {
    loggedPillars++;
    possiblePoints += 25;
    const ratio = steps / stepGoal;
    if (ratio >= 1.0) {
      earnedPoints += 25;
      wins.push(`${steps.toLocaleString()} steps cleared`);
    } else if (ratio >= 0.8) {
      earnedPoints += 19;
    } else if (ratio >= 0.6) {
      earnedPoints += 12;
      gaps.push(`steps finished at ${steps.toLocaleString()}`);
    } else {
      earnedPoints += 5;
      gaps.push(`movement stayed light (${steps.toLocaleString()} steps)`);
    }
  }

  // 4. Sleep duration (25 pts)
  const severeSleepDebt = sleepMin > 0 && sleepMin < 360; // < 6h
  if (sleepMin > 0) {
    loggedPillars++;
    possiblePoints += 25;
    if (sleepMin >= sleepTarget - 15) {
      earnedPoints += 25;
      wins.push(`${formatSleepDuration(sleepMin)} sleep banked`);
    } else if (sleepMin >= 390) {
      // 6h 30m+
      earnedPoints += 19;
    } else if (sleepMin >= 360) {
      // 6h+
      earnedPoints += 12;
      gaps.push(`sleep was trimmed to ${formatSleepDuration(sleepMin)}`);
    } else {
      earnedPoints += 5;
      gaps.push(`${formatSleepDuration(sleepMin)} sleep created recovery debt`);
    }
  }

  if (loggedPillars === 0) {
    return {
      label: 'Partial Log',
      score: 0,
      summary: 'Enter steps, nutrition, or sleep to generate tonight’s biometric verdict.',
    };
  }

  const normalizedScore = Math.round((earnedPoints / Math.max(1, possiblePoints)) * 100);
  // Slight completeness weighting if only 1 pillar logged
  const score = loggedPillars === 1 ? Math.min(normalizedScore, 72) : normalizedScore;

  let label: DayVerdictLabel;
  if (loggedPillars < 2) {
    label = 'Partial Log';
  } else if (severeSleepDebt && score >= 45) {
    label = 'Recovery Debt';
  } else if (score >= 82) {
    label = 'Locked In';
  } else if (score >= 65) {
    label = 'Solid Day';
  } else {
    label = 'Reset Tomorrow';
  }

  let summary = '';
  if (label === 'Partial Log') {
    summary = `Logged ${loggedPillars} metric so far — add nutrition and sleep to complete your daily verdict.`;
  } else if (label === 'Locked In') {
    const highlight = wins.slice(0, 2).join(' and ');
    summary = highlight
      ? `Clean execution across the board — ${highlight}.`
      : 'All core biometric targets aligned cleanly today.';
  } else if (label === 'Recovery Debt') {
    summary =
      wins.length > 0
        ? `Strong daytime discipline (${wins[0]}), but ${formatSleepDuration(sleepMin)} sleep puts recovery first tonight.`
        : `Short sleep (${formatSleepDuration(sleepMin)}) raises fatigue — prioritize an earlier sleep window tonight.`;
  } else if (label === 'Solid Day') {
    summary =
      gaps.length > 0
        ? `Steady momentum overall; tightening where ${gaps[0]} turns this into a locked-in day.`
        : 'Consistent execution across nutrition, movement, and recovery.';
  } else {
    summary =
      gaps.length > 0
        ? `Off-target today as ${gaps[0]} — close the loop cleanly and reset first thing tomorrow.`
        : 'High-friction day — protect sleep tonight and come back sharp tomorrow.';
  }

  return { label, score, summary };
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return toIsoDate(d);
}

function scoreToGrade(score: number, hasData: boolean): string {
  if (!hasData) return '—';
  if (score >= 92) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 78) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C+';
  if (score >= 50) return 'C';
  return 'D';
}

function getEffectiveSleepMinutes(m: BodyMetric, recMap: Map<string, RecoveryEntry>): number {
  if (m.sleepMinutes && m.sleepMinutes > 0) return m.sleepMinutes;
  const calc = calculateSleepMinutes(m.sleepStart, m.sleepEnd);
  if (calc > 0) return calc;
  const rec = recMap.get(m.date);
  if (rec && rec.sleepHours > 0) return Math.round(rec.sleepHours * 60);
  return 0;
}

export interface WeeklyReviewData {
  startDate: string;
  endDate: string;
  rangeLabel: string;
  unit: 'kg' | 'lb';
  hasData: boolean;
  // Slide 1: Week at a Glance
  workoutsCompleted: number;
  avgSteps: number;
  avgSleepMinutes: number;
  daysLogged: number;
  // Slide 2: Energy Balance & Weight Trend
  avgDailyDeficit: number; // signed: negative = deficit
  startWeightDisplay: number | null;
  endWeightDisplay: number | null;
  weightDeltaDisplay: number | null;
  deficitDaysCount: number;
  weightSparkline: { label: string; weight: number }[];
  // Slide 3: Strength & Volume
  totalTonnageDisplay: number;
  tonnageEquivalent: string;
  totalHardSets: number;
  prCount: number;
  // Slide 4: Sleep & Recovery Rhythm
  avgBedtime: string;
  avgWakeTime: string;
  shortestSleepMinutes: number;
  longestSleepMinutes: number;
  sleepNightsLogged: number;
  // Slide 5: Macro & Step Consistency
  proteinHitDays: number;
  proteinLoggedDays: number;
  avgCalories: number;
  avgProteinG: number;
  avgCarbsG: number;
  avgFatsG: number;
  peakStepDay: { date: string; steps: number } | null;
  // Slide 6: Sunday Verdict
  score: number;
  grade: string;
  topWin: string;
  nextFocus: string;
  summary: string;
}

export function buildWeeklyReview(
  endDate: string,
  checkins: BodyMetric[],
  workouts: WorkoutSession[],
  profile: UserProfile,
  recoveryLog: RecoveryEntry[] = []
): WeeklyReviewData {
  const unit = profile.defaultUnit || 'kg';
  const startDate = shiftIsoDate(endDate, -6);

  const fmtShort = (iso: string) => {
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const recMap = new Map(recoveryLog.filter((r) => !r.deleted).map((r) => [r.date, r]));

  const weekCheckins = checkins
    .filter((m) => !m.deleted && m.date >= startDate && m.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  const weekWorkouts = workouts.filter((w) => {
    if (w.deleted) return false;
    const d = (w.completedAt || w.startedAt).slice(0, 10);
    return d >= startDate && d <= endDate;
  });

  const activeWeightKg =
    [...weekCheckins].reverse().find((m) => m.weightKg > 0)?.weightKg || profile.startingWeightKg;
  const bmr = calculateBMR(
    activeWeightKg,
    profile.heightCm,
    profile.age || 25,
    profile.sex === 'Female' ? 'Female' : 'Male'
  );
  const tdee = calculateTDEE(bmr, profile.activityLevel || 'moderate');

  // Slide 1
  const workoutsCompleted = weekWorkouts.length;
  const stepEntries = weekCheckins.filter((m) => (m.steps ?? 0) > 0);
  const avgSteps =
    stepEntries.length > 0
      ? Math.round(stepEntries.reduce((s, m) => s + (m.steps || 0), 0) / stepEntries.length)
      : 0;

  const sleepEntries = weekCheckins
    .map((m) => ({ m, mins: getEffectiveSleepMinutes(m, recMap) }))
    .filter((x) => x.mins > 0);
  const avgSleepMinutes =
    sleepEntries.length > 0
      ? Math.round(sleepEntries.reduce((s, x) => s + x.mins, 0) / sleepEntries.length)
      : 0;

  const activeDaySet = new Set<string>();
  weekCheckins.forEach((m) => {
    if (
      m.weightKg > 0 ||
      (m.steps ?? 0) > 0 ||
      (m.caloriesConsumed ?? 0) > 0 ||
      (m.proteinGrams ?? 0) > 0 ||
      (m.sleepMinutes ?? 0) > 0
    ) {
      activeDaySet.add(m.date);
    }
  });
  weekWorkouts.forEach((w) => activeDaySet.add((w.completedAt || w.startedAt).slice(0, 10)));
  const daysLogged = activeDaySet.size;

  // Slide 2: Energy & Weight
  const calEntries = weekCheckins.filter((m) => (m.caloriesConsumed ?? 0) > 0);
  const avgCalories =
    calEntries.length > 0
      ? Math.round(calEntries.reduce((s, m) => s + (m.caloriesConsumed || 0), 0) / calEntries.length)
      : 0;
  const avgDailyDeficit = tdee > 0 && avgCalories > 0 ? avgCalories - tdee : 0;
  const deficitDaysCount =
    tdee > 0 ? calEntries.filter((m) => (m.caloriesConsumed || 0) <= tdee).length : 0;

  const weightEntries = weekCheckins.filter((m) => m.weightKg > 0);
  const startWeightDisplay =
    weightEntries.length > 0 ? toDisplayWeight(weightEntries[0].weightKg, unit) : null;
  const endWeightDisplay =
    weightEntries.length > 0
      ? toDisplayWeight(weightEntries[weightEntries.length - 1].weightKg, unit)
      : null;
  const weightDeltaDisplay =
    startWeightDisplay !== null && endWeightDisplay !== null && weightEntries.length >= 2
      ? Math.round((endWeightDisplay - startWeightDisplay) * 10) / 10
      : null;
  const weightSparkline = weightEntries.map((m) => ({
    label: m.date.slice(5),
    weight: toDisplayWeight(m.weightKg, unit),
  }));

  // Slide 3: Strength & Volume
  const totalTonnageKg = weekWorkouts.reduce((s, w) => s + (w.totalVolumeKg || 0), 0);
  const totalTonnageDisplay = Math.round(toDisplayWeight(totalTonnageKg, unit));
  const tonnageEq = getRealWorldTonnageEquivalents(totalTonnageKg);
  const tonnageEquivalent = tonnageEq.length > 0 ? tonnageEq[0] : 'Log sessions to unlock';
  const totalHardSets = weekWorkouts.reduce((s, w) => s + (w.totalHardSets || 0), 0);
  const prCount = weekWorkouts.reduce((s, w) => s + (w.prCount || 0), 0);

  // Slide 4: Sleep & Recovery
  const sleepStarts = weekCheckins.map((m) => m.sleepStart).filter((s): s is string => Boolean(s));
  const sleepEnds = weekCheckins.map((m) => m.sleepEnd).filter((s): s is string => Boolean(s));
  const avgBedtime = averageSleepTimeClock(sleepStarts, true);
  const avgWakeTime = averageSleepTimeClock(sleepEnds, false);
  const shortestSleepMinutes =
    sleepEntries.length > 0 ? Math.min(...sleepEntries.map((x) => x.mins)) : 0;
  const longestSleepMinutes =
    sleepEntries.length > 0 ? Math.max(...sleepEntries.map((x) => x.mins)) : 0;

  // Slide 5: Macro & Step Consistency
  const protEntries = weekCheckins.filter((m) => (m.proteinGrams ?? 0) > 0);
  const protTarget = profile.proteinTargetMin > 0 ? profile.proteinTargetMin : 150;
  const proteinHitDays = protEntries.filter((m) => (m.proteinGrams || 0) >= protTarget * 0.92).length;
  const avgProteinG =
    protEntries.length > 0
      ? Math.round(protEntries.reduce((s, m) => s + (m.proteinGrams || 0), 0) / protEntries.length)
      : 0;
  const carbEntries = weekCheckins.filter((m) => (m.carbsG ?? 0) > 0);
  const avgCarbsG =
    carbEntries.length > 0
      ? Math.round(carbEntries.reduce((s, m) => s + (m.carbsG || 0), 0) / carbEntries.length)
      : 0;
  const fatEntries = weekCheckins.filter((m) => (m.fatsG ?? 0) > 0);
  const avgFatsG =
    fatEntries.length > 0
      ? Math.round(fatEntries.reduce((s, m) => s + (m.fatsG || 0), 0) / fatEntries.length)
      : 0;

  const peakStepEntry =
    stepEntries.length > 0
      ? stepEntries.reduce((best, cur) => ((cur.steps || 0) > (best.steps || 0) ? cur : best), stepEntries[0])
      : null;
  const peakStepDay = peakStepEntry
    ? { date: fmtShort(peakStepEntry.date), steps: peakStepEntry.steps || 0 }
    : null;

  // Slide 6: Sunday Verdict
  const hasData = daysLogged > 0 || workoutsCompleted > 0;
  const stepGoal = getActiveStepTarget(profile).target || 8000;
  const trainingScore = Math.min(25, Math.round((workoutsCompleted / 5) * 25));
  const stepScore = avgSteps > 0 ? Math.min(25, Math.round((avgSteps / stepGoal) * 25)) : 0;
  const sleepScore = avgSleepMinutes > 0 ? Math.min(25, Math.round((avgSleepMinutes / 450) * 25)) : 0;
  const proteinScore =
    protEntries.length > 0 ? Math.min(25, Math.round((proteinHitDays / Math.max(1, protEntries.length)) * 25)) : 0;

  const activeBuckets =
    (workoutsCompleted > 0 ? 1 : 0) +
    (avgSteps > 0 ? 1 : 0) +
    (avgSleepMinutes > 0 ? 1 : 0) +
    (protEntries.length > 0 ? 1 : 0);

  const rawSum = trainingScore + stepScore + sleepScore + proteinScore;
  const score = hasData
    ? Math.min(100, Math.round((rawSum / Math.max(1, activeBuckets * 25)) * 100))
    : 0;
  const grade = scoreToGrade(score, hasData);

  // Determine #1 Win & #1 Focus
  let topWin = 'Showed up and started building your biometric ledger.';
  if (prCount > 0) {
    topWin = `${prCount} new PR${prCount > 1 ? 's' : ''} across ${totalHardSets} working sets (${totalTonnageDisplay.toLocaleString()} ${unit}).`;
  } else if (workoutsCompleted >= 4) {
    topWin = `${workoutsCompleted} training sessions completed with ${totalTonnageDisplay.toLocaleString()} ${unit} moved.`;
  } else if (proteinHitDays >= 4) {
    topWin = `Hit protein target on ${proteinHitDays}/${protEntries.length} logged days (avg ${avgProteinG}g).`;
  } else if (avgSteps >= stepGoal) {
    topWin = `Cleared daily movement with ${avgSteps.toLocaleString()} avg steps.`;
  } else if (avgSleepMinutes >= 435) {
    topWin = `Protected recovery averaging ${formatSleepDuration(avgSleepMinutes)} of sleep.`;
  }

  let nextFocus = 'Log nightly steps, macros, and sleep window to unlock deeper precision.';
  if (avgSleepMinutes > 0 && avgSleepMinutes < 405) {
    nextFocus = `Add +30–45 min sleep (currently ${formatSleepDuration(avgSleepMinutes)} avg) to protect training output.`;
  } else if (protEntries.length > 0 && proteinHitDays < Math.ceil(protEntries.length * 0.7)) {
    nextFocus = `Anchor ${protTarget}g daily protein earlier in the day (${avgProteinG}g avg this week).`;
  } else if (avgSteps > 0 && avgSteps < stepGoal * 0.85) {
    nextFocus = `Close the step gap toward ${stepGoal.toLocaleString()}/day (currently ${avgSteps.toLocaleString()}).`;
  } else if (workoutsCompleted < 4) {
    nextFocus = 'Lock in at least 4–5 ARC 616 sessions next cycle to compound strength.';
  } else {
    nextFocus = 'Hold this exact rhythm and nudge progressive overload by +1 rep or +2.5 kg.';
  }

  const summary = hasData
    ? `${workoutsCompleted} sessions, ${daysLogged}/7 days tracked, and ${
        avgSleepMinutes > 0 ? `${formatSleepDuration(avgSleepMinutes)} avg sleep` : `${avgSteps.toLocaleString()} avg steps`
      }.`
    : 'Log check-ins and workouts this week to populate your Sunday Review.';

  return {
    startDate,
    endDate,
    rangeLabel: `${fmtShort(startDate)} – ${fmtShort(endDate)}`,
    unit,
    hasData,
    workoutsCompleted,
    avgSteps,
    avgSleepMinutes,
    daysLogged,
    avgDailyDeficit,
    startWeightDisplay,
    endWeightDisplay,
    weightDeltaDisplay,
    deficitDaysCount,
    weightSparkline,
    totalTonnageDisplay,
    tonnageEquivalent,
    totalHardSets,
    prCount,
    avgBedtime,
    avgWakeTime,
    shortestSleepMinutes,
    longestSleepMinutes,
    sleepNightsLogged: sleepEntries.length,
    proteinHitDays,
    proteinLoggedDays: protEntries.length,
    avgCalories,
    avgProteinG,
    avgCarbsG,
    avgFatsG,
    peakStepDay,
    score,
    grade,
    topWin,
    nextFocus,
    summary,
  };
}

export interface MonthlyReviewData {
  yearMonth: string; // YYYY-MM
  monthLabel: string;
  unit: 'kg' | 'lb';
  hasData: boolean;
  // Slide 1: Month at a Glance (Day 1 vs End of Month)
  day1WeightDisplay: number | null;
  endWeightDisplay: number | null;
  weightDeltaDisplay: number | null;
  workoutsCompleted: number;
  daysLogged: number;
  daysInMonth: number;
  avgSteps: number;
  // Slide 2: Cumulative Tonnage & Distance
  totalTonnageDisplay: number;
  tonnageEquivalent: string;
  totalSteps: number;
  estimatedKmWalked: number;
  totalHardSets: number;
  prCount: number;
  // Slide 3: Weight & Deficit Trajectory
  avgDailyDeficit: number;
  calorieCeiling: number;
  weightSparkline: { label: string; weight: number }[];
  // Slide 4: Best Training Week
  bestWeek: {
    label: string;
    workouts: number;
    tonnageDisplay: number;
    hardSets: number;
  } | null;
  // Slide 5: Sleep Consistency Breakdown
  avgSleepMinutes: number;
  nightsAbove7h: number;
  nightsBelow6h: number;
  sleepNightsLogged: number;
  sleepConsistencyPct: number;
  avgBedtime: string;
  avgWakeTime: string;
  // Slide 6: Muscle Group Balance
  muscleBalance: { group: string; sets: number; pct: number }[];
  // Slide 7: Monthly Verdict
  score: number;
  grade: string;
  topWin: string;
  nextMonthFocus: string;
  summary: string;
}

export function buildMonthlyReview(
  yearMonth: string,
  checkins: BodyMetric[],
  workouts: WorkoutSession[],
  profile: UserProfile,
  sets: WorkoutSet[] = [],
  exercises: Exercise[] = [],
  recoveryLog: RecoveryEntry[] = []
): MonthlyReviewData {
  const unit = profile.defaultUnit || 'kg';
  const [yrStr, moStr] = yearMonth.split('-');
  const yr = parseInt(yrStr, 10) || new Date().getFullYear();
  const mo = parseInt(moStr, 10) || new Date().getMonth() + 1;
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const monthDateObj = new Date(yr, mo - 1, 1);
  const monthLabel = monthDateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const recMap = new Map(recoveryLog.filter((r) => !r.deleted).map((r) => [r.date, r]));

  const monthCheckins = checkins
    .filter((m) => !m.deleted && m.date.startsWith(yearMonth))
    .sort((a, b) => a.date.localeCompare(b.date));

  const monthWorkouts = workouts.filter((w) => {
    if (w.deleted) return false;
    return (w.completedAt || w.startedAt).startsWith(yearMonth);
  });

  const activeWeightKg =
    [...monthCheckins].reverse().find((m) => m.weightKg > 0)?.weightKg || profile.startingWeightKg;
  const bmr = calculateBMR(
    activeWeightKg,
    profile.heightCm,
    profile.age || 25,
    profile.sex === 'Female' ? 'Female' : 'Male'
  );
  const tdee = calculateTDEE(bmr, profile.activityLevel || 'moderate');
  const calorieCeiling = getAutoAdjustedCalorieTarget(profile, activeWeightKg);

  // Slide 1
  const weightEntries = monthCheckins.filter((m) => m.weightKg > 0);
  const day1WeightDisplay =
    weightEntries.length > 0 ? toDisplayWeight(weightEntries[0].weightKg, unit) : null;
  const endWeightDisplay =
    weightEntries.length > 0
      ? toDisplayWeight(weightEntries[weightEntries.length - 1].weightKg, unit)
      : null;
  const weightDeltaDisplay =
    day1WeightDisplay !== null && endWeightDisplay !== null && weightEntries.length >= 2
      ? Math.round((endWeightDisplay - day1WeightDisplay) * 10) / 10
      : null;

  const activeDays = new Set<string>();
  monthCheckins.forEach((m) => activeDays.add(m.date));
  monthWorkouts.forEach((w) => activeDays.add((w.completedAt || w.startedAt).slice(0, 10)));
  const daysLogged = activeDays.size;

  const stepEntries = monthCheckins.filter((m) => (m.steps ?? 0) > 0);
  const totalSteps = stepEntries.reduce((s, m) => s + (m.steps || 0), 0);
  const avgSteps = stepEntries.length > 0 ? Math.round(totalSteps / stepEntries.length) : 0;
  const estimatedKmWalked = Math.round(totalSteps * 0.000762 * 10) / 10;

  // Slide 2
  const totalTonnageKg = monthWorkouts.reduce((s, w) => s + (w.totalVolumeKg || 0), 0);
  const totalTonnageDisplay = Math.round(toDisplayWeight(totalTonnageKg, unit));
  const tonnageEq = getRealWorldTonnageEquivalents(totalTonnageKg);
  const tonnageEquivalent = tonnageEq.length > 0 ? tonnageEq[0] : 'Log sessions to unlock';
  const totalHardSets = monthWorkouts.reduce((s, w) => s + (w.totalHardSets || 0), 0);
  const prCount = monthWorkouts.reduce((s, w) => s + (w.prCount || 0), 0);

  // Slide 3
  const calEntries = monthCheckins.filter((m) => (m.caloriesConsumed ?? 0) > 0);
  const avgCalories =
    calEntries.length > 0
      ? Math.round(calEntries.reduce((s, m) => s + (m.caloriesConsumed || 0), 0) / calEntries.length)
      : 0;
  const avgDailyDeficit = tdee > 0 && avgCalories > 0 ? avgCalories - tdee : 0;
  const weightSparkline = weightEntries.map((m) => ({
    label: m.date.slice(8),
    weight: toDisplayWeight(m.weightKg, unit),
  }));

  // Slide 4: Best Training Week (Week 1..5 bucketed by day of month)
  const weekBuckets = new Map<number, { workouts: number; tonnageKg: number; hardSets: number }>();
  monthWorkouts.forEach((w) => {
    const dayNum = parseInt((w.completedAt || w.startedAt).slice(8, 10), 10) || 1;
    const wk = Math.ceil(dayNum / 7);
    const cur = weekBuckets.get(wk) || { workouts: 0, tonnageKg: 0, hardSets: 0 };
    cur.workouts += 1;
    cur.tonnageKg += w.totalVolumeKg || 0;
    cur.hardSets += w.totalHardSets || 0;
    weekBuckets.set(wk, cur);
  });

  let bestWeek: MonthlyReviewData['bestWeek'] = null;
  let bestWeekTonnageKg = -1;
  for (const [wk, stats] of weekBuckets.entries()) {
    const startD = (wk - 1) * 7 + 1;
    const endD = Math.min(daysInMonth, wk * 7);
    if (
      !bestWeek ||
      stats.tonnageKg > bestWeekTonnageKg ||
      (stats.tonnageKg === bestWeekTonnageKg && stats.workouts > bestWeek.workouts)
    ) {
      bestWeekTonnageKg = stats.tonnageKg;
      bestWeek = {
        label: `Week ${wk} (${monthLabel.slice(0, 3)} ${startD}–${endD})`,
        workouts: stats.workouts,
        tonnageDisplay: Math.round(toDisplayWeight(stats.tonnageKg, unit)),
        hardSets: stats.hardSets,
      };
    }
  }

  // Slide 5: Sleep Consistency Breakdown
  const sleepEntries = monthCheckins
    .map((m) => ({ m, mins: getEffectiveSleepMinutes(m, recMap) }))
    .filter((x) => x.mins > 0);
  const avgSleepMinutes =
    sleepEntries.length > 0
      ? Math.round(sleepEntries.reduce((s, x) => s + x.mins, 0) / sleepEntries.length)
      : 0;
  const nightsAbove7h = sleepEntries.filter((x) => x.mins >= 420).length;
  const nightsBelow6h = sleepEntries.filter((x) => x.mins < 360).length;
  const sleepConsistencyPct =
    sleepEntries.length > 0 ? Math.round((nightsAbove7h / sleepEntries.length) * 100) : 0;
  const avgBedtime = averageSleepTimeClock(
    monthCheckins.map((m) => m.sleepStart).filter((s): s is string => Boolean(s)),
    true
  );
  const avgWakeTime = averageSleepTimeClock(
    monthCheckins.map((m) => m.sleepEnd).filter((s): s is string => Boolean(s)),
    false
  );

  // Slide 6: Muscle Group Balance for Month
  const monthWorkoutIds = new Set(monthWorkouts.map((w) => w.id));
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const groupCounts: Record<string, number> = {
    Chest: 0,
    Back: 0,
    Quads: 0,
    Hamstrings: 0,
    Delts: 0,
    Arms: 0,
    Core: 0,
  };

  for (const s of sets) {
    if (s.deleted || !s.completed || s.setType === 'warmup' || !monthWorkoutIds.has(s.workoutId)) continue;
    const ex = exMap.get(s.exerciseId);
    if (!ex) continue;
    const p = ex.primaryMuscles;
    if (p.includes('chest')) groupCounts.Chest++;
    if (p.includes('back')) groupCounts.Back++;
    if (p.includes('quads')) groupCounts.Quads++;
    if (p.includes('hamstrings') || p.includes('glutes')) groupCounts.Hamstrings++;
    if (p.includes('front_delts') || p.includes('lateral_delts') || p.includes('rear_delts')) groupCounts.Delts++;
    if (p.includes('biceps') || p.includes('triceps') || p.includes('brachialis') || p.includes('forearms')) groupCounts.Arms++;
    if (p.includes('abs') || p.includes('obliques')) groupCounts.Core++;
  }

  const maxGroupSets = Math.max(1, ...Object.values(groupCounts));
  const muscleBalance = Object.entries(groupCounts).map(([group, count]) => ({
    group,
    sets: count,
    pct: count > 0 ? Math.max(6, Math.round((count / maxGroupSets) * 100)) : 0,
  }));

  // Slide 7: Monthly Verdict
  const hasData = daysLogged > 0 || monthWorkouts.length > 0;
  const stepGoal = getActiveStepTarget(profile).target || 8000;
  const wScore = Math.min(25, Math.round((monthWorkouts.length / 18) * 25));
  const sScore = avgSteps > 0 ? Math.min(25, Math.round((avgSteps / stepGoal) * 25)) : 0;
  const slScore = avgSleepMinutes > 0 ? Math.min(25, Math.round((avgSleepMinutes / 450) * 25)) : 0;
  const cScore = Math.min(25, Math.round((daysLogged / Math.min(24, daysInMonth)) * 25));

  const activeBuckets =
    (monthWorkouts.length > 0 ? 1 : 0) +
    (avgSteps > 0 ? 1 : 0) +
    (avgSleepMinutes > 0 ? 1 : 0) +
    (daysLogged > 0 ? 1 : 0);
  const score = hasData
    ? Math.min(100, Math.round(((wScore + sScore + slScore + cScore) / Math.max(1, activeBuckets * 25)) * 100))
    : 0;
  const grade = scoreToGrade(score, hasData);

  let topWin = 'Established your baseline ledger for the month.';
  if (weightDeltaDisplay !== null && weightDeltaDisplay <= -0.8) {
    topWin = `Dropped ${Math.abs(weightDeltaDisplay)} ${unit} while logging ${monthWorkouts.length} sessions.`;
  } else if (totalTonnageDisplay > 0) {
    topWin = `Moved ${totalTonnageDisplay.toLocaleString()} ${unit} across ${monthWorkouts.length} workouts (${prCount} PRs).`;
  } else if (estimatedKmWalked > 0) {
    topWin = `Walked ~${estimatedKmWalked} km (${totalSteps.toLocaleString()} cumulative steps).`;
  }

  let nextMonthFocus = 'Complete daily night logs consistently to sharpen energy and sleep trends.';
  if (sleepEntries.length > 0 && sleepConsistencyPct < 65) {
    nextMonthFocus = `Raise 7h+ sleep consistency from ${sleepConsistencyPct}% toward 80%+.`;
  } else if (avgSteps > 0 && avgSteps < stepGoal * 0.85) {
    nextMonthFocus = `Push average movement from ${avgSteps.toLocaleString()} closer to ${stepGoal.toLocaleString()} steps/day.`;
  } else if (monthWorkouts.length < 14) {
    nextMonthFocus = 'Aim for 16+ training sessions next month to accelerate cycle progression.';
  } else {
    nextMonthFocus = 'Maintain daily deficit precision and push top-set overload across primary lifts.';
  }

  const summary = hasData
    ? `${monthWorkouts.length} workouts, ~${estimatedKmWalked} km walked, and ${daysLogged}/${daysInMonth} days tracked.`
    : `No logs recorded for ${monthLabel} yet — start logging tonight to build your monthly review.`;

  return {
    yearMonth,
    monthLabel,
    unit,
    hasData,
    day1WeightDisplay,
    endWeightDisplay,
    weightDeltaDisplay,
    workoutsCompleted: monthWorkouts.length,
    daysLogged,
    daysInMonth,
    avgSteps,
    totalTonnageDisplay,
    tonnageEquivalent,
    totalSteps,
    estimatedKmWalked,
    totalHardSets,
    prCount,
    avgDailyDeficit,
    calorieCeiling,
    weightSparkline,
    bestWeek,
    avgSleepMinutes,
    nightsAbove7h,
    nightsBelow6h,
    sleepNightsLogged: sleepEntries.length,
    sleepConsistencyPct,
    avgBedtime,
    avgWakeTime,
    muscleBalance,
    score,
    grade,
    topWin,
    nextMonthFocus,
    summary,
  };
}
